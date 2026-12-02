<template>
    <v-breadcrumbs :items="breadcrumbs" class="px-4 pt-4 font-mono text-caption"></v-breadcrumbs>

    <PageHero eyebrow="> finance / cards" tone="navy" art="arcs" compact>
        <h1 class="hero-title font-weight-bold mb-2">Did my debt go down?</h1>
        <p class="text-body-2 hero-label mb-0">
            Card payments aren’t spending: the purchases were counted when you made them. Each payment covers that month’s new charges and interest first.
            Only what’s left reduces the debt.
        </p>
        <div class="d-flex flex-wrap align-center ga-2 mt-5">
            <v-btn icon="mdi-chevron-left" size="small" variant="outlined" color="hero-ink" aria-label="Previous month" @click="step(-1)" />
            <span class="font-mono text-body-1 font-weight-bold month">{{ month ? monthLabel(month) : 'This month' }}</span>
            <v-btn icon="mdi-chevron-right" size="small" variant="outlined" color="hero-ink" aria-label="Next month" :disabled="!month || month >= thisMonth" @click="step(1)" />
        </div>
    </PageHero>

    <v-container class="body py-6">
        <v-alert v-if="error" type="warning" variant="tonal" density="compact" class="mb-4">{{ error }}</v-alert>
        <v-skeleton-loader v-if="!f && loading" type="card, table" />

        <div v-else-if="f" class="d-flex flex-column ga-6">
            <p v-if="!f.cards.length" class="text-body-2 text-subtle">No credit cards are linked. Link one on the <router-link to="/accounts" class="text-primary">Accounts</router-link> page.</p>

            <template v-else>
                <!-- Where the money paid to cards went -->
                <section class="card pa-5 d-flex flex-column ga-4">
                    <h2 class="text-h6 font-weight-bold text-high-emphasis mb-0">
                        You paid {{ money(f.totals.paid) }}<template v-if="f.isPartial"> so far</template>.
                        <template v-if="f.totals.paid > 0">
                            <span v-if="f.totals.paydown > 0">{{ money(f.totals.paydown) }} of it came off the debt.</span>
                            <span v-else class="text-error">The debt went up {{ money(-f.totals.paydown) }}.</span>
                        </template>
                    </h2>
                    <div v-if="split.total > 0" class="bar" role="img" :aria-label="split.label">
                        <span class="seg seg--charges" :style="{ flexGrow: split.charges }" />
                        <span class="seg seg--interest" :style="{ flexGrow: split.interest }" />
                        <span class="seg seg--paydown" :style="{ flexGrow: split.paydown }" />
                    </div>
                    <div class="keys d-flex flex-wrap ga-5 text-body-2">
                        <span><span class="swatch seg--charges" />Covered new charges <strong class="font-mono">{{ money(f.totals.charges) }}</strong></span>
                        <span><span class="swatch seg--interest" />Interest and fees <strong class="font-mono">{{ money(f.totals.interest) }}</strong></span>
                        <span><span class="swatch seg--paydown" />Came off the debt <strong class="font-mono" :class="{ 'text-error': f.totals.paydown < 0 }">{{ money(f.totals.paydown) }}</strong></span>
                    </div>
                    <p v-if="f.totals.transferredIn" class="text-caption text-subtle mb-0">
                        {{ money(f.totals.transferredIn) }} moved between your cards (a balance transfer, say). That isn’t a payment, so it’s left out.
                    </p>
                </section>

                <!-- Each card -->
                <section class="card">
                    <header class="px-5 py-3 head">
                        <h2 class="text-subtitle-1 font-weight-bold text-high-emphasis mb-0">Each card</h2>
                        <p class="text-caption text-subtle mb-0">Give each card one job. A pay-in-full card gets back to $0 every statement; a paying-down card takes no new charges.</p>
                    </header>
                    <div class="scroll">
                        <table class="table text-body-2">
                            <thead class="font-mono text-caption text-subtle">
                                <tr>
                                    <th scope="col" class="pl-5">Card</th><th scope="col">Job</th><th scope="col" class="text-right">New charges</th>
                                    <th scope="col" class="text-right">Interest</th><th scope="col" class="text-right">Payments</th><th scope="col" class="text-right pr-5">Balance change</th>
                                </tr>
                            </thead>
                            <tbody>
                                <tr v-for="c in f.cards" :key="c.financialAccountId">
                                    <td class="pl-5">
                                        <span class="d-block text-high-emphasis font-weight-medium">{{ c.name }}</span>
                                        <span class="d-block font-mono text-caption text-subtle">{{ c.detail }} · owes {{ money(c.balance) }}</span>
                                        <span v-if="c.topMerchants.length" class="d-block text-caption text-subtle">Used for {{ c.topMerchants.map(t => t.name).join(', ') }}</span>
                                        <span v-for="flag in c.flags" :key="flag" class="d-flex align-center ga-1 text-caption text-warning mt-1">
                                            <v-icon size="14">mdi-alert-outline</v-icon>{{ flagText(flag) }}
                                        </span>
                                    </td>
                                    <td>
                                        <v-select
                                            :model-value="c.job" :items="jobs" item-title="title" item-value="value" density="compact" variant="outlined" hide-details
                                            class="job" :aria-label="`${c.name}'s job`" :loading="saving === c.financialAccountId"
                                            @update:model-value="(v: CardJob | null) => setJob(c.financialAccountId, v)"
                                        />
                                    </td>
                                    <td class="text-right font-mono">+{{ money(c.charges) }}<span class="d-block text-caption text-subtle">{{ c.chargeCount }} charges</span></td>
                                    <td class="text-right font-mono" :class="{ 'text-error': c.interest > 0 }">+{{ money(c.interest) }}</td>
                                    <td class="text-right font-mono">−{{ money(c.payments) }}</td>
                                    <td class="text-right font-mono font-weight-bold pr-5" :class="changeClass(c.change)">{{ changeText(c.change) }}</td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                </section>

                <!-- Earlier months -->
                <section v-if="f.history.length" class="card">
                    <header class="px-5 py-3 head">
                        <h2 class="text-subtitle-1 font-weight-bold text-high-emphasis mb-0">Month by month</h2>
                        <p class="text-caption text-subtle mb-0">Paid is what came from outside the cards. Paydown is what was left after new charges and interest.</p>
                    </header>
                    <div class="scroll">
                        <table class="table text-body-2">
                            <thead class="font-mono text-caption text-subtle">
                                <tr><th scope="col" class="pl-5">Month</th><th scope="col" class="text-right">Paid</th><th scope="col" class="text-right">New charges</th><th scope="col" class="text-right">Interest</th><th scope="col" class="text-right pr-5">Paydown</th></tr>
                            </thead>
                            <tbody>
                                <tr v-for="h in [...f.history, f.totals].reverse()" :key="h.month">
                                    <td class="pl-5 text-high-emphasis">{{ monthLabel(h.month.slice(0, 7)) }}<span v-if="h.month === f.totals.month && f.isPartial" class="text-subtle"> (so far)</span></td>
                                    <td class="text-right font-mono">{{ money(h.paid) }}</td>
                                    <td class="text-right font-mono">{{ money(h.charges) }}</td>
                                    <td class="text-right font-mono">{{ money(h.interest) }}</td>
                                    <td class="text-right font-mono font-weight-bold pr-5" :class="{ 'text-success': h.paydown > 0, 'text-error': h.paydown < 0 }">{{ money(h.paydown) }}</td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                </section>

                <p class="text-caption text-subtle mb-0">
                    Posted transactions only, as of the last bank sync{{ f.asOf ? ` (${new Date(f.asOf).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })})` : '' }}.
                    Want a plan for it? <router-link :to="{ path: '/plan', query: { q: 'Did my debt go down this month, and what would make it go down faster?' } }" class="text-primary">Ask on Plan</router-link>.
                </p>
            </template>
        </div>
    </v-container>
</template>

<script lang="ts" setup>
import { computed, onMounted, ref } from 'vue'
import cardsService, { type CardFlow, type CardJob } from '@/services/cards.service'
import { localToday } from '@/services/budget.service'
import { money, monthLabel } from '@/composables/budgetFormat'

const breadcrumbs = [
    { title: 'HOME', disabled: false, to: '/' },
    { title: 'PLAN', disabled: false, to: '/plan' },
    { title: 'CARDS', disabled: true },
]

const thisMonth = localToday().slice(0, 7)
const month = ref<string | null>(null)
const f = ref<CardFlow | null>(null)
const loading = ref(false)
const error = ref<string | null>(null)
const saving = ref<number | null>(null)

const jobs = [
    { title: 'No job', value: null },
    { title: 'Pay in full', value: 'PayInFull' },
    { title: 'Paying down', value: 'PayingDown' },
]

async function load () {
    loading.value = true
    const response = await cardsService.flow(month.value)
    loading.value = false
    if (!response.success || !Array.isArray(response.data?.cards)) {
        error.value = 'Your cards couldn’t be loaded. Try again in a moment.'
        return
    }
    error.value = null
    f.value = response.data
    month.value ??= response.data.month.slice(0, 7)
}
onMounted(load)

function step (by: number) {
    const [y, m] = (month.value ?? thisMonth).split('-').map(Number)
    const d = new Date(y, m - 1 + by, 1)
    const next = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
    if (next > thisMonth) return
    month.value = next
    load()
}

async function setJob (id: number, job: CardJob | null) {
    saving.value = id
    const response = await cardsService.setJob(id, job)
    saving.value = null
    if (!response.success) { error.value = 'That job couldn’t be saved.'; return }
    await load()
}

const split = computed(() => {
    const t = f.value?.totals
    if (!t) return { total: 0, charges: 0, interest: 0, paydown: 0, label: '' }
    const charges = Math.max(0, t.charges)
    const interest = Math.max(0, t.interest)
    const paydown = Math.max(0, t.paydown)
    return {
        total: charges + interest + paydown,
        charges,
        interest,
        paydown,
        label: `Of ${money(t.paid)} paid: ${money(t.charges)} covered new charges, ${money(t.interest)} was interest, ${money(t.paydown)} came off the debt`,
    }
})

const flagText = (flag: string) => flag === 'charges_on_paying_down'
    ? 'New charges on a card you’re paying down'
    : flag === 'carried_a_balance' ? 'Charged interest: last statement wasn’t paid in full' : flag
const changeText = (n: number) => Math.abs(n) < 0.5 ? 'No change' : n < 0 ? `−${money(-n)}` : `+${money(n)}`
const changeClass = (n: number) => Math.abs(n) < 0.5 ? 'text-muted' : n < 0 ? 'text-success' : 'text-error'
</script>

<style scoped>
.body {
    max-width: 1200px;
}

.card {
    border-radius: 12px;
    border: 1px solid rgb(var(--v-theme-border));
    background: rgb(var(--v-theme-surface));
}

.head {
    border-bottom: 1px solid rgb(var(--v-theme-border));
}

.bar {
    display: flex;
    gap: 2px;
    height: 22px;
    border-radius: 6px;
    overflow: hidden;
}

.seg {
    display: block;
    min-width: 3px;
}

.seg--charges {
    background: rgba(var(--v-theme-on-surface), 0.28);
}

.seg--interest {
    background: rgb(var(--v-theme-error));
}

.seg--paydown {
    background: rgb(var(--v-theme-success));
}

.swatch {
    display: inline-block;
    width: 10px;
    height: 10px;
    border-radius: 3px;
    margin-right: 8px;
}

.scroll {
    overflow-x: auto;
}

.table {
    width: 100%;
    min-width: 760px;
    border-collapse: collapse;
}

.table th {
    font-weight: 500;
    text-align: left;
    padding: 8px 12px 8px 0;
    text-transform: uppercase;
    letter-spacing: 0.04em;
}

.table td {
    padding: 10px 12px 10px 0;
    border-top: 1px solid rgb(var(--v-theme-border));
    vertical-align: middle;
}

.table .text-right {
    text-align: right;
}

.job {
    min-width: 160px;
}

.month {
    min-width: 150px;
    text-align: center;
}

.hero-title {
    font-size: clamp(1.6rem, 1.5vw + 1rem, 2.2rem);
    line-height: 1.1;
}

.hero-label {
    opacity: 0.72;
}
</style>
