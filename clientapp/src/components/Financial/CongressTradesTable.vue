<!-- Every trade members disclosed, one row each, a page at a time (docs/congress-trades-plan.md, "The page, easier to
     read"): a search, filters, numbered pages, and the chosen trade read out in words beside the table. On a narrow
     screen each trade is a card written as a sentence, opening in place. Elysian filters and counts; the page shows.
     It has /markets/congress/trades to itself, which titles it and keeps its filters in the address. -->
<template>
    <section id="trades" ref="root" class="panel" aria-label="Stock trades, newest disclosure first">

        <div class="d-flex flex-column ga-3">
            <v-text-field v-model="search" label="Search a member or a stock" placeholder="A member’s name, a company or a ticker"
                prepend-inner-icon="mdi-magnify" variant="outlined" density="comfortable" clearable hide-details class="search"
                autocomplete="off" maxlength="100" />

            <div class="d-flex flex-wrap align-center ga-3">
                <v-btn-toggle :model-value="store.filter.chamber ?? 'both'" density="compact" variant="outlined" divided mandatory color="primary"
                    aria-label="Chamber" @update:model-value="(v: string) => store.setFilter({ chamber: v === 'house' || v === 'senate' ? v : null })">
                    <v-btn value="both" class="text-none">Both</v-btn>
                    <v-btn value="house" class="text-none">House</v-btn>
                    <v-btn value="senate" class="text-none">Senate</v-btn>
                </v-btn-toggle>
                <v-btn-toggle :model-value="store.filter.type ?? 'all'" density="compact" variant="outlined" divided mandatory color="primary"
                    aria-label="Bought or sold" @update:model-value="(v: string) => store.setFilter({ type: v === 'purchase' || v === 'sale' ? v : null })">
                    <v-btn value="all" class="text-none">Bought or sold</v-btn>
                    <v-btn value="purchase" class="text-none">Bought</v-btn>
                    <v-btn value="sale" class="text-none">Sold</v-btn>
                </v-btn-toggle>
                <v-btn-toggle :model-value="store.filter.days ?? 'all'" density="compact" variant="outlined" divided mandatory color="primary"
                    aria-label="Disclosed in the last" :disabled="!!store.filter.filing" @update:model-value="setDays">
                    <v-btn :value="30" class="text-none">30 days</v-btn>
                    <v-btn :value="90" class="text-none">90 days</v-btn>
                    <v-btn :value="365" class="text-none">A year</v-btn>
                    <v-btn value="all" class="text-none">All</v-btn>
                </v-btn-toggle>
            </div>
            <div class="d-flex flex-wrap align-center ga-6">
                <v-switch :model-value="store.filter.mine" label="Only stocks I hold or watch" color="primary" density="compact" hide-details inset
                    @update:model-value="(v: boolean | null) => store.setFilter({ mine: !!v })" />
                <v-switch :model-value="store.filter.linked" label="Only trades with links" color="primary" density="compact" hide-details inset
                    @update:model-value="(v: boolean | null) => store.setFilter({ linked: !!v })" />
            </div>

            <div class="d-flex flex-wrap align-center ga-3">
                <strong v-if="list" class="text-body-1">{{ resultText }}</strong>
                <v-chip v-if="store.filter.filing" closable variant="outlined" close-label="Show every filing"
                    @click:close="store.setFilter({ filing: null })">
                    {{ store.filter.filing.name }}’s filing of {{ shortDate(store.filter.filing.on) }}
                </v-chip>
                <v-btn v-if="store.filtered" variant="text" :ripple="false" class="link" @click="clearAll">Clear all filters</v-btn>
            </div>
        </div>

        <v-skeleton-loader v-if="!list && !store.listError" type="table-heading, table-row-divider@5" />
        <div v-else-if="!list" class="d-flex flex-wrap align-center ga-3">
            <span class="dim">{{ store.listError }}</span>
            <v-btn variant="outlined" class="text-none" :loading="store.listLoading" @click="store.loadList()">Try again</v-btn>
        </div>

        <template v-else>
            <v-progress-linear :active="store.listLoading" indeterminate color="primary" height="2" />
            <p v-if="store.listError" class="dim">{{ store.listError }}</p>

            <p v-if="!list.rows.length && !store.listLoading" class="dim empty">
                <template v-if="!store.filtered && list.total === 0 && !asOfTrades">Trades come in twice a day. The first are on their way.</template>
                <template v-else-if="!store.filtered && list.total === 0">No trades were disclosed in the last 90 days.</template>
                <template v-else>
                    No trades match. Try another name or stock, or
                    <v-btn variant="text" :ripple="false" class="link" @click="clearAll">clear the filters</v-btn>.
                </template>
            </p>

            <!-- Wide: one fact per column, the chosen trade in words beside it -->
            <div v-else-if="wide" class="split" :class="{ busy: store.listLoading }">
                <div class="scroll">
                    <table class="trades">
                        <thead>
                            <tr>
                                <th scope="col">Who</th>
                                <th scope="col" class="nw">Bought or sold</th>
                                <th scope="col">Stock</th>
                                <th scope="col">When</th>
                                <th scope="col">On the record</th>
                            </tr>
                        </thead>
                        <tbody>
                            <tr v-for="r in list.rows" :key="r.trade.id" :class="{ on: r.trade.id === store.selected }" @click="store.selected = r.trade.id">
                                <td>
                                    <button type="button" class="who" :aria-pressed="r.trade.id === store.selected" @click.stop="store.selected = r.trade.id">
                                        {{ r.member.name }}
                                    </button>
                                    <div class="text-muted nw">{{ seat(r.member) }}{{ r.member.party ? ` · ${r.member.party}` : '' }}</div>
                                </td>
                                <td>
                                    <span class="d-inline-flex align-center ga-2 font-weight-bold">
                                        <span class="dot" :class="kind(r.trade.type)" aria-hidden="true" />{{ tradeType(r.trade.type) }}
                                    </span>
                                    <div class="nw">{{ shortRange(r.trade.amountRange) }}</div>
                                </td>
                                <td>
                                    <span class="font-weight-bold">{{ r.trade.ticker }}</span>
                                    <span v-if="r.trade.held || r.trade.watching" class="tag ml-2">{{ r.trade.held ? 'You hold it' : 'You watch it' }}</span>
                                    <div class="text-muted asset" :title="r.trade.asset">{{ r.trade.asset }}</div>
                                </td>
                                <td>
                                    <div class="nw">Traded {{ day(r.trade.transactionDate) }}</div>
                                    <div class="text-muted nw">Disclosed {{ day(r.trade.disclosureDate) }} · {{ r.trade.daysToDisclose }} days</div>
                                    <span v-if="r.trade.daysToDisclose > limitDays" class="tag text-warning mt-1">Past the {{ limitDays }} days</span>
                                </td>
                                <td><span class="record" :class="`record--${r.trade.related.state}`">{{ recordLabel(r) }}</span></td>
                            </tr>
                        </tbody>
                    </table>
                </div>
                <aside v-if="store.selectedRow" class="aside" aria-label="The chosen trade">
                    <CongressTradeWords :row="store.selectedRow" :limit-days="limitDays" :waiting="waitingFor(store.selectedRow)"
                        :in-filing="!!store.filter.filing" @filing="showFiling(store.selectedRow)" @choose="choose" />
                </aside>
            </div>

            <!-- Narrow: each trade a card written as a sentence, opening in place -->
            <ul v-else class="plain cards" :class="{ busy: store.listLoading }">
                <li v-for="r in list.rows" :key="r.trade.id" class="card">
                    <button type="button" class="card__head" :aria-expanded="r.trade.id === open" @click="open = open === r.trade.id ? null : r.trade.id">
                        <span class="d-flex justify-space-between align-baseline ga-2">
                            <strong>{{ r.member.name }}</strong>
                            <span class="text-caption text-muted">{{ seat(r.member) }}</span>
                        </span>
                        <span class="d-flex align-center ga-2 flex-wrap">
                            <span class="dot" :class="kind(r.trade.type)" aria-hidden="true" />{{ tradeType(r.trade.type) }}
                            <strong>{{ r.trade.ticker }}</strong>
                            <span class="text-muted asset">{{ r.trade.asset }}</span>
                        </span>
                        <span class="text-body-2 text-muted">{{ r.trade.amountRange }} · traded {{ shortDate(r.trade.transactionDate) }}</span>
                        <span class="d-flex justify-space-between align-center ga-2">
                            <span class="text-caption" :class="r.trade.daysToDisclose > limitDays ? 'text-warning' : 'text-muted'">
                                Disclosed {{ shortDate(r.trade.disclosureDate) }}, {{ r.trade.daysToDisclose }} days later{{ r.trade.daysToDisclose > limitDays ? ` (past ${limitDays})` : '' }}
                            </span>
                            <span class="record" :class="`record--${r.trade.related.state}`">{{ recordLabel(r) }}</span>
                        </span>
                    </button>
                    <div v-if="r.trade.id === open" class="card__body">
                        <CongressTradeWords :row="r" :limit-days="limitDays" :waiting="waitingFor(r)" :in-filing="!!store.filter.filing"
                            @filing="showFiling(r)" @choose="choose" />
                    </div>
                </li>
            </ul>

            <div v-if="list.total > 0" class="pager">
                <span class="text-body-2 text-muted">{{ rangeText }}</span>
                <v-pagination v-if="pageCount > 1" :model-value="list.page" :length="pageCount" :total-visible="wide ? 7 : 3" density="comfortable"
                    :disabled="store.listLoading" aria-label="Pages of trades" @update:model-value="goTo" />
                <div class="d-flex align-center ga-2 text-body-2 text-muted">
                    <span id="page-size">A page:</span>
                    <v-btn-toggle :model-value="store.filter.size" density="compact" variant="outlined" divided mandatory color="primary"
                        aria-labelledby="page-size" @update:model-value="(v: 10 | 25 | 50) => store.setFilter({ size: v })">
                        <v-btn :value="10">10</v-btn>
                        <v-btn :value="25">25</v-btn>
                        <v-btn :value="50">50</v-btn>
                    </v-btn-toggle>
                </div>
            </div>
        </template>

        <p class="dim">
            Amounts are the ranges members report, not exact figures. A trade can be a spouse’s or a child’s, or made by a
            broker. The law asks for disclosure within {{ limitDays }} days.
        </p>
    </section>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useDisplay } from 'vuetify'
import { shortDate } from '@/composables/budgetFormat'
import { seat, type TradeRow, tradeType } from '@/services/congressTrades.service'
import { DEFAULT_FILTER, type ReviewTab, useCongressTradesStore } from '@/store/congressTrades'

defineProps<{ limitDays: number, asOfTrades: string | null }>()

const store = useCongressTradesStore()
const router = useRouter()
const display = useDisplay()
// The table needs room beside the read-out, so the space the section has decides, not the window: the money
// drawer takes some of it. Until the first measure, the window size guesses.
const root = ref<HTMLElement>()
const width = ref<number | null>(null)
const wide = computed(() => width.value === null ? display.lgAndUp.value : width.value >= 1040)
let observer: ResizeObserver | undefined
onMounted(() => {
    if (!root.value) return
    observer = new ResizeObserver(e => { width.value = Math.floor(e[0].contentRect.width) })
    observer.observe(root.value)
})
onBeforeUnmount(() => observer?.disconnect())
const list = computed(() => store.list)

/** The card open on a narrow screen */
const open = ref<number | null>(null)

// The search waits for a pause in typing, and a blank box is no search
const search = ref(store.filter.search)
let typing: ReturnType<typeof setTimeout> | undefined
watch(search, value => {
    clearTimeout(typing)
    typing = setTimeout(() => {
        const text = (value ?? '').trim()
        if (text !== store.filter.search) store.setFilter({ search: text, filing: null })
    }, 350)
})
// The address can change the search too (Back, or a link to a stock's trades): the box shows it
watch(() => store.filter.search, text => {
    if (text !== (search.value ?? '').trim()) {
        clearTimeout(typing)
        search.value = text
    }
})

const setDays = (v: number | string) => store.setFilter({ days: v === 30 || v === 90 || v === 365 ? v : null })

const clearAll = () => {
    clearTimeout(typing)
    search.value = DEFAULT_FILTER.search
    store.clearFilters()
}

const pageCount = computed(() => list.value ? Math.max(1, Math.ceil(list.value.total / list.value.pageSize)) : 1)

const goTo = async (page: number) => {
    open.value = null
    await store.goTo(page)
    await nextTick()
    document.querySelector('#trades')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

/** "$100,001 - $250,000" as "$100K–$250K": the column has room for the size, and the read-out gives the range as filed */
const shortRange = (range: string) => {
    const parts = range.split(' - ').map(p => Number(p.replace(/[$,]/g, '')))
    if (parts.length !== 2 || parts.some(n => !Number.isFinite(n) || n <= 0)) return range
    // Down to a tenth, so $1,001 reads $1K and $1,500,000 reads $1.5M
    const size = (n: number) => n >= 1_000_000 ? `$${Math.floor(n / 100_000) / 10}M` : n >= 1000 ? `$${Math.floor(n / 100) / 10}K` : `$${n}`
    return `${size(parts[0])}–${size(parts[1])}`
}

/** "Dec 2", with the year only when it isn't this one */
const day = (iso: string) => iso.startsWith(`${new Date().getFullYear()}-`) ? shortDate(iso) : `${shortDate(iso)}, ${iso.slice(0, 4)}`

const plural = (n: number, one: string, many: string) => `${n.toLocaleString('en-US')} ${n === 1 ? one : many}`

const resultText = computed(() => {
    const total = list.value?.total ?? 0
    const f = store.filter
    if (f.filing) return plural(total, 'trade in this filing', 'trades in this filing')
    const when = f.days === 30 ? ' disclosed in the last 30 days' : f.days === 90 ? ' disclosed in the last 90 days' : f.days === 365 ? ' disclosed in the last year' : ''
    return `${plural(total, 'trade', 'trades')}${when}`
})

const rangeText = computed(() => {
    const l = list.value
    if (!l || l.total === 0) return ''
    const first = (l.page - 1) * l.pageSize + 1
    const last = Math.min(l.total, first + l.rows.length - 1)
    return l.rows.length ? `${first.toLocaleString('en-US')}–${last.toLocaleString('en-US')} of ${plural(l.total, 'trade', 'trades')}` : `None on this page of ${plural(l.total, 'trade', 'trades')}`
})

const kind = (type: string) => {
    const t = tradeType(type)
    return t === 'Bought' ? 'dot--bought' : t.startsWith('Sold') ? 'dot--sold' : 'dot--other'
}

const recordLabel = (r: TradeRow) => {
    const related = r.trade.related
    if (related.state === 'links') return related.links.length === 1 ? '1 link' : `${related.links.length} links`
    return related.state === 'none' ? 'Nothing found' : 'Not checked'
}

/** The choice that would let a trade be checked, when one waits for the person */
const waitingFor = (r: TradeRow): 'who' | 'names' | null => {
    const review = store.review
    if (!review || r.trade.related.state !== 'notChecked') return null
    if (review.members.some(m => m.slug === r.member.slug)) return 'who'
    if (review.clients.some(c => c.ticker === r.trade.ticker && c.status === 'suggested')) return 'names'
    return null
}

const showFiling = (r: TradeRow) => {
    clearTimeout(typing)
    search.value = ''
    store.setFilter({ filing: { slug: r.member.slug, name: r.member.name, on: r.trade.disclosureDate }, search: '' })
}

/** "Choose it in Needs your choice": that page, on the tab with the choice */
const choose = (tab: ReviewTab) => router.push({ path: '/markets/congress/review', query: { tab } })

</script>

<style scoped>
.search {
    max-width: 560px;
}

.split {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 300px;
    gap: 20px;
    align-items: start;
}

.nw {
    white-space: nowrap;
}

.busy {
    opacity: 0.6;
    transition: opacity 0.2s;
}

.trades {
    width: 100%;
    min-width: 680px;
    border-collapse: collapse;
    font-size: 0.875rem;
    font-variant-numeric: tabular-nums;
}

.trades th {
    padding: 8px;
    font-weight: 500;
    text-align: left;
    color: rgb(var(--v-theme-subtle));
    border-bottom: 1px solid rgb(var(--v-theme-rule));
}

.trades td {
    padding: 10px 8px;
    vertical-align: top;
    border-bottom: 1px solid rgb(var(--v-theme-border));
}

.trades tbody tr {
    cursor: pointer;
}

.trades tbody tr:hover td {
    background: rgb(var(--v-theme-surface-raised));
}

.trades tbody tr.on td {
    background: rgb(var(--v-theme-surface-raised));
}

.trades tbody tr.on td:first-child {
    box-shadow: inset 3px 0 rgb(var(--v-theme-primary));
}

.who {
    padding: 0;
    font-size: 0.9375rem;
    font-weight: 600;
    text-align: left;
    text-decoration: underline;
    text-decoration-color: rgb(var(--v-theme-border));
    text-underline-offset: 3px;
    color: inherit;
}

.asset {
    display: block;
    max-width: 17ch;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

/* Bought and sold: two chart colors, always with the word beside them */
.dot {
    display: inline-block;
    flex: none;
    width: 9px;
    height: 9px;
    border-radius: 50%;
}

.dot--bought {
    background: rgb(var(--v-theme-chart-1));
}

.dot--sold {
    background: rgb(var(--v-theme-chart-2));
}

.dot--other {
    background: rgb(var(--v-theme-subtle));
}

/* The three looks never resemble each other: links solid, nothing found quiet, not checked dashed in italics */
.record {
    display: inline-block;
    padding: 2px 8px;
    font-size: 0.8125rem;
    white-space: nowrap;
}

.record--links {
    font-weight: 600;
    border: 1px solid rgb(var(--v-theme-rule));
}

.record--none {
    color: rgb(var(--v-theme-muted));
    border: 1px solid rgb(var(--v-theme-border));
}

.record--notChecked {
    font-style: italic;
    color: rgb(var(--v-theme-muted));
    border: 1px dashed rgb(var(--v-theme-subtle));
}

.aside {
    position: sticky;
    top: 80px;
    padding: 18px 20px;
    border: 1px solid rgb(var(--v-theme-border));
}

.cards {
    display: flex;
    flex-direction: column;
    gap: 12px;
}

.card {
    border: 1px solid rgb(var(--v-theme-border));
}

.card__head {
    display: flex;
    flex-direction: column;
    gap: 6px;
    width: 100%;
    padding: 12px 14px;
    text-align: left;
    color: inherit;
}

.card__head[aria-expanded="true"] {
    background: rgb(var(--v-theme-surface-raised));
}

.card__body {
    padding: 14px;
    border-top: 1px solid rgb(var(--v-theme-border));
}

.pager {
    display: flex;
    flex-wrap: wrap;
    gap: 12px 20px;
    align-items: center;
    justify-content: space-between;
}

.empty {
    padding: 16px 0;
    border-top: 1px solid rgb(var(--v-theme-border));
}
</style>
