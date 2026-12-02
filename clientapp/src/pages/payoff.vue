<!-- The Payoff plan (docs/paycheck-plan.md §5): what Build a plan settled, in plain words, with where things stand
     now and "Did my debt go down?" for this month. Every number is the server's. -->
<route lang="yaml">
meta:
  layout: money
</route>

<template>
    <PageHero eyebrow="money / payoff plan" tone="navy" art="arcs" compact>
        <h1 class="hero-title font-weight-bold mb-2">{{ headline }}</h1>
        <p class="text-body-2 hero-label mb-0">{{ summary }}</p>
        <div class="d-flex flex-wrap ga-2 mt-5">
            <v-btn color="hero-ink" variant="outlined" class="text-none" prepend-icon="mdi-pencil-outline" to="/plan">Change the plan</v-btn>
        </div>
    </PageHero>

    <v-container class="body py-6">
        <!-- Just saved from Build a plan: undo for 24 hours -->
        <v-alert v-if="saved && saved.status === 'confirmed'" type="success" variant="tonal" class="mb-6">
            <div class="d-flex flex-wrap align-center ga-3">
                <span class="flex-grow-1">{{ saved.result ?? 'Your plan is saved.' }} Your budget now uses it.</span>
                <v-btn v-if="saved.canUndo" size="small" variant="outlined" class="text-none" :loading="undoing" @click="undo">Undo</v-btn>
            </div>
        </v-alert>
        <v-alert v-else-if="saved && saved.status === 'undone'" type="info" variant="tonal" class="mb-6">{{ saved.result ?? 'Undone: everything is back as it was.' }}</v-alert>
        <v-alert v-if="error" type="warning" variant="tonal" density="compact" class="mb-4">{{ error }}</v-alert>

        <!-- Things that happened since the last sync that the plan should know about (was on the old Plan page) -->
        <section v-if="notices.length" aria-label="Worth knowing" class="d-flex flex-column ga-2 mb-6">
            <article v-for="n in notices" :key="n.key" class="notice card d-flex flex-wrap align-start ga-3 pa-4">
                <v-icon size="20" :color="n.tone === 'warning' ? 'warning' : 'info'" class="flex-shrink-0 mt-1">{{ n.tone === 'warning' ? 'mdi-alert-outline' : 'mdi-bell-outline' }}</v-icon>
                <div class="flex-grow-1 min-width-0">
                    <h2 class="text-body-1 font-weight-bold text-high-emphasis mb-1">{{ n.title }}</h2>
                    <p class="text-body-2 text-muted mb-0">{{ n.text }}</p>
                </div>
                <div class="d-flex flex-wrap align-center ga-2">
                    <v-btn v-if="n.ask" size="small" color="primary" variant="tonal" class="text-none" :to="{ path: '/plan', query: { q: n.ask } }">Update the plan</v-btn>
                    <v-btn v-if="n.link" size="small" variant="text" class="text-none" :to="n.link.to">{{ n.link.label }}</v-btn>
                    <v-btn icon="mdi-close" size="small" variant="text" :aria-label="`Dismiss: ${n.title}`" @click="dismiss(n.key)" />
                </div>
            </article>
        </section>

        <v-skeleton-loader v-if="loading && !plan" type="card, card, table" />

        <div v-else-if="plan && p" class="d-flex flex-column ga-10">
            <section v-if="!plan.hasPlan && !p.debts.length" class="card pa-6 d-flex flex-column ga-3">
                <h2 class="text-h6 font-weight-bold mb-0">No debts to pay off</h2>
                <p class="text-body-2 text-muted mb-0">Link a credit card or add a loan on the <router-link to="/accounts" class="text-primary">Accounts</router-link> page, then build a plan.</p>
            </section>
            <section v-else-if="!plan.hasPlan" class="card pa-6 d-flex flex-column ga-3">
                <h2 class="text-h6 font-weight-bold mb-0">You don’t have a plan yet</h2>
                <p class="text-body-2 text-muted mb-0">Two steps: what goes to each debt on each payday, then what each paycheck leaves you to spend.</p>
                <v-btn color="primary" variant="flat" class="text-none align-self-start" to="/plan">Build a plan</v-btn>
            </section>

            <template v-else>
                <!-- Each paycheck, as an equation -->
                <section v-if="each" class="eq d-flex flex-wrap align-center ga-4 pa-5" aria-label="Each paycheck">
                    <span class="term"><small>Take-home</small>{{ target(each.takeHome) }}</span>
                    <span class="op" aria-hidden="true">−</span>
                    <span class="term"><small>To debt</small>{{ target(each.toDebt) }}</span>
                    <span class="op" aria-hidden="true">−</span>
                    <span class="term"><small>Bills</small>{{ target(each.bills) }}</span>
                    <span class="op" aria-hidden="true">=</span>
                    <span class="term term--left"><small>Left to spend</small>{{ target(each.left) }}</span>
                    <span class="text-caption text-subtle flex-basis">Each regular paycheck from {{ monthLabel(each.date.slice(0, 7)) }}. A third paycheck in a month is all yours.</span>
                </section>

                <!-- Each debt: how it's paid and when it's done -->
                <section aria-labelledby="debts-title" class="d-flex flex-column ga-3">
                    <h2 id="debts-title" class="text-h6 font-weight-bold text-high-emphasis mb-0">Your debts</h2>
                    <div class="debts">
                        <article v-for="d in p.debts" :key="d.debtId" class="card pa-5 d-flex flex-column ga-2">
                            <div class="d-flex align-baseline justify-space-between ga-2">
                                <h3 class="text-subtitle-1 font-weight-bold text-high-emphasis mb-0">{{ d.name }}</h3>
                                <span class="font-mono text-body-1 font-weight-bold">{{ target(d.balance) }}</span>
                            </div>
                            <p class="text-body-2 text-muted mb-0">{{ howPaid(d) }}</p>
                            <p class="text-body-2 mb-0 d-flex align-center ga-1" :class="d.stillOwedAtDeadline ? 'text-error' : 'text-success'">
                                <v-icon size="16">{{ d.stillOwedAtDeadline ? 'mdi-alert-outline' : 'mdi-flag-checkered' }}</v-icon>
                                {{ whenDone(d) }}
                            </p>
                        </article>
                    </div>
                </section>

                <!-- Paycheck by paycheck -->
                <details class="card" aria-label="Paycheck by paycheck">
                    <summary class="px-5 py-3 d-flex flex-wrap align-center justify-space-between ga-2">
                        <span class="text-subtitle-1 font-weight-bold text-high-emphasis">Paycheck by paycheck</span>
                        <span class="text-caption text-subtle">{{ p.milestones.length }} milestones</span>
                    </summary>
                    <div class="px-5 pb-5">
                        <PaycheckTimeline :rows="p.rows" :milestones="p.milestones" />
                    </div>
                </details>
            </template>

            <!-- This month on the cards (was /cards) -->
            <CardFlowPanel />
        </div>
    </v-container>
</template>

<script lang="ts" setup>
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import paycheckPlanService, { type PaycheckDebt, type PaycheckPlan } from '@/services/paycheckPlan.service'
import plannerService, { type AssistantDraft, type PlannerNotice } from '@/services/planner.service'
import { dayDate, monthLabel, shortDate, target } from '@/composables/budgetFormat'

const route = useRoute()
const router = useRouter()

const plan = ref<PaycheckPlan | null>(null)
const saved = ref<AssistantDraft | null>(null)
const loading = ref(false)
const undoing = ref(false)
const error = ref<string | null>(null)
const notices = ref<PlannerNotice[]>([])

const p = computed(() => plan.value?.preview ?? null)
const each = computed(() => p.value?.steady ?? p.value?.free ?? null)

async function load () {
    loading.value = true
    const response = await paycheckPlanService.get()
    loading.value = false
    if (!response.success || !response.data?.preview) {
        error.value = 'Your plan couldn’t be loaded. Try again in a moment.'
        return
    }
    error.value = null
    plan.value = response.data as PaycheckPlan
}

onMounted(async () => {
    const id = typeof route.query.saved === 'string' ? route.query.saved : null
    await Promise.all([
        load(),
        plannerService.notices().then(r => { if (r.success && Array.isArray(r.data)) notices.value = r.data }),
        id ? plannerService.getDraft(id).then(r => { if (r.success && r.data?.id) saved.value = r.data as AssistantDraft }) : Promise.resolve(),
    ])
})

async function dismiss (key: string) {
    notices.value = notices.value.filter(n => n.key !== key)
    await plannerService.dismissNotice(key)
}

async function undo () {
    if (!saved.value) return
    undoing.value = true
    const response = await plannerService.undoDraft(saved.value.id)
    undoing.value = false
    if (!response.success || !response.data?.draft) {
        error.value = response.errorMessage || 'That couldn’t be undone.'
        return
    }
    saved.value = response.data.draft as AssistantDraft
    router.replace({ query: {} })
    await load()
}

const longDate = (iso: string) => `${shortDate(iso)}, ${iso.slice(0, 4)}`

const headline = computed(() => {
    const v = p.value
    if (!v) return 'Your payoff plan'
    if (!v.debts.length) return 'Nothing owed'
    if (v.lastPayment) return `Debt-free after ${longDate(v.lastPayment)}`
    if (v.neverPaysOff) return 'Not paid off at these payments'
    return 'Your payoff plan'
})

const summary = computed(() => {
    const v = p.value
    if (!v || !plan.value?.hasPlan) return 'What goes to each debt on each payday, and what each paycheck leaves you to spend.'
    const parts = v.debts.map(d => `${d.name} ${d.clearedOn ? `is clear on ${dayDate(d.clearedOn)}` : d.paidOffMonth ? `is paid off in ${monthLabel(d.paidOffMonth.slice(0, 7))}` : 'isn’t paid off yet at this plan'}`)
    return `${parts.join('; ')}.${!v.neverPaysOff && v.totalInterest > 0 ? ` About ${target(Math.round(v.totalInterest))} in interest along the way.` : ''}`
})

function howPaid (d: PaycheckDebt) {
    const dated = (p.value?.payments ?? []).filter(x => x.debtId === d.debtId)
    if (d.plannedPayment) return `${target(d.plannedPayment)} a month${d.startMonth ? ` from ${monthLabel(d.startMonth.slice(0, 7))}` : ''}.${d.promoApr != null && d.promoEndsOn ? ` ${d.promoApr}% until ${longDate(d.promoEndsOn)}.` : ''}`
    if (dated.length) return `${dated.length} payday ${dated.length === 1 ? 'payment' : 'payments'}, ${dated.map(x => `${target(x.amount)} on ${shortDate(x.date)}`).slice(0, 4).join(', ')}${dated.length > 4 ? '…' : ''}.${d.expectedMonthlyCharges ? ` Still taking about ${target(d.expectedMonthlyCharges)} a month in charges.` : ''}`
    return `Shares ${target(p.value?.monthlyAmount ?? 0)} a month with your other debts, highest rate first.`
}

function whenDone (d: PaycheckDebt) {
    if (d.stillOwedAtDeadline && d.payoffBy) return `${target(d.stillOwedAtDeadline)} would still be owed after ${longDate(d.payoffBy)}`
    if (d.clearedOn) return `Clear on ${dayDate(d.clearedOn)}`
    if (d.paidOffMonth) return `Paid off in ${monthLabel(d.paidOffMonth.slice(0, 7))}${d.payoffBy ? `, before ${longDate(d.payoffBy)}` : ''}`
    return 'Not paid off at this plan'
}
</script>

<style scoped>
.body {
    max-width: 1100px;
}

.hero-title {
    font-size: clamp(1.6rem, 1.5vw + 1rem, 2.2rem);
    line-height: 1.1;
}

.hero-label {
    opacity: 0.72;
    max-width: 760px;
}

.card {
    border: 1px solid rgb(var(--v-theme-border));
    background: rgb(var(--v-theme-surface));
}

summary {
    cursor: pointer;
}

.debts {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
    gap: 12px;
}

.eq {
    border: 2px solid rgb(var(--v-theme-rule));
}

.term {
    display: flex;
    flex-direction: column;
    font-family: var(--font-mono, ui-monospace, monospace);
    font-variant-numeric: tabular-nums;
    font-size: 1.5rem;
    font-weight: 700;
}

.term small {
    font-size: 11px;
    font-weight: 500;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    color: rgb(var(--v-theme-subtle));
}

.term--left {
    color: rgb(var(--v-theme-success));
}

.op {
    font-size: 1.5rem;
    color: rgb(var(--v-theme-subtle));
}

.flex-basis {
    flex-basis: 100%;
}
</style>
