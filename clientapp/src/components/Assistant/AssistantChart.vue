<template>
    <!-- A market comparison: lines from 100 on the same dates, the stock and SPY, as the server sent them -->
    <figure v-if="chart.series" class="chart">
        <figcaption class="d-flex align-center justify-space-between flex-wrap ga-2 mb-1">
            <span class="text-caption font-weight-bold text-high-emphasis">{{ chart.title }}</span>
            <span class="d-flex align-center ga-3 font-mono text-caption text-muted" aria-hidden="true">
                <span class="d-inline-flex align-center ga-1"><span class="key key--first" />{{ chart.series }}</span>
                <span v-if="chart.secondSeries" class="d-inline-flex align-center ga-1"><span class="key key--second" />{{ chart.secondSeries }}</span>
            </span>
        </figcaption>
        <svg :viewBox="`0 0 ${W} ${H}`" width="100%" role="img" :aria-label="lineSummary" @mouseleave="hover = null">
            <line :x1="Pad" :x2="LineRight" :y1="y(100)" :y2="y(100)" class="axis" />
            <polyline v-if="second.length" :points="pointsOf(second)" class="line line--second" />
            <polyline :points="pointsOf(first)" class="line line--first" />
            <!-- End labels: each line's last value -->
            <text v-if="endFirst" :x="LineRight + 4" :y="endFirst.y + 3" class="end end--first">{{ fmt(endFirst.v) }}</text>
            <text v-if="endSecond" :x="LineRight + 4" :y="endSecond.y + 3" class="end">{{ fmt(endSecond.v) }}</text>
            <g v-if="hover != null">
                <line :x1="x(hover)" :x2="x(hover)" :y1="Top" :y2="Base" class="cross" />
                <circle v-if="first[hover] != null" :cx="x(hover)" :cy="y(first[hover]!)" r="4" class="dot dot--first" />
                <circle v-if="second[hover] != null" :cx="x(hover)" :cy="y(second[hover]!)" r="4" class="dot dot--second" />
            </g>
            <!-- Targets wider than the line, so hovering anywhere in a column shows that day -->
            <rect v-for="(l, i) in chart.labels" :key="i" :x="x(i) - step / 2" :y="Top" :width="step" :height="Base - Top" class="hit" @mouseenter="hover = i">
                <title>{{ pointTitle(i) }}</title>
            </rect>
            <text :x="Pad" :y="H - 4" class="label">{{ chart.labels[0] }}</text>
            <text :x="LineRight" :y="H - 4" text-anchor="end" class="label">{{ chart.labels[chart.labels.length - 1] }}</text>
        </svg>
        <p class="font-mono text-caption text-subtle mb-0">{{ hover != null ? pointTitle(hover) : 'Both start at 100 on the first day, so the lines show the change' }}</p>
    </figure>

    <figure v-else class="chart">
        <figcaption class="d-flex align-center justify-space-between ga-2 mb-1">
            <span class="text-caption font-weight-bold text-high-emphasis">{{ chart.title }}</span>
            <span v-if="chart.average != null" class="font-mono text-caption text-muted">avg {{ money(chart.average) }}</span>
        </figcaption>
        <svg :viewBox="`0 0 ${W} ${H}`" width="100%" role="img" :aria-label="summary">
            <line :x1="Pad" :x2="W - Pad" :y1="Base" :y2="Base" class="axis" />
            <line v-if="avgY != null" :x1="Pad" :x2="W - Pad" :y1="avgY" :y2="avgY" class="avg" />
            <g v-for="b in bars" :key="b.i">
                <path :d="b.d" class="bar" :class="{ 'bar--partial': b.partial }">
                    <title>{{ b.title }}</title>
                </path>
                <!-- A target bigger than the bar, so hovering anywhere in the column shows the value -->
                <rect :x="b.x - Gap / 2" :y="Top" :width="b.w + Gap" :height="Base - Top" class="hit">
                    <title>{{ b.title }}</title>
                </rect>
                <text :x="b.x + b.w / 2" :y="H - 4" text-anchor="middle" class="label">{{ chart.labels[b.i] }}</text>
                <text v-if="b.i === peak" :x="b.x + b.w / 2" :y="b.y - 5" text-anchor="middle" class="value">{{ money(chart.values[b.i]) }}</text>
            </g>
        </svg>
        <p v-if="chart.lastIsPartial" class="font-mono text-caption text-subtle mb-0">{{ chart.labels[chart.labels.length - 1] }} so far</p>
    </figure>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import type { AssistantChart } from '@/services/assistant.service'
import { money } from '@/composables/budgetFormat'

const props = defineProps<{ chart: AssistantChart }>()

const W = 340
const H = 132
const Pad = 4
const Top = 18
const Base = 110
const Gap = 6

// ---- the market comparison ----

/** Room on the right for the end labels */
const LineRight = W - 40
const hover = ref<number | null>(null)
const first = computed<(number | null)[]>(() => props.chart.values)
const second = computed<(number | null)[]>(() => props.chart.secondValues ?? [])
const shown = computed(() => [...first.value, ...second.value, 100].filter((v): v is number => v != null))
const low = computed(() => Math.min(...shown.value))
const high = computed(() => Math.max(...shown.value))
const step = computed(() => (LineRight - Pad) / Math.max(1, props.chart.labels.length - 1))

const x = (i: number) => Pad + step.value * i
const y = (v: number) => Base - (v - low.value) / Math.max(0.0001, high.value - low.value) * (Base - Top)
const fmt = (v: number) => v.toFixed(1)
const pointsOf = (values: (number | null)[]) => values.map((v, i) => v == null ? null : `${x(i)},${y(v)}`).filter(p => p).join(' ')

function lastOf (values: (number | null)[]) {
    for (let i = values.length - 1; i >= 0; i--) {
        const v = values[i]
        if (v != null) return { v, y: y(v) }
    }
    return null
}
const endFirst = computed(() => lastOf(first.value))
/** Kept apart from the first line's label when the two ends are close */
const endSecond = computed(() => {
    const e = lastOf(second.value)
    if (!e || !endFirst.value) return e
    return Math.abs(e.y - endFirst.value.y) < 10 ? { ...e, y: endFirst.value.y + (e.y >= endFirst.value.y ? 10 : -10) } : e
})

function pointTitle (i: number) {
    const a = first.value[i]
    const b = second.value[i]
    return `${props.chart.labels[i]}: ${props.chart.series} ${a == null ? '–' : fmt(a)}` + (props.chart.secondSeries ? ` · ${props.chart.secondSeries} ${b == null ? '–' : fmt(b)}` : '')
}

const lineSummary = computed(() => {
    const a = endFirst.value
    const b = lastOf(second.value)
    const from = props.chart.labels[0]
    const to = props.chart.labels[props.chart.labels.length - 1]
    return `${props.chart.title}, ${from} to ${to}. ${props.chart.series} ends at ${a ? fmt(a.v) : 'no value'}` +
        (props.chart.secondSeries ? `, ${props.chart.secondSeries} at ${b ? fmt(b.v) : 'no value'}.` : '.')
})

// ---- the budget's bars ----

const max = computed(() => Math.max(1, ...props.chart.values.map(v => Math.max(0, v)), props.chart.average ?? 0))
const scale = (v: number) => Math.max(0, v) / max.value * (Base - Top)

/** Bars with rounded tops that sit on the baseline */
const bars = computed(() => {
    const n = props.chart.values.length
    const slot = (W - Pad * 2) / Math.max(1, n)
    const w = Math.max(4, Math.min(28, slot - Gap))
    return props.chart.values.map((v, i) => {
        const x = Pad + slot * i + (slot - w) / 2
        const h = scale(v)
        const y = Base - h
        const r = Math.min(4, h, w / 2)
        const d = h <= 0
            ? `M${x} ${Base}H${x + w}`
            : `M${x} ${Base}V${y + r}Q${x} ${y} ${x + r} ${y}H${x + w - r}Q${x + w} ${y} ${x + w} ${y + r}V${Base}Z`
        const partial = props.chart.lastIsPartial && i === n - 1
        return { i, x, y, w, d, partial, title: `${props.chart.labels[i]}: ${money(v)}${partial ? ' so far' : ''}` }
    })
})

const avgY = computed(() => props.chart.average != null && props.chart.average > 0 ? Base - scale(props.chart.average) : null)

/** The tallest full month gets the one direct label */
const peak = computed(() => {
    const full = props.chart.values.map((v, i) => ({ v, i })).filter(x => !(props.chart.lastIsPartial && x.i === props.chart.values.length - 1))
    return full.length ? full.reduce((a, b) => b.v > a.v ? b : a).i : -1
})

const summary = computed(() => `${props.chart.title}: ` +
    props.chart.labels.map((l, i) => `${l} ${money(props.chart.values[i])}`).join(', ') +
    (props.chart.average != null ? `. Average ${money(props.chart.average)}.` : '.'))
</script>

<style scoped>
.chart {
    margin: 0;
    padding: 12px 12px 8px;
    border-radius: 12px;
    background: rgb(var(--v-theme-surface-raised));
}

.bar {
    fill: rgb(var(--v-theme-primary));
}

.bar--partial {
    fill: rgba(var(--v-theme-primary), 0.35);
    stroke: rgb(var(--v-theme-primary));
    stroke-width: 1.5;
    stroke-dasharray: 3 2;
}

.hit {
    fill: transparent;
}

.axis {
    stroke: rgb(var(--v-theme-border));
    stroke-width: 1;
}

.avg {
    stroke: rgb(var(--v-theme-muted));
    stroke-width: 1;
    stroke-dasharray: 4 3;
}

.label {
    font-family: var(--font-mono, monospace);
    font-size: 10px;
    fill: rgb(var(--v-theme-subtle));
}

.value {
    font-family: var(--font-mono, monospace);
    font-size: 10px;
    font-weight: 700;
    fill: rgb(var(--v-theme-on-surface));
}

/* The comparison: the stock in the theme's main color, SPY dashed and neutral, so they differ without color */
.line {
    fill: none;
    stroke-width: 2;
    stroke-linejoin: round;
    stroke-linecap: round;
}

.line--first {
    stroke: rgb(var(--v-theme-primary));
}

.line--second {
    stroke: rgb(var(--v-theme-muted));
    stroke-dasharray: 4 3;
}

.cross {
    stroke: rgb(var(--v-theme-border));
    stroke-width: 1;
}

.dot {
    stroke: rgb(var(--v-theme-surface-raised));
    stroke-width: 2;
}

.dot--first {
    fill: rgb(var(--v-theme-primary));
}

.dot--second {
    fill: rgb(var(--v-theme-muted));
}

.end {
    font-family: var(--font-mono, monospace);
    font-size: 10px;
    fill: rgb(var(--v-theme-on-surface));
}

.end--first {
    font-weight: 700;
}

.key {
    display: inline-block;
    width: 14px;
    height: 0;
    border-top: 2px solid rgb(var(--v-theme-primary));
}

.key--second {
    border-top: 2px dashed rgb(var(--v-theme-muted));
}
</style>
