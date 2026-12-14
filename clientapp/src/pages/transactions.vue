<route lang="yaml">
meta:
  layout: money
</route>

<template>
    <MoneyPage title="Transactions" sub="Card payments and transfers aren’t counted as spending." :error="store.error">
        <template #actions>
            <v-btn variant="outlined" @click="manageOpen = 'categories'">Categories</v-btn>
            <v-btn variant="outlined" @click="manageOpen = 'rules'">Rules</v-btn>
        </template>

        <div>
        <!-- Filters: one row above the list -->
        <div class="filters mb-3">
            <v-text-field
                v-model="query" prepend-inner-icon="mdi-magnify" placeholder="Search merchant, note or amount"
                density="compact" variant="outlined" hide-details clearable aria-label="Search transactions"
            />
            <v-select v-model="month" :items="months" density="compact" variant="outlined" hide-details aria-label="Month" />
            <v-select v-model="accountId" :items="accountItems" placeholder="All accounts" clearable density="compact" variant="outlined" hide-details aria-label="Account" />
            <v-select v-model="categoryId" :items="categoryFilterItems" placeholder="All categories" clearable density="compact" variant="outlined" hide-details aria-label="Category" />
        </div>
        <v-chip-group v-model="view" mandatory selected-class="text-primary" class="mb-4" aria-label="Show">
            <v-chip v-for="v in views" :key="v.value" :value="v.value" variant="outlined" filter>
                {{ v.title }}<template v-if="store.result"> ({{ store.result.counts[v.value] }})</template>
            </v-chip>
        </v-chip-group>

        <div class="layout" :class="{ 'layout--with-detail': store.selected && lgAndUp }">
            <div class="min-width-0">
                <!-- Bulk changes for checked rows -->
                <div v-if="checked.length" class="bulk d-flex flex-wrap align-center ga-2 pa-3 mb-3">
                    <span class="text-body-2 text-high-emphasis">{{ checked.length }} selected</span>
                    <v-autocomplete v-model="bulkCategory" :items="activeCategories" item-title="name" item-value="financialCategoryId"
                        placeholder="Set category" density="compact" variant="outlined" hide-details class="bulk-field" aria-label="Category for selected" />
                    <v-btn size="small" color="primary" variant="flat" class="text-none" :loading="bulk === 'category'" :disabled="!bulkCategory || !!bulk" @click="applyBulk(bulkCategory, null)">Apply</v-btn>
                    <v-btn size="small" variant="outlined" class="text-none" prepend-icon="mdi-eye-off-outline" :loading="bulk === 'hide'" :disabled="!!bulk" @click="applyBulk(null, 'Hidden')">Hide</v-btn>
                    <v-btn size="small" variant="text" class="text-none" :disabled="!!bulk" @click="checked = []">Clear</v-btn>
                </div>

                <div class="list" :class="{ 'list--refreshing': store.loading && store.result }" :aria-busy="store.loading">
                    <!-- Shown on every load; the rows stay put (faded) while new results come in -->
                    <v-progress-linear :active="store.loading" indeterminate color="primary" height="3" absolute location="top" aria-label="Loading transactions" />
                    <div v-if="store.loading && !store.result" class="pa-4">
                        <v-skeleton-loader v-for="i in 6" :key="i" type="list-item-two-line" />
                    </div>
                    <p v-else-if="!store.result?.items.length" class="say" :class="{ 'say--good': store.view === 'needsLook' }">
                        {{ store.view === 'needsLook' ? 'Nothing needs a look. Every charge has a category and is on the card you expected.' : 'No transactions match these filters.' }}
                    </p>
                    <div
                        v-for="t in store.result?.items ?? []"
                        v-else
                        :key="t.id"
                        class="row"
                        :class="{ 'row--selected': store.selectedId === t.id, 'row--muted': !t.isCounted, 'row--look': needsCategory(t) || t.expectedAccount }"
                        @click="select(t)"
                    >
                        <v-checkbox-btn
                            :model-value="checked.includes(t.id)" density="compact" class="check" :aria-label="`Select ${t.merchant_name || t.name}`"
                            @click.stop @update:model-value="(v: boolean) => toggleChecked(t.id, v)"
                        />
                        <span class="dim date">{{ moment(t.date).format('MMM D') }}</span>
                        <span class="min-width-0 merchant">
                            <button type="button" class="open text-truncate" :aria-label="`${t.merchant_name || t.name}, open details`" @click.stop="select(t)">{{ t.merchant_name || t.name }}</button>
                            <span class="d-block dim">
                                {{ t.account.name }}{{ t.pending ? ', pending' : '' }}
                                <template v-if="t.expectedAccount">
                                    <span class="text-error">Expected on {{ t.expectedAccount }}</span>
                                    <v-btn variant="text" :ripple="false" class="link ml-2" :disabled="!!saving" :loading="saving === t.id && !picking" @click.stop="fine(t)">It’s fine</v-btn>
                                </template>
                            </span>
                        </span>
                        <!-- Spending gets its category right here; everything else opens the details -->
                        <span v-if="quick(t)" class="min-width-0 category" @click.stop>
                            <v-select
                                :model-value="picking?.id === t.id ? picking.categoryId : t.category?.financialCategoryId ?? null"
                                :items="t.category?.isArchived ? [t.category, ...activeCategories] : activeCategories" item-title="name" item-value="financialCategoryId"
                                placeholder="Choose a category" persistent-placeholder density="compact" variant="outlined" hide-details class="pick"
                                :loading="picking?.id === t.id && 'primary'" :readonly="!!saving" :aria-label="`Category for ${t.merchant_name || t.name}`"
                                @update:model-value="(id: number) => pick(t, id)"
                            />
                        </span>
                        <span v-else class="min-width-0 category">
                            <span class="dim">{{ labelFor(t) }}</span>
                        </span>
                        <span class="num text-right amount" :class="{ 'text-success': t.amount < 0 }">{{ money(t.amount) }}</span>
                    </div>
                </div>

                <div v-if="store.pageCount > 1" class="d-flex justify-center mt-4">
                    <v-pagination v-model="page" :length="store.pageCount" density="comfortable" :total-visible="6" />
                </div>
                <p class="dim mt-3">Money in shows with a minus sign, and faded ones aren’t counted in your budget. Choose one to split it, add a note, or change how it counts.</p>
            </div>

            <div v-if="store.selected && lgAndUp" class="detail-col">
                <TransactionDetail :transaction="store.selected" :categories="store.categories" @close="store.selectedId = null" @saved="notify" />
            </div>
        </div>
        </div>
    </MoneyPage>

    <!-- On smaller screens the details open as a sheet -->
    <v-bottom-sheet :model-value="!!store.selected && !lgAndUp" scrollable @update:model-value="v => { if (!v) store.selectedId = null }">
        <TransactionDetail v-if="store.selected" :transaction="store.selected" :categories="store.categories" @close="store.selectedId = null" @saved="notify" />
    </v-bottom-sheet>

    <!-- Confirms each change, e.g. "Zaxby's assigned to Restaurants" -->
    <v-snackbar v-model="snack.open" location="top" :timeout="3500" rounded="lg" role="status">
        <span class="d-flex align-center ga-2">
            <v-icon color="success" size="18">mdi-check-circle</v-icon>
            {{ snack.text }}
        </span>
        <template #actions>
            <v-btn variant="text" class="text-none" @click="snack.open = false">OK</v-btn>
        </template>
    </v-snackbar>

    <RulesAndCategoriesDialog :open="manageOpen" @close="manageOpen = null" />
</template>

<script lang="ts" setup>
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useDisplay } from 'vuetify'
import { useRoute, useRouter, type LocationQuery } from 'vue-router'
import moment from 'moment'
import { useTransactionsStore } from '@/store/transactions'
import { useConnectionsStore } from '@/store/connections'
import type { Transaction, TransactionUpdate, TransactionView, Treatment } from '@/services/transaction.service'

const store = useTransactionsStore()
const connections = useConnectionsStore()
const { lgAndUp } = useDisplay()

const manageOpen = ref<'rules' | 'categories' | null>(null)
const checked = ref<number[]>([])
const bulkCategory = ref<number | null>(null)

// A link like ?month=2026-11&category=12&q=starbucks (from the budget page or the assistant) starts with just those
// transactions; month=all means all time, and from=&to= (dates) a range. It's applied again when a link is followed while this page is open.
const route = useRoute()
const router = useRouter()
function linkedFilters (q: LocationQuery) {
    const month = String(q.month ?? '')
    const isDate = (v: unknown) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v)
    const linkedMonth = isDate(q.from) && isDate(q.to) ? `${q.from}..${q.to}`
        : month === 'all' ? '' : /^\d{4}-\d{2}$/.test(month) ? month : null
    const linkedCategory = q.category !== undefined && Number.isInteger(Number(q.category)) ? Number(q.category) : null
    const linkedText = typeof q.q === 'string' ? q.q.slice(0, 80) : null
    // The assistant's totals count spending only, so its links open that view and the counts agree
    const linkedView = (['spending', 'needsLook', 'notCounted'] as const).find(v => v === q.view) ?? 'all'
    if (linkedMonth === null && linkedCategory === null && linkedText === null && linkedView === 'all') return null
    return { q: linkedText ?? '', accountId: null, view: linkedView, page: 1, month: linkedMonth ?? store.month, categoryId: linkedCategory }
}
const initial = linkedFilters(route.query)
if (initial) {
    Object.assign(store, initial)
    router.replace({ query: {} })
}

onMounted(async () => {
    await Promise.all([store.search(), store.fetchCategories(), connections.connections ? Promise.resolve() : connections.fetch()])
})

// Filters write through to the store; typing waits a moment before searching
const query = ref(store.q)
let typing: ReturnType<typeof setTimeout> | undefined
watch(query, value => {
    clearTimeout(typing)
    if ((value ?? '') === store.q) return
    typing = setTimeout(() => store.setFilters({ q: value ?? '' }), 350)
})

watch(() => route.query, async q => {
    const filters = linkedFilters(q)
    if (!filters) return
    Object.assign(store, filters)
    query.value = filters.q
    router.replace({ query: {} })
    await store.search()
})

const month = computed({ get: () => store.month, set: v => store.setFilters({ month: v }) })
const accountId = computed({ get: () => store.accountId, set: v => store.setFilters({ accountId: v ?? null }) })
const categoryId = computed({ get: () => store.categoryId, set: v => store.setFilters({ categoryId: v ?? null }) })
const view = computed({ get: () => store.view, set: (v: TransactionView) => store.setFilters({ view: v }) })
const page = computed({ get: () => store.page, set: v => { store.page = v; store.search() } })

const months = computed(() => {
    const items = [{ title: 'All time', value: '' }]
    const d = moment().startOf('month')
    for (let i = 0; i < 13; i++) {
        items.push({ title: d.format('MMMM YYYY'), value: d.format('YYYY-MM') })
        d.subtract(1, 'month')
    }
    // A linked date range, or a month outside that list (a future budget, an old one), still gets a name
    if (store.month.includes('..')) {
        const [from, to] = store.month.split('..')
        items.splice(1, 0, { title: `${moment(from).format('MMM D, YYYY')} – ${moment(to).format('MMM D, YYYY')}`, value: store.month })
    } else if (store.month && !items.some(i => i.value === store.month)) {
        items.splice(1, 0, { title: moment(`${store.month}-01`).format('MMMM YYYY'), value: store.month })
    }
    return items
})

const accountItems = computed(() => (connections.connections ?? []).flatMap(c =>
    c.accounts.map(a => ({ title: `${a.name}${a.mask ? ` ••${a.mask}` : ''}`, value: a.financialAccountId }))))

const activeCategories = computed(() => store.categories.filter(c => !c.isArchived))
const categoryFilterItems = computed(() => [
    { title: 'No category', value: 0 },
    ...activeCategories.value.map(c => ({ title: c.name, value: c.financialCategoryId })),
])

const views: { title: string, value: TransactionView }[] = [
    { title: 'All', value: 'all' },
    { title: 'Needs a look', value: 'needsLook' },
    { title: 'Spending', value: 'spending' },
    { title: 'Not counted', value: 'notCounted' },
    { title: 'Pending', value: 'pending' },
]

const quick = (t: Transaction) => t.treatment === 'Spending' && !t.splits.length
const needsCategory = (t: Transaction) => quick(t) && t.isCounted && !t.category

const treatmentNames: Record<Treatment, string> = { Spending: 'Spending', Refund: 'Refund', Transfer: 'Transfer', CardPayment: 'Card payment', Income: 'Income', Hidden: 'Hidden' }

function labelFor (t: Transaction) {
    if (t.splits.length) return `Split ${t.splits.length} ways`
    return t.treatment === 'Refund' && t.category ? `Refund, ${t.category.name}` : treatmentNames[t.treatment]
}

// ---- changes made right on a row ----

const saving = ref<number | null>(null)

async function change (t: Transaction, update: Omit<TransactionUpdate, 'id'>, done: string) {
    if (saving.value) return
    saving.value = t.id
    const problem = await store.update({ id: t.id, ...update })
    saving.value = null
    if (problem) store.error = problem
    else notify(done)
}

/** The category just chosen, shown while it saves. One that doesn't go through goes back to what's saved. */
const picking = ref<{ id: number, categoryId: number } | null>(null)

async function pick (t: Transaction, categoryId: number) {
    const category = activeCategories.value.find(c => c.financialCategoryId === categoryId)
    if (!category || saving.value || categoryId === t.category?.financialCategoryId) return
    picking.value = { id: t.id, categoryId }
    await change(t, { categoryId }, `${t.merchant_name || t.name} is now ${category.name}`)
    picking.value = null
}

const fine = (t: Transaction) => change(t, { accountChecked: true }, 'Got it. This one won’t be flagged again.')

function select (t: Transaction) {
    store.selectedId = t.id
}

function toggleChecked (id: number, on: boolean) {
    checked.value = on ? [...checked.value, id] : checked.value.filter(x => x !== id)
}

const snack = reactive({ open: false, text: '' })

function notify (text: string) {
    snack.text = text
    snack.open = true
}

/** The change being made to every checked row */
const bulk = ref<'category' | 'hide' | null>(null)

async function applyBulk (category: number | null, treatment: Treatment | null) {
    const count = checked.value.length
    const what = `${count} transaction${count === 1 ? '' : 's'}`
    const target = treatment === 'Hidden' ? 'hidden' : `assigned to ${store.categories.find(c => c.financialCategoryId === category)?.name ?? 'a category'}`
    bulk.value = treatment ? 'hide' : 'category'
    if (await store.bulkUpdate(checked.value, category, treatment)) notify(`${what} ${target}`)
    bulk.value = null
    checked.value = []
    bulkCategory.value = null
}

function money (amount: number) {
    const text = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(Math.abs(amount))
    return amount < 0 ? `−${text}` : text
}
</script>

<style scoped>
.filters {
    display: grid;
    grid-template-columns: minmax(0, 2fr) repeat(3, minmax(0, 1fr));
    gap: 8px;
}

@media (max-width: 760px) {
    .filters {
        grid-template-columns: minmax(0, 1fr);
    }
}

.layout {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 20px;
    align-items: start;
}

.layout--with-detail {
    grid-template-columns: minmax(0, 1fr) 360px;
}

.detail-col {
    position: sticky;
    top: 80px;
}

.min-width-0 {
    min-width: 0;
}

.list {
    border-top: 2px solid rgb(var(--v-theme-rule));
    position: relative;
}

.list--refreshing .row {
    opacity: 0.5;
    pointer-events: none;
    transition: opacity 0.15s ease;
}

.row {
    display: grid;
    grid-template-columns: 32px 52px minmax(0, 1fr) 190px 104px;
    gap: 4px 12px;
    align-items: center;
    padding: 9px 10px 9px 4px;
    cursor: pointer;
}

/* Needs a category, or is on a card you didn't expect */
.row--look {
    background: rgb(var(--v-theme-surface-raised));
}

.open {
    display: block;
    max-width: 100%;
    text-align: left;
    font-weight: 500;
}

.pick :deep(.v-field) {
    --v-field-padding-start: 10px;
    --v-field-padding-end: 8px;
}

@media (max-width: 600px) {
    .row {
        grid-template-columns: 28px 44px minmax(0, 1fr) auto;
    }

    .row .category {
        grid-column: 3 / -1;
        grid-row: 2;
    }
}

.row + .row {
    border-top: 1px solid rgb(var(--v-theme-border));
}

/* Vuetify places selection controls in a named "control" area meant for its form layout; here it's a plain cell */
.row .check {
    grid-area: auto;
    flex: none;
}

.row:hover {
    background: rgb(var(--v-theme-surface-raised));
}

.row--selected {
    background: rgba(var(--v-theme-primary), 0.08);
    box-shadow: inset 3px 0 0 rgb(var(--v-theme-primary));
}

.row--muted {
    opacity: 0.68;
}

.bulk {
    border: 1px solid rgba(var(--v-theme-primary), 0.4);
    background: rgba(var(--v-theme-primary), 0.06);
}

.bulk-field {
    min-width: 200px;
    max-width: 280px;
}
</style>
