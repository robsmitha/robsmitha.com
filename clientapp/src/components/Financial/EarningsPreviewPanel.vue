<!-- What to know before a company reports, and what happened after it (docs/market-daily-plan.md, Release 3): shown from
     two weeks before until five market days after. On its own request, so a slow SEC answer never holds up prices. Past
     moves are given either way: they're what happened, never a direction. Give it :key="symbol". -->
<template>
    <section v-if="near || waiting" id="report" class="panel" aria-labelledby="report-head">
        <div class="panel-head">
            <h2 id="report-head">{{ p?.stage === 'after' ? 'The latest report' : 'The next report' }}</h2>
            <span v-if="p?.estimatesFrom" class="dim">Estimates as of {{ shortDate(p.estimatesFrom) }}</span>
        </div>
        <v-skeleton-loader v-if="!near" type="paragraph, table-row, table-row" />
        <template v-else-if="p">
            <p>{{ whenLine }}</p>
            <p v-if="p.movedFrom" class="dim">It was first expected on {{ shortDate(p.movedFrom) }}.</p>

            <div v-if="expected.length" class="scroll">
                <table class="plain">
                    <thead>
                        <tr>
                            <th scope="col"><span class="d-sr-only">What</span></th>
                            <th scope="col" class="num text-right">Expected</th>
                            <th scope="col" class="num text-right">When first seen</th>
                            <th v-if="p.stage === 'after'" scope="col" class="num text-right">Reported</th>
                        </tr>
                    </thead>
                    <tbody>
                        <tr v-for="row in expected" :key="row.label">
                            <th scope="row">{{ row.label }}</th>
                            <td class="num text-right">{{ row.estimate }}</td>
                            <td class="num text-right">{{ row.first }}</td>
                            <td v-if="p.stage === 'after'" class="num text-right text-high-emphasis">{{ row.actual }}</td>
                        </tr>
                    </tbody>
                </table>
            </div>
            <p v-if="p.reactionPercent != null && p.reactionOn">
                On {{ shortDate(p.reactionOn) }}, the first day of trading on the results, it closed
                <span :class="moveClass(p.reactionPercent)">{{ signedPercent(p.reactionPercent) }}</span> from the close before.
            </p>

            <template v-if="p.moves">
                <h3>On past results</h3>
                <p>{{ movesLine }}</p>
                <ul v-if="p.moves.results.length" class="plain d-flex flex-wrap ga-4 text-body-2">
                    <li v-for="m in p.moves.results" :key="m.tradedOn">
                        {{ shortDate(m.tradedOn) }}, {{ m.tradedOn.slice(0, 4) }}: <span class="num" :class="moveClass(m.movePercent)">{{ signedPercent(m.movePercent) }}</span>
                    </li>
                </ul>
                <p v-if="leftOut" class="dim">{{ leftOut }}</p>
            </template>

            <details v-if="p.quarters?.length">
                <summary>The last {{ p.quarters.length }} quarters against estimates</summary>
                <EpsTable :eps="p.quarters" />
            </details>
            <p v-else-if="p.pending?.includes('quarters')" class="dim">Past quarters couldn’t be read from Finnhub just now.</p>

            <template v-if="p.business?.length">
                <h3>The business, from its SEC filings</h3>
                <div class="scroll">
                    <table class="plain">
                        <thead>
                            <tr>
                                <th scope="col">Quarter ending</th>
                                <th scope="col" class="num text-right">Revenue</th>
                                <th scope="col" class="num text-right">On a year ago</th>
                                <th scope="col" class="num text-right">Gross margin</th>
                                <th scope="col" class="num text-right">Operating margin</th>
                            </tr>
                        </thead>
                        <tbody>
                            <tr v-for="q in p.business" :key="q.end">
                                <td>{{ shortDate(q.end) }}, {{ q.end.slice(0, 4) }}</td>
                                <td class="num text-right">{{ q.revenue == null ? '—' : big(q.revenue) }}</td>
                                <td class="num text-right" :class="moveClass(q.revenueGrowth)">{{ signedPercent(q.revenueGrowth) }}</td>
                                <td class="num text-right">{{ percent(q.grossMargin) }}</td>
                                <td class="num text-right">{{ percent(q.operatingMargin) }}</td>
                            </tr>
                        </tbody>
                    </table>
                </div>
            </template>
            <p v-else-if="p.pending?.includes('business')" class="dim">The company’s figures couldn’t be read from the SEC just now.</p>

            <template v-if="p.signals?.length">
                <h3>Your open signals that run through it</h3>
                <p v-for="s in p.signals" :key="s.signalId"><router-link :to="signalPath(s.signalId)">{{ s.line }}</router-link></p>
            </template>
            <p class="dim">Facts, not advice. Past moves don’t say what the next one will be.</p>
        </template>
    </section>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue'
import { dayDate, money, moveClass, shortDate, signedPercent } from '@/composables/budgetFormat'
import { signalPath } from '@/services/scanners.service'
import service, { type EarningsPreview, type Expected } from '@/services/stockNotes.service'

/** expecting: the page already knows a report is near, so a skeleton is worth showing */
const props = defineProps<{ symbol: string, expecting?: boolean }>()

const p = ref<EarningsPreview | null>(null)
const loading = ref(true)
const near = computed(() => !!p.value && p.value.stage !== 'none')
const waiting = computed(() => loading.value && !!props.expecting)

const bigFormat = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', notation: 'compact', maximumFractionDigits: 2 })
const big = (n: number) => bigFormat.format(n)
const percent = (n: number | null) => n == null ? '—' : `${n.toFixed(1)}%`

const HOURS: Record<string, string> = { 'before-open': ', before the open', during: ', during the day', 'after-close': ', after the close' }

const whenLine = computed(() => {
    const x = p.value!
    if (!x.reportOn) return ''
    const at = `${dayDate(x.reportOn)}${x.when ? HOURS[x.when] ?? '' : ''}`
    if (x.stage === 'after') return `${props.symbol} reported ${at}.`
    if (x.stage === 'due') return `${props.symbol} was expected to report ${at}. No results have been seen yet.`
    return `${props.symbol} is expected to report ${at}.`
})

const expected = computed(() => {
    const row = (label: string, x: Expected | null, show: (n: number) => string) => {
        const cell = (n: number | null) => n == null ? '—' : show(n)
        return x && { label, estimate: cell(x.estimate), first: x.first == null ? 'The same' : show(x.first), actual: cell(x.actual) }
    }
    return [row('Earnings per share', p.value!.eps, money), row('Revenue', p.value!.revenue, big)].filter((r): r is NonNullable<typeof r> => r !== null)
})

const movesLine = computed(() => {
    const m = p.value!.moves!
    const n = m.results.length
    if (!n) return 'No past results with a known time and price yet.'
    const ordinary = m.ordinaryDay == null ? '' : ` On an ordinary day it moves about ${percent(m.ordinaryDay)}.`
    if (m.median == null) return `Only ${n} past ${n === 1 ? 'result' : 'results'} to go by, too few for a usual move.${ordinary}`
    return `Over the last ${n} results it moved ${percent(m.smallest)} to ${percent(m.largest)} either way, with ${percent(m.median)} in the middle.${ordinary}`
})

const leftOut = computed(() => {
    const m = p.value!.moves!
    const parts = [
        m.timeNotKnown ? `${m.timeNotKnown} because the time of day isn’t known` : null,
        m.noPrice ? `${m.noPrice} because a closing price is missing` : null,
    ].filter(Boolean)
    return parts.length ? `Left out: ${parts.join(', and ')}.` : ''
})

// A part that couldn't be read is asked for again a few times, then left
let timer: ReturnType<typeof setTimeout> | null = null
let gone = false
let tries = 0

async function load () {
    const response = await service.getPreview(props.symbol)
    if (gone) return
    loading.value = false
    // Anything else (an older host, or an answer that didn't come) leaves the page as it was without this panel
    if (response.success && typeof response.data?.stage === 'string') p.value = response.data
    if (p.value?.pending?.length && p.value.retryAfterSeconds != null && ++tries <= 3) {
        timer = setTimeout(load, Math.max(15, p.value.retryAfterSeconds) * 1000)
    }
}

load()
onBeforeUnmount(() => {
    gone = true
    if (timer) clearTimeout(timer)
})
</script>

<style scoped>
/* Under the panel's own title */
h3 {
    font-size: 1rem;
    font-weight: 600;
}

table {
    width: 100%;
}

.num {
    white-space: nowrap;
}
</style>
