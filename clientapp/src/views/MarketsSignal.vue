<!-- Markets › Scanners › one signal (docs/market-scanners-plan.md, Part 7): what matched, the levels and how each was
     worked out, the bars, how this setup has done so far, and what happened. Every number and sentence is the
     server's. The signal itself never changes after it fires; only "What happened" does. A signal that failed is
     shown exactly as one that worked. Declared in router/index.ts, so it gets the markets layout once. -->
<template>
    <MoneyPage :title="title" :error="error" :loading="!page && !error && !notFound">
        <template #before>
            <v-btn icon="mdi-arrow-left" variant="text" size="small" to="/markets/scanners" aria-label="Back to scanners" />
        </template>
        <template v-if="page" #sub>
            <router-link v-if="scannerKey" :to="scannerPath(scannerKey)">{{ page.signal.scanner }}</router-link><template v-else>{{ page.signal.scanner }}</template>,
            version {{ page.version }} · {{ page.signal.direction === 'up' ? 'Up' : 'Down' }} · {{ page.firedLine }}
        </template>

        <div v-if="notFound" class="panel">
            <p>That signal isn’t one of yours, or it doesn’t exist.</p>
            <p><router-link to="/markets/scanners">Back to scanners</router-link></p>
        </div>

        <template v-else-if="page">
            <p class="notice" role="note">{{ page.notice }}</p>
            <p v-if="page.backtestNote" class="say" role="note">{{ page.backtestNote }}</p>

            <section class="panel" aria-labelledby="state">
                <div class="panel-head">
                    <h2 id="state">{{ stateLabel(page.signal) }}</h2>
                    <span class="d-flex flex-wrap ga-2">
                        <span v-if="page.signal.held" class="tag">You held it when it fired</span>
                        <span v-if="page.signal.foundLate" class="tag">Found late</span>
                        <span v-if="page.signal.backtest" class="tag">Backtest</span>
                    </span>
                </div>
                <p>{{ stateLine }}</p>
                <p v-if="against" class="against">
                    <strong class="text-high-emphasis">{{ against === 1 ? '1 fact on record points against it.' : `${against} facts on record point against it.` }}</strong>
                    <a href="#context">See what was on record</a>
                </p>
                <p v-if="page.signal.readAgainst" class="against">
                    <span>{{ page.signal.readAgainst === 1 ? 'The assistant labelled 1 item as pointing against it.' : `The assistant labelled ${page.signal.readAgainst} items as pointing against it.` }}</span>
                    <a href="#read">See what it read</a>
                </p>
                <p v-if="page.signal.foundLate" class="dim">The scan for that night ran after the next market open, so this signal is kept out of the scanner’s rates.</p>
                <p>
                    <router-link :to="stockPath(page.signal.symbol)">{{ page.signal.symbol }}’s page</router-link>
                </p>
            </section>

            <section class="panel" aria-labelledby="bars">
                <div class="panel-head">
                    <h2 id="bars">Daily bars</h2>
                    <span class="dim">Close of the firing day: {{ price(page.signal.close) }}</span>
                </div>
                <CandleChart :bars="page.bars" :fired-on="page.signal.firedOn" :trigger="page.signal.trigger" :invalidation="page.signal.invalidation"
                    :target="page.signal.target" :horizon-bars="page.signal.horizonBars" :entry="entry" :exit="exit" />
                <p v-if="page.barsNote" class="dim">{{ page.barsNote }}</p>
            </section>

            <div class="cols">
                <section class="panel" aria-labelledby="matched">
                    <div class="panel-head">
                        <h2 id="matched">What matched</h2>
                        <span class="dim">On the close of {{ dayLabel(page.signal.firedOn) }}</span>
                    </div>
                    <div v-for="(c, i) in page.conditions" :key="i" class="condition">
                        <strong class="text-high-emphasis">{{ c.name }}</strong>
                        <p v-if="c.explain" class="dim">{{ c.explain }}</p>
                        <dl v-if="Object.keys(c.values).length" class="values">
                            <div v-for="(v, k) in c.values" :key="k"><dt>{{ k }}</dt><dd>{{ valueLabel(String(k), v) }}</dd></div>
                        </dl>
                    </div>
                    <p v-if="!page.conditions.length" class="dim">The conditions weren’t kept for this signal.</p>
                </section>

                <section class="panel" aria-labelledby="levels">
                    <div class="panel-head">
                        <h2 id="levels">Levels</h2>
                        <span class="dim">Fixed when it fired</span>
                    </div>
                    <div v-for="l in page.levels" :key="l.label" class="ln">
                        <div>
                            <span class="text-high-emphasis">{{ l.label }}</span>
                            <small>{{ l.method }}</small>
                        </div>
                        <span class="num">{{ l.price == null ? 'Next open' : price(l.price) }}</span>
                    </div>
                    <div v-if="page.rewardToRisk" class="ln">
                        <div>
                            <span class="text-high-emphasis">Reward to risk</span>
                            <small>The distance to the target over the distance to the invalidation</small>
                        </div>
                        <span class="num">{{ page.rewardToRisk.toFixed(2) }}</span>
                    </div>
                    <div v-if="page.expected" class="ln">
                        <div>
                            <span class="text-high-emphasis">Usual move in that time</span>
                            <small>{{ page.expected.method }}. The target is {{ page.expected.targetIs.toFixed(1) }} times it.</small>
                        </div>
                        <span class="num">{{ price(page.expected.dollars) }} ({{ page.expected.percent.toFixed(1) }}%)</span>
                    </div>
                    <div class="ln">
                        <div>
                            <span class="text-high-emphasis">Time</span>
                            <small>Trading days from the entry</small>
                        </div>
                        <span class="num">{{ page.signal.horizonBars }}</span>
                    </div>
                </section>
            </div>

            <section v-if="page.contextNote || onRecord.length || due.length" class="panel" aria-labelledby="context">
                <div class="panel-head">
                    <h2 id="context">On record that night</h2>
                    <span class="dim">Beside the signal, never part of it</span>
                </div>
                <ul v-if="onRecord.length" class="facts">
                    <li v-for="(c, i) in onRecord" :key="i">
                        <span class="tag">{{ stanceLabel(c.stance) }}</span>
                        <span class="fact">
                            <span>{{ c.line }}</span>
                            <small>
                                {{ c.source }}<template v-if="c.date"> · {{ dayLabel(c.date) }}</template>
                                <template v-if="filingLink(c.url)"> · <a :href="filingLink(c.url)!" target="_blank" rel="noopener noreferrer">The filing on sec.gov</a></template>
                            </small>
                        </span>
                    </li>
                </ul>
                <p v-else-if="!page.signal.backtest" class="dim">Nothing was found on record that pointed either way.</p>

                <template v-if="due.length">
                    <h3 class="mt-4">Due before its time runs out</h3>
                    <ul class="facts">
                        <li v-for="(c, i) in due" :key="i">
                            <span class="tag">{{ c.date ? dayLabel(c.date) : 'Due' }}</span>
                            <span class="fact">
                                <span>{{ c.line }}</span>
                                <small>{{ c.source }}</small>
                            </span>
                        </li>
                    </ul>
                </template>

                <template v-if="page.wouldChange">
                    <h3 class="mt-4">What would change it</h3>
                    <p>{{ page.wouldChange }}</p>
                </template>
                <p v-if="page.contextNote" class="dim">{{ page.contextNote }}</p>
            </section>

            <section v-if="page.readSummary || labelled.length" class="panel" aria-labelledby="read">
                <div class="panel-head">
                    <h2 id="read">Read by the assistant</h2>
                    <span class="dim">A label beside the signal, never part of it</span>
                </div>
                <p v-if="page.readSummary">{{ page.readSummary }}</p>
                <ul v-if="labelled.length" class="facts">
                    <li v-for="(c, i) in labelled" :key="i">
                        <span class="tag">{{ stanceLabel(c.stance) }}</span>
                        <span class="fact">
                            <span>{{ c.line }}</span>
                            <q v-if="c.quote" class="quote">{{ c.quote }}</q>
                            <small>
                                {{ c.source }}<template v-if="c.date"> · {{ dayLabel(c.date) }}</template>
                                <template v-if="c.foundOn"> · read the night of {{ dayLabel(c.foundOn) }}</template>
                                <template v-if="filingLink(c.url)"> · <a :href="filingLink(c.url)!" target="_blank" rel="noopener noreferrer">The filing on sec.gov</a></template>
                                <template v-else-if="webLink(c.url)"> · <a :href="webLink(c.url)!" target="_blank" rel="noopener noreferrer">The article</a></template>
                            </small>
                        </span>
                    </li>
                </ul>
                <p v-if="page.readNote" class="dim">{{ page.readNote }}</p>
            </section>

            <section class="panel" aria-labelledby="happened">
                <div class="panel-head">
                    <h2 id="happened">What happened</h2>
                    <span class="dim">Read through {{ dayLabel(page.outcome.lastDay) }}</span>
                </div>
                <p v-if="page.outcome.state === 'waiting'" class="dim">Nothing yet. {{ stateLine }}</p>
                <template v-else>
                    <dl class="figs">
                        <div v-if="page.outcome.entryPrice != null">
                            <dt>Entry</dt>
                            <dd class="text-high-emphasis">{{ price(page.outcome.entryPrice) }}</dd>
                            <small>{{ page.outcome.entryDate ? dayLabel(page.outcome.entryDate) : '' }}{{ page.outcome.enteredAtOpen ? ', at the open' : '' }}</small>
                        </div>
                        <div v-if="page.outcome.exitPrice != null">
                            <dt>Exit</dt>
                            <dd class="text-high-emphasis">{{ price(page.outcome.exitPrice) }}</dd>
                            <small>{{ page.outcome.exitDate ? dayLabel(page.outcome.exitDate) : '' }}, {{ count(page.outcome.barsHeld, 'trading day', 'trading days') }}</small>
                        </div>
                        <div v-if="page.outcome.resultPercent != null">
                            <dt>Result</dt>
                            <dd class="text-high-emphasis">{{ signedPercent(page.outcome.resultPercent) }}</dd>
                            <small>{{ inR(page.outcome.resultR) }}, where 1R is the distance to the invalidation</small>
                        </div>
                        <div v-if="page.outcome.spyChangePercent != null">
                            <dt>SPY, same days</dt>
                            <dd class="text-high-emphasis">{{ signedPercent(page.outcome.spyChangePercent) }}</dd>
                            <small>For comparison with doing nothing</small>
                        </div>
                    </dl>
                    <div v-if="page.outcome.highSince != null && page.outcome.lowSince != null" class="ln">
                        <div>
                            <span class="text-high-emphasis">Highest and lowest since the entry</span>
                            <small>{{ page.outcome.complete ? 'To the end of its time' : 'So far' }}</small>
                        </div>
                        <span class="num">{{ price(page.outcome.highSince) }} / {{ price(page.outcome.lowSince) }}</span>
                    </div>
                    <div v-if="page.outcome.horizonClose != null" class="ln">
                        <div>
                            <span class="text-high-emphasis">Close at the end of its time</span>
                            <small>Whatever the exit was</small>
                        </div>
                        <span class="num">{{ price(page.outcome.horizonClose) }}</span>
                    </div>
                    <div v-if="page.outcome.dividendPerShare != null" class="ln">
                        <div>
                            <span class="text-high-emphasis">Dividend in those days</span>
                            <small>The levels weren’t moved for it. With it, the result is {{ signedPercent(page.outcome.resultWithDividendPercent) }}.</small>
                        </div>
                        <span class="num">{{ price(page.outcome.dividendPerShare) }} a share</span>
                    </div>
                    <p v-if="page.outcome.note" class="dim">{{ sentence(page.outcome.note) }}</p>
                </template>
            </section>

            <section class="panel" aria-labelledby="record">
                <div class="panel-head">
                    <h2 id="record">How this scanner has done</h2>
                    <span class="dim">{{ page.signal.backtest ? 'Backtest matches only, this one included' : 'Live signals only, this one included' }}</span>
                </div>
                <div v-for="r in records" :key="r.label" class="ln">
                    <div>
                        <span class="text-high-emphasis">{{ r.label }}</span>
                        <small>{{ [recordLine(r.record), ...recordRest(r.record)].join(' · ') }}</small>
                    </div>
                    <span v-if="r.record.caution && r.record.closed" class="tag">{{ r.record.caution }}</span>
                </div>
            </section>

            <section v-if="page.options" class="panel" aria-labelledby="options">
                <div class="panel-head">
                    <h2 id="options">Options: the facts</h2>
                </div>
                <p class="dim">{{ page.options.about }}</p>
                <ul class="facts titled">
                    <li v-for="f in page.options.facts" :key="f.kind">
                        <strong>{{ f.title }}</strong>
                        <span class="fact">
                            <span>{{ f.line }}</span>
                            <small>{{ f.source }}</small>
                        </span>
                    </li>
                </ul>
                <h3 class="mt-4">{{ page.options.waysTitle }}</h3>
                <ol class="ways">
                    <li v-for="w in page.options.ways" :key="w.name"><strong>{{ w.name }}.</strong> {{ w.line }}</li>
                </ol>
                <p class="dim">{{ page.options.recordNote }}</p>
            </section>

            <section v-if="page.canMark" class="panel" aria-labelledby="traded">
                <div class="panel-head">
                    <h2 id="traded">Did you trade it?</h2>
                    <span v-if="page.mark" class="tag">You traded it</span>
                </div>
                <template v-if="page.mark && !editing">
                    <p>
                        You marked this as traded{{ page.mark.tradedOn ? ` on ${dayLabel(page.mark.tradedOn)}` : '' }}.
                    </p>
                    <p v-if="page.mark.note" class="mark-note">{{ page.mark.note }}</p>
                    <p class="d-flex flex-wrap ga-2">
                        <v-btn variant="tonal" @click="edit">Change</v-btn>
                        <v-btn variant="text" :loading="saving" @click="save(false)">Take the mark off</v-btn>
                    </p>
                </template>
                <template v-else-if="editing">
                    <div class="mark-form">
                        <v-text-field
                            v-model="tradedOn" type="date" label="Day you traded it (optional)" variant="outlined" density="comfortable"
                            :min="page.signal.firedOn" :error-messages="dayError ?? undefined" hide-details="auto"
                            @update:model-value="dayError = null"
                        />
                        <v-textarea
                            v-model="note" label="Note (optional)" variant="outlined" density="comfortable" rows="3" auto-grow
                            counter="500" maxlength="500" :error-messages="noteError ?? undefined"
                            @update:model-value="noteError = null"
                        />
                    </div>
                    <p v-if="markError" class="text-error" role="alert">{{ markError }}</p>
                    <p class="d-flex flex-wrap ga-2">
                        <v-btn color="primary" variant="flat" :loading="saving" @click="save(true)">Save</v-btn>
                        <v-btn variant="text" :disabled="saving" @click="editing = false">Cancel</v-btn>
                    </p>
                </template>
                <p v-else>
                    <v-btn variant="tonal" @click="edit">I traded this</v-btn>
                </p>
                <p class="dim">{{ page.markNote }}</p>
            </section>

            <p class="dim record-hash">Record {{ page.recordHash.slice(0, 16) }}: a fingerprint of this signal as it was written when it fired.</p>
            <p class="notice" role="note">{{ page.notice }}</p>
        </template>
    </MoneyPage>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { signedPercent } from '@/composables/budgetFormat'
import { stockPath } from '@/services/investments.service'
import service, { count, dayLabel, inR, isSignalPage, price, recordLine, recordRest, scannerPath, type SignalPage, stateLabel, valueLabel } from '@/services/scanners.service'
import { messageOf } from '@/store/briefings'

const props = defineProps<{ signalId: string }>()

const page = ref<SignalPage | null>(null)
const error = ref<string | null>(null)
const notFound = ref(false)

const title = computed(() => page.value ? `${page.value.signal.symbol} signal` : 'Signal')
const scannerKey = computed(() => page.value?.scannerKey ?? null)

/** The server's line ends with what became of the signal: the part after the last "·" */
/** The server's words for where it stands. An answer from before it sent them apart has them as the fifth part of its line. */
const stateLine = computed(() => sentence(page.value?.signal.stateLine || page.value?.signal.line.split(' · ')[4] || ''))

const sentence = (text: string) => text ? `${text[0].toUpperCase()}${text.slice(1)}${/[.!?]$/.test(text) ? '' : '.'}` : ''

const onRecord = computed(() => page.value?.context ?? [])
const due = computed(() => page.value?.inWindow ?? [])
const against = computed(() => onRecord.value.filter(c => c.stance === 'contradicts').length)

const stanceLabel = (stance: string) => stance === 'contradicts' ? 'Points against it' : stance === 'supports' ? 'Points its way' : 'Neither way'

/** Headlines and filing passages the assistant labelled, as the server ordered them */
const labelled = computed(() => page.value?.read ?? [])

/** A filing is linked only on the SEC's own site */
const filingLink = (url: string | null) => url && url.startsWith('https://www.sec.gov/') ? url : null

/** A headline's own article, opened apart from this site and told nothing about it */
const webLink = (url: string | null) => url && url.startsWith('https://') ? url : null

const entry = computed(() => {
    const o = page.value?.outcome
    return o?.entryDate && o.entryPrice != null ? { date: o.entryDate, price: o.entryPrice } : null
})
const exit = computed(() => {
    const o = page.value?.outcome
    return o?.exitDate && o.exitPrice != null ? { date: o.exitDate, price: o.exitPrice } : null
})

const editing = ref(false)
const saving = ref(false)
const tradedOn = ref('')
const note = ref('')
const dayError = ref<string | null>(null)
const noteError = ref<string | null>(null)
const markError = ref<string | null>(null)

function edit () {
    tradedOn.value = page.value?.mark?.tradedOn ?? ''
    note.value = page.value?.mark?.note ?? ''
    dayError.value = noteError.value = markError.value = null
    editing.value = true
}

/** Puts the mark on or changes it, or (traded false) takes it off. The server checks it and sends the page back. */
async function save (traded: boolean) {
    if (!page.value) return
    saving.value = true
    dayError.value = noteError.value = markError.value = null
    const response = await service.mark(page.value.signal.signalId, traded, traded ? tradedOn.value || null : null, traded ? note.value.trim() || null : null)
    saving.value = false
    if (response.success && isSignalPage(response.data)) {
        page.value = response.data
        editing.value = false
        return
    }
    // The server names the field an error is about, in either casing
    const errors: Map<string, string[]> | undefined = response.errors
    dayError.value = (errors?.get('TradedOn') ?? errors?.get('tradedOn'))?.[0] ?? null
    noteError.value = (errors?.get('Note') ?? errors?.get('note'))?.[0] ?? null
    if (!dayError.value && !noteError.value) markError.value = messageOf(response, 'That couldn’t be saved. Try again in a moment.')
}

const records = computed(() => page.value ? [
    { label: `On ${page.value.signal.symbol}`, record: page.value.thisStock },
    { label: 'On all your stocks', record: page.value.allStocks },
] : [])

async function load () {
    editing.value = false
    page.value = null
    error.value = null
    notFound.value = false
    const id = Number(props.signalId)
    if (!Number.isInteger(id) || id <= 0) {
        notFound.value = true
        return
    }
    const response = await service.signal(id)
    if (response.success && isSignalPage(response.data)) {
        page.value = response.data
        return
    }
    if (response.statusCode === 404) notFound.value = true
    else error.value = messageOf(response, 'That signal couldn’t be loaded. Try again in a moment.')
}

watch(() => props.signalId, load, { immediate: true })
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

.mark-form {
    display: grid;
    gap: 16px;
    max-width: 560px;
    align-items: start;
    /* An outlined field's label sits on its top border: room for it under the heading */
    margin-top: 14px;
    margin-bottom: 8px;
}

.mark-note {
    white-space: pre-wrap;
    overflow-wrap: anywhere;
    padding-left: 12px;
    box-shadow: inset 3px 0 rgb(var(--v-theme-border));
}

.against {
    display: flex;
    flex-wrap: wrap;
    gap: 4px 12px;
    padding: 8px 12px;
    background: rgb(var(--v-theme-surface-raised));
    box-shadow: inset 3px 0 rgb(var(--v-theme-rule));
}

.facts {
    list-style: none;
    padding: 0;
    margin: 0;
}

.facts li {
    display: grid;
    grid-template-columns: 132px minmax(0, 1fr);
    gap: 4px 12px;
    align-items: start;
    padding: 10px 0;
}

.facts li + li {
    border-top: 1px solid rgb(var(--v-theme-border));
}

.facts .tag {
    justify-self: start;
}

.quote {
    display: block;
    padding-left: 10px;
    font-size: 0.9375rem;
    box-shadow: inset 2px 0 rgb(var(--v-theme-rule));
}

.facts.titled li {
    grid-template-columns: 200px minmax(0, 1fr);
}

.facts.titled strong {
    font-weight: 600;
}

.ways {
    margin: 0 0 12px;
    padding-left: 20px;
}

.ways li {
    padding: 3px 0;
}

.fact {
    display: grid;
    gap: 2px;
}

.fact small {
    font-size: 0.8125rem;
    color: rgb(var(--v-theme-muted));
}

@media (max-width: 560px) {
    .facts li,
    .facts.titled li {
        grid-template-columns: minmax(0, 1fr);
    }
}

.condition {
    display: grid;
    gap: 2px;
    padding: 8px 0;
}

.condition + .condition {
    border-top: 1px solid rgb(var(--v-theme-border));
}

.values {
    display: flex;
    flex-wrap: wrap;
    gap: 2px 18px;
    font-size: 0.875rem;
    font-variant-numeric: tabular-nums;
}

.values div {
    display: flex;
    gap: 6px;
}

.values dt {
    color: rgb(var(--v-theme-muted));
}

.record-hash {
    font-size: 0.8125rem;
}
</style>
