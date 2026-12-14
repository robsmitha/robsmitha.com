<!-- Budget vs. actual for a month (docs/payday-plan.md), grouped by the card or account that pays, or by type.
     "Edit amounts" turns the targets into inputs; they save together. -->
<route lang="yaml">
meta:
  layout: money
</route>

<template>
    <MoneyPage :title="title" :sub="dayText" :error="error ?? store.error" :loading="!m && store.loading">
        <template #before><v-btn icon="mdi-chevron-left" variant="text" size="small" aria-label="Previous month" @click="step(-1)" /></template>
        <template #after><v-btn icon="mdi-chevron-right" variant="text" size="small" aria-label="Next month" @click="step(1)" /></template>
        <template #actions>
            <v-btn-toggle v-model="by" mandatory divided variant="outlined" density="comfortable" aria-label="Group by">
                <v-btn value="card">By card</v-btn>
                <v-btn value="type">By type</v-btn>
            </v-btn-toggle>
            <v-btn v-if="!draft" variant="outlined" :disabled="!m" @click="startEdit">Edit amounts</v-btn>
            <template v-else>
                <v-btn variant="text" :disabled="!!busy" @click="draft = null">Cancel</v-btn>
                <v-btn color="primary" :loading="busy === 'save'" :disabled="!!busy" @click="save">Save</v-btn>
            </template>
        </template>

        <template v-if="m">
            <dl class="figs">
                <div>
                    <dt>Income</dt><dd>{{ dollars(m.income.total) }}</dd>
                    <small>{{ m.income.override !== null ? 'Typed in' : `${m.income.paydays} paycheck${m.income.paydays === 1 ? '' : 's'}` }}. <v-btn variant="text" :ripple="false" class="link" @click="paychecksOpen = true">Change</v-btn></small>
                </div>
                <div><dt>Spending plan</dt><dd>{{ dollars(m.assigned) }}</dd><small>{{ dollars(m.spent) }} spent so far</small></div>
                <div><dt>Debt payments</dt><dd>{{ dollars(m.committedDebt) }}</dd><small>{{ debtNames || 'None' }}</small></div>
                <div><dt>Extra</dt><dd :class="{ 'text-error': m.unassigned < 0 }">{{ dollars(m.unassigned) }}</dd><small>{{ m.unassigned < 0 ? 'More than you bring in' : `To ${extraTo}` }}</small></div>
            </dl>

            <div v-if="draft" class="say edit-bar">
                <v-checkbox v-model="andLater" density="compact" hide-details color="primary" :label="`Also change the months after ${monthName(store.month)}`" />
                <div class="d-flex flex-wrap ga-2">
                    <v-btn size="small" variant="outlined" :loading="busy === 'copy'" :disabled="!!busy" @click="fill('copy', store.copyPrevious)">Copy {{ monthName(store.previous.month) }}</v-btn>
                    <v-btn size="small" variant="outlined" :loading="busy === 'average'" :disabled="!!busy" @click="fill('average', store.useAverage)">Use my 3-month average</v-btn>
                </div>
            </div>

            <div class="cols">
                <div class="col">
                    <p v-if="!m.lines.length && !draft" class="say">There are no amounts for this month yet. Choose Edit amounts to copy {{ monthName(store.previous.month) }} or start from what you usually spend.</p>
                    <router-link v-if="m.uncategorized.count" class="say" :to="{ path: '/transactions', query: { month: key, view: 'needsLook' } }">
                        {{ exact(m.uncategorized.amount) }} of spending needs a category
                    </router-link>

                    <section v-for="g in groups" :key="g.key" class="panel group" :aria-labelledby="`g-${g.key}`">
                        <div class="panel-head"><h2 :id="`g-${g.key}`">{{ g.title }}</h2><span class="dim num">{{ exact(g.spent) }} of {{ exact(g.available) }}</span></div>
                        <ul>
                            <li v-for="l in g.lines" :key="l.categoryId" class="row">
                                <span class="name">
                                    <router-link :to="{ path: '/transactions', query: { month: key, category: String(l.categoryId) } }"><strong>{{ l.name }}</strong></router-link>
                                    <span class="dim"><span v-if="tagFor(l)" class="tag mr-2" :class="tagFor(l)!.class">{{ tagFor(l)!.label }}</span>{{ noteFor(l) }}</span>
                                </span>
                                <BudgetBar class="bar" :spent="l.spent" :available="l.available" :color="barColor(l)" :expected="l.expectedByNow" />
                                <span v-if="draft" class="of edit">
                                    <v-text-field v-model.number="draft[l.categoryId].amount" type="number" min="0" step="1" prefix="$" density="compact" variant="outlined" hide-details :aria-label="`${l.name} each month`" @keyup.enter="save" />
                                    <v-btn
                                        icon="mdi-autorenew" size="small" :variant="draft[l.categoryId].rollover ? 'tonal' : 'text'" :color="draft[l.categoryId].rollover ? 'primary' : undefined"
                                        :aria-pressed="draft[l.categoryId].rollover" :aria-label="`Carry what’s left of ${l.name} into the next month`" :title="draft[l.categoryId].rollover ? 'What’s left carries over' : 'Starts fresh each month'"
                                        @click="draft[l.categoryId].rollover = !draft[l.categoryId].rollover"
                                    />
                                </span>
                                <template v-else>
                                    <span class="of num">{{ exact(l.spent) }} of {{ exact(l.available) }}</span>
                                    <span class="left num" :class="{ 'text-error': l.left < 0 }">{{ l.left < 0 ? `${exact(-l.left)} over` : `${exact(l.left)} left` }}</span>
                                </template>
                            </li>
                        </ul>
                    </section>

                    <div v-if="draft" class="d-flex flex-wrap align-center ga-2">
                        <v-autocomplete
                            v-model="added" :items="addable" item-title="name" item-value="financialCategoryId" placeholder="Add a category" density="compact" variant="outlined" hide-details
                            class="add" aria-label="Category to add"
                        />
                        <v-text-field v-model.number="addedAmount" type="number" min="0" prefix="$" density="compact" variant="outlined" hide-details class="add-amount" aria-label="Amount each month" />
                        <span class="dim">Set one to $0 to take it out.</span>
                    </div>
                    <p v-else-if="m.isCurrent" class="dim">The mark on a bar shows where even spending would be today.</p>
                </div>

                <aside class="col">
                    <section class="panel" aria-labelledby="first">
                        <h2 id="first">Set aside first</h2>
                        <div v-for="c in m.commitments ?? []" :key="c.kind + c.name" class="ln"><span>{{ c.name }}</span><span>{{ exact(c.amount) }}</span></div>
                        <div class="ln"><span>Extra to {{ extraTo }}</span><span>{{ dollars(Math.max(0, m.unassigned)) }}</span></div>
                        <p class="dim">These come off your income before anything else. Card payments aren’t here, because what you bought is already in the budget.</p>
                    </section>

                    <section v-if="subscriptions || subLine" class="panel" aria-labelledby="subs">
                        <h2 id="subs">Subscriptions<template v-if="subLine">: {{ exact(subLine.spent) }} of {{ exact(subLine.available) }}</template></h2>
                        <p v-if="subLine?.projectedOver" class="say say--bad">With the ones still to come, this month ends {{ exact(subLine.projectedOver) }} over.</p>
                        <p v-if="!subscriptions?.length" class="dim">They show up here after they’ve been charged a few times.</p>
                        <div v-for="r in subscriptions" :key="r.merchantKey" class="ln">
                            <span>{{ r.name }} <span v-if="r.priceChange" class="tag" :class="r.priceChange > 0 ? 'text-warning' : 'text-success'">{{ r.priceChange > 0 ? 'Up' : 'Down' }} {{ exact(Math.abs(r.priceChange)) }}</span><small>{{ cadence(r) }}, next {{ shortDate(r.nextDate) }}</small></span>
                            <span>{{ r.isVariable ? 'About ' : '' }}{{ exact(r.amount) }}</span>
                        </div>
                        <details v-if="otherRecurring.length">
                            <summary class="dim">Other repeating charges ({{ otherRecurring.length }})</summary>
                            <div v-for="r in otherRecurring" :key="r.merchantKey" class="ln">
                                <span>{{ r.name }}<small>{{ cadence(r) }}, next {{ shortDate(r.nextDate) }}</small></span>
                                <span>{{ r.isVariable ? 'About ' : '' }}{{ exact(r.amount) }}</span>
                            </div>
                        </details>
                    </section>

                    <details class="panel">
                        <summary><h2 class="d-inline">Not counted as spending</h2></summary>
                        <div class="ln"><span>Card payments ({{ m.notCounted.cardPayments }})</span><span>{{ exact(m.notCounted.cardPaymentsTotal) }}</span></div>
                        <div class="ln"><span>Transfers ({{ m.notCounted.transfers }})</span><span>{{ exact(m.notCounted.transfersTotal) }}</span></div>
                        <div v-if="m.notCounted.hidden" class="ln"><span>Hidden</span><span>{{ m.notCounted.hidden }}</span></div>
                        <p><router-link class="link" :to="{ path: '/transactions', query: { month: key, view: 'notCounted' } }">See them</router-link></p>
                    </details>
                </aside>
            </div>
        </template>
    </MoneyPage>

    <PaychecksDialog :open="paychecksOpen" @close="paychecksOpen = false" />
</template>

<script lang="ts" setup>
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useBudgetStore } from '@/store/budget'
import { useTransactionsStore } from '@/store/transactions'
import type { BudgetLine, CategoryGroup, Recurring, TargetSave } from '@/services/budget.service'
import { dollars, monthName, ordinal, shortDate, target as exact } from '@/composables/budgetFormat'

const store = useBudgetStore()
const categories = useTransactionsStore()
const route = useRoute()
const router = useRouter()

const GroupKey = 'budget-group-by'
const by = ref<'card' | 'type'>(localStorage.getItem(GroupKey) === 'type' ? 'type' : 'card')
watch(by, v => localStorage.setItem(GroupKey, v))

const paychecksOpen = ref(false)

/** ?month=2026-11 links to a month; without it, this month */
function fromRoute () {
    const match = /^(\d{4})-(\d{2})$/.exec(String(route.query.month ?? ''))
    const now = new Date()
    return match ? { year: +match[1], month: +match[2] } : { year: now.getFullYear(), month: now.getMonth() + 1 }
}

onMounted(() => {
    const { year, month } = fromRoute()
    store.go(year, month)
    store.fetchRecurring()
    categories.fetchCategories()
})

watch(() => route.query.month, () => {
    if (route.path !== '/budget') return
    const { year, month } = fromRoute()
    if (year !== store.year || month !== store.month) store.go(year, month)
})

function step (by: number) {
    const d = new Date(store.year, store.month - 1 + by, 1)
    draft.value = null
    error.value = null
    router.replace({ query: { month: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}` } })
}

// While the next month loads, the old one's numbers never show under the new one's name
const m = computed(() => store.data && store.data.year === store.year && store.data.month === store.month ? store.data : null)
const key = computed(() => `${store.year}-${String(store.month).padStart(2, '0')}`)
const title = computed(() => `${monthName(store.month)} ${store.year} budget`)
const dayText = computed(() => {
    const d = m.value
    if (!d) return null
    if (d.isCurrent) return `Day ${d.dayOfMonth} of ${d.daysInMonth}`
    return d.daysLeft === 0 ? 'The whole month' : 'Hasn’t started yet'
})

const debtNames = computed(() => (m.value?.commitments ?? []).filter(c => c.kind === 'Debt').map(c => c.name).join(' and '))
const extraTo = computed(() => m.value?.extraTo ?? 'savings')

// ---- the two ways to group ----

const typeNames: Record<CategoryGroup, string> = { Fixed: 'Bills', Flexible: 'Day to day', NonMonthly: 'Now and then' }

const groups = computed(() => {
    const d = m.value
    if (!d) return []
    const list = by.value === 'card' && d.accounts
        ? d.accounts.map(a => ({ key: String(a.accountId), title: a.name ?? 'No account chosen', spent: a.spent, available: a.available, lines: d.lines.filter(l => l.paidFromAccountId === a.accountId) }))
        : d.groups.map(g => ({ key: g.group as string, title: typeNames[g.group], spent: g.spent, available: g.available, lines: d.lines.filter(l => l.group === g.group) }))
    return list.filter(g => g.lines.length)
})

function tagFor (l: BudgetLine) {
    if (l.overLimit) return { label: 'Over your limit', class: 'text-error' }
    switch (l.status) {
        case 'OverBudget': return { label: 'Over', class: 'text-error' }
        case 'OverPace': return { label: 'Ahead of pace', class: 'text-warning' }
        case 'Paid': return { label: 'Paid', class: 'text-success' }
        case 'Unbudgeted': return { label: 'Not planned', class: 'text-warning' }
    }
    return null
}

function noteFor (l: BudgetLine) {
    const notes: string[] = []
    if (by.value === 'type' && l.paidFrom) notes.push(l.paidFrom)
    if (l.monthlyLimit) notes.push(`Limit ${exact(l.monthlyLimit)}`)
    if (l.dueDay && !l.spent) notes.push(`Due the ${ordinal(l.dueDay)}`)
    if (l.carry) notes.push(l.carry > 0 ? `${exact(l.carry)} carried in` : `${exact(-l.carry)} over last month`)
    return notes.join('. ')
}

const barColor = (l: BudgetLine) => l.left < 0 ? 'error' : l.status === 'OverPace' ? 'warning' : 'rule'

// ---- subscriptions ----

const subCategory = computed(() => categories.categories.find(c => c.systemKey === 'subscriptions')?.financialCategoryId ?? null)
const subLine = computed(() => m.value?.lines.find(l => l.categoryId === subCategory.value && l.target > 0) ?? null)
const subscriptions = computed(() => subCategory.value === null ? null : store.recurring.filter(r => r.categoryId === subCategory.value))
const otherRecurring = computed(() => store.recurring.filter(r => r.counted && r.categoryId !== subCategory.value))
const cadence = (r: Recurring) => r.cadence === 'Biweekly' ? 'Every 2 weeks' : r.cadence

// ---- editing ----

const draft = ref<Record<number, TargetSave> | null>(null)
const andLater = ref(true)
// The assistant can change the budget while it's being edited; a category it adds gets an input too
watch(m, d => {
    if (!d) { draft.value = null; return }
    for (const l of d.lines) if (draft.value && !draft.value[l.categoryId]) draft.value[l.categoryId] = { categoryId: l.categoryId, amount: l.target, rollover: l.rollover }
})
const added = ref<number | null>(null)
const addedAmount = ref<number | null>(null)
const busy = ref<'save' | 'copy' | 'average' | null>(null)
const error = ref<string | null>(null)

const addable = computed(() => {
    const used = new Set((m.value?.lines ?? []).filter(l => l.target > 0).map(l => l.categoryId))
    return categories.categories.filter(c => !c.isArchived && !used.has(c.financialCategoryId))
})

function startEdit () {
    draft.value = Object.fromEntries(m.value!.lines.map(l => [l.categoryId, { categoryId: l.categoryId, amount: l.target, rollover: l.rollover }]))
    added.value = addedAmount.value = null
    error.value = null
}

async function save () {
    if (!draft.value || busy.value) return
    const before = new Map(m.value!.lines.map(l => [l.categoryId, l]))
    const changes = Object.values(draft.value).map(t => ({ ...t, amount: Number(t.amount) || 0 }))
        .filter(t => t.amount !== before.get(t.categoryId)?.target || t.rollover !== before.get(t.categoryId)?.rollover)
    if (added.value && Number(addedAmount.value) > 0) {
        changes.push({ categoryId: added.value, amount: Number(addedAmount.value), rollover: before.get(added.value)?.rollover ?? false })
    }
    busy.value = 'save'
    error.value = changes.length ? await store.changeTargets(changes, andLater.value) : null
    busy.value = null
    if (!error.value) draft.value = null
}

/** Copy last month, or the 3-month average: saved right away, then open to edit */
async function fill (what: 'copy' | 'average', action: () => Promise<string | null>) {
    busy.value = what
    error.value = await action()
    busy.value = null
    if (!error.value) startEdit()
}
</script>

<style scoped>
.group {
    gap: 4px;
}

.row {
    display: grid;
    grid-template-columns: minmax(0, 1.3fr) minmax(0, 1fr) 150px 108px;
    gap: 4px 16px;
    align-items: center;
    padding: 10px 0;
    border-top: 1px solid rgb(var(--v-theme-border));
}

.name > * {
    display: block;
}

.name a {
    text-decoration: none;
}

.name a:hover {
    text-decoration: underline;
}

.of,
.left {
    text-align: right;
    white-space: nowrap;
}

.edit {
    display: flex;
    gap: 4px;
    grid-column: 3 / -1;
    justify-content: end;
}

.edit .v-text-field {
    max-width: 130px;
}

.edit-bar {
    display: flex;
    flex-wrap: wrap;
    gap: 8px 24px;
    align-items: center;
    justify-content: space-between;
}

.add {
    flex: 1 1 200px;
    max-width: 280px;
}

.add-amount {
    flex: 0 0 120px;
}

@media (max-width: 700px) {
    .row {
        grid-template-columns: minmax(0, 1fr) auto;
    }

    .bar {
        grid-column: 1 / -1;
        grid-row: 2;
    }

    .of:not(.edit) {
        grid-column: 1;
        text-align: left;
    }

    .left {
        grid-column: 2;
    }

    .edit {
        grid-column: 2;
        grid-row: 1;
    }
}
</style>
