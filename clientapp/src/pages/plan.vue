<!-- Build a plan (docs/paycheck-plan.md §2–4): step 1, the payoff plan paycheck by paycheck; step 2, what each
     paycheck leaves to spend after debt and bills; then Plan complete saves it all at once. Everything shown is the
     server's preview of the plan being edited: nothing is added up here, and nothing is saved until Plan complete. -->
<route lang="yaml">
meta:
  layout: money
</route>

<template>
    <PageHero eyebrow="money / plan" tone="plum" art="arcs" compact>
        <h1 class="hero-title font-weight-bold mb-2">Build your plan</h1>
        <p class="text-body-2 hero-label mb-0">
            Two steps. First, what goes to each debt on each payday. Then, what each paycheck leaves you to spend.
            Type a change in plain words or change a number; nothing is saved until you finish.
        </p>
    </PageHero>

    <!-- Where you are, and what each step has settled so far -->
    <nav class="stepbar" aria-label="Steps">
        <v-container class="d-flex flex-wrap align-center ga-2 py-2 body">
            <a href="#step-1" class="step" @click.prevent="go('step-1')"><span class="num">1</span>Payoff plan<span v-if="stepOneSays" class="val font-mono">{{ stepOneSays }}</span></a>
            <v-icon size="16" class="text-subtle" aria-hidden="true">mdi-chevron-right</v-icon>
            <a href="#step-2" class="step" @click.prevent="go('step-2')"><span class="num">2</span>Budget plan<span v-if="preview?.steady" class="val font-mono">{{ target(preview.steady.left) }}/paycheck</span></a>
            <v-icon size="16" class="text-subtle" aria-hidden="true">mdi-chevron-right</v-icon>
            <span class="step step--done"><v-icon size="16">mdi-check</v-icon>Plan complete</span>
            <v-spacer />
            <span v-if="previewing" class="text-caption text-subtle d-flex align-center ga-1"><v-progress-circular size="12" width="2" indeterminate />Working it out</span>
            <span v-else-if="dirty" class="text-caption text-warning font-mono">Not saved yet</span>
        </v-container>
    </nav>

    <v-container class="body py-6">
        <v-alert v-if="error" type="warning" variant="tonal" density="compact" class="mb-4">{{ error }}</v-alert>
        <v-skeleton-loader v-if="loading && !work" type="card, table, card" />

        <div v-else-if="work && preview" class="d-flex flex-column ga-10">
            <!-- The paycheck everything is laid out on -->
            <section class="card pa-5 d-flex flex-column ga-3" aria-labelledby="pay-title">
                <div class="d-flex flex-wrap align-center justify-space-between ga-2">
                    <h2 id="pay-title" class="text-subtitle-1 font-weight-bold text-high-emphasis mb-0">Your paycheck</h2>
                    <span v-if="plan?.payIsGuess" class="text-caption text-warning">Found from your deposits. Check it’s right.</span>
                </div>
                <p v-if="!payReady" class="text-body-2 text-muted mb-0">Enter your paycheck. The plan is laid out on your paydays, so step 1 needs them to show a row for each one.</p>
                <div v-if="work.pay" class="pay d-flex flex-wrap ga-3">
                    <v-text-field v-model="work.pay.name" label="Paid by" density="compact" variant="outlined" hide-details class="f-name" />
                    <v-select v-model="work.pay.frequency" :items="frequencies" label="How often" density="compact" variant="outlined" hide-details class="f-freq" />
                    <v-text-field v-model="work.pay.nextPayday" type="date" label="A payday" density="compact" variant="outlined" hide-details class="f-date" />
                    <v-text-field v-model.number="work.pay.takeHome" type="number" min="0" step="50" prefix="$" label="Take-home each time" density="compact" variant="outlined" hide-details class="f-amount" />
                </div>
            </section>

            <!-- Step 1 -->
            <section id="step-1" class="d-flex flex-column ga-5" aria-labelledby="s1-title">
                <header>
                    <p class="eyebrow font-mono text-caption text-uppercase mb-1">Step 1 · Payoff plan</p>
                    <h2 id="s1-title" class="text-h5 font-weight-bold text-high-emphasis mb-2">Each payday: what goes to which debt</h2>
                    <p class="answer text-body-1 mb-0">{{ stepOneAnswer }}</p>
                </header>

                <PlanAsk page="plan-debt" placeholder="Change it in plain words: “make Dec 17 $2,000”" :examples="stepOneExamples" :merge="merge" ref="askOne" @applied="reloadKeepingEdits" />

                <v-alert v-if="neverPaid.length" type="error" variant="tonal" density="compact">
                    At these payments, {{ neverPaid.map(d => d.name).join(' and ') }} {{ neverPaid.length === 1 ? 'never gets' : 'never get' }} paid off:
                    what goes to {{ neverPaid.length === 1 ? 'it' : 'them' }} doesn’t cover the interest. Give {{ neverPaid.length === 1 ? 'it' : 'each one' }} a payment below.
                </v-alert>
                <v-alert v-for="w in warnings" :key="w" type="warning" variant="tonal" density="compact">{{ w }}</v-alert>

                <!-- Debts paid on paydays -->
                <div v-if="paydayDebts.length" class="card">
                    <header class="px-5 py-3 head d-flex flex-wrap align-center justify-space-between ga-2">
                        <h3 class="text-subtitle-1 font-weight-bold text-high-emphasis mb-0">What you’ll pay on each payday</h3>
                        <span class="text-caption text-subtle">Type an amount for any payday, like $2,500, then $1,000, then $2,500. Leave one empty to skip that day.</span>
                    </header>
                    <p v-if="!payoffRows.length" class="text-body-2 text-muted px-5 py-4 mb-0">Enter your paycheck above to get a row for each payday.</p>
                    <div v-else class="scroll">
                        <table class="table text-body-2">
                            <thead class="font-mono text-caption text-subtle">
                                <tr>
                                    <th scope="col" class="pl-5">Payday</th>
                                    <th v-for="d in paydayDebts" :key="d.debtId" scope="col">To {{ d.name }}</th>
                                    <th scope="col" class="text-right">New charges</th>
                                    <th scope="col" class="text-right">Owed after</th>
                                    <th scope="col" class="text-right pr-5">Left to spend</th>
                                </tr>
                            </thead>
                            <tbody>
                                <template v-for="r in payoffRows" :key="r.date">
                                    <tr>
                                        <td class="pl-5">
                                            <span class="font-mono text-high-emphasis">{{ dayDate(r.date) }}</span>
                                            <v-chip v-if="r.extra" size="x-small" variant="tonal" class="ml-2">extra paycheck</v-chip>
                                        </td>
                                        <td v-for="d in paydayDebts" :key="d.debtId">
                                            <v-text-field
                                                :model-value="paymentOn(d.debtId, r.date) || ''"
                                                type="number" min="0" step="50" prefix="$" density="compact" variant="outlined" hide-details class="pay-in"
                                                :aria-label="`Payment to ${d.name} on ${dayDate(r.date)}`"
                                                @change="(e: Event) => setPayment(d.debtId, r.date, Number((e.target as HTMLInputElement).value))"
                                            />
                                        </td>
                                        <td class="text-right font-mono">{{ chargesOn(r) ? `+${target(chargesOn(r))}` : '' }}</td>
                                        <td class="text-right font-mono">
                                            <template v-for="l in paydayLines(r)" :key="l.debtId">
                                                <span class="d-block" :class="{ 'text-success': l.owedAfter <= 0.5 }">{{ l.owedAfter <= 0.5 ? (l.owedAfter < -0.5 ? `Clear · ${target(-l.owedAfter)} credit` : 'Clear') : target(l.owedAfter) }}</span>
                                            </template>
                                        </td>
                                        <td class="text-right font-mono font-weight-bold pr-5" :class="{ 'text-error': r.left < 0 }">{{ target(r.left) }}</td>
                                    </tr>
                                    <tr v-if="rowNotes(r).length" class="notes"><td :colspan="paydayDebts.length + 4" class="pl-5 text-caption text-muted">{{ rowNotes(r).join(' · ') }}</td></tr>
                                </template>
                            </tbody>
                        </table>
                    </div>
                    <div class="px-5 py-3 foot d-flex flex-wrap align-center ga-4">
                        <v-btn size="small" variant="text" class="text-none" prepend-icon="mdi-plus" :disabled="!nextRow" @click="morePaydays++">Show the next payday</v-btn>
                        <div v-for="d in paydayDebts" :key="d.debtId" class="d-flex flex-wrap align-center ga-2">
                            <span class="text-body-2">New charges still going on {{ d.name }} each month</span>
                            <v-text-field
                                :model-value="settingsOf(d.debtId)?.expectedMonthlyCharges ?? ''"
                                type="number" min="0" step="50" prefix="$" density="compact" variant="outlined" hide-details class="pay-in"
                                :aria-label="`New charges on ${d.name} each month`"
                                @change="(e: Event) => setSetting(d.debtId, 'expectedMonthlyCharges', Number((e.target as HTMLInputElement).value) || null)"
                            />
                            <v-btn size="small" variant="text" class="text-none" @click="payMonthly(d.debtId)">Pay it monthly instead</v-btn>
                        </div>
                    </div>
                </div>

                <!-- Debts paid by the month -->
                <div v-for="d in monthlyDebts" :key="d.debtId" class="card pa-5 d-flex flex-column ga-4">
                    <div class="d-flex flex-wrap align-baseline justify-space-between ga-2">
                        <h3 class="text-subtitle-1 font-weight-bold text-high-emphasis mb-0">{{ d.name }}</h3>
                        <span class="font-mono text-body-2 text-muted">
                            {{ target(d.balance) }}<template v-if="d.promoApr != null && d.promoEndsOn"> at {{ d.promoApr }}% until {{ longDate(d.promoEndsOn) }}</template><template v-else> at {{ d.apr }}%</template>
                        </span>
                    </div>
                    <div class="d-flex flex-wrap ga-3">
                        <v-text-field
                            :model-value="settingsOf(d.debtId)?.plannedPayment ?? ''"
                            type="number" min="0" step="5" prefix="$" suffix="a month" label="Payment" density="compact" variant="outlined" hide-details class="f-amount"
                            @change="(e: Event) => setSetting(d.debtId, 'plannedPayment', Number((e.target as HTMLInputElement).value) || null)"
                        />
                        <v-text-field
                            :model-value="(settingsOf(d.debtId)?.startMonth ?? '').slice(0, 7)"
                            type="month" label="Starting" density="compact" variant="outlined" hide-details class="f-date"
                            @change="(e: Event) => setSetting(d.debtId, 'startMonth', (e.target as HTMLInputElement).value ? `${(e.target as HTMLInputElement).value}-01` : null)"
                        />
                        <v-text-field
                            :model-value="settingsOf(d.debtId)?.payoffBy ?? ''"
                            type="date" label="Paid off by" density="compact" variant="outlined" hide-details class="f-date"
                            @change="(e: Event) => setSetting(d.debtId, 'payoffBy', (e.target as HTMLInputElement).value || null)"
                        />
                    </div>
                    <p class="verdict text-body-2 mb-0 d-flex flex-wrap align-center ga-2" :class="d.stillOwedAtDeadline ? 'text-error' : 'text-high-emphasis'">
                        <v-icon size="18" :color="d.stillOwedAtDeadline ? 'error' : 'success'">{{ d.stillOwedAtDeadline ? 'mdi-alert-outline' : 'mdi-check' }}</v-icon>
                        <span v-if="d.stillOwedAtDeadline">{{ target(d.stillOwedAtDeadline) }} would still be owed after {{ longDate(d.payoffBy!) }}.</span>
                        <span v-else-if="d.paidOffMonth">Paid off in {{ monthLabel(d.paidOffMonth.slice(0, 7)) }}<template v-if="d.payoffBy">, before {{ longDate(d.payoffBy) }}</template>.</span>
                        <span v-else>Not paid off at this payment.</span>
                        <template v-if="d.leastOnTime != null">
                            <span class="text-muted">The least that finishes on time is {{ target(d.leastOnTime) }} a month.</span>
                            <v-btn v-if="d.leastOnTime !== settingsOf(d.debtId)?.plannedPayment" size="small" variant="tonal" color="primary" class="text-none" @click="setSetting(d.debtId, 'plannedPayment', d.leastOnTime)">Use {{ target(d.leastOnTime) }}</v-btn>
                        </template>
                    </p>
                    <v-btn size="small" variant="text" class="text-none align-self-start" @click="payOnPaydays(d.debtId)">Pay it on paydays instead</v-btn>
                </div>

                <!-- Debts that share the plan's monthly amount -->
                <div v-if="sharedDebts.length" class="card pa-5 d-flex flex-wrap align-center ga-3">
                    <span class="text-body-2 flex-grow-1">
                        Plus each month, on top of any payday payments, for {{ sharedDebts.map(d => d.name).join(', ') }}, highest rate first.
                        Leave it at $0 to pay only on paydays.
                    </span>
                    <v-text-field v-model.number="work.monthlyAmount" type="number" min="0" step="25" prefix="$" suffix="a month" density="compact" variant="outlined" hide-details class="f-amount" />
                </div>

                <!-- A total is only meaningful for a plan that ends: one that never does runs out to the engine's 50-year limit -->
                <p v-if="!preview.neverPaysOff && preview.totalInterest > 0" class="text-body-2 text-muted mb-0">Interest along the way: <strong class="font-mono">{{ money(preview.totalInterest) }}</strong>.</p>
            </section>

            <!-- Step 2 -->
            <section id="step-2" class="d-flex flex-column ga-5" aria-labelledby="s2-title">
                <header>
                    <p class="eyebrow font-mono text-caption text-uppercase mb-1">Step 2 · Budget plan</p>
                    <h2 id="s2-title" class="text-h5 font-weight-bold text-high-emphasis mb-2">Each paycheck: what goes to debt, what’s left to spend</h2>
                    <p class="answer text-body-1 mb-0">{{ stepTwoAnswer }}</p>
                </header>

                <PlanAsk page="plan-budget" placeholder="Change your bills in plain words: “add $60 for the gym”" :examples="stepTwoExamples" :merge="merge" @applied="reloadKeepingEdits" />

                <p v-if="!preview.rows.length" class="text-body-2 text-subtle">Add your paycheck above to see this paycheck by paycheck.</p>
                <PaycheckTimeline v-else :rows="preview.rows" :milestones="preview.milestones" />
                <p class="text-caption text-subtle mb-0">
                    Each of a month’s two regular paychecks covers half that month’s bills and half its monthly debt payments. A third paycheck in a
                    month is extra: none of it is spoken for. Payments on a set payday stay on that payday. While a card you’re paying off still takes
                    charges, those charges come out of its payment, not your bills.
                </p>

                <!-- The bills -->
                <details class="card" :open="!work.bills?.length">
                    <summary class="px-5 py-3 d-flex flex-wrap align-center justify-space-between ga-2">
                        <span class="text-subtitle-1 font-weight-bold text-high-emphasis">Your bills</span>
                        <span class="font-mono text-body-2">{{ target(preview.monthlyBills) }} a month</span>
                    </summary>
                    <div class="px-5 pb-4 d-flex flex-column ga-3">
                        <p class="text-body-2 text-muted mb-0">What you pay every month. These become the bill targets on your Budget.</p>
                        <div v-for="b in work.bills ?? []" :key="b.categoryId" class="d-flex align-center ga-3">
                            <span class="text-body-2 flex-grow-1">{{ b.name }}</span>
                            <v-text-field v-model.number="b.amount" type="number" min="0" step="10" prefix="$" density="compact" variant="outlined" hide-details class="f-amount" :aria-label="`${b.name} each month`" />
                            <v-btn icon="mdi-close" size="small" variant="text" :aria-label="`Take ${b.name} off the list`" @click="removeBill(b.categoryId)" />
                        </div>
                        <div v-if="suggestions.length" class="d-flex flex-column ga-2">
                            <span class="text-caption text-subtle">Found in your recurring charges</span>
                            <div class="d-flex flex-wrap ga-2">
                                <v-chip v-for="s in suggestions" :key="s.categoryId" size="small" variant="outlined" class="text-none" prepend-icon="mdi-plus" :title="s.detail" @click="addBill(s.categoryId, s.name, s.amount)">
                                    {{ s.name }} {{ target(s.amount) }}
                                </v-chip>
                            </div>
                        </div>
                        <div class="d-flex flex-wrap align-center ga-3">
                            <v-select v-model="newBill.categoryId" :items="billCategories" item-title="name" item-value="categoryId" label="Add a bill" density="compact" variant="outlined" hide-details class="f-name" />
                            <v-text-field v-model.number="newBill.amount" type="number" min="0" step="10" prefix="$" label="Each month" density="compact" variant="outlined" hide-details class="f-amount" />
                            <v-btn variant="outlined" class="text-none" :disabled="!newBill.categoryId || !newBill.amount" @click="addNewBill">Add</v-btn>
                        </div>
                    </div>
                </details>
            </section>

            <!-- Plan complete -->
            <section class="done pa-6 d-flex flex-column ga-3" aria-labelledby="done-title">
                <h2 id="done-title" class="text-h6 font-weight-bold mb-0">Plan complete?</h2>
                <p class="text-body-2 mb-0">
                    This saves the payday payments, each debt’s monthly payment, your paycheck and your bills, all at once. You can undo it for
                    24 hours from the Payoff plan page.
                </p>
                <v-alert v-if="saveError" type="error" variant="tonal" density="compact">{{ saveError }}</v-alert>
                <div class="d-flex flex-wrap ga-2">
                    <v-btn color="primary" variant="flat" class="text-none" size="large" :loading="saving" :disabled="previewing || !canSave" @click="save">Plan complete · open my budget</v-btn>
                    <v-btn v-if="dirty" variant="text" class="text-none" size="large" :disabled="saving" @click="reset">Start over from what’s saved</v-btn>
                </div>
                <p v-if="!canSave" class="text-caption mb-0">You can look at plans, but changing them needs edit access to the budget.</p>
            </section>
        </div>
    </v-container>
</template>

<script lang="ts" setup>
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import paycheckPlanService, { type PaycheckPlan, type PaycheckPlanInput, type PaycheckPreview, type PaycheckRow } from '@/services/paycheckPlan.service'
import type { PayoffSettings } from '@/services/debt.service'
import type { AssistantDraft } from '@/services/planner.service'
import { localToday } from '@/services/budget.service'
import { dayDate, money, monthLabel, shortDate, target } from '@/composables/budgetFormat'
import { mergeDraft } from '@/composables/planMerge'
import { useAuthStore } from '@/store/auth'

const route = useRoute()
const router = useRouter()
const auth = useAuthStore()

const plan = ref<PaycheckPlan | null>(null)
const work = ref<PaycheckPlanInput | null>(null)
const preview = ref<PaycheckPreview | null>(null)
const loading = ref(false)
const previewing = ref(false)
const saving = ref(false)
const error = ref<string | null>(null)
const saveError = ref<string | null>(null)
const morePaydays = ref(0)
const askOne = ref<{ send: (text: string) => void } | null>(null)
const newBill = ref<{ categoryId: number | null, amount: number | null }>({ categoryId: null, amount: null })

const frequencies = [
    { title: 'Every week', value: 'Weekly' },
    { title: 'Every other week', value: 'Biweekly' },
    { title: 'Twice a month (15th and last day)', value: 'Semimonthly' },
    { title: 'Once a month', value: 'Monthly' },
]
const stepOneExamples = ['Make the Dec 17 payment $2,000', 'Pay the balance transfer off by its deadline', 'What’s the least I can pay each month?']
const stepTwoExamples = ['Add $60 a month for the gym', 'Set the mortgage at $1,850']

const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v))
const today = localToday()
const thisMonth = today.slice(0, 7)

// Viewers without edit access can look; the server checks again on save
const canSave = computed(() => auth.signedIn)
const dirty = computed(() => !!plan.value && !!work.value && JSON.stringify(work.value) !== JSON.stringify(plan.value.saved))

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
    // No paycheck found: an empty one to fill in, so the form is there from the start
    plan.value.saved.pay ??= { incomeStreamId: null, name: 'Paycheck', frequency: 'Biweekly', nextPayday: '', takeHome: 0 }
    work.value = clone(plan.value.saved)
    preview.value = plan.value.preview
}

/** A paycheck the server can lay paydays on: a date and an amount */
const payReady = computed(() => !!work.value?.pay && !!work.value.pay.nextPayday && work.value.pay.takeHome > 0)

/** What goes to the server: a paycheck still being filled in isn't sent */
const sendable = () => work.value && ({ ...work.value, pay: payReady.value ? work.value.pay : null })

onMounted(async () => {
    await load()
    // "Plan this" from the assistant drawer brings its question here
    const q = typeof route.query.q === 'string' ? route.query.q : ''
    if (q && work.value) {
        await nextTick()
        askOne.value?.send(q)
        router.replace({ query: {} })
    }
})

// Every edit is worked out again on the server; only the latest answer is shown
let seq = 0
let timer: ReturnType<typeof setTimeout> | undefined
watch(work, () => {
    if (!work.value || !plan.value) return
    clearTimeout(timer)
    timer = setTimeout(refresh, 350)
}, { deep: true })

async function refresh () {
    if (!work.value) return
    const mine = ++seq
    previewing.value = true
    const response = await paycheckPlanService.preview(sendable()!)
    if (mine !== seq) return
    previewing.value = false
    if (!response.success || !response.data?.rows) {
        error.value = response.statusCode === 400 ? (response.errorMessage || 'Something in the plan isn’t right yet.') : 'That couldn’t be worked out. Try again in a moment.'
        return
    }
    error.value = null
    preview.value = response.data as PaycheckPreview
}

// ---- step 1 ----

const settingsOf = (debtId: number) => work.value?.debts?.find(s => s.debtId === debtId)

function setSetting<K extends keyof PayoffSettings> (debtId: number, key: K, value: PayoffSettings[K]) {
    const s = settingsOf(debtId)
    if (s) s[key] = value
}

const hasPayments = (debtId: number) => (work.value?.payments ?? []).some(p => p.debtId === debtId)

/** Every debt without a monthly payment of its own gets an amount per payday, as in the mockup */
const paydayDebts = computed(() => (preview.value?.debts ?? []).filter(d => settingsOf(d.debtId)?.plannedPayment == null))
const monthlyDebts = computed(() => (preview.value?.debts ?? []).filter(d => settingsOf(d.debtId)?.plannedPayment != null))
/** The plan's shared monthly amount, shown while a debt has no payday payments or the amount isn't $0 */
const sharedDebts = computed(() => paydayDebts.value.some(d => !hasPayments(d.debtId)) || (work.value?.monthlyAmount ?? 0) > 0 ? paydayDebts.value : [])

/** The paydays step 1 shows: the next six to start, else through the last payday payment and until those debts are clear */
const payoffRows = computed(() => {
    const rows = preview.value?.rows ?? []
    if (!paydayDebts.value.length) return []
    const lastPayment = (work.value?.payments ?? []).map(p => p.date).sort().at(-1) ?? ''
    if (!lastPayment) return rows.slice(0, 6 + morePaydays.value)
    const cleared = paydayDebts.value.map(d => d.clearedOn)
    const clearBy = cleared.every(c => c) ? cleared.sort().at(-1)! : ''
    const end = [lastPayment, clearBy].sort().at(-1) ?? ''
    let n = rows.filter(r => r.date <= end).length
    if (!clearBy) n += 2
    return rows.slice(0, Math.max(1, n + morePaydays.value))
})
const nextRow = computed(() => (preview.value?.rows ?? [])[payoffRows.value.length] ?? null)

const paymentOn = (debtId: number, date: string) =>
    (work.value?.payments ?? []).filter(p => p.debtId === debtId && p.date === date).reduce((s, p) => s + p.amount, 0)

function setPayment (debtId: number, date: string, amount: number) {
    const list = work.value?.payments
    if (!list) return
    const i = list.findIndex(p => p.debtId === debtId && p.date === date)
    if (!amount || amount <= 0) {
        if (i >= 0) list.splice(i, 1)
        return
    }
    if (i >= 0) list[i].amount = amount
    else list.push({ debtPlanPaymentId: 0, debtId, date, amount, amountHigh: null, note: 'payday' })
}

const paydayIds = computed(() => new Set(paydayDebts.value.map(d => d.debtId)))
const paydayLines = (r: PaycheckRow) => r.lines.filter(l => paydayIds.value.has(l.debtId))
const chargesOn = (r: PaycheckRow) => paydayLines(r).reduce((s, l) => s + l.charges, 0)
const rowNotes = (r: PaycheckRow) => r.notes.filter(n => !n.startsWith('Extra paycheck'))

function payMonthly (debtId: number) {
    const d = preview.value?.debts.find(x => x.debtId === debtId)
    setSetting(debtId, 'plannedPayment', d?.leastOnTime ?? Math.max(d?.minimumPayment ?? 0, 25))
    if (work.value?.payments) work.value.payments = work.value.payments.filter(p => p.debtId !== debtId)
}

function payOnPaydays (debtId: number) {
    setSetting(debtId, 'plannedPayment', null)
    const first = preview.value?.rows.find(r => !r.extra)
    const d = preview.value?.debts.find(x => x.debtId === debtId)
    if (first && d && work.value?.payments) setPayment(debtId, first.date, Math.max(d.minimumPayment, 25))
}


// The "never get paid off" warning is said above, naming the debts
const warnings = computed(() => preview.value?.warnings.filter(w => !w.startsWith('Add your paycheck') && !w.includes('never get paid off')) ?? [])
const neverPaid = computed(() => preview.value?.neverPaysOff ? preview.value.debts.filter(d => d.balance > 0 && !d.paidOffMonth && !d.clearedOn) : [])

function longDate (iso: string) {
    return `${shortDate(iso)}, ${iso.slice(0, 4)}`
}

const stepOneAnswer = computed(() => {
    const p = preview.value
    if (!p) return ''
    if (!p.debts.length) return 'No debts to pay off. Step 2 is all about your paycheck.'
    const parts: string[] = []
    for (const d of paydayDebts.value) {
        parts.push(d.clearedOn ? `${d.name} is clear on ${dayDate(d.clearedOn)}.` : `${d.name} isn’t clear yet at these payments.`)
    }
    for (const d of monthlyDebts.value) {
        const amount = settingsOf(d.debtId)?.plannedPayment ?? 0
        const from = settingsOf(d.debtId)?.startMonth
        parts.push(`${d.name}: ${target(amount)} a month${from ? ` from ${monthLabel(from.slice(0, 7))}` : ''}${d.paidOffMonth ? `, paid off in ${monthLabel(d.paidOffMonth.slice(0, 7))}` : ''}${d.stillOwedAtDeadline ? `, but ${target(d.stillOwedAtDeadline)} would still be owed at its deadline` : ''}.`)
    }
    if (p.lastPayment) parts.push(`Debt-free after ${longDate(p.lastPayment)}.`)
    else if (p.neverPaysOff) parts.push('At these payments the debts don’t get paid off.')
    return parts.join(' ')
})

const stepOneSays = computed(() => preview.value?.lastPayment ? `debt-free ${monthLabel(preview.value.lastPayment.slice(0, 7))}` : '')

// ---- step 2 ----

const stepTwoAnswer = computed(() => {
    const p = preview.value
    if (!p || !p.rows.length) return 'Add your paycheck to see what each one leaves you.'
    const s = p.steady ?? p.free
    if (!s) return ''
    const from = monthLabel(s.date.slice(0, 7))
    let text = `From ${from}, each paycheck: ${target(s.toDebt)} to debt, ${target(s.bills)} to bills, and ${target(s.left)} left to spend. A third paycheck in a month is all yours.`
    if (p.free && p.lastPayment) text += ` After ${longDate(p.lastPayment)}, nothing goes to debt and each paycheck leaves ${target(p.free.left)}.`
    return text
})

const suggestions = computed(() => (plan.value?.suggestions ?? []).filter(s => !(work.value?.bills ?? []).some(b => b.categoryId === s.categoryId)))
const billCategories = computed(() => (plan.value?.categories ?? []).filter(c => !(work.value?.bills ?? []).some(b => b.categoryId === c.categoryId)))

function addBill (categoryId: number, name: string, amount: number) {
    if (!work.value) return
    work.value.bills ??= []
    if (!work.value.bills.some(b => b.categoryId === categoryId)) work.value.bills.push({ categoryId, name, amount })
}

function addNewBill () {
    const c = plan.value?.categories.find(x => x.categoryId === newBill.value.categoryId)
    if (!c || !newBill.value.amount) return
    addBill(c.categoryId, c.name, newBill.value.amount)
    newBill.value = { categoryId: null, amount: null }
}

function removeBill (categoryId: number) {
    if (work.value?.bills) work.value.bills = work.value.bills.filter(b => b.categoryId !== categoryId)
}

// ---- plain words ----

function merge (draft: AssistantDraft) {
    if (!work.value || !plan.value) return ''
    const { changed } = mergeDraft(work.value, plan.value.saved, draft, thisMonth)
    return changed ? `Updated in your plan below (${changed} ${changed === 1 ? 'change' : 'changes'}). It isn’t saved until Plan complete.` : ''
}

/** Something was saved on its own (a new debt): pick it up without losing what's been edited here */
async function reloadKeepingEdits () {
    const before = work.value
    await load()
    if (!before || !work.value) return
    const known = new Set((before.debts ?? []).map(d => d.debtId))
    work.value = {
        ...before,
        debts: [...(before.debts ?? []), ...(work.value.debts ?? []).filter(d => !known.has(d.debtId))],
        payments: [...(before.payments ?? []), ...(work.value.payments ?? []).filter(p => !known.has(p.debtId))],
    }
}

// ---- saving ----

async function save () {
    if (!work.value) return
    if (!payReady.value) {
        saveError.value = 'Enter your paycheck first: a payday and your take-home amount.'
        return
    }
    saving.value = true
    saveError.value = null
    const response = await paycheckPlanService.save(sendable()!)
    saving.value = false
    const outcome = response.data?.outcome
    if (!response.success || (outcome !== 'done' && outcome !== 'unchanged')) {
        saveError.value = response.statusCode === 400 || response.statusCode === 409
            ? (response.errorMessage || response.data?.message || 'Something in the plan isn’t right yet.')
            : response.statusCode === 403 ? 'Changing the plan needs edit access to the budget.' : (response.data?.message ?? 'Your plan couldn’t be saved. Nothing was changed.')
        return
    }
    router.push({ path: '/payoff', query: outcome === 'done' ? { saved: response.data.draft.id } : {} })
}

function reset () {
    if (plan.value) work.value = clone(plan.value.saved)
}

function go (id: string) {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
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
    max-width: 720px;
}

.stepbar {
    position: sticky;
    top: 64px;
    z-index: 3;
    background: rgb(var(--v-theme-background));
    border-top: 1px solid rgb(var(--v-theme-border));
    border-bottom: 2px solid rgb(var(--v-theme-rule));
}

.step {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    font-weight: 600;
    font-size: 0.9rem;
    color: inherit;
    text-decoration: none;
}

.step .num {
    display: inline-grid;
    place-items: center;
    width: 22px;
    height: 22px;
    font-size: 12px;
    color: rgb(var(--v-theme-background));
    background: rgb(var(--v-theme-rule));
}

.step .val {
    font-weight: 400;
    font-size: 12px;
    color: rgb(var(--v-theme-primary));
}

.step--done {
    color: rgb(var(--v-theme-subtle));
}

section[id] {
    scroll-margin-top: 130px;
}

.eyebrow {
    color: rgb(var(--v-theme-primary));
    letter-spacing: 0.08em;
}

.answer {
    max-width: 760px;
}

.card {
    border: 1px solid rgb(var(--v-theme-border));
    background: rgb(var(--v-theme-surface));
}

.head {
    border-bottom: 1px solid rgb(var(--v-theme-border));
}

.foot {
    border-top: 1px solid rgb(var(--v-theme-border));
}

summary {
    cursor: pointer;
}

.scroll {
    overflow-x: auto;
}

.table {
    width: 100%;
    min-width: 640px;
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
    padding: 8px 12px 8px 0;
    border-top: 1px solid rgb(var(--v-theme-border));
    vertical-align: middle;
}

.table tr.notes td {
    border-top: 0;
    padding-top: 0;
}

.table .text-right {
    text-align: right;
}

.pay-in {
    width: 130px;
}

.f-name {
    min-width: 200px;
    max-width: 260px;
}

.f-freq {
    min-width: 230px;
    max-width: 280px;
}

.f-date {
    width: 180px;
}

.f-amount {
    width: 170px;
}

.done {
    background: rgb(var(--v-theme-inverse));
    color: rgb(var(--v-theme-inverse-ink));
}
</style>
