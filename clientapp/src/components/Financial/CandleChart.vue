<!-- A signal's daily candles (docs/market-scanners-plan.md, Part 7): about 120 trading days (60 on a phone) ending at
     the newest bar, with volume under them, the signal's levels as labelled lines, a mark on the day it fired, marks
     where it was entered and exited, and a shaded band for the days it has to play out. Up days are hollow and down
     days filled, so color isn't the only cue. One slot a trading day: weekends and holidays take no room. Every price
     comes from the server, in the prices of the firing day; nothing is worked out here but where to draw it. -->
<template>
    <div class="candles">
        <div ref="box" class="plot" @pointermove="point" @pointerdown="point" @pointerleave="at = null">
            <svg v-if="width && shown.length" :width="width" :height="H" role="img" :aria-label="summary">
                <rect v-if="band" :x="band.x" :y="T" :width="band.w" :height="PB - T" class="band" />

                <g v-for="g in grid" :key="g.value">
                    <line :x1="L" :x2="width - R" :y1="y(g.value)" :y2="y(g.value)" class="grid" />
                    <text :x="L - 8" :y="y(g.value) + 4" text-anchor="end">{{ g.label }}</text>
                </g>
                <text v-for="t in ticks" :key="t.i" :x="x(t.i)" :y="H - 6" text-anchor="middle">{{ t.label }}</text>

                <!-- Volume, on its own scale in its own strip: never a second axis on the prices -->
                <text :x="L - 8" :y="VT + 10" text-anchor="end" class="quiet">Vol</text>
                <rect v-for="(b, i) in shown" :key="`v-${b.date}`" :x="x(i) - body / 2" :y="vy(b.volume)" :width="body"
                    :height="Math.max(0, VB - vy(b.volume))" class="volume" />

                <g v-for="l in lines" :key="l.label">
                    <line :x1="L" :x2="width - R" :y1="y(l.price)" :y2="y(l.price)" class="level" :class="`level--${l.kind}`" />
                    <text :x="L + 6" :y="y(l.price) + l.dy" class="level-label">{{ l.label }} {{ price(l.price) }}</text>
                </g>

                <g v-for="(b, i) in shown" :key="b.date" :class="b.close >= b.open ? 'up' : 'down'">
                    <line :x1="x(i)" :x2="x(i)" :y1="y(b.high)" :y2="y(b.low)" class="wick" />
                    <rect :x="x(i) - body / 2" :y="y(Math.max(b.open, b.close))" :width="body"
                        :height="Math.max(1, Math.abs(y(b.open) - y(b.close)))" class="body" />
                </g>

                <!-- The day it fired: a mark under the bar, and its word -->
                <g v-if="fired != null">
                    <path :d="`M${x(fired)} ${PB + 2}l-5 8h10z`" class="mark" />
                    <text :x="x(fired)" :y="PB + 22" text-anchor="middle" class="level-label">Fired</text>
                </g>
                <g v-for="m in marks" :key="m.label">
                    <circle :cx="x(m.i)" :cy="y(m.price)" r="5" class="point" />
                    <text :x="x(m.i) + (m.left ? -9 : 9)" :y="y(m.price) + 4" :text-anchor="m.left ? 'end' : 'start'" class="level-label">{{ m.label }}</text>
                </g>

                <line v-if="tip" :x1="x(tip.i)" :x2="x(tip.i)" :y1="T" :y2="VB" class="cross" />
            </svg>
            <p v-else-if="!bars.length" class="dim empty">No daily bars are saved for this stock yet.</p>
        </div>

        <!-- The bar under the pointer or the finger; the day it fired until one is chosen -->
        <p v-if="read" class="readout" aria-live="off">
            <strong>{{ dayLabel(read.date) }}</strong>
            <span>Open {{ price(read.open) }}</span>
            <span>High {{ price(read.high) }}</span>
            <span>Low {{ price(read.low) }}</span>
            <span>Close {{ price(read.close) }}</span>
            <span>Volume {{ Math.round(read.volume).toLocaleString('en-US') }}</span>
        </p>

        <ul class="key" aria-label="How to read the chart">
            <li><svg width="12" height="16" aria-hidden="true" class="up"><line x1="6" x2="6" y1="0" y2="16" class="wick" /><rect x="2" y="4" width="8" height="8" class="body" /></svg> Hollow: closed above its open</li>
            <li><svg width="12" height="16" aria-hidden="true" class="down"><line x1="6" x2="6" y1="0" y2="16" class="wick" /><rect x="2" y="4" width="8" height="8" class="body" /></svg> Filled: closed below it</li>
            <li v-if="band"><span class="swatch" aria-hidden="true" /> {{ bandLabel }}</li>
        </ul>

        <details v-if="after.length">
            <summary class="text-body-2">The bars since it fired, as a table</summary>
            <div class="scroll">
                <table class="plain">
                    <thead>
                        <tr><th>Day</th><th class="num">Open</th><th class="num">High</th><th class="num">Low</th><th class="num">Close</th><th class="num">Volume</th></tr>
                    </thead>
                    <tbody>
                        <tr v-for="b in after" :key="b.date">
                            <td>{{ dayLabel(b.date) }}</td>
                            <td class="num">{{ price(b.open) }}</td>
                            <td class="num">{{ price(b.high) }}</td>
                            <td class="num">{{ price(b.low) }}</td>
                            <td class="num">{{ price(b.close) }}</td>
                            <td class="num">{{ Math.round(b.volume).toLocaleString('en-US') }}</td>
                        </tr>
                    </tbody>
                </table>
            </div>
        </details>
    </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { type ChartBar, dayLabel, price } from '@/services/scanners.service'

const props = defineProps<{
    bars: ChartBar[]
    /** yyyy-mm-dd: the bar whose close the signal fired on */
    firedOn: string
    trigger: number | null
    invalidation: number
    target: number
    /** Trading days the signal has to play out, counted from its entry */
    horizonBars: number
    entry?: { date: string, price: number } | null
    exit?: { date: string, price: number } | null
}>()

const H = 340
const L = 56
const R = 8
const T = 12
/** The prices end here, the volume strip runs from VT to VB, and the dates sit under it */
const PB = 222
const VT = 252
const VB = 306

const box = ref<HTMLElement | null>(null)
const width = ref(0)
const at = ref<number | null>(null)
let observer: ResizeObserver | undefined
onMounted(() => {
    observer = new ResizeObserver(e => { width.value = Math.floor(e[0].contentRect.width) })
    observer.observe(box.value!)
})
onBeforeUnmount(() => observer?.disconnect())

/** About 120 days, 60 on a phone, and never so few that the firing day falls off the left */
const shown = computed(() => {
    const most = width.value && width.value < 600 ? 60 : 120
    const firedAt = props.bars.findIndex(b => b.date >= props.firedOn)
    const from = Math.max(0, Math.min(props.bars.length - most, firedAt < 0 ? props.bars.length : firedAt - 20))
    return props.bars.slice(from)
})

const indexOf = (date: string | null | undefined) => {
    if (!date) return null
    const i = shown.value.findIndex(b => b.date === date)
    return i < 0 ? null : i
}
const fired = computed(() => indexOf(props.firedOn))
const entered = computed(() => indexOf(props.entry?.date))
const exited = computed(() => indexOf(props.exit?.date))

/** The last slot of the window: the entry's day and the days after it, or the day after it fired when not entered yet */
const lastSlot = computed(() => {
    if (fired.value == null) return null
    return (entered.value ?? fired.value + 1) + props.horizonBars - 1
})
/** Slots drawn: every bar, and room to the end of the window when it runs past the newest bar */
const slots = computed(() => Math.max(shown.value.length, (lastSlot.value ?? 0) + 1))

const step = computed(() => (width.value - L - R) / Math.max(1, slots.value))
const body = computed(() => Math.max(1, Math.min(11, Math.floor(step.value * 0.62))))
const x = (i: number) => L + (i + 0.5) * step.value

const domain = computed(() => {
    const values = [props.invalidation, props.target]
    if (props.trigger != null) values.push(props.trigger)
    for (const b of shown.value) values.push(b.high, b.low)
    let lo = Math.min(...values)
    let hi = Math.max(...values)
    const pad = Math.max((hi - lo) * 0.06, hi * 0.004, 0.01)
    lo -= pad
    hi += pad
    return { lo, hi }
})
const y = (v: number) => T + (1 - (v - domain.value.lo) / (domain.value.hi - domain.value.lo)) * (PB - T)
const mostVolume = computed(() => Math.max(1, ...shown.value.map(b => b.volume)))
const vy = (v: number) => VB - v / mostVolume.value * (VB - VT)

const grid = computed(() => {
    const { lo, hi } = domain.value
    return [0, 1, 2, 3].map(i => lo + (hi - lo) * (i + 0.5) / 4)
        .map(value => ({ value, label: `$${value >= 1000 ? Math.round(value).toLocaleString('en-US') : value.toFixed(value >= 100 ? 0 : 2)}` }))
})

const ticks = computed(() => {
    const n = shown.value.length
    const many = Math.max(2, Math.min(6, Math.floor((width.value - L) / 96)))
    const out: { i: number, label: string }[] = []
    for (let k = 0; k < many; k++) {
        const i = Math.min(n - 1, Math.round(n * (k + 0.5) / many))
        const label = dayLabel(shown.value[i].date)
        if (out.at(-1)?.label !== label) out.push({ i, label })
    }
    return out
})

/**
 * The three levels, each named on its line at the left, away from the entry and exit marks on the right.
 * The trigger's label sits under its line when the target's would cover it.
 */
const lines = computed(() => {
    const out: { label: string, kind: string, price: number, dy: number }[] = [
        { label: 'Target', kind: 'target', price: props.target, dy: -5 },
        { label: 'Invalidation', kind: 'invalidation', price: props.invalidation, dy: 14 },
    ]
    if (props.trigger != null) {
        const near = Math.abs(y(props.trigger) - y(props.target)) < 16
        out.push({ label: 'Trigger', kind: 'trigger', price: props.trigger, dy: near ? 14 : -5 })
    }
    return out
})

const band = computed(() => {
    if (fired.value == null || lastSlot.value == null) return null
    const first = entered.value ?? fired.value + 1
    return { x: L + first * step.value, w: Math.max(0, (lastSlot.value - first + 1) * step.value) }
})
const bandLabel = computed(() => `${props.horizonBars} trading days to play out`)

const marks = computed(() => {
    const out: { i: number, price: number, label: string, left: boolean }[] = []
    if (entered.value != null && props.entry) out.push({ i: entered.value, price: props.entry.price, label: 'Entry', left: true })
    if (exited.value != null && props.exit) out.push({ i: exited.value, price: props.exit.price, label: 'Exit', left: exited.value > slots.value - 6 })
    return out
})

function point (e: PointerEvent) {
    const left = box.value!.getBoundingClientRect().left
    at.value = Math.floor((e.clientX - left - L) / step.value)
}

const tip = computed(() => {
    if (at.value == null || at.value < 0 || at.value >= shown.value.length) return null
    return { i: at.value, bar: shown.value[at.value] }
})
const read = computed(() => tip.value?.bar ?? (fired.value != null ? shown.value[fired.value] : shown.value.at(-1)) ?? null)

/** From the firing day on, for the table */
const after = computed(() => props.bars.filter(b => b.date >= props.firedOn))

const summary = computed(() => {
    const first = shown.value[0]
    const last = shown.value.at(-1)
    if (!first || !last) return 'No bars yet'
    const trigger = props.trigger != null ? `, trigger ${price(props.trigger)}` : ''
    return `Daily candles from ${dayLabel(first.date)} to ${dayLabel(last.date)}, last close ${price(last.close)}. `
        + `Fired on ${dayLabel(props.firedOn)}. Target ${price(props.target)}, invalidation ${price(props.invalidation)}${trigger}.`
})
</script>

<style scoped>
.candles {
    display: grid;
    gap: 8px;
}

.plot {
    position: relative;
    min-height: 340px;
    touch-action: pan-y;
}

svg {
    display: block;
}

svg text {
    font-size: 13px;
    fill: rgb(var(--v-theme-subtle));
}

svg text.quiet {
    font-size: 12px;
}

svg text.level-label {
    fill: rgb(var(--v-theme-on-surface));
    font-weight: 600;
    paint-order: stroke;
    stroke: rgb(var(--v-theme-background));
    stroke-width: 3px;
}

.grid {
    stroke: rgb(var(--v-theme-border));
}

.band {
    fill: rgb(var(--v-theme-surface-raised));
}

.volume {
    fill: rgb(var(--v-theme-subtle));
    opacity: 0.4;
}

.wick {
    stroke-width: 1;
}

.up .wick,
.up .body {
    stroke: rgb(var(--v-theme-success));
}

.up .body {
    fill: rgb(var(--v-theme-background));
    stroke-width: 1.25;
}

.down .wick {
    stroke: rgb(var(--v-theme-error));
}

.down .body {
    fill: rgb(var(--v-theme-error));
}

/* The levels are told apart by their dashes and their names, not by a color */
.level {
    stroke: rgb(var(--v-theme-on-surface));
    stroke-width: 1.5;
}

.level--invalidation {
    stroke-dasharray: 7 4;
}

.level--trigger {
    stroke-dasharray: 2 4;
}

.mark {
    fill: rgb(var(--v-theme-on-surface));
}

.point {
    fill: rgb(var(--v-theme-on-surface));
    stroke: rgb(var(--v-theme-background));
    stroke-width: 2;
}

.cross {
    stroke: rgb(var(--v-theme-subtle));
}

.empty {
    padding-top: 24px;
}

.readout {
    display: flex;
    flex-wrap: wrap;
    gap: 2px 14px;
    max-width: none;
    font-size: 0.875rem;
    font-variant-numeric: tabular-nums;
}

.key {
    display: flex;
    flex-wrap: wrap;
    gap: 4px 18px;
    padding: 0;
    list-style: none;
    font-size: 0.8125rem;
    color: rgb(var(--v-theme-muted));
}

.key li {
    display: inline-flex;
    align-items: center;
    gap: 6px;
}

.swatch {
    width: 14px;
    height: 12px;
    background: rgb(var(--v-theme-surface-raised));
    border: 1px solid rgb(var(--v-theme-border));
}
</style>
