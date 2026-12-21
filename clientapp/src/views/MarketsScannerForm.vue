<!-- Markets › Scanners › a scanner of your own, by form (docs/market-scanners-plan.md, "Custom scanners"). The form only
     puts a rule together as data: which indicators, which comparison, which levels. The server reads it against its own
     lists, says in sentences what it means, replays it over the last 60 days ("Try it") and has the last word on
     whether it can be saved. Nothing here works out a price, a level or a result. Changing a saved rule makes a new
     version; the old one and what it found stay. Declared in router/index.ts, so it gets the markets layout once. -->
<template>
    <MoneyPage :title="editing ? 'Change the rule' : 'New scanner'" :error="error" :loading="!form && !error && !notFound">
        <template #before>
            <v-btn icon="mdi-arrow-left" variant="text" size="small" :to="back" aria-label="Back" />
        </template>
        <template v-if="form" #sub>
            {{ editing ? 'Saving a changed rule makes a new version. The earlier version and every signal it found stay as they were.'
                : 'A rule of your own, checked each night like the ready-made ones. It starts off: try it, save it, then turn it on.' }}
        </template>

        <div v-if="notFound" class="panel">
            <p>That isn’t one of your own scanners.</p>
            <p><router-link to="/markets/scanners">Back to scanners</router-link></p>
        </div>

        <div v-else-if="cantEdit" class="panel">
            <p>This rule has parts this form doesn’t have a field for, so it can’t be changed here.</p>
            <p><router-link :to="back">Back to the scanner</router-link></p>
        </div>

        <template v-else-if="form">
            <p class="notice" role="note">{{ form.notice }}</p>

            <section v-if="form.build?.available && !editing" class="panel" aria-labelledby="words" aria-live="polite">
                <div class="panel-head">
                    <h2 id="words">Start from a description</h2>
                    <span class="dim">{{ count(leftToday, 'draft', 'drafts') }} left today</span>
                </div>
                <p class="dim">{{ form.build.explain }}</p>
                <form class="words" @submit.prevent="draft">
                    <v-textarea
                        v-model="words" label="What should it look for?" placeholder="Above the 200-day average, with the 2-day RSI under 10"
                        persistent-placeholder variant="outlined" density="comfortable" rows="3" auto-grow hide-details="auto" :maxlength="form.build.maxWords"
                        :counter="form.build.maxWords" :error-messages="wordsError ?? undefined" :disabled="drafting" @update:model-value="wordsError = null"
                    />
                    <p class="d-flex flex-wrap align-center ga-2 mt-2">
                        <v-btn type="submit" variant="tonal" :loading="drafting" :disabled="!words.trim() || leftToday < 1">Draft a rule</v-btn>
                        <span v-if="drafting" class="dim">This can take most of a minute.</span>
                    </p>
                </form>

                <template v-if="built">
                    <p v-if="built.cant" class="say">{{ built.cant }}</p>
                    <template v-else>
                        <p class="say">{{ built.says }}</p>
                        <template v-if="built.rules.length">
                            <p class="dim">The draft, as the server reads it:</p>
                            <ul class="rule">
                                <li v-for="(line, i) in built.rules" :key="i">{{ line }}</li>
                            </ul>
                            <div class="ln"><div><span class="text-high-emphasis">Trigger</span><small>{{ built.trigger }}</small></div></div>
                            <div class="ln"><div><span class="text-high-emphasis">Invalidation</span><small>{{ built.invalidation }}</small></div></div>
                            <div class="ln"><div><span class="text-high-emphasis">Target</span><small>{{ built.target }}</small></div></div>
                            <div class="ln"><div><span class="text-high-emphasis">Time</span><small>{{ built.horizonBars }} trading days from the entry</small></div></div>
                        </template>
                        <template v-if="built.errors.length">
                            <p class="dim">The server’s reader wants these changed before it can be saved:</p>
                            <ul class="errors">
                                <li v-for="(e, i) in built.errors" :key="i">{{ e }}</li>
                            </ul>
                        </template>
                    </template>
                    <template v-if="built.leftOut.length">
                        <h3 class="mt-4">Not in the rule</h3>
                        <ul class="plain">
                            <li v-for="(l, i) in built.leftOut" :key="i" class="text-body-2">{{ l }}</li>
                        </ul>
                    </template>
                    <p v-if="built.ruleJson" class="d-flex flex-wrap align-center ga-2 mt-3">
                        <v-btn v-if="draftState" color="primary" variant="flat" @click="useDraft">{{ used ? 'Put the draft back in the form' : 'Use this draft in the form' }}</v-btn>
                        <span v-else class="dim">This draft has a part the form has no field for, so it can’t be loaded.</span>
                        <span v-if="used" class="tag">In the form below</span>
                    </p>
                </template>
            </section>

            <section class="panel" aria-labelledby="what">
                <div class="panel-head"><h2 id="what">Name and direction</h2></div>
                <div class="row two">
                    <v-text-field
                        v-model="s.name" label="Name" variant="outlined" density="comfortable" hide-details="auto"
                        :maxlength="form.maxName" :counter="form.maxName" @update:model-value="changed"
                    />
                    <v-select
                        v-model="s.direction" :items="directions" label="A match points" variant="outlined" density="comfortable" hide-details="auto"
                        @update:model-value="changed"
                    />
                </div>
            </section>

            <section class="panel" aria-labelledby="conditions">
                <div class="panel-head">
                    <h2 id="conditions">Conditions</h2>
                    <span class="dim">All of them must hold on a day’s close</span>
                </div>
                <fieldset v-for="(c, i) in s.conditions" :key="c.id" class="condition">
                    <legend class="d-sr-only">Condition {{ i + 1 }}</legend>
                    <div class="row cond">
                        <v-select
                            v-model="c.left.ind" :items="indicators" label="This" variant="outlined" density="comfortable" hide-details="auto"
                            @update:model-value="picked(c.left)"
                        />
                        <v-text-field
                            v-if="takesN(c.left.ind)" v-model.number="c.left.n" type="number" label="Bars" variant="outlined" density="comfortable"
                            hide-details="auto" :min="limits(c.left.ind).nMin" :max="limits(c.left.ind).nMax" class="narrow" @update:model-value="changed"
                        />
                        <v-select
                            v-model="c.op" :items="operators" label="Comparison" variant="outlined" density="comfortable" hide-details="auto"
                            @update:model-value="changed"
                        />
                        <v-text-field
                            v-if="c.op === 'within_percent' || c.op === 'within_atr'" v-model.number="c.by" type="number" step="any"
                            :label="c.op === 'within_percent' ? 'Percent' : 'Times ATR'" variant="outlined" density="comfortable" hide-details="auto"
                            class="narrow" @update:model-value="changed"
                        />
                    </div>
                    <div class="row cond">
                        <v-select
                            v-model="c.right.kind" :items="sides" label="Compared with" variant="outlined" density="comfortable" hide-details="auto"
                            @update:model-value="changed"
                        />
                        <v-text-field
                            v-if="c.right.kind === 'value'" v-model.number="c.right.value" type="number" step="any" label="Number" variant="outlined"
                            density="comfortable" hide-details="auto" @update:model-value="changed"
                        />
                        <template v-else>
                            <v-select
                                v-model="c.right.ind" :items="indicators" label="That" variant="outlined" density="comfortable" hide-details="auto"
                                @update:model-value="picked(c.right)"
                            />
                            <v-text-field
                                v-if="takesN(c.right.ind)" v-model.number="c.right.n" type="number" label="Bars" variant="outlined" density="comfortable"
                                hide-details="auto" :min="limits(c.right.ind).nMin" :max="limits(c.right.ind).nMax" class="narrow" @update:model-value="changed"
                            />
                            <v-text-field
                                v-model.number="c.right.times" type="number" step="any" label="Times" variant="outlined" density="comfortable"
                                hide-details="auto" class="narrow" @update:model-value="changed"
                            />
                        </template>
                    </div>
                    <div class="row cond">
                        <v-select
                            v-model="c.span" :items="spans" label="When" variant="outlined" density="comfortable" hide-details="auto"
                            @update:model-value="changed"
                        />
                        <v-text-field
                            v-if="c.span !== 'today'" v-model.number="c.bars" type="number" label="Bars" variant="outlined" density="comfortable"
                            hide-details="auto" min="2" max="60" class="narrow" @update:model-value="changed"
                        />
                        <v-btn
                            variant="text" prepend-icon="mdi-close" :disabled="s.conditions.length === 1" class="remove"
                            :aria-label="`Remove condition ${i + 1}`" @click="remove(i)"
                        >
                            Remove
                        </v-btn>
                    </div>
                </fieldset>
                <p>
                    <v-btn variant="tonal" prepend-icon="mdi-plus" :disabled="s.conditions.length >= form.maxConditions" @click="add">Add a condition</v-btn>
                </p>
                <v-checkbox
                    v-model="s.spyAbove" label="Only while the market (SPY) is above its average" density="comfortable" hide-details
                    @update:model-value="changed"
                />
                <div v-if="s.spyAbove" class="row cond">
                    <v-text-field
                        v-model.number="s.spyDays" type="number" label="Days in the average" variant="outlined" density="comfortable" hide-details="auto"
                        min="2" max="252" class="narrow" @update:model-value="changed"
                    />
                </div>
                <v-checkbox
                    v-model="s.firstDay" label="Only on the first day all of this holds, not each day it goes on holding" density="comfortable" hide-details
                    @update:model-value="changed"
                />
                <v-checkbox
                    v-model="s.weekly" :label="`Only when the weekly trend agrees: the last full week closed ${up ? 'above' : 'below'} its 30-week average`"
                    density="comfortable" hide-details @update:model-value="changed"
                />
            </section>

            <section class="panel" aria-labelledby="levels">
                <div class="panel-head">
                    <h2 id="levels">Levels and time</h2>
                    <span class="dim">Code works each one out when a signal fires</span>
                </div>
                <div class="row two">
                    <v-select
                        v-model="s.trigger" :items="triggers" label="Trigger: when it counts as entered" variant="outlined" density="comfortable"
                        hide-details="auto" @update:model-value="changed"
                    />
                    <v-text-field
                        v-if="s.trigger === 'break'" v-model.number="s.validBars" type="number" label="Good for this many bars" variant="outlined"
                        density="comfortable" hide-details="auto" min="1" max="10" @update:model-value="changed"
                    />
                </div>
                <div class="row two">
                    <v-select
                        v-model="s.invalidation" :items="invalidations" label="Invalidation: where the setup is taken to be wrong" variant="outlined"
                        density="comfortable" hide-details="auto" @update:model-value="changed"
                    />
                    <v-text-field
                        v-if="s.invalidation === 'atr'" v-model.number="s.invTimes" type="number" step="any" label="Times ATR from the entry"
                        variant="outlined" density="comfortable" hide-details="auto" @update:model-value="changed"
                    />
                    <v-text-field
                        v-else v-model.number="s.invBars" type="number" label="Over this many bars" variant="outlined" density="comfortable"
                        hide-details="auto" min="2" max="60" @update:model-value="changed"
                    />
                </div>
                <div class="row two">
                    <v-select
                        v-model="s.target" :items="targets" label="Target" variant="outlined" density="comfortable" hide-details="auto"
                        @update:model-value="changed"
                    />
                    <v-text-field
                        v-if="s.target === 'atr'" v-model.number="s.tgtTimes" type="number" step="any" label="Times ATR from the entry"
                        variant="outlined" density="comfortable" hide-details="auto" @update:model-value="changed"
                    />
                    <v-text-field
                        v-else-if="s.target === 'range'" v-model.number="s.tgtBars" type="number" label="The range of this many bars"
                        variant="outlined" density="comfortable" hide-details="auto" min="5" max="252" @update:model-value="changed"
                    />
                </div>
                <div class="row two">
                    <v-text-field
                        v-model.number="s.horizon" type="number" label="Time: trading days from the entry" variant="outlined" density="comfortable"
                        hide-details="auto" min="1" :max="form.maxHorizon" @update:model-value="changed"
                    />
                </div>
            </section>

            <section class="panel" aria-labelledby="try" aria-live="polite">
                <div class="panel-head">
                    <h2 id="try">Try it on the last 60 days</h2>
                    <span class="dim">Saves nothing</span>
                </div>
                <p class="d-flex flex-wrap ga-2">
                    <v-btn variant="tonal" :loading="trying" @click="tryIt">Try it</v-btn>
                    <v-btn color="primary" variant="flat" :loading="saving" @click="save">{{ editing ? 'Save as a new version' : 'Save the scanner' }}</v-btn>
                </p>
                <ul v-if="errors.length" class="errors" role="alert">
                    <li v-for="(e, i) in errors" :key="i">{{ e }}</li>
                </ul>
                <p v-if="stale && tried" class="dim">The rule has changed since this was tried.</p>

                <template v-if="tried && !tried.errors.length">
                    <p class="dim">The rule, as the server reads it:</p>
                    <ul class="rule">
                        <li v-for="(line, i) in tried.rules" :key="i">{{ line }}</li>
                    </ul>
                    <div class="ln"><div><span class="text-high-emphasis">Trigger</span><small>{{ tried.trigger }}</small></div></div>
                    <div class="ln"><div><span class="text-high-emphasis">Invalidation</span><small>{{ tried.invalidation }}</small></div></div>
                    <div class="ln"><div><span class="text-high-emphasis">Target</span><small>{{ tried.target }}</small></div></div>
                    <div class="ln"><div><span class="text-high-emphasis">Time</span><small>{{ tried.horizonBars }} trading days from the entry</small></div></div>

                    <p v-if="tried.cantTry" class="say">{{ tried.cantTry }}</p>
                    <template v-else>
                        <h3 class="mt-4">
                            {{ count(tried.matches.length, 'match', 'matches') }}
                            <template v-if="tried.fromDay && tried.throughDay">from {{ dayLabel(tried.fromDay) }} to {{ dayLabel(tried.throughDay) }}</template>
                        </h3>
                        <p class="dim">
                            On {{ count(tried.stocks, 'stock', 'stocks') }} ({{ tried.stockDays.toLocaleString('en-US') }} stock-days).
                            <template v-if="tried.record && tried.record.signals">{{ recordLine(tried.record) }} {{ recordRest(tried.record).join(' · ') }}</template>
                        </p>
                        <ul v-if="tried.matches.length" class="plain tried">
                            <li v-for="(m, i) in tried.matches" :key="i">
                                <strong class="text-high-emphasis">{{ m.symbol }}</strong>
                                <span class="tag">{{ stateLabel(m) }}</span>
                                <span class="when">Matched {{ dayLabel(m.firedOn) }}</span>
                                <span class="line">{{ rest(m) }}</span>
                            </li>
                        </ul>
                        <p v-if="skipped.length" class="dim">Left out: {{ skipped.join(' · ') }}</p>
                        <p class="dim">{{ tried.says }}</p>
                    </template>
                </template>
            </section>

            <p class="notice" role="note">{{ form.notice }}</p>
        </template>
    </MoneyPage>
</template>

<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import service, {
    type BuiltRule, count, dayLabel, isBuiltRule, isScannerForm, isScannerPage, isTriedRule, recordLine, recordRest, scannerPath, type ScannerForm, type SignalLine,
    stateLabel, type TriedRule,
} from '@/services/scanners.service'
import { messageOf } from '@/store/briefings'

/** scannerKey: one of the person's own scanners to change; absent for a new one */
const props = defineProps<{ scannerKey?: string }>()
const router = useRouter()

type Side = { kind: 'ind' | 'value', ind: string, n: number | null, value: number | null, times: number | null }
type Condition = { id: number, left: Side, op: string, right: Side, by: number | null, span: 'today' | 'any' | 'each', bars: number | null }
type State = {
    name: string
    direction: 'up' | 'down'
    conditions: Condition[]
    spyAbove: boolean
    spyDays: number | null
    firstDay: boolean
    weekly: boolean
    trigger: 'next_open' | 'break'
    validBars: number | null
    invalidation: 'atr' | 'extreme'
    invTimes: number | null
    invBars: number | null
    target: 'atr' | 'range' | 'level'
    tgtTimes: number | null
    tgtBars: number | null
    horizon: number | null
}

const form = ref<ScannerForm | null>(null)
const error = ref<string | null>(null)
const notFound = ref(false)
const cantEdit = ref(false)
const tried = ref<TriedRule | null>(null)
const errors = ref<string[]>([])
const stale = ref(false)
const trying = ref(false)
const saving = ref(false)

/** "Start from a description": the person's words, and the draft the server read back from the assistant's answer */
const words = ref('')
const wordsError = ref<string | null>(null)
const drafting = ref(false)
const built = ref<BuiltRule | null>(null)
/** The draft is what the form now holds, untouched since it was loaded */
const used = ref(false)
const leftToday = computed(() => built.value?.leftToday ?? form.value?.build?.leftToday ?? 0)
/** The draft as the form's fields, or null when it has a part the form can't hold */
const draftState = computed(() => built.value?.ruleJson ? fromRule(built.value.ruleJson) : null)

const editing = computed(() => !!props.scannerKey)
const back = computed(() => props.scannerKey ? scannerPath(props.scannerKey) : '/markets/scanners')

let nextId = 1
const side = (ind: string, n: number | null): Side => ({ kind: 'ind', ind, n, value: null, times: 1 })
const blank = (): Condition => ({
    id: nextId++, left: side('close', null), op: '>', right: side('sma', 200), by: null, span: 'today', bars: 5,
})

const start = (): State => ({
    name: '', direction: 'up', conditions: [blank()], spyAbove: false, spyDays: 200, firstDay: false, weekly: false,
    trigger: 'next_open', validBars: 3, invalidation: 'atr', invTimes: 2, invBars: 5, target: 'atr', tgtTimes: 2, tgtBars: 20, horizon: 10,
})
const s = reactive<State>(start())

const up = computed(() => s.direction === 'up')
const directions = [{ title: 'Up', value: 'up' }, { title: 'Down', value: 'down' }]
const sides = [{ title: 'An indicator', value: 'ind' }, { title: 'A number', value: 'value' }]
const spans = [
    { title: 'Today', value: 'today' },
    { title: 'On any of the last bars', value: 'any' },
    { title: 'On each of the last bars', value: 'each' },
]
const indicators = computed(() => form.value?.indicators.map(i => ({ title: i.label, value: i.key })) ?? [])
const operators = computed(() => form.value?.operators.map(o => ({ title: o.label, value: o.key })) ?? [])
const triggers = computed(() => [
    { title: 'The next open', value: 'next_open' },
    { title: up.value ? 'A trade above the day’s high' : 'A trade below the day’s low', value: 'break' },
])
const invalidations = computed(() => [
    { title: 'A multiple of ATR from the entry', value: 'atr' },
    { title: up.value ? 'Under the lowest low of the last bars' : 'Over the highest high of the last bars', value: 'extreme' },
])
const targets = computed(() => [
    { title: 'A multiple of ATR from the entry', value: 'atr' },
    { title: 'The height of the recent range from the entry', value: 'range' },
    { title: up.value ? 'The nearest earlier high above the entry' : 'The nearest earlier low below the entry', value: 'level' },
])

const limits = (ind: string) => form.value?.indicators.find(i => i.key === ind) ?? { takesN: false, nDefault: null, nMin: 0, nMax: 0 }
const takesN = (ind: string) => limits(ind).takesN

/** The server's line without the symbol it starts with, which the row shows in bold */
const rest = (m: SignalLine) => m.line.startsWith(`${m.symbol} · `) ? m.line.slice(m.symbol.length + 3) : m.line

const skipped = computed(() => Object.entries(tried.value?.skippedWhy ?? {}).map(([why, n]) => `${n.toLocaleString('en-US')}: ${why}`))

/** What was tried or refused is about the rule as it was: say so once it has changed, and clear the errors */
function changed () {
    used.value = false
    errors.value = []
    if (tried.value) stale.value = true
}

/** A newly picked indicator starts with the look-back the server uses for it, or 20 where one has to be given */
function picked (x: Side) {
    const l = limits(x.ind)
    x.n = l.takesN ? l.nDefault ?? 20 : null
    changed()
}

function add () {
    s.conditions.push(blank())
    changed()
}

function remove (i: number) {
    s.conditions.splice(i, 1)
    changed()
}

/** One side of a comparison, with only the settings the server's reader takes for it */
function operand (x: Side) {
    if (x.kind === 'value') return { value: x.value ?? 0 }
    return {
        ind: x.ind,
        ...(takesN(x.ind) && x.n != null ? { n: x.n } : {}),
        ...(x.ind === 'return_vs' ? { versus: 'spy' } : {}),
        ...(x.times != null && x.times !== 1 ? { times: x.times } : {}),
    }
}

/** The rule as data, in the server's format. Whether it is a good rule is the server's to say. */
function rule () {
    return {
        format: 1,
        name: s.name.trim(),
        timeframe: 'day',
        direction: s.direction,
        ...(s.spyAbove ? { regime: { spy_above_sma: s.spyDays ?? 200 } } : {}),
        ...(s.firstDay ? { first_day: true } : {}),
        ...(s.weekly ? { weekly_agrees: true } : {}),
        when: {
            all: s.conditions.map(c => ({
                left: operand(c.left),
                op: c.op,
                right: operand(c.right),
                ...(c.op === 'within_percent' ? { percent: c.by ?? 0 } : {}),
                ...(c.op === 'within_atr' ? { atr: c.by ?? 0 } : {}),
                ...(c.span === 'any' ? { within_bars: c.bars ?? 0 } : c.span === 'each' ? { for_bars: c.bars ?? 0 } : {}),
            })),
        },
        trigger: s.trigger === 'next_open' ? { kind: 'next_open' } : { kind: up.value ? 'above_high' : 'below_low', valid_bars: s.validBars ?? 0 },
        invalidation: s.invalidation === 'atr'
            ? { kind: 'atr_from_entry', times: s.invTimes ?? 0 }
            : { kind: up.value ? 'below_lowest_low' : 'above_highest_high', bars: s.invBars ?? 0 },
        target: s.target === 'atr' ? { kind: 'atr_from_entry', times: s.tgtTimes ?? 0 }
            : s.target === 'range' ? { kind: 'range_height', bars: s.tgtBars ?? 0 } : { kind: 'next_level' },
        horizon_bars: s.horizon ?? 0,
    }
}

const only = (o: any, keys: string[]) => !!o && typeof o === 'object' && !Array.isArray(o) && Object.keys(o).every(k => keys.includes(k))

/** A saved rule back into the form. Null when it has a part the form has no field for: such a rule isn't changed here. */
function fromRule (json: string): State | null {
    let r: any
    try {
        r = JSON.parse(json)
    } catch {
        return null
    }
    if (!only(r, ['format', 'name', 'timeframe', 'direction', 'regime', 'first_day', 'weekly_agrees', 'when', 'trigger', 'invalidation', 'target', 'horizon_bars'])) return null
    if (!only(r.when, ['all']) || !Array.isArray(r.when.all)) return null
    const readSide = (o: any): Side | null => {
        if (only(o, ['value']) && typeof o.value === 'number') return { kind: 'value', ind: 'close', n: null, value: o.value, times: 1 }
        if (!only(o, ['ind', 'n', 'versus', 'times']) || typeof o.ind !== 'string') return null
        if (o.versus != null && o.versus !== 'spy') return null
        return { kind: 'ind', ind: o.ind, n: o.n ?? null, value: null, times: o.times ?? 1 }
    }
    const conditions: Condition[] = []
    for (const c of r.when.all) {
        if (!only(c, ['left', 'op', 'right', 'percent', 'atr', 'within_bars', 'for_bars'])) return null
        const left = readSide(c.left)
        const right = readSide(c.right)
        if (!left || !right || left.kind !== 'ind') return null
        conditions.push({
            id: nextId++, left, op: c.op, right, by: c.percent ?? c.atr ?? null,
            span: c.within_bars > 1 ? 'any' : c.for_bars > 1 ? 'each' : 'today', bars: c.within_bars ?? c.for_bars ?? 5,
        })
    }
    if (!conditions.length) return null
    if (r.regime != null && !only(r.regime, ['spy_above_sma'])) return null
    if (!only(r.trigger, ['kind', 'valid_bars']) || !only(r.invalidation, ['kind', 'times', 'bars']) || !only(r.target, ['kind', 'times', 'bars'])) return null
    return {
        name: r.name ?? '',
        direction: r.direction === 'down' ? 'down' : 'up',
        conditions,
        spyAbove: r.regime?.spy_above_sma != null,
        spyDays: r.regime?.spy_above_sma ?? 200,
        firstDay: r.first_day === true,
        weekly: r.weekly_agrees === true,
        trigger: r.trigger.kind === 'next_open' ? 'next_open' : 'break',
        validBars: r.trigger.valid_bars ?? 3,
        invalidation: r.invalidation.kind === 'atr_from_entry' ? 'atr' : 'extreme',
        invTimes: r.invalidation.times ?? 2,
        invBars: r.invalidation.bars ?? 5,
        target: r.target.kind === 'atr_from_entry' ? 'atr' : r.target.kind === 'range_height' ? 'range' : 'level',
        tgtTimes: r.target.times ?? 2,
        tgtBars: r.target.bars ?? 20,
        horizon: r.horizon_bars ?? 10,
    }
}

/** One call to the assistant. It only proposes: the form is not touched until the person says so. */
async function draft () {
    drafting.value = true
    wordsError.value = null
    const response = await service.build(words.value.trim())
    drafting.value = false
    if (response.success && isBuiltRule(response.data)) {
        built.value = response.data
        used.value = false
        return
    }
    const said: Map<string, string[]> | undefined = response.errors
    const about = said?.get('Words') ?? said?.get('words')
    wordsError.value = about?.length ? about.join(' ') : messageOf(response, 'That couldn’t be drafted. Try again in a moment.')
}

/** Puts the draft into the fields below, in place of what was there. Saving is still the person's own step. */
function useDraft () {
    if (!draftState.value) return
    Object.assign(s, fromRule(built.value!.ruleJson!))
    tried.value = null
    stale.value = false
    errors.value = built.value!.errors
    used.value = true
}

async function tryIt () {
    trying.value = true
    errors.value = []
    const response = await service.tryRule(JSON.stringify(rule()))
    trying.value = false
    if (response.success && isTriedRule(response.data)) {
        tried.value = response.data
        errors.value = response.data.errors
        stale.value = false
        return
    }
    errors.value = [messageOf(response, 'That couldn’t be tried. Try again in a moment.')]
}

async function save () {
    saving.value = true
    errors.value = []
    const response = await service.save(props.scannerKey ?? null, JSON.stringify(rule()))
    saving.value = false
    if (response.success && isScannerPage(response.data)) {
        await router.push(scannerPath(response.data.scanner.key))
        return
    }
    // What the server's reader wants changed, each in its own words
    const said: Map<string, string[]> | undefined = response.errors
    const about = said?.get('Rule') ?? said?.get('rule')
    errors.value = about?.length ? about : [messageOf(response, 'That couldn’t be saved. Try again in a moment.')]
}

async function load () {
    form.value = null
    error.value = null
    notFound.value = false
    cantEdit.value = false
    tried.value = null
    errors.value = []
    built.value = null
    words.value = ''
    wordsError.value = null
    used.value = false
    Object.assign(s, start())

    const [catalog, existing] = await Promise.all([service.form(), props.scannerKey ? service.scanner(props.scannerKey) : null])
    if (!catalog.success || !isScannerForm(catalog.data)) {
        error.value = messageOf(catalog, 'The form couldn’t be loaded. Try again in a moment.')
        return
    }
    if (existing) {
        if (!existing.success || !isScannerPage(existing.data)) {
            if (existing.statusCode === 404) notFound.value = true
            else error.value = messageOf(existing, 'That scanner couldn’t be loaded. Try again in a moment.')
            return
        }
        const scanner = existing.data.scanner
        if (!scanner.custom || scanner.archived || !scanner.ruleJson) {
            notFound.value = true
            return
        }
        const state = fromRule(scanner.ruleJson)
        if (!state) cantEdit.value = true
        else Object.assign(s, state)
    }
    form.value = catalog.data
}

watch(() => props.scannerKey, load, { immediate: true })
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

/* The same room under the sentence that says what the box is for */
.words {
    margin-top: 16px;
}

/* An outlined field's label sits on its top border: room for it under a panel's heading */
.panel-head {
    margin-bottom: 14px;
}

/* Fields side by side keep their own height: one with an error under it doesn't stretch its neighbours */
.row {
    display: grid;
    gap: 16px 12px;
    align-items: start;
    margin-bottom: 16px;
}

.row.two {
    grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
    max-width: 760px;
}

.row.cond {
    grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
}

.narrow {
    max-width: 180px;
}

.condition {
    border: 0;
    margin: 0 0 8px;
    padding: 14px 0 0;
}

.condition + .condition {
    border-top: 1px solid rgb(var(--v-theme-border));
}

.remove {
    justify-self: start;
    min-height: 48px;
}

.rule {
    padding-left: 20px;
}

.errors {
    padding: 10px 14px 10px 30px;
    color: rgb(var(--v-theme-error));
    background: rgb(var(--v-theme-surface-raised));
}

.tried li {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 4px 8px;
    padding: 10px 0;
}

.tried li + li {
    border-top: 1px solid rgb(var(--v-theme-border));
}

.tried .when {
    font-size: 0.8125rem;
    color: rgb(var(--v-theme-subtle));
}

.tried .line {
    flex-basis: 100%;
    font-size: 0.875rem;
    color: rgb(var(--v-theme-muted));
}
</style>
