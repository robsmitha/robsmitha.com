<template>
    <v-breadcrumbs :items="breadcrumbs" class="px-4 pt-4 font-mono text-caption"></v-breadcrumbs>

    <PageHero eyebrow="> finance / plan / payoff" tone="navy" art="arcs" compact>
        <h1 class="hero-title font-weight-bold mb-2">Payoff planner</h1>
        <p class="text-body-2 hero-label mb-0">
            Payments on specific days, a start month and a deadline for each debt, and the payment that meets it. Same plan as the
            <router-link to="/debt" class="hero-link">Debt page</router-link>; this page can show all of it.
        </p>
        <dl v-if="d" class="d-flex flex-wrap hero-stats mt-5 mb-0">
            <div>
                <dt class="font-mono text-caption hero-label">Owed now</dt>
                <dd class="font-mono text-h6 font-weight-bold">{{ money(d.totalBalance) }}</dd>
            </div>
            <div>
                <dt class="font-mono text-caption hero-label">Debt-free</dt>
                <dd class="font-mono text-h6 font-weight-bold">{{ debtFree(d.selected.summary) }}</dd>
            </div>
            <div>
                <dt class="font-mono text-caption hero-label">Interest to go</dt>
                <dd class="font-mono text-h6 font-weight-bold">{{ d.selected.summary.neverPaysOff ? '—' : money(d.selected.summary.totalInterest) }}</dd>
            </div>
        </dl>
    </PageHero>

    <v-container class="body py-6">
        <div class="d-flex flex-column ga-8">
            <PlanWorkspace page="plan-debt" placeholder="Tell it about payments, a balance transfer, a deadline…" :examples="examples" />

            <v-alert v-if="debt.error" type="warning" variant="tonal" density="compact">{{ debt.error }}</v-alert>
            <v-skeleton-loader v-if="!d && debt.loading" type="card, table" />

            <template v-else-if="d">
                <!-- What-if on the saved plan: nothing is saved until "Save these amounts" -->
                <section class="card">
                    <header class="d-flex flex-wrap align-center justify-space-between ga-2 px-5 py-3 head">
                        <div>
                            <h2 class="text-subtitle-1 font-weight-bold text-high-emphasis mb-0">Your plan</h2>
                            <p class="text-caption text-subtle mb-0">Change the amounts to see what happens. Nothing is saved until you save.</p>
                        </div>
                        <div class="d-flex ga-2">
                            <v-btn v-if="whatIfChanged" variant="text" size="small" class="text-none" @click="resetWhatIf">Reset</v-btn>
                            <v-btn color="primary" variant="flat" size="small" class="text-none" :disabled="!whatIfChanged || !d.plan && shared <= 0" :loading="saving === 'plan'" @click="saveWhatIf">Save these amounts</v-btn>
                        </div>
                    </header>
                    <div class="px-5 py-4 d-flex flex-column ga-5">
                        <div class="controls">
                            <div>
                                <label for="shared" class="d-flex justify-space-between text-body-2 mb-1">
                                    <span class="font-weight-bold text-high-emphasis">Shared monthly amount</span>
                                    <span class="font-mono text-high-emphasis">{{ target(shared) }}</span>
                                </label>
                                <v-slider id="shared" v-model="shared" :min="0" :max="sliderMax" :step="25" color="primary" hide-details aria-label="Shared monthly amount" />
                                <p class="text-caption text-subtle mb-0">Goes to debts without a payment of their own, in {{ strategyWords }} order. Minimums add up to {{ money(d.totalMinimums) }}.</p>
                            </div>
                            <div v-for="x in withPlanned" :key="x.debtId">
                                <label :for="`planned-${x.debtId}`" class="d-flex justify-space-between text-body-2 mb-1">
                                    <span class="font-weight-bold text-high-emphasis">{{ x.name }}, each month</span>
                                    <span class="font-mono text-high-emphasis">{{ target(planned[x.debtId] ?? 0) }}</span>
                                </label>
                                <v-slider :id="`planned-${x.debtId}`" v-model="planned[x.debtId]" :min="0" :max="Math.max(2000, Math.ceil(x.balance / 4 / 25) * 25)" :step="5" color="primary" hide-details :aria-label="`${x.name} each month`" />
                                <p class="text-caption text-subtle mb-0">{{ x.startMonth ? `From ${monthLabel(x.startMonth.slice(0, 7))}` : 'From now' }}{{ x.payoffBy ? `, to be paid off by ${shortDate(x.payoffBy)}, ${x.payoffBy.slice(0, 4)}` : '' }}.</p>
                            </div>
                        </div>
                        <v-btn-toggle v-if="hasRanges" v-model="highEnd" density="compact" variant="outlined" divided mandatory class="align-self-start">
                            <v-btn :value="false" size="small" class="text-none">Low end of ranges</v-btn>
                            <v-btn :value="true" size="small" class="text-none">High end</v-btn>
                        </v-btn-toggle>

                        <dl v-if="sim" class="stats">
                            <div><dt>Debt-free</dt><dd>{{ debtFree(sim.payoff.summary) }}</dd></div>
                            <div><dt>Interest to go</dt><dd>{{ sim.payoff.summary.neverPaysOff ? '—' : money(sim.payoff.summary.totalInterest) }}</dd></div>
                            <div v-for="x in sim.debts.filter(z => z.balance > 0).slice(0, 4)" :key="x.debtId"><dt>{{ x.name }}</dt><dd>{{ x.paidOffMonth ? monthLabel(x.paidOffMonth.slice(0, 7)) : 'Never' }}</dd></div>
                        </dl>
                        <v-alert v-for="m in sim?.payoff.missed ?? []" :key="m.debtId" type="error" variant="tonal" density="compact" class="text-body-2">
                            {{ nameOf(m.debtId) }} would still owe {{ money(m.stillOwed) }} after its pay-off-by date. Use “Work out the payment” below.
                        </v-alert>
                        <DebtBalanceChart v-if="sim && chartDebts.length && sim.payoff.schedule.length" :debts="chartDebts" :schedule="sim.payoff.schedule" />
                        <p v-else-if="!activeDebts.length" class="text-body-2 text-subtle mb-0">Nothing to pay off.</p>
                    </div>
                </section>

                <!-- Each debt's own settings -->
                <section class="card">
                    <header class="px-5 py-3 head">
                        <h2 class="text-subtitle-1 font-weight-bold text-high-emphasis mb-0">Each debt</h2>
                        <p class="text-caption text-subtle mb-0">A start month, a deadline, a payment of its own, and charges still landing on it. The Debt page edits the rest.</p>
                    </header>
                    <div class="scroll">
                        <table class="table text-body-2">
                            <thead class="font-mono text-caption text-subtle">
                                <tr>
                                    <th scope="col" class="pl-5">Debt</th><th scope="col" class="text-right">Balance</th><th scope="col">Payments start</th>
                                    <th scope="col">Pay off by</th><th scope="col" class="text-right">Its own payment</th><th scope="col" class="text-right">New charges / mo</th><th scope="col" class="pr-5"></th>
                                </tr>
                            </thead>
                            <tbody>
                                <tr v-for="x in activeDebts" :key="x.debtId">
                                    <td class="pl-5">
                                        <span class="d-block text-high-emphasis font-weight-medium">{{ x.name }}</span>
                                        <span class="d-block font-mono text-caption text-subtle">{{ x.apr.toFixed(2) }}%<template v-if="x.promoApr !== null"> · {{ x.promoApr }}% to {{ shortDate(x.promoEndsOn!) }}, {{ x.promoEndsOn!.slice(0, 4) }}</template></span>
                                    </td>
                                    <td class="text-right font-mono text-high-emphasis">{{ money(x.balance) }}</td>
                                    <template v-if="edit?.debtId === x.debtId">
                                        <td><v-text-field v-model="edit.startMonth" type="month" density="compact" variant="outlined" hide-details aria-label="Payments start" /></td>
                                        <td><v-text-field v-model="edit.payoffBy" type="date" density="compact" variant="outlined" hide-details aria-label="Pay off by" /></td>
                                        <td><v-text-field v-model.number="edit.plannedPayment" type="number" min="0" prefix="$" density="compact" variant="outlined" hide-details aria-label="Its own payment" /></td>
                                        <td><v-text-field v-model.number="edit.expectedMonthlyCharges" type="number" min="0" prefix="$" density="compact" variant="outlined" hide-details aria-label="New charges a month" /></td>
                                        <td class="pr-5 text-right nowrap">
                                            <v-btn size="small" color="primary" variant="flat" class="text-none" :loading="saving === 'settings'" @click="saveSettings">Save</v-btn>
                                            <v-btn size="small" variant="text" class="text-none" @click="edit = null">Cancel</v-btn>
                                        </td>
                                    </template>
                                    <template v-else>
                                        <td class="font-mono">{{ x.startMonth ? monthLabel(x.startMonth.slice(0, 7)) : 'Now' }}</td>
                                        <td class="font-mono">{{ x.payoffBy ? `${shortDate(x.payoffBy)}, ${x.payoffBy.slice(0, 4)}` : '—' }}</td>
                                        <td class="text-right font-mono text-high-emphasis">{{ x.plannedPayment ? target(x.plannedPayment) : 'Shares the plan' }}</td>
                                        <td class="text-right font-mono">{{ x.expectedMonthlyCharges ? target(x.expectedMonthlyCharges) : '—' }}</td>
                                        <td class="pr-5 text-right nowrap">
                                            <v-btn v-if="x.payoffBy" size="small" variant="tonal" color="primary" class="text-none" :loading="solving === x.debtId" @click="solve(x)">Work out the payment</v-btn>
                                            <v-btn size="small" variant="text" class="text-none" @click="startEdit(x)">Edit</v-btn>
                                        </td>
                                    </template>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                    <div v-if="solved" class="solved d-flex flex-wrap align-center ga-3 px-5 py-4">
                        <span class="text-body-2 text-high-emphasis flex-grow-1">
                            <strong>{{ target(solved.payment) }} a month</strong> pays off {{ solved.name }} on time: {{ solved.payments }} payments, {{ monthLabel(solved.first) }} to {{ monthLabel(solved.last) }}.
                            <template v-if="solved.early"> {{ target(solved.early.payment) }} finishes a month early.</template>
                        </span>
                        <v-btn size="small" color="primary" variant="flat" class="text-none" :loading="saving === 'settings'" @click="useSolved(solved.payment)">Use {{ target(solved.payment) }}</v-btn>
                        <v-btn v-if="solved.early" size="small" variant="outlined" class="text-none" :loading="saving === 'settings'" @click="useSolved(solved.early.payment)">Use {{ target(solved.early.payment) }}</v-btn>
                        <v-btn size="small" variant="text" class="text-none" @click="solved = null">Close</v-btn>
                    </div>
                    <p v-if="formError" class="text-caption text-error px-5 pb-3 mb-0" role="alert">{{ formError }}</p>
                </section>

                <!-- Dated one-off payments -->
                <section class="card">
                    <header class="px-5 py-3 head">
                        <h2 class="text-subtitle-1 font-weight-bold text-high-emphasis mb-0">Payments on specific days</h2>
                        <p class="text-caption text-subtle mb-0">On top of the monthly amounts. Each counts in its month’s budget, a range at its low end.</p>
                    </header>
                    <ul v-if="d.payments?.length" class="plain">
                        <li v-for="p in d.payments" :key="p.debtPlanPaymentId" class="d-flex flex-wrap align-center ga-3 px-5 py-3">
                            <span class="font-mono text-body-2 date">{{ dayDate(p.date) }}</span>
                            <span class="flex-grow-1 text-body-2 text-high-emphasis">{{ nameOf(p.debtId) }}<span v-if="p.note" class="text-subtle"> · {{ p.note }}</span></span>
                            <span class="font-mono text-body-2 text-high-emphasis">{{ amountText(p.amount, p.amountHigh) }}</span>
                            <v-btn icon="mdi-delete-outline" size="small" variant="text" :aria-label="`Remove the ${dayDate(p.date)} payment`" @click="removePayment(p.debtPlanPaymentId)" />
                        </li>
                    </ul>
                    <form class="add d-flex flex-wrap align-center ga-2 px-5 py-4" @submit.prevent="addPayment">
                        <v-select v-model="newPayment.debtId" :items="activeDebts" item-title="name" item-value="debtId" label="Debt" density="compact" variant="outlined" hide-details class="f-debt" />
                        <v-text-field v-model="newPayment.date" type="date" :min="today" label="Date" density="compact" variant="outlined" hide-details class="f-date" />
                        <v-text-field v-model.number="newPayment.amount" type="number" min="0" prefix="$" label="Amount" density="compact" variant="outlined" hide-details class="f-amount" />
                        <v-text-field v-model.number="newPayment.amountHigh" type="number" min="0" prefix="$" label="Up to (optional)" density="compact" variant="outlined" hide-details class="f-amount" />
                        <v-btn type="submit" variant="outlined" class="text-none" prepend-icon="mdi-plus" :loading="saving === 'payment'" :disabled="!newPayment.debtId || !newPayment.date || !newPayment.amount">Add payment</v-btn>
                    </form>
                </section>
            </template>
        </div>
    </v-container>
</template>

<script lang="ts" setup>
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useDebtStore } from '@/store/debt'
import { usePlannerStore } from '@/store/planner'
import debtService, { type Debt, type PayoffSummary, type SimulateResult } from '@/services/debt.service'
import { localToday } from '@/services/budget.service'
import { dayDate, money, monthLabel, shortDate, target } from '@/composables/budgetFormat'

const debt = useDebtStore()
const planner = usePlannerStore()
const breadcrumbs = [
    { title: 'HOME', disabled: false, to: '/' },
    { title: 'PLAN', disabled: false, to: '/plan' },
    { title: 'PAYOFF PLANNER', disabled: true },
]
const examples = [
    'I can pay $2,500–3,000 on Thursday, $1,000 the next payday and $3,000 after that',
    'Pay off my balance transfer before the 0% ends, starting in January',
    'Compare avalanche and snowball at $1,200 a month',
]
const today = localToday()

onMounted(() => {
    debt.extra = 0
    debt.fetch()
})
// A draft applied on this page changes the plan shown under it
watch(() => planner.draft?.status, status => { if (status === 'confirmed' || status === 'undone') debt.fetch() })

const d = computed(() => debt.data)
const activeDebts = computed(() => (d.value?.debts ?? []).filter(x => x.isActive && x.balance > 0))
const withPlanned = computed(() => activeDebts.value.filter(x => x.plannedPayment != null))
const nameOf = (id: number) => d.value?.debts.find(x => x.debtId === id)?.name ?? sim.value?.debts.find(x => x.debtId === id)?.name ?? 'A debt'
const strategyWords = computed(() => ({ Avalanche: 'highest-rate-first', Snowball: 'smallest-balance-first', Custom: 'your' })[d.value?.plan?.strategy ?? 'Avalanche'])

function debtFree (s: PayoffSummary) {
    if (s.neverPaysOff) return 'Never at this pace'
    return s.debtFreeMonth ? monthLabel(s.debtFreeMonth.slice(0, 7)) : 'Debt-free'
}

const amountText = (amount: number, high: number | null) => high && high > amount ? `${target(amount)}–${target(high).slice(1)}` : target(amount)

// ---- the what-if ----

const shared = ref(0)
const planned = reactive<Record<number, number>>({})
const highEnd = ref(false)
const sim = ref<SimulateResult | null>(null)
const hasRanges = computed(() => (d.value?.payments ?? []).some(p => p.amountHigh != null))
const sliderMax = computed(() => Math.max(2000, Math.ceil(((d.value?.totalMinimums ?? 0) * 4) / 100) * 100))

function resetWhatIf () {
    const data = d.value
    if (!data) return
    shared.value = data.plan?.monthlyAmount ?? Math.ceil(data.totalMinimums)
    for (const x of withPlanned.value) planned[x.debtId] = x.plannedPayment ?? 0
}
watch(d, resetWhatIf, { immediate: true })

const whatIfChanged = computed(() => {
    const data = d.value
    if (!data) return false
    if ((data.plan?.monthlyAmount ?? -1) !== shared.value) return true
    return withPlanned.value.some(x => (planned[x.debtId] ?? 0) !== (x.plannedPayment ?? 0))
})

let timer: ReturnType<typeof setTimeout> | undefined
let seq = 0
async function simulate () {
    if (!d.value) return
    const mine = ++seq
    const response = await debtService.simulate({
        monthlyAmount: shared.value,
        debts: withPlanned.value.map(x => ({ debtId: x.debtId, plannedPayment: planned[x.debtId] ?? 0 })),
        useHighEnd: highEnd.value,
    })
    if (mine === seq && response.success && response.data?.payoff) sim.value = response.data
}
watch([shared, highEnd, () => ({ ...planned }), d], () => {
    clearTimeout(timer)
    timer = setTimeout(simulate, 250)
}, { immediate: true, deep: true })

const chartDebts = computed(() => (sim.value?.debts ?? []).filter(x => x.balance > 0).map(x => ({ debtId: x.debtId, name: x.name, balance: x.balance }) as Debt))

const saving = ref<string | null>(null)
const formError = ref<string | null>(null)
const message = (text: string | undefined, fallback: string) => text?.replace(/^[A-Za-z_.]+: /, '') || fallback

async function saveWhatIf () {
    const data = d.value
    if (!data) return
    saving.value = 'plan'
    formError.value = null
    for (const x of withPlanned.value) {
        if ((planned[x.debtId] ?? 0) === (x.plannedPayment ?? 0)) continue
        const r = await debtService.savePayoffSettings({ debtId: x.debtId, startMonth: x.startMonth, payoffBy: x.payoffBy, plannedPayment: planned[x.debtId] || null, expectedMonthlyCharges: x.expectedMonthlyCharges })
        if (!r.success) formError.value = message(r.errorMessage, 'That couldn’t be saved.')
    }
    if (!formError.value && (data.plan?.monthlyAmount ?? -1) !== shared.value) {
        formError.value = await debt.savePlan(shared.value, data.plan?.strategy ?? 'Avalanche', data.plan?.strategy === 'Custom' ? data.plan.customOrder : null)
    } else {
        await debt.fetch()
    }
    saving.value = null
    if (!formError.value) planner.snack = 'Plan saved. A new baseline starts today.'
}

// ---- each debt's settings ----

type SettingsEdit = { debtId: number, startMonth: string, payoffBy: string, plannedPayment: number | null, expectedMonthlyCharges: number | null }
const edit = ref<SettingsEdit | null>(null)

function startEdit (x: Debt) {
    formError.value = null
    edit.value = {
        debtId: x.debtId,
        startMonth: x.startMonth?.slice(0, 7) ?? '',
        payoffBy: x.payoffBy ?? '',
        plannedPayment: x.plannedPayment,
        expectedMonthlyCharges: x.expectedMonthlyCharges,
    }
}

async function saveSettings () {
    const e = edit.value
    if (!e) return
    saving.value = 'settings'
    const r = await debtService.savePayoffSettings({
        debtId: e.debtId,
        startMonth: e.startMonth ? `${e.startMonth}-01` : null,
        payoffBy: e.payoffBy || null,
        plannedPayment: e.plannedPayment || null,
        expectedMonthlyCharges: e.expectedMonthlyCharges || null,
    })
    saving.value = null
    if (!r.success) { formError.value = message(r.errorMessage, 'Those settings couldn’t be saved.'); return }
    edit.value = null
    await debt.fetch()
}

// ---- the payment that meets a deadline ----

type Solved = { debtId: number, name: string, payment: number, payments: number, first: string, last: string, early: { payment: number } | null }
const solved = ref<Solved | null>(null)
const solving = ref<number | null>(null)

async function solve (x: Debt) {
    solving.value = x.debtId
    formError.value = null
    const [onTime, early] = await Promise.all([0, 1].map(buffer => debtService.simulate({ debts: [], solve: [{ debtId: x.debtId, bufferMonths: buffer }] })))
    solving.value = null
    const a = onTime.data?.solved?.[0]
    if (!onTime.success || !a) { formError.value = 'There’s no month left to pay in before that deadline.'; return }
    const b = early.data?.solved?.[0]
    solved.value = { debtId: x.debtId, name: x.name, payment: a.payment, payments: a.payments, first: a.first.slice(0, 7), last: a.last.slice(0, 7), early: b && b.payment !== a.payment ? { payment: b.payment } : null }
}

async function useSolved (payment: number) {
    const s = solved.value
    const x = activeDebts.value.find(z => z.debtId === s?.debtId)
    if (!s || !x) return
    saving.value = 'settings'
    const r = await debtService.savePayoffSettings({ debtId: x.debtId, startMonth: x.startMonth, payoffBy: x.payoffBy, plannedPayment: payment, expectedMonthlyCharges: x.expectedMonthlyCharges })
    saving.value = null
    if (!r.success) { formError.value = message(r.errorMessage, 'That couldn’t be saved.'); return }
    solved.value = null
    planner.snack = `${x.name} is now ${target(payment)} a month.`
    await debt.fetch()
}

// ---- dated payments ----

const newPayment = reactive<{ debtId: number | null, date: string, amount: number | null, amountHigh: number | null }>({ debtId: null, date: '', amount: null, amountHigh: null })

async function addPayment () {
    if (!newPayment.debtId || !newPayment.date || !newPayment.amount) return
    saving.value = 'payment'
    formError.value = null
    const r = await debtService.savePayment({ debtId: newPayment.debtId, date: newPayment.date, amount: newPayment.amount, amountHigh: newPayment.amountHigh || null })
    saving.value = null
    if (!r.success) { formError.value = message(r.errorMessage, 'That payment couldn’t be added.'); return }
    Object.assign(newPayment, { date: '', amount: null, amountHigh: null })
    await debt.fetch()
}

async function removePayment (id: number) {
    await debtService.removePayment(id)
    await debt.fetch()
}
</script>

<style scoped>
.body {
    max-width: 1280px;
}

.card {
    border-radius: 12px;
    border: 1px solid rgb(var(--v-theme-border));
    background: rgb(var(--v-theme-surface));
}

.head {
    border-bottom: 1px solid rgb(var(--v-theme-border));
}

.controls {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
    gap: 20px 32px;
}

.stats {
    display: flex;
    flex-wrap: wrap;
    gap: 8px 32px;
    margin: 0;
}

.stats dt {
    font-family: var(--font-mono, monospace);
    font-size: 11px;
    letter-spacing: 0.05em;
    text-transform: uppercase;
    color: rgb(var(--v-theme-subtle));
}

.stats dd {
    margin: 0;
    font-family: var(--font-mono, monospace);
    font-weight: 700;
    color: rgb(var(--v-theme-on-surface));
}

.scroll {
    overflow-x: auto;
}

.table {
    width: 100%;
    min-width: 860px;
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

.nowrap {
    white-space: nowrap;
}

.solved {
    border-top: 1px solid rgb(var(--v-theme-border));
    background: rgba(var(--v-theme-primary), 0.06);
}

.plain {
    list-style: none;
    margin: 0;
    padding: 0;
}

.plain li + li,
.add {
    border-top: 1px solid rgb(var(--v-theme-border));
}

.date {
    min-width: 110px;
}

.f-debt {
    flex: 1 1 200px;
}

.f-date {
    flex: 0 1 170px;
}

.f-amount {
    flex: 0 1 150px;
}

.hero-title {
    font-size: clamp(1.6rem, 1.5vw + 1rem, 2.2rem);
    line-height: 1.1;
}

.hero-label {
    opacity: 0.72;
}

.hero-link {
    color: inherit;
}

.hero-stats {
    gap: 16px 40px;
}

.hero-stats dd {
    margin: 0;
}
</style>
