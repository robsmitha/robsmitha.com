<!-- One stock's or fund's page (docs/investments-plan.md, phase 4; two years of closes and dividends from
     docs/investments-data-plan.md, Phase 5), at /markets/stocks/:symbol. Declared in
     router/index.ts, not under pages/, so it isn't a child of /markets and gets the markets layout once. -->
<template>
    <MoneyPage :title="title" :sub="sub" :error="store.error" :loading="!d && !store.notFound && (store.loading || !store.error)">
        <template #before>
            <v-btn icon="mdi-arrow-left" variant="text" size="small" to="/markets" aria-label="Back to Investments" />
        </template>
        <template v-if="d" #actions>
            <!-- Opens the drawer, which knows this stock from the page it's on -->
            <v-btn v-if="assistant.available" variant="outlined" class="text-none" prepend-icon="mdi-star-four-points-outline" @click="assistant.toggle(true)">
                Ask about {{ d.symbol }}
            </v-btn>
            <v-btn v-if="!d.position" :color="d.watching ? undefined : 'primary'" :variant="d.watching ? 'outlined' : 'flat'" class="text-none"
                :prepend-icon="d.watching ? 'mdi-eye-off-outline' : 'mdi-eye-outline'" :loading="store.busy" @click="store.toggleWatch">
                {{ d.watching ? 'Stop watching' : 'Watch' }}
            </v-btn>
        </template>

        <div v-if="store.notFound" class="card pa-6 text-center">
            <p class="text-body-1 text-high-emphasis mb-1">Finnhub doesn’t have {{ symbol.toUpperCase() }} as a US stock or fund</p>
            <p class="text-body-2 text-muted mb-4">Check the symbol, or search for it from your watch list.</p>
            <v-btn color="primary" variant="flat" class="text-none" to="/markets">Back to Investments</v-btn>
        </div>

        <template v-if="d">
            <v-alert v-if="store.watchError" type="warning" variant="tonal" density="compact" role="alert">{{ store.watchError }}</v-alert>
            <v-alert v-if="d.providerDown" type="warning" variant="tonal" density="compact">
                Finnhub isn’t answering for some of this right now, so some figures are older or missing.
            </v-alert>
            <v-alert v-else-if="waitingLong" type="info" variant="tonal" density="compact">
                Waiting on Finnhub’s limit for some figures. They fill in on their own in a moment.
            </v-alert>

            <dl class="figs">
                <div>
                    <dt>Price</dt>
                    <dd v-if="d.quote" class="text-high-emphasis" :class="{ 'text-muted': d.quote.source !== 'live' }">{{ money(d.quote.price) }}</dd>
                    <dd v-else class="text-subtle">{{ waiting('quote') ? '…' : '—' }}</dd>
                    <small>{{ priceNote }}</small>
                </div>
                <div>
                    <dt>Today</dt>
                    <dd :class="moveClass(d.quote?.changePercent)">{{ signedPercent(d.quote?.changePercent) }}</dd>
                    <small>{{ d.quote?.change == null ? '—' : `${signedMoney(d.quote.change)} a share` }}{{ spyNote }}</small>
                </div>
                <template v-if="p">
                    <div>
                        <dt>Yours is worth</dt>
                        <dd class="text-high-emphasis">{{ money(p.worth) }}</dd>
                        <small>{{ shares(p.shares) }}, {{ p.weightPercent.toFixed(1) }}% of your investments</small>
                    </div>
                    <div>
                        <dt>Gain since you bought</dt>
                        <dd :class="moveClass(p.gain)">{{ signedMoney(p.gain) }}</dd>
                        <small>{{ p.averageCost == null ? 'What you paid isn’t known' : `${signedPercent(p.gainPercent)}, at ${money(p.averageCost)} a share` }}</small>
                    </div>
                </template>
            </dl>
            <p v-if="p?.note" class="dim mt-n4 mb-0">{{ p.note }}</p>
            <p v-if="p && p.accounts.length > 1" class="dim mt-n4 mb-0">
                In {{ p.accounts.map(a => `${a.name}${a.mask ? ` ••${a.mask}` : ''} (${shares(a.shares)})`).join(', ') }}
            </p>

            <EarningsPreviewPanel v-if="d.kind === 'stock'" :key="`report-${d.symbol}`" :symbol="d.symbol" :expecting="reportNear" />
            <StockNotePanel :key="`note-${d.symbol}`" :symbol="d.symbol" :owned="!!p" :watching="d.watching" />

            <section class="panel" aria-labelledby="closes">
                <div class="panel-head">
                    <h2 id="closes">Price history</h2>
                    <span class="dim">Daily closes, adjusted for splits</span>
                </div>
                <p v-if="history === 'loading'" class="dim mb-0">
                    Loading two years of closes. This takes about {{ readyIn }} minutes for a new stock.
                </p>
                <p v-else-if="history === 'not-tracked'" class="dim mb-0">
                    <v-btn variant="text" :ripple="false" class="link" :loading="store.busy" @click="store.toggleWatch">Watch {{ d.symbol }}</v-btn>
                    to load two years of closes.
                </p>
                <p v-else-if="history === 'not-on-massive' && d.closes.length" class="dim mb-0">
                    Massive doesn’t have daily closes for {{ d.symbol }}. This shows the closes saved since {{ shortDate(d.closes[0].date) }}.
                </p>
                <p v-else-if="history === 'unavailable'" class="dim mb-0">
                    Massive isn’t answering for {{ d.symbol }} right now. This shows the closes saved so far.
                </p>
                <template v-if="d.closes.length > 1">
                    <v-btn-toggle v-model="selected" mandatory divided density="compact" variant="outlined" class="ranges" aria-label="How far back">
                        <v-btn v-for="r in ranges" :key="r.key" :value="r.key" :disabled="!r.enabled" class="text-none" size="small">{{ r.key }}</v-btn>
                    </v-btn-toggle>
                    <CloseChart :closes="shown" :gaps="d.gaps" :live="live" :average-cost="p?.averageCost" />
                </template>
                <v-skeleton-loader v-else-if="history === 'loading'" type="image" />
                <p v-else class="dim mb-0">{{ closesNote }}</p>
                <p v-if="underChart" class="dim mb-0">{{ underChart }}</p>
            </section>

            <div class="cols">
                <section class="panel" aria-labelledby="returns">
                    <div class="panel-head">
                        <h2 id="returns">Against the S&amp;P 500</h2>
                        <span class="dim">To the last close</span>
                    </div>
                    <v-skeleton-loader v-if="waiting('returns') && !d.returns.some(r => r.own != null)" type="list-item-two-line, list-item-two-line" />
                    <ReturnsChart v-else :symbol="d.symbol" :returns="d.returns" />
                </section>

                <section class="panel" aria-labelledby="range">
                    <div class="panel-head">
                        <h2 id="range">52-week range</h2>
                    </div>
                    <template v-if="d.range52">
                        <RangeBar :range="d.range52" :price="d.quote?.price" ends />
                        <p class="dim mb-0">{{ rangeNote }}</p>
                    </template>
                    <v-skeleton-loader v-else-if="waiting('returns')" type="list-item" />
                    <p v-else class="dim mb-0">Finnhub has no 52-week range for {{ d.symbol }}.</p>
                </section>
            </div>

            <template v-if="d.kind === 'stock'">
                <div class="cols">
                    <section class="panel" aria-labelledby="eps">
                        <div class="panel-head">
                            <h2 id="eps">Earnings per share</h2>
                        </div>
                        <p v-if="d.nextReport" class="text-body-2 mb-0">
                            Next report {{ dayDate(d.nextReport.date) }}{{ hourText }}{{ d.nextReport.epsExpected == null ? '' : `, ${money(d.nextReport.epsExpected)} a share expected` }}.
                        </p>
                        <v-skeleton-loader v-if="waiting('eps') && !d.eps?.length" type="table-row, table-row" />
                        <EpsTable v-else-if="d.eps?.length" :eps="d.eps" />
                        <p v-else class="dim mb-0">Finnhub has no earnings reports for {{ d.symbol }}.</p>
                    </section>

                    <section class="panel" aria-labelledby="ratings">
                        <div class="panel-head">
                            <h2 id="ratings">What analysts say</h2>
                        </div>
                        <v-skeleton-loader v-if="waiting('ratings') && !d.ratings" type="list-item-two-line, list-item-two-line" />
                        <RatingsBar v-else-if="d.ratings" :now="d.ratings.now" :before="d.ratings.before" />
                        <p v-else class="dim mb-0">No analysts’ ratings from Finnhub for {{ d.symbol }}.</p>
                    </section>
                </div>

                <section v-if="d.keyNumbers" class="panel" aria-labelledby="keys">
                    <div class="panel-head">
                        <h2 id="keys">Key numbers</h2>
                        <span class="dim">Over the last 12 months</span>
                    </div>
                    <KeyNumbers :numbers="d.keyNumbers" />
                    <p v-if="dividendLine" class="dim mb-0">{{ dividendLine }}</p>
                </section>

                <section class="panel" aria-labelledby="insiders">
                    <div class="panel-head">
                        <h2 id="insiders">Insiders</h2>
                        <span class="dim">Last 90 days</span>
                    </div>
                    <v-skeleton-loader v-if="waiting('insiders') && !d.insiders?.length" type="list-item-two-line, list-item-two-line" />
                    <InsiderList v-else-if="d.insiders" :trades="d.insiders" :net="d.insiderNet90Days" />
                </section>

                <section class="panel" aria-labelledby="filings">
                    <div class="panel-head">
                        <h2 id="filings">Filings with the SEC</h2>
                        <span class="dim">Last 90 days</span>
                    </div>
                    <v-skeleton-loader v-if="waiting('filings') && !d.filings?.length" type="list-item-two-line, list-item-two-line" />
                    <FilingList v-else-if="d.filings" :filings="d.filings" />
                </section>
            </template>
            <p v-else class="dim mb-0">A fund has no earnings, analysts’ ratings, insiders or company filings, so they aren’t shown.</p>

            <!-- Under Key numbers when there are any; otherwise (a fund) on its own -->
            <section v-if="dividendLine && !(d.kind === 'stock' && d.keyNumbers)" class="panel" aria-labelledby="dividends">
                <div class="panel-head">
                    <h2 id="dividends">Dividends</h2>
                </div>
                <p class="dim mb-0">{{ dividendLine }}</p>
            </section>

            <section class="panel" aria-labelledby="news">
                <div class="panel-head">
                    <h2 id="news">News</h2>
                    <span class="dim">Last 3 days</span>
                </div>
                <InvestmentNews :symbol="d.symbol" />
            </section>
        </template>
    </MoneyPage>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { clockTime, dayDate, money, moveClass, shortDate, signedMoney, signedPercent } from '@/composables/budgetFormat'
import type { StockPart } from '@/services/investments.service'
import { useInvestmentStockStore } from '@/store/investmentStock'
import { useAssistantStore } from '@/store/assistant'

const props = defineProps<{ symbol: string }>()
const store = useInvestmentStockStore()
const assistant = useAssistantStore()
const d = computed(() => store.data)
const p = computed(() => d.value?.position ?? null)

const title = computed(() => d.value?.symbol ?? props.symbol.toUpperCase())
const sub = computed(() => d.value ? [d.value.name !== d.value.symbol ? d.value.name : null, d.value.kind === 'fund' ? 'Fund' : null,
    d.value.exchange, d.value.industry].filter(Boolean).join(' · ') : null)

const waiting = (part: StockPart) => !!d.value?.pending.includes(part)

const shares = (n: number) => `${n.toLocaleString('en-US', { maximumFractionDigits: 4 })} ${n === 1 ? 'share' : 'shares'}`

const priceNote = computed(() => {
    const q = d.value?.quote
    if (!q) return waiting('quote') ? 'Waiting for a live price' : 'No live price'
    const time = `${clockTime(q.at)}${d.value!.market.isOpen ? '' : `, ${shortDate(q.at.slice(0, 10))}`}`
    return q.source === 'live' ? `As of ${time}` : `From ${time}. Finnhub isn’t answering.`
})

const spyNote = computed(() => d.value?.spyChangePercent == null ? '' : `; the S&P 500 ${signedPercent(d.value.spyChangePercent)}`)

/** Today's price after the last close, while the market is open */
const live = computed(() => d.value?.quote && d.value.market.isOpen ? { date: d.value.market.sessionDate, price: d.value.quote.price } : null)

// Price history: the server sends up to two years of closes; the range only slices them, so changing it asks for nothing
type RangeKey = '1M' | '3M' | '6M' | '1Y' | '2Y'
const RANGES: { key: RangeKey, months: number }[] = [
    { key: '1M', months: 1 }, { key: '3M', months: 3 }, { key: '6M', months: 6 }, { key: '1Y', months: 12 }, { key: '2Y', months: 24 },
]
const range = ref<RangeKey>('1Y')

/** Days since 1970 from yyyy-mm-dd, with no time zone */
const dayNumber = (iso: string) => Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) / 86_400_000

/** yyyy-mm-dd, the given number of months before */
function monthsBefore (iso: string, months: number) {
    const d = new Date(Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1 - months, +iso.slice(8, 10)))
    return d.toISOString().slice(0, 10)
}

/** Enabled when the closes reach back that far (within a week: two years back can land on a weekend or holiday) */
const ranges = computed(() => {
    const c = d.value?.closes ?? []
    const first = c[0]?.date
    const last = c.at(-1)?.date
    const list = RANGES.map(r => ({ ...r, enabled: !!first && !!last && dayNumber(first) <= dayNumber(monthsBefore(last, r.months)) + 7 }))
    if (!list.some(r => r.enabled)) list[0].enabled = true
    return list
})

/** The chosen range, or the longest one there are closes for */
const shownRange = computed(() => {
    const list = ranges.value
    const chosen = list.find(r => r.key === range.value)
    return chosen?.enabled ? chosen : [...list].reverse().find(r => r.enabled)!
})
/** The toggle shows the range drawn; a choice is kept, so it comes back when more closes arrive */
const selected = computed({
    get: () => shownRange.value.key,
    set: (key: RangeKey) => { range.value = key },
})

const shown = computed(() => {
    const c = d.value?.closes ?? []
    const last = c.at(-1)?.date
    if (!last) return c
    const from = monthsBefore(last, shownRange.value.months)
    return c.filter(x => x.date >= from)
})

const history = computed(() => d.value?.history?.state ?? 'ready')
const readyIn = computed(() => Math.max(5, Math.ceil((d.value?.history?.readyInMinutes ?? 5) / 5) * 5))

/** "10-for-1" from 10, "3-for-2" from 1.5, "1-for-10" from 0.1 */
function splitRatio (factor: number) {
    for (let b = 1; b <= 20; b++) {
        const a = Math.round(factor * b)
        if (a > 0 && Math.abs(a / b - factor) < 1e-6) return `${a}-for-${b}`
    }
    return null
}

const plain = (n: number) => String(Number(n.toFixed(4)))

/** "Jun 10", with the year when it isn't the newest close's: splits go back two years */
function splitDay (iso: string) {
    const year = d.value?.closes.at(-1)?.date.slice(0, 4)
    return iso.slice(0, 4) === year ? shortDate(iso) : `${shortDate(iso)}, ${iso.slice(0, 4)}`
}

function splitSentence (s: { date: string, factor: number }) {
    const ratio = splitRatio(s.factor)
    const named = ratio ? `${ratio} ` : ''
    if (s.factor >= 1) return `Closes before ${splitDay(s.date)} are divided by ${plain(s.factor)} for a ${named}split.`
    return `Closes before ${splitDay(s.date)} are multiplied by ${plain(1 / s.factor)} for a ${named}reverse split.`
}

const underChart = computed(() => {
    const data = d.value
    if (!data || data.closes.length < 2) return ''
    return [
        history.value === 'ready' ? 'Closes from Massive. Today’s close is added after 4 PM from Finnhub and checked against Massive’s that night.' : null,
        data.gaps.length ? 'Breaks in the line are days without a close.' : null,
        ...data.splits.map(splitSentence),
    ].filter(Boolean).join(' ')
})

// Dividends: one line, worded from what Massive recorded
const perShare = (amount: number, currency: string) => {
    if (currency && currency !== 'USD') {
        return new Intl.NumberFormat('en-US', { style: 'currency', currency, maximumFractionDigits: 4 }).format(amount)
    }
    // Dividends are often in tenths of a cent ($0.2625); money() would round them to $0.26
    return Math.round(amount * 100) === amount * 100 ? money(amount) : `$${plain(amount)}`
}

const often = (frequency: number | null) =>
    frequency === 1 ? ' a year' : frequency === 2 ? ' twice a year' : frequency === 4 ? ' a quarter' : frequency === 12 ? ' a month' : null

const dividendLine = computed(() => {
    const last = d.value?.lastDividend ?? null
    const next = d.value?.nextDividend ?? null
    if (!last && !next) return ''
    const parts: string[] = []
    if (last?.special) {
        parts.push(`Paid a special dividend of ${perShare(last.amount, last.currency)}, ex-dividend ${shortDate(last.exDate)}.`)
    } else if (last) {
        const every = often(last.frequency)
        const paid = last.payDate ? `, paid ${shortDate(last.payDate)}` : ''
        parts.push(every
            ? `Pays ${perShare(last.amount, last.currency)}${every}. Last went ex-dividend ${shortDate(last.exDate)}${paid}.`
            : `Last paid ${perShare(last.amount, last.currency)} a share, ex-dividend ${shortDate(last.exDate)}${paid}.`)
    }
    if (next?.special) {
        parts.push(`Next: a special dividend of ${perShare(next.amount, next.currency)}, ex-dividend ${shortDate(next.exDate)}.`)
    } else if (next) {
        const every = often(next.frequency)
        if (!last && every) parts.push(`Pays ${perShare(next.amount, next.currency)}${every}.`)
        parts.push(`Next: ex-dividend ${shortDate(next.exDate)}${last ? '' : `, ${perShare(next.amount, next.currency)} a share`}.`)
    }
    return parts.join(' ')
})

const closesNote = computed(() => {
    const c = d.value?.closes ?? []
    return c.length === 1
        ? `One close saved so far: ${money(c[0].close)} on ${shortDate(c[0].date)}. The line starts with the next one.`
        : 'No closes saved yet. The first is saved after today’s close.'
})

const rangeNote = computed(() => {
    const r = d.value?.range52
    const cost = p.value?.averageCost
    if (!r) return ''
    const where = `${money(r.low)} to ${money(r.high)}, including today.`
    if (cost == null) return where
    if (r.costAt != null) return `${where} The thin line is your average cost, ${money(cost)}.`
    return `${where} Your average cost, ${money(cost)}, is ${cost < r.low ? 'below the low' : 'above the high'}.`
})

/** A report within two weeks, which its panel covers: worth a skeleton while that loads */
const reportNear = computed(() => {
    const next = d.value?.nextReport?.date
    return !!next && Math.abs(dayNumber(next) - dayNumber(d.value!.market.sessionDate)) <= 14
})

const hourText = computed(() => {
    const h = d.value?.nextReport?.hour
    return h === 'before-open' ? ', before the open' : h === 'after-close' ? ', after the close' : ''
})

// Say so only when a pending part has kept its skeleton a while
const waitingLong = ref(false)
let waitTimer: ReturnType<typeof setTimeout> | null = null
watch(() => d.value?.pending.length ?? 0, n => {
    if (waitTimer) clearTimeout(waitTimer)
    waitingLong.value = false
    if (n) waitTimer = setTimeout(() => { waitingLong.value = true }, 5000)
}, { immediate: true })

onMounted(() => store.start(props.symbol))
onBeforeUnmount(() => {
    store.stop()
    if (waitTimer) clearTimeout(waitTimer)
})
watch(() => props.symbol, s => {
    range.value = '1Y'
    store.start(s)
})
</script>

<style scoped>
.ranges {
    justify-self: start;
}
</style>
