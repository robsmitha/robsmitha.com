<!-- Plan settings (docs/payday-plan.md): what you bring in, what you spend and how it's paid, what each card is for, and
     the debts. Set once; each change saves on its own. -->
<route lang="yaml">
meta:
  layout: money
</route>

<template>
    <MoneyPage title="Plan settings" sub="You set this once. Change anything, any time." :error="error" :loading="!s && loading">
        <template #actions><span class="dim" role="status">{{ saving ? 'Saving' : savedOnce ? 'Saved' : '' }}</span></template>

        <template v-if="s">
            <section v-if="s.setup.length" class="say" aria-label="Still to set up">
                <strong>Still to set up</strong>
                <ul><li v-for="x in s.setup" :key="x.code + x.refId">{{ x.message }}</li></ul>
            </section>

            <dl class="figs">
                <div><dt>Paychecks</dt><dd>{{ m ? dollars(m.income.total) : '…' }}</dd><small><template v-if="m">{{ m.income.paydays }} in {{ monthOf(month) }}. </template><v-btn variant="text" :ripple="false" class="link" @click="paychecksOpen = true">Change</v-btn></small></div>
                <div><dt>Monthly spending</dt><dd>{{ m ? dollars(m.assigned) : '…' }}</dd><small>In {{ monthOf(month) }}</small></div>
                <div><dt>Set aside each payday</dt><dd>{{ exact(s.billsPerPayday) }}</dd><small>For the bills checking pays</small></div>
                <div v-if="m?.income.nextExtraPaycheckMonth"><dt>Next extra paycheck</dt><dd>{{ monthName(Number(m.income.nextExtraPaycheckMonth.slice(5))) }}</dd><small>All of it can go to debt or savings</small></div>
            </dl>

            <div class="cols">
                <section class="panel" aria-labelledby="spend">
                    <div class="panel-head">
                        <h2 id="spend">What you spend, and how it’s paid</h2>
                        <v-select v-model="month" :items="months" :loading="loading && 'primary'" density="compact" variant="outlined" hide-details class="month" aria-label="Amounts for" />
                    </div>
                    <p class="dim">Amounts apply to {{ monthOf(month) }} and the months after it.</p>
                    <div class="scroll">
                        <table class="plain set">
                            <thead><tr><th scope="col">Category</th><th scope="col">Each month</th><th scope="col">Paid from</th><th scope="col">Due day</th><th scope="col">Hard limit</th></tr></thead>
                            <tbody>
                                <tr v-for="c in shown" :key="c.categoryId">
                                    <td>{{ c.name }}</td>
                                    <td data-label="Each month"><v-text-field type="number" min="0" step="1" inputmode="decimal" prefix="$" persistent-placeholder density="compact" variant="outlined" hide-details class="amount" :model-value="c.target || ''" :loading="busy(`amount-${c.categoryId}`)" :aria-label="`${c.name} each month`" @change="setAmount(c, $event)" /></td>
                                    <td data-label="Paid from">
                                        <v-select
                                            :model-value="c.paidFromAccountId" :items="payersFor(c)" density="compact" variant="outlined" hide-details class="account"
                                            :loading="busy(`account-${c.categoryId}`)" :aria-label="`${c.name} paid from`"
                                            @update:model-value="(id: number | null) => setPlan(c, 'account', { paidFromAccountId: id })"
                                        />
                                    </td>
                                    <td data-label="Due day"><v-text-field v-if="isBill(c)" type="number" min="1" max="31" inputmode="numeric" density="compact" variant="outlined" hide-details class="short" :model-value="c.dueDay ?? ''" :loading="busy(`due-${c.categoryId}`)" :aria-label="`${c.name} due day`" @change="setPlan(c, 'due', { dueDay: numberOf($event) })" /></td>
                                    <td data-label="Hard limit"><v-text-field v-if="!isBill(c)" type="number" min="0" step="1" inputmode="decimal" prefix="$" persistent-placeholder density="compact" variant="outlined" hide-details class="amount" :model-value="c.monthlyLimit ?? ''" :loading="busy(`limit-${c.categoryId}`)" :aria-label="`${c.name} hard limit`" @change="setPlan(c, 'limit', { monthlyLimit: numberOf($event) })" /></td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                    <div class="d-flex flex-wrap align-center ga-2">
                        <v-autocomplete
                            :model-value="null" :items="others" item-title="name" item-value="categoryId" placeholder="Add a category" density="compact" variant="outlined" hide-details class="add"
                            aria-label="Category to add" @update:model-value="(id: number | null) => { if (id) extra.push(id) }"
                        />
                        <v-btn variant="text" @click="manageOpen = 'categories'">Make a new one</v-btn>
                        <v-btn variant="text" @click="manageOpen = 'rules'">Rules</v-btn>
                    </div>
                </section>

                <div class="col">
                    <section id="debts" class="panel" aria-labelledby="debts-title">
                        <div class="panel-head"><h2 id="debts-title">Debts</h2><v-btn variant="text" :ripple="false" class="link" @click="editing = {}">Add a debt</v-btn></div>
                        <v-progress-linear v-if="debts.loading" indeterminate color="primary" height="2" aria-label="Updating your debts" />
                        <p v-if="!debts.planned.length && !toSetUp.length" class="dim">None yet.</p>
                        <div v-for="d in debts.planned" :key="d.debtId" class="ln">
                            <span>{{ d.name }}<small>{{ debtLine(d) }}</small></span>
                            <v-btn variant="text" :ripple="false" class="link" :aria-label="`Change ${d.name}`" @click="editing = d">Change</v-btn>
                        </div>
                        <div v-for="d in toSetUp" :key="d.debtId" class="ln">
                            <span>{{ d.name }}<small class="text-warning">Needs its rate and payment</small></span>
                            <span class="d-flex ga-4"><v-btn variant="text" :ripple="false" class="link" :aria-label="`Set up ${d.name}`" @click="editing = d">Set up</v-btn><v-btn variant="text" :ripple="false" class="link" :aria-label="`Leave out ${d.name}`" :loading="!!busy(`debt-${d.debtId}`)" @click="run(`debt-${d.debtId}`, () => debts.remove(d.debtId))">Leave out</v-btn></span>
                        </div>
                        <p v-if="toSetUp.length && debts.planned.some(d => d.source === 'Manual')" class="dim">If you already typed one of these in, choose Change on it and follow the linked account there. That way it isn’t counted twice.</p>
                        <details v-if="leftOut.length">
                            <summary class="dim">Not in the plan ({{ leftOut.length }})</summary>
                            <div v-for="d in leftOut" :key="d.debtId" class="ln"><span>{{ d.name }}</span><v-btn variant="text" :ripple="false" class="link" :aria-label="`Add ${d.name} to the plan`" @click="editing = d">Add</v-btn></div>
                        </details>
                        <p class="dim">What’s left each payday goes to the debt charging the most interest, then to savings.</p>
                    </section>

                    <section v-if="cards.length" class="panel" aria-labelledby="cards">
                        <h2 id="cards">What each card is for</h2>
                        <div v-for="a in cards" :key="a.financialAccountId" class="ln stack">
                            <span>{{ a.name }}<small v-if="busy(`job-${a.financialAccountId}`)" role="status">Saving and updating your plan…</small></span>
                            <v-select
                                :model-value="a.cardJob" :items="jobs" placeholder="Choose" persistent-placeholder density="compact" variant="outlined" hide-details class="choice"
                                :loading="busy(`job-${a.financialAccountId}`)" :aria-label="`What ${a.name} is for`" @update:model-value="(job: CardJob) => setJob(a, job)"
                            />
                        </div>
                    </section>

                    <section class="panel" aria-labelledby="checking">
                        <h2 id="checking">Checking</h2>
                        <div class="ln"><span>Warn me below</span><v-text-field type="number" min="0" step="50" inputmode="decimal" prefix="$" persistent-placeholder density="compact" variant="outlined" hide-details class="amount" :model-value="s.cushion" :loading="busy('cushion')" aria-label="Warn me when checking goes below" @change="saveSettings('cushion', { cushion: numberOf($event) ?? 0 })" /></div>
                        <div class="ln stack">
                            <span>Where your paycheck goes</span>
                            <v-select
                                :model-value="s.checkingAccountId" :items="bankItems" density="compact" variant="outlined" hide-details class="choice" :loading="busy('checking')" aria-label="Where your paycheck goes"
                                @update:model-value="(id: number | null) => saveSettings('checking', { checkingAccountId: id })"
                            />
                        </div>
                        <v-switch
                            :model-value="s.pauseGoals" density="comfortable" hide-details inset color="primary" :loading="busy('goals')" label="Pause savings goals until debts that charge interest are gone"
                            @update:model-value="(v: boolean | null) => saveSettings('goals', { pauseGoals: !!v })"
                        />
                    </section>
                </div>
            </div>
        </template>
    </MoneyPage>

    <DebtDialog :debt="editing" :accounts="followable" @close="editing = null" @saved="reload" />
    <PaychecksDialog :open="paychecksOpen" @close="paychecksOpen = false; reload()" />
    <RulesAndCategoriesDialog :open="manageOpen" @close="manageOpen = null; reload()" />
</template>

<script lang="ts" setup>
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useBudgetStore } from '@/store/budget'
import { useDebtStore } from '@/store/debt'
import { message } from '@/store/payday'
import cardsService, { type CardJob } from '@/services/cards.service'
import paydayService, { type CategoryPlan, type PaydaySettings, type PlanAccount, type PlanCategory } from '@/services/payday.service'
import type { Debt } from '@/services/debt.service'
import { localToday } from '@/services/budget.service'
import { dollars, monthLabel, monthName, monthOf, target as exact } from '@/composables/budgetFormat'

const budget = useBudgetStore()
const debts = useDebtStore()
const route = useRoute()

const s = ref<PaydaySettings | null>(null)
const loading = ref(false)
const error = ref<string | null>(null)
const editing = ref<Partial<Debt> | null>(null)
const paychecksOpen = ref(false)
const manageOpen = ref<'rules' | 'categories' | null>(null)

// ---- which month the amounts are for ----

const months = Array.from({ length: 4 }, (_, i) => {
    const d = new Date()
    const at = new Date(d.getFullYear(), d.getMonth() + i, 1)
    const value = `${at.getFullYear()}-${String(at.getMonth() + 1).padStart(2, '0')}`
    return { value, title: monthLabel(value) }
})
const month = ref(months[0].value)
const m = computed(() => budget.data && `${budget.data.year}-${String(budget.data.month).padStart(2, '0')}` === month.value ? budget.data : null)

async function load () {
    const [year, mm] = month.value.split('-').map(Number)
    loading.value = true
    // The budget first: opening a new month copies the last one's amounts, and the settings show them
    await budget.go(year, mm)
    await loadSettings()
    loading.value = false
}

async function loadSettings () {
    const [year, mm] = month.value.split('-').map(Number)
    const response = await paydayService.getSettings(year, mm)
    if (response.success && Array.isArray(response.data?.categories)) {
        s.value = response.data
        return true
    }
    error.value = 'Your plan couldn’t be loaded. Try again in a moment.'
    return false
}

async function reload () {
    await Promise.all([load(), debts.tryPayment(null)])
}

onMounted(async () => {
    await reload()
    await nextTick()
    if (route.hash) document.querySelector(route.hash)?.scrollIntoView()
})
// After any saves still going, so an amount never lands in the wrong month
watch(month, () => { last = last.then(load).catch(() => undefined) })

// ---- saving: one change at a time, in order, because amounts are saved a whole month at once ----
// A box shows its new value right away, with a moving line until it's saved. A save that fails puts the old value back.

/** The boxes being saved, oldest first */
const pending = ref<string[]>([])
const saving = computed(() => pending.value.length > 0)
/** The color of a box's moving line, or false when it's saved */
const busy = (box: string) => pending.value.includes(box) && 'primary'
const savedOnce = ref(false)
let last: Promise<unknown> = Promise.resolve()

function run (box: string, action: () => Promise<string | null>, alsoRefresh?: () => Promise<unknown>) {
    pending.value.push(box)
    const mine = last.then(async () => {
        const problem = await action()
        // With more saves waiting, the last one refreshes, so their boxes don't flip back to the old values meanwhile
        const refresh = problem || pending.value.length === 1
        const [loaded] = await Promise.all([refresh ? loadSettings() : true, alsoRefresh?.()])
        if (problem) error.value = problem
        else if (loaded) { error.value = null; savedOnce.value = true }
    }).finally(() => { pending.value.splice(pending.value.indexOf(box), 1) })
    last = mine.catch(() => undefined)
    return mine
}

/** An empty box is null */
const numberOf = (e: Event) => {
    const v = (e.target as HTMLInputElement).value
    return v === '' || Number.isNaN(Number(v)) ? null : Number(v)
}

// ---- categories ----

/** Added here and not given an amount yet */
const extra = ref<number[]>([])
const inPlan = (c: PlanCategory) => c.target > 0 || c.paidFromAccountId !== null || c.monthlyLimit !== null || extra.value.includes(c.categoryId)
const shown = computed(() => s.value!.categories.filter(inPlan))
const others = computed(() => s.value!.categories.filter(c => !inPlan(c)))
const item = (a: PlanAccount) => ({ title: a.name, value: a.financialAccountId as number | null })
/** Accounts that can pay for a category. One already chosen stays in the list, even if that card is being paid down now. */
const payersFor = (c: PlanCategory) => [
    { title: 'Choose an account', value: null },
    ...s.value!.accounts.filter(a => a.type === 'depository' || (a.type === 'credit' && a.cardJob !== 'PayingDown') || a.financialAccountId === c.paidFromAccountId).map(item),
]
const banks = computed(() => s.value!.accounts.filter(a => a.type === 'depository'))
const cards = computed(() => s.value!.accounts.filter(a => a.type === 'credit'))
/** Paid straight from checking, so it has a due day rather than a limit */
const isBill = (c: PlanCategory) => c.paidFromAccountId !== null && c.paidFromAccountId === s.value!.checkingInUseId

function setAmount (c: PlanCategory, e: Event) {
    const amount = numberOf(e) ?? 0
    c.target = amount
    return run(`amount-${c.categoryId}`, () => budget.changeTargets([{ categoryId: c.categoryId, amount, rollover: budget.data?.lines.find(l => l.categoryId === c.categoryId)?.rollover ?? false }], true))
}

function setPlan (c: PlanCategory, box: 'account' | 'due' | 'limit', change: Partial<CategoryPlan>) {
    Object.assign(c, change)
    return run(`${box}-${c.categoryId}`, async () => {
        // The three are saved together, so start from the latest ones
        const now = s.value!.categories.find(x => x.categoryId === c.categoryId) ?? c
        const response = await paydayService.saveCategory({ categoryId: c.categoryId, paidFromAccountId: now.paidFromAccountId, dueDay: now.dueDay, monthlyLimit: now.monthlyLimit, ...change })
        return response.success ? null : message(response.errorMessage, 'That couldn’t be saved.')
    })
}

// ---- checking and cards ----

const autoChecking = computed(() => {
    const found = s.value!.checkingAccountId === null ? banks.value.find(a => a.financialAccountId === s.value!.checkingInUseId) : null
    return found ? `${found.name} (found)` : 'Work it out from my deposits'
})
const bankItems = computed(() => [{ title: autoChecking.value, value: null }, ...banks.value.map(item)])
const jobs = [{ title: 'Pay to $0 each payday', value: 'PayInFull' }, { title: 'Pay down over time', value: 'PayingDown' }]

function saveSettings (box: string, change: Partial<PaydaySettings>) {
    Object.assign(s.value!, change)
    return run(box, async () => {
        const now = { ...s.value!, ...change }
        const response = await paydayService.saveSettings({ cushion: now.cushion, checkingAccountId: now.checkingAccountId, pauseGoals: now.pauseGoals })
        return response.success ? null : message(response.errorMessage, 'That couldn’t be saved.')
    })
}

function setJob (a: PlanAccount, job: CardJob) {
    if (a.cardJob === job) return
    a.cardJob = job
    return run(`job-${a.financialAccountId}`, async () => {
        const response = await cardsService.setJob(a.financialAccountId, job)
        return response.success ? null : message(response.errorMessage, 'That couldn’t be saved.')
    }, debts.fetch)
}

// ---- debts ----

const linked = computed(() => (debts.data?.debts ?? []).filter(d => d.source === 'Linked' && d.cardJob !== 'PayInFull'))
const toSetUp = computed(() => linked.value.filter(d => d.isActive && !d.detailsConfirmed && (d.accountType === 'loan' || d.cardJob === 'PayingDown')))
const leftOut = computed(() => linked.value.filter(d => !d.isActive))
/** Linked cards and loans no set-up debt follows yet */
const followable = computed(() => {
    const taken = new Set(linked.value.filter(d => d.isActive && d.detailsConfirmed).map(d => d.financialAccountId))
    return (s.value?.accounts ?? []).filter(a => (a.type === 'loan' || (a.type === 'credit' && a.cardJob !== 'PayInFull')) && !taken.has(a.financialAccountId))
})

function debtLine (d: Debt) {
    const later = d.startMonth && d.startMonth > localToday()
    const pay = `${exact(d.plannedPayment ?? d.minimumPayment)} a month${later ? ` from ${monthOf(d.startMonth!)}, ${exact(d.minimumPayment)} until then` : ''}`
    const rate = d.promoApr !== null && d.promoEndsOn ? `${d.promoApr}% until ${monthOf(d.promoEndsOn)}` : `${d.apr}%`
    return `${dollars(d.balance)} owed, ${pay}, ${rate}`
}
</script>

<style scoped>
.say ul {
    padding-left: 18px;
    list-style: disc;
}

.month {
    max-width: 190px;
}

.add {
    flex: 1 1 200px;
    max-width: 280px;
}

:is(.amount, .short, .account, .choice) {
    font-variant-numeric: tabular-nums;
}

/* Less room at the sides than Vuetify leaves, so names and amounts fit */
:is(.amount, .short, .account, .choice) :deep(.v-field) {
    --v-field-padding-start: 10px;
    --v-field-padding-end: 8px;
}

/* The browser keeps room for its up and down arrows, which cut the last digit off 1800 */
:is(.amount, .short) :deep(input) {
    appearance: textfield;
}
:is(.amount, .short) :deep(input)::-webkit-inner-spin-button {
    display: none;
}

.amount {
    width: 90px;
}

.short {
    width: 62px;
}

.account {
    width: 226px;
}

.choice {
    width: 100%;
}

.set td {
    padding-block: 7px;
    white-space: normal;
}

.set :is(th, td):not(:first-child) {
    padding-left: 10px;
}

.set :is(th, td) {
    text-align: left !important;
}

.ln {
    align-items: center;
}

.stack {
    flex-wrap: wrap;
    row-gap: 6px;
}

/* On a phone each category is its own block, with the column names beside the boxes */
@media (max-width: 700px) {
    .set thead {
        display: none;
    }

    .set tr {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 8px 12px;
        padding: 12px 0;
        border-top: 1px solid rgb(var(--v-theme-border));
    }

    .set td {
        padding: 0 !important;
        border: 0 !important;
        text-align: left !important;
    }

    .set td:empty {
        display: none;
    }

    .set td:first-child {
        grid-column: 1 / -1;
        font-weight: 600;
    }

    .set td[data-label='Paid from'] {
        grid-column: 1 / -1;
        order: 1;
    }

    .set td[data-label]::before {
        content: attr(data-label);
        display: block;
        font-size: 0.875rem;
        color: rgb(var(--v-theme-subtle));
    }

    .set :is(.amount, .short, .account) {
        width: 100%;
    }
}
</style>
