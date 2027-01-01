<!-- Markets › Scanners › one scanner (docs/market-scanners-plan.md, Parts 5 and 7): its rule in sentences, how its
     signals have turned out, its backtest, and every signal it has fired, newest first, whatever became of each. A
     rate is only ever shown with what it leaves out beside it, and live and backtest figures sit in separate columns
     and are never added together. Every figure and sentence is the server's. Declared in router/index.ts, so it gets
     the markets layout once. -->
<template>
    <MoneyPage :title="page?.scanner.name ?? 'Scanner'" :error="error" :loading="!page && !error && !notFound">
        <template #before>
            <v-btn icon="mdi-arrow-left" variant="text" size="small" to="/markets/scanners" aria-label="Back to scanners" />
        </template>
        <template v-if="page" #sub>
            {{ page.scanner.why }}
        </template>

        <div v-if="notFound" class="panel">
            <p>There’s no scanner by that name.</p>
            <p><router-link to="/markets/scanners">Back to scanners</router-link></p>
        </div>

        <template v-else-if="page">
            <p class="notice" role="note">{{ page.notice }}</p>
            <p v-if="page.scanner.caution" class="say">{{ page.scanner.caution }}</p>
            <p v-if="page.scanner.archived" class="say" role="note">
                Archived: it is no longer checked. What it found is kept here as it was.
            </p>

            <div class="cols">
                <section class="panel" aria-labelledby="rule">
                    <div class="panel-head">
                        <h2 id="rule">The rule</h2>
                        <span class="dim">
                            {{ page.scanner.direction === 'up' ? 'Up' : 'Down' }} ·
                            {{ page.scanner.version ? `version ${page.scanner.version}` : 'not turned on yet' }} ·
                            {{ page.scanner.on ? 'on' : 'off' }}
                        </span>
                    </div>
                    <p class="dim">A signal fires on a day’s close when all of these hold:</p>
                    <ul class="rule">
                        <li v-for="(line, i) in page.scanner.rules" :key="i">{{ line }}</li>
                    </ul>
                    <div class="ln">
                        <div><span class="text-high-emphasis">Trigger</span><small>{{ page.scanner.trigger }}</small></div>
                    </div>
                    <div class="ln">
                        <div><span class="text-high-emphasis">Invalidation</span><small>{{ page.scanner.invalidation }}</small></div>
                    </div>
                    <div class="ln">
                        <div><span class="text-high-emphasis">Target</span><small>{{ page.scanner.target }}</small></div>
                    </div>
                    <div class="ln">
                        <div><span class="text-high-emphasis">Time</span><small>{{ page.scanner.horizonBars }} trading days from the entry</small></div>
                    </div>
                    <div v-if="!page.scanner.archived && !page.scanner.weeklyAgrees" class="ln">
                        <div>
                            <span class="text-high-emphasis">Weekly trend</span>
                            <small>
                                Not part of this rule. A copy that also needs the last full week to have closed
                                {{ page.scanner.direction === 'up' ? 'above' : 'below' }} its 30-week average can run beside this one, off until you
                                turn it on. Each keeps its own record, so the records show whether the weekly test made a difference.
                            </small>
                            <small v-if="copyError" class="text-error" role="alert">{{ copyError }}</small>
                        </div>
                        <v-btn variant="tonal" size="small" :loading="copying" @click="copyWeekly">Make the copy</v-btn>
                    </div>
                    <p v-if="!page.scanner.archived" class="dim mt-3">
                        <router-link :to="scanSettingsPath">Choose which stocks it checks</router-link>
                    </p>
                    <template v-if="page.scanner.custom && !page.scanner.archived">
                        <p v-if="archiveError" class="text-error" role="alert">{{ archiveError }}</p>
                        <p class="d-flex flex-wrap ga-2 mt-3">
                            <v-btn variant="tonal" :to="editScannerPath(page.scanner.key)">Change the rule</v-btn>
                            <v-btn v-if="!confirming" variant="text" @click="confirming = true">Archive</v-btn>
                            <template v-else>
                                <v-btn variant="text" color="error" :loading="archiving" @click="archive">Archive it</v-btn>
                                <v-btn variant="text" :disabled="archiving" @click="confirming = false">Keep it</v-btn>
                            </template>
                        </p>
                        <p v-if="confirming" class="dim">
                            Archiving turns it off and takes it off your list. Its signals and their outcomes stay, and it can’t be turned back on.
                        </p>
                    </template>
                </section>

                <section class="panel" aria-labelledby="record">
                    <div class="panel-head">
                        <h2 id="record">How it has done</h2>
                        <span class="dim">{{ tested ? 'Live and backtest, kept apart' : 'Live signals on your stocks' }}</span>
                    </div>
                    <p>
                        <template v-if="tested"><span class="text-high-emphasis">Live.</span>&nbsp;</template>{{ recordLine(live) }}
                        <span v-if="live.caution && live.closed" class="tag ml-1">{{ live.caution }}</span>
                    </p>
                    <p v-if="tested">
                        <span class="text-high-emphasis">Backtest.</span> {{ recordLine(bt.record) }}
                        <span v-if="bt.record.caution && bt.record.closed" class="tag ml-1">{{ bt.record.caution }}</span>
                    </p>
                    <div v-if="live.signals || tested" class="scroll">
                        <table class="plain">
                            <thead v-if="tested">
                                <tr>
                                    <th scope="col"><span class="d-sr-only">What</span></th>
                                    <th scope="col" class="num">Live</th>
                                    <th scope="col" class="num">Backtest</th>
                                </tr>
                            </thead>
                            <tbody>
                                <tr v-for="row in rows" :key="row.label">
                                    <th scope="row">{{ row.label }}<small v-if="row.note" class="d-block text-muted">{{ row.note }}</small></th>
                                    <td class="num">{{ row.live }}</td>
                                    <td v-if="tested" class="num">{{ row.backtest }}</td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                    <p v-if="live.closed || bt.record.closed" class="dim">
                        The rate counts signals that were entered and have an exit. The range is where the true rate plausibly lies given how few there are.
                    </p>
                    <template v-if="page.byTrade">
                        <h3 class="mt-4">Traded against passed on</h3>
                        <div v-for="t in byTrade" :key="t.label" class="ln">
                            <div>
                                <span class="text-high-emphasis">{{ t.label }}</span>
                                <small>{{ [recordLine(t.record), ...recordRest(t.record)].join(' · ') }}</small>
                            </div>
                            <span v-if="t.record.caution && t.record.closed" class="tag">{{ t.record.caution }}</span>
                        </div>
                        <p class="dim">{{ page.byTrade.explain }}</p>
                    </template>
                    <template v-if="page.byContext">
                        <h3 class="mt-4">By what was on record that night</h3>
                        <div v-for="t in byContext" :key="t.label" class="ln">
                            <div>
                                <span class="text-high-emphasis">{{ t.label }}</span>
                                <small>{{ [recordLine(t.record), ...recordRest(t.record)].join(' · ') }}</small>
                            </div>
                            <span v-if="t.record.caution && t.record.closed" class="tag">{{ t.record.caution }}</span>
                        </div>
                        <p class="dim">{{ page.byContext.explain }}</p>
                    </template>
                    <template v-if="page.byReading">
                        <h3 class="mt-4">By what the assistant read that night</h3>
                        <div v-for="t in byReading" :key="t.label" class="ln">
                            <div>
                                <span class="text-high-emphasis">{{ t.label }}</span>
                                <small>{{ [recordLine(t.record), ...recordRest(t.record)].join(' · ') }}</small>
                            </div>
                            <span v-if="t.record.caution && t.record.closed" class="tag">{{ t.record.caution }}</span>
                        </div>
                        <p class="dim">{{ page.byReading.explain }}</p>
                    </template>
                    <template v-if="page.byFact?.length">
                        <h3 class="mt-4">By what was known about the company</h3>
                        <FactSplits :splits="page.byFact" />
                        <p class="dim">{{ page.byFactExplain }}</p>
                    </template>
                </section>
            </div>

            <section class="panel" aria-labelledby="backtest">
                <div class="panel-head">
                    <h2 id="backtest">Backtest</h2>
                    <span class="dim">The rule replayed over your stocks’ saved bars</span>
                </div>

                <p v-if="bt.cantRun">{{ bt.cantRun }}</p>
                <template v-else>
                    <p v-if="tested">
                        {{ dayLabel(bt.fromDay!) }} to {{ dayLabel(bt.throughDay!) }}, on {{ count(bt.stocks, 'stock', 'stocks') }}
                        ({{ bt.stockDays.toLocaleString('en-US') }} stock-days). Each day was judged on the bars up to that day and nothing later.
                    </p>
                    <p v-else-if="!waiting" class="dim">
                        Not run yet. A backtest replays this rule a day at a time over about two years of your stocks’ bars, and follows
                        each match to its outcome by the same rules as a live signal.
                    </p>
                    <p v-if="bt.says" class="say" role="status">{{ bt.says }}</p>
                    <p v-if="asked" class="text-error" role="alert">{{ asked }}</p>
                    <p>
                        <v-btn color="primary" variant="tonal" :loading="asking" :disabled="waiting" @click="run">
                            {{ tested ? 'Run it again' : 'Run a backtest' }}
                        </v-btn>
                    </p>
                </template>

                <template v-if="tested">
                    <div v-if="bt.anyDay" class="ln">
                        <div>
                            <span class="text-high-emphasis">Compared with any day</span>
                            <small>
                                {{ bt.anyDay.hits.toLocaleString('en-US') }} of {{ bt.anyDay.closed.toLocaleString('en-US') }} closed reached the target
                                ({{ bt.anyDay.hitPercent ?? 0 }}%) when the same levels were started on every day.
                                The rule’s matches: {{ bt.record.closed ? `${bt.record.hitPercent ?? 0}%` : 'none closed' }}.
                            </small>
                            <small>{{ bt.anyDay.explain }}</small>
                        </div>
                    </div>
                    <div v-if="skipped.length" class="ln">
                        <div>
                            <span class="text-high-emphasis">Left out</span>
                            <small>{{ skipped.join(' · ') }}</small>
                        </div>
                    </div>

                    <template v-if="bt.byFact?.length">
                        <h3 class="mt-4">Backtest matches, by what was known about the company that day</h3>
                        <FactSplits :splits="bt.byFact" />
                        <p class="dim">{{ page.byFactExplain }}</p>
                    </template>

                    <h3 class="mt-4">What this can’t tell you</h3>
                    <ul class="rule limits">
                        <li v-for="(bias, i) in bt.biases" :key="i">{{ bias }}</li>
                    </ul>
                    <p class="text-high-emphasis">{{ bt.readAs }}</p>

                    <details v-if="page.backtestSignals.length">
                        <summary>Every match the backtest found ({{ page.backtestSignals.length }})</summary>
                        <ul class="plain">
                            <SignalRow v-for="s in page.backtestSignals" :key="s.signalId" :signal="s" dated />
                        </ul>
                    </details>
                </template>
            </section>

            <section class="panel" aria-labelledby="fired">
                <div class="panel-head">
                    <h2 id="fired">Every signal it has fired</h2>
                    <span class="dim">Live, newest first, every outcome</span>
                </div>
                <ul v-if="page.signals.length" class="plain">
                    <SignalRow v-for="s in page.signals" :key="s.signalId" :signal="s" dated />
                </ul>
                <p v-else class="dim">{{ page.scanner.on ? 'None yet. It’s checked after each market close.' : 'None. It isn’t turned on.' }}</p>
            </section>

            <p class="notice" role="note">{{ page.notice }}</p>
        </template>
    </MoneyPage>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import service, {
    count, dayLabel, editScannerPath, inR, isScannerList, isScannerPage, recordLine, recordRest, scannerPath, scanSettingsPath,
    type ScannerPage, type ScanRecord,
} from '@/services/scanners.service'
import { messageOf } from '@/store/briefings'

const props = defineProps<{ scannerKey: string }>()

const page = ref<ScannerPage | null>(null)
const error = ref<string | null>(null)
const notFound = ref(false)
const asking = ref(false)
const asked = ref<string | null>(null)
const router = useRouter()
const confirming = ref(false)
const archiving = ref(false)
const archiveError = ref<string | null>(null)

const copying = ref(false)
const copyError = ref<string | null>(null)

/** A copy of this rule that also asks the weekly trend to agree: one of the person's own, whose page then opens */
async function copyWeekly () {
    copying.value = true
    copyError.value = null
    const response = await service.copyWithWeekly(props.scannerKey)
    copying.value = false
    if (response.success && isScannerPage(response.data)) {
        await router.push(scannerPath(response.data.scanner.key))
        return
    }
    copyError.value = messageOf(response, 'The copy couldn’t be made. Try again in a moment.')
}

/** One of the person's own, taken off their list. What it found stays, so its page still opens. */
async function archive () {
    archiving.value = true
    archiveError.value = null
    const response = await service.archive(props.scannerKey)
    archiving.value = false
    if (response.success && isScannerList(response.data)) {
        await router.push('/markets/scanners')
        return
    }
    archiveError.value = messageOf(response, 'That couldn’t be archived. Try again in a moment.')
}

const live = computed(() => page.value!.scanner.record)
const bt = computed(() => page.value!.backtest)
/** A backtest has finished at least once, so there are figures to show beside the live ones */
const tested = computed(() => !!bt.value.finishedAt && !!bt.value.fromDay && !!bt.value.throughDay)
const waiting = computed(() => bt.value.state === 'queued' || bt.value.state === 'running')

const byTrade = computed(() => page.value?.byTrade ? [
    { label: 'You traded', record: page.value.byTrade.traded },
    { label: 'You passed on', record: page.value.byTrade.passedOn },
] : [])

const byContext = computed(() => page.value?.byContext ? [
    { label: 'A fact pointed against it', record: page.value.byContext.contradicted },
    { label: 'A fact pointed its way, none against', record: page.value.byContext.supported },
    { label: 'Neither', record: page.value.byContext.neither },
] : [])

const byReading = computed(() => page.value?.byReading ? [
    { label: 'It labelled something against the signal', record: page.value.byReading.contradicted },
    { label: 'It labelled nothing against the signal', record: page.value.byReading.notContradicted },
] : [])

const skipped = computed(() => Object.entries(bt.value.skippedWhy).map(([why, n]) => `${n.toLocaleString('en-US')}: ${why}`))

/** Every signal fired is in exactly one of the rows under the first, so each column adds up to its top row */
const rows = computed(() => {
    const cells: { label: string, note: string | null, of: (x: ScanRecord) => string }[] = [
        { label: 'Signals fired', note: null, of: x => String(x.signals) },
        { label: 'Reached the target', note: null, of: x => String(x.hits) },
        { label: 'Invalidated', note: null, of: x => String(x.invalidated) },
        { label: 'Ran out of time', note: null, of: x => String(x.expired) },
        { label: 'Never triggered', note: 'Not in the rate', of: x => String(x.neverTriggered) },
        { label: 'No data', note: 'Not in the rate', of: x => String(x.noData) },
        { label: 'Still open or waiting', note: null, of: x => String(x.open) },
        { label: 'Found late', note: 'Scanned after the next open: counted here only, whatever became of them', of: x => String(x.foundLate) },
        { label: 'Average result', note: 'Over the closed ones, where 1R is the distance to the invalidation', of: x => inR(x.averageR) },
    ]
    return cells.map(c => ({ label: c.label, note: c.note, live: c.of(live.value), backtest: c.of(bt.value.record) }))
})

let timer: ReturnType<typeof setTimeout> | undefined

/** While a backtest waits for the job, look again now and then, so the page shows it without a refresh */
function watchForIt () {
    clearTimeout(timer)
    if (!page.value || !waiting.value) return
    timer = setTimeout(async () => {
        if (document.visibilityState === 'visible') await load(true)
        else watchForIt()
    }, 30_000)
}

async function load (quietly = false) {
    if (!quietly) {
        copyError.value = null
        confirming.value = false
        page.value = null
        error.value = null
        notFound.value = false
        asked.value = null
    }
    const response = await service.scanner(props.scannerKey)
    if (response.success && isScannerPage(response.data)) {
        page.value = response.data
        watchForIt()
        return
    }
    // A look that failed while waiting leaves what is on the page, and tries again
    if (quietly) return watchForIt()
    if (response.statusCode === 404) notFound.value = true
    else error.value = messageOf(response, 'That scanner couldn’t be loaded. Try again in a moment.')
}

async function run () {
    asking.value = true
    asked.value = null
    const response = await service.runBacktest(props.scannerKey)
    asking.value = false
    if (response.success && isScannerPage(response.data)) {
        page.value = response.data
        watchForIt()
        return
    }
    asked.value = messageOf(response, 'That couldn’t be queued. Try again in a moment.')
}

watch(() => props.scannerKey, () => load(), { immediate: true })
onBeforeUnmount(() => clearTimeout(timer))
</script>

<style scoped>
.notice {
    max-width: none;
    padding: 10px 14px;
    font-size: 0.9375rem;
    font-weight: 600;
    background: rgb(var(--v-theme-surface-raised));
    box-shadow: inset 3px 0 rgb(var(--v-theme-rule));
}

.rule {
    padding-left: 20px;
}

.scroll {
    overflow-x: auto;
}

/* Row labels wrap, so the numbers beside them stay on the page at any width */
/* Each limit of a backtest is its own point, so they are set apart and kept to a readable width */
.limits {
    max-width: 68ch;
}

.limits li + li {
    margin-top: 8px;
}

table.plain tbody th {
    font-weight: 400;
    text-align: left;
    white-space: normal;
}

table.plain {
    width: 100%;
}

details > summary {
    min-height: 44px;
    display: flex;
    align-items: center;
    cursor: pointer;
}
</style>
