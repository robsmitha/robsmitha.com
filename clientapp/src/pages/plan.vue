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
                <div><dt>Paychecks</dt><dd>{{ dollars(m?.income.total ?? 0) }}</dd><small>{{ m?.income.paydays ?? 0 }} in {{ monthOf(month) }}. <button type="button" class="link" @click="paychecksOpen = true">Change</button></small></div>
                <div><dt>Monthly spending</dt><dd>{{ dollars(m?.assigned ?? 0) }}</dd><small>In {{ monthOf(month) }}</small></div>
                <div><dt>Set aside each payday</dt><dd>{{ exact(s.billsPerPayday) }}</dd><small>For the bills checking pays</small></div>
                <div v-if="m?.income.nextExtraPaycheckMonth"><dt>Next extra paycheck</dt><dd>{{ monthName(Number(m.income.nextExtraPaycheckMonth.slice(5))) }}</dd><small>All of it can go to debt or savings</small></div>
            </dl>

            <div class="cols">
                <section class="panel" aria-labelledby="spend">
                    <div class="panel-head">
                        <h2 id="spend">What you spend, and how it’s paid</h2>
                        <v-select v-model="month" :items="months" density="compact" variant="outlined" hide-details class="month" aria-label="Amounts for" />
                    </div>
                    <p class="dim">Amounts apply to {{ monthOf(month) }} and the months after it.</p>
                    <div class="scroll">
                        <table class="plain set">
                            <thead><tr><th scope="col">Category</th><th scope="col">Each month</th><th scope="col">Paid from</th><th scope="col">Due day</th><th scope="col">Hard limit</th></tr></thead>
                            <tbody>
                                <tr v-for="c in shown" :key="c.categoryId">
                                    <td>{{ c.name }}</td>
                                    <td data-label="Each month"><span class="money-in"><input type="number" min="0" step="1" inputmode="decimal" :value="c.target || ''" :aria-label="`${c.name} each month`" @change="setAmount(c, $event)"></span></td>
                                    <td data-label="Paid from">
                                        <select :value="c.paidFromAccountId ?? ''" :aria-label="`${c.name} paid from`" @change="setPlan(c, { paidFromAccountId: numberOf($event) })">
                                            <option value="">Choose an account</option>
                                            <option v-for="a in payers" :key="a.financialAccountId" :value="a.financialAccountId">{{ a.name }}</option>
                                        </select>
                                    </td>
                                    <td data-label="Due day"><input v-if="isBill(c)" type="number" min="1" max="31" inputmode="numeric" class="short" :value="c.dueDay ?? ''" :aria-label="`${c.name} due day`" @change="setPlan(c, { dueDay: numberOf($event) })"></td>
                                    <td data-label="Hard limit"><span v-if="!isBill(c)" class="money-in"><input type="number" min="0" step="1" inputmode="decimal" :value="c.monthlyLimit ?? ''" :aria-label="`${c.name} hard limit`" @change="setPlan(c, { monthlyLimit: numberOf($event) })"></span></td>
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
                        <div class="panel-head"><h2 id="debts-title">Debts</h2><button type="button" class="link" @click="editing = {}">Add a debt</button></div>
                        <p v-if="!debts.planned.length && !toSetUp.length" class="dim">None yet.</p>
                        <div v-for="d in debts.planned" :key="d.debtId" class="ln">
                            <span>{{ d.name }}<small>{{ debtLine(d) }}</small></span>
                            <button type="button" class="link" :aria-label="`Change ${d.name}`" @click="editing = d">Change</button>
                        </div>
                        <div v-for="d in toSetUp" :key="d.debtId" class="ln">
                            <span>{{ d.name }}<small class="text-warning">Needs its rate and payment</small></span>
                            <span class="d-flex ga-4"><button type="button" class="link" :aria-label="`Set up ${d.name}`" @click="editing = d">Set up</button><button type="button" class="link" :aria-label="`Leave out ${d.name}`" @click="run(() => debts.remove(d.debtId))">Leave out</button></span>
                        </div>
                        <p v-if="toSetUp.length && debts.planned.some(d => d.source === 'Manual')" class="dim">If you already typed one of these in, choose Change on it and follow the linked account there. That way it isn’t counted twice.</p>
                        <details v-if="leftOut.length">
                            <summary class="dim">Not in the plan ({{ leftOut.length }})</summary>
                            <div v-for="d in leftOut" :key="d.debtId" class="ln"><span>{{ d.name }}</span><button type="button" class="link" :aria-label="`Add ${d.name} to the plan`" @click="editing = d">Add</button></div>
                        </details>
                        <p class="dim">What’s left each payday goes to the debt charging the most interest, then to savings.</p>
                    </section>

                    <section v-if="cards.length" class="panel" aria-labelledby="cards">
                        <h2 id="cards">What each card is for</h2>
                        <label v-for="a in cards" :key="a.financialAccountId" class="ln stack">
                            <span>{{ a.name }}</span>
                            <select :value="a.cardJob ?? ''" @change="setJob(a.financialAccountId, $event)">
                                <option value="" disabled>Choose</option>
                                <option value="PayInFull">Pay to $0 each payday</option>
                                <option value="PayingDown">Pay down over time</option>
                            </select>
                        </label>
                    </section>

                    <section class="panel" aria-labelledby="checking">
                        <h2 id="checking">Checking</h2>
                        <label class="ln"><span>Warn me below</span><span class="money-in"><input type="number" min="0" step="50" inputmode="decimal" :value="s.cushion" @change="saveSettings({ cushion: numberOf($event) ?? 0 })"></span></label>
                        <label class="ln stack">
                            <span>Where your paycheck goes</span>
                            <select :value="s.checkingAccountId ?? ''" @change="saveSettings({ checkingAccountId: numberOf($event) })">
                                <option value="">{{ autoChecking }}</option>
                                <option v-for="a in banks" :key="a.financialAccountId" :value="a.financialAccountId">{{ a.name }}</option>
                            </select>
                        </label>
                        <v-checkbox
                            :model-value="s.pauseGoals" density="comfortable" hide-details color="primary" label="Pause savings goals until debts that charge interest are gone"
                            @update:model-value="(v: boolean | null) => saveSettings({ pauseGoals: !!v })"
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
import paydayService, { type CategoryPlan, type PaydaySettings, type PlanCategory } from '@/services/payday.service'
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
    const response = await paydayService.getSettings(year, mm)
    loading.value = false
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
watch(month, load)

// ---- saving: one change at a time, in order, because amounts are saved a whole month at once ----

const waiting = ref(0)
const saving = computed(() => waiting.value > 0)
const savedOnce = ref(false)
let last: Promise<unknown> = Promise.resolve()

function run (action: () => Promise<string | null>) {
    waiting.value++
    const mine = last.then(async () => {
        const problem = await action()
        await load()
        if (problem) error.value = problem
        else { error.value = null; savedOnce.value = true }
    }).finally(() => { waiting.value-- })
    last = mine.catch(() => undefined)
    return mine
}

/** An empty box is null */
const numberOf = (e: Event) => {
    const v = (e.target as HTMLInputElement | HTMLSelectElement).value
    return v === '' || Number.isNaN(Number(v)) ? null : Number(v)
}

// ---- categories ----

/** Added here and not given an amount yet */
const extra = ref<number[]>([])
const inPlan = (c: PlanCategory) => c.target > 0 || c.paidFromAccountId !== null || c.monthlyLimit !== null || extra.value.includes(c.categoryId)
const shown = computed(() => s.value!.categories.filter(inPlan))
const others = computed(() => s.value!.categories.filter(c => !inPlan(c)))
const payers = computed(() => s.value!.accounts.filter(a => a.type === 'depository' || (a.type === 'credit' && a.cardJob !== 'PayingDown')))
const banks = computed(() => s.value!.accounts.filter(a => a.type === 'depository'))
const cards = computed(() => s.value!.accounts.filter(a => a.type === 'credit'))
/** Paid straight from checking, so it has a due day rather than a limit */
const isBill = (c: PlanCategory) => c.paidFromAccountId !== null && c.paidFromAccountId === s.value!.checkingInUseId

function setAmount (c: PlanCategory, e: Event) {
    const amount = numberOf(e) ?? 0
    return run(() => budget.changeTargets([{ categoryId: c.categoryId, amount, rollover: budget.data?.lines.find(l => l.categoryId === c.categoryId)?.rollover ?? false }], true))
}

function setPlan (c: PlanCategory, change: Partial<CategoryPlan>) {
    return run(async () => {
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

function saveSettings (change: Partial<PaydaySettings>) {
    return run(async () => {
        const now = { ...s.value!, ...change }
        const response = await paydayService.saveSettings({ cushion: now.cushion, checkingAccountId: now.checkingAccountId, pauseGoals: now.pauseGoals })
        return response.success ? null : message(response.errorMessage, 'That couldn’t be saved.')
    })
}

function setJob (account: number, e: Event) {
    const job = (e.target as HTMLSelectElement).value as CardJob
    return run(async () => {
        const response = await cardsService.setJob(account, job)
        await debts.fetch()
        return response.success ? null : message(response.errorMessage, 'That couldn’t be saved.')
    })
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

input:not([type='checkbox']),
select {
    height: 42px;
    padding: 0 8px;
    border: 1px solid rgb(var(--v-theme-subtle));
    background: rgb(var(--v-theme-background));
    color: rgb(var(--v-theme-on-background));
    font: inherit;
    font-variant-numeric: tabular-nums;
}

select {
    appearance: auto;
    max-width: 100%;
}

option {
    background: rgb(var(--v-theme-background));
}

:is(input, select):focus-visible {
    outline: 2px solid rgb(var(--v-theme-primary));
    outline-offset: 2px;
}

.money-in {
    position: relative;
    display: inline-block;
}

.money-in::before {
    content: '$';
    position: absolute;
    left: 9px;
    top: 50%;
    transform: translateY(-50%);
    color: rgb(var(--v-theme-subtle));
}

.money-in input {
    width: 100px;
    padding-left: 21px !important;
}

.short {
    width: 62px;
}

.set td {
    padding-block: 7px;
    white-space: normal;
}

.set :is(th, td) {
    text-align: left !important;
}

.set select {
    width: 210px;
}

.ln {
    align-items: center;
}

.stack {
    flex-wrap: wrap;
}

.stack select {
    max-width: 240px;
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

    .set td[data-label]::before {
        content: attr(data-label);
        display: block;
        font-size: 0.875rem;
        color: rgb(var(--v-theme-subtle));
    }

    .set :is(select, input) {
        width: 100%;
    }

    .money-in {
        display: block;
    }

    .money-in::before {
        top: auto;
        bottom: 9px;
        transform: none;
    }
}
</style>
