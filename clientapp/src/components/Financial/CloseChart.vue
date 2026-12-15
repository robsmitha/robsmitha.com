<!-- A stock's daily closes, split-adjusted, for the range the page passes in (up to two years): one line, broken where
     closes are missing, with today's price as a hollow point while the market is open, and a dashed line at your
     average cost when it falls in view -->
<template>
    <div ref="box" class="chart" @pointermove="point" @pointerleave="at = null">
        <svg v-if="width" :width="width" :height="H" role="img" :aria-label="summary">
            <g v-for="g in grid" :key="g.value">
                <line :x1="L" :x2="width - R" :y1="y(g.value)" :y2="y(g.value)" class="grid" />
                <text :x="L - 8" :y="y(g.value) + 4" text-anchor="end">{{ g.label }}</text>
            </g>
            <text v-for="t in ticks" :key="t.k" :x="x(t.k)" :y="H - 6" text-anchor="middle">{{ t.label }}</text>
            <g v-if="cost != null">
                <line :x1="L" :x2="width - R" :y1="y(cost)" :y2="y(cost)" class="cost" />
                <text :x="width - R" :y="y(cost) - 6" text-anchor="end">Your average cost</text>
            </g>
            <path v-for="(s, i) in segments" :key="i" :d="path(s)" fill="none" class="line" />
            <circle v-for="(s, i) in segments.filter(s => s.length === 1)" :key="`one-${i}`" :cx="x(s[0].k)" :cy="y(s[0].v)" r="3" class="solo" />
            <circle v-if="live" :cx="x(live.k)" :cy="y(live.v)" r="5" class="live" />
            <line v-if="tip" :x1="x(tip.k)" :x2="x(tip.k)" :y1="T" :y2="H - B" class="cross" />
            <circle v-if="tip" :cx="x(tip.k)" :cy="y(tip.v)" r="5" class="dot" />
        </svg>
        <div v-if="tip" class="tip" :style="{ left: `${Math.max(0, Math.min(x(tip.k) + 10, width - 170))}px` }">
            <strong>{{ tip.title }}</strong>
            <span>{{ money(tip.v) }}</span>
        </div>
    </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { money, shortDate } from '@/composables/budgetFormat'

const props = defineProps<{
    closes: { date: string, close: number }[]
    gaps: { from: string, to: string }[]
    /** Today's price, drawn hollow after the last close while the market is open */
    live?: { date: string, price: number } | null
    averageCost?: number | null
}>()

const H = 260
const L = 56
const R = 12
const T = 16
const B = 28

type Point = { k: number, v: number, date: string }

const box = ref<HTMLElement | null>(null)
const width = ref(0)
const at = ref<number | null>(null)
let observer: ResizeObserver | undefined
onMounted(() => {
    observer = new ResizeObserver(e => { width.value = Math.floor(e[0].contentRect.width) })
    observer.observe(box.value!)
})
onBeforeUnmount(() => observer?.disconnect())

/** Days since 1970, from yyyy-mm-dd with no time zone */
const day = (iso: string) => Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) / 86_400_000

const points = computed<Point[]>(() => props.closes.map(c => ({ k: day(c.date), v: c.close, date: c.date })))
const live = computed<Point | null>(() => {
    const p = props.live
    const last = points.value.at(-1)
    return p && (!last || day(p.date) > last.k) ? { k: day(p.date), v: p.price, date: p.date } : null
})
const all = computed(() => live.value ? [...points.value, live.value] : points.value)

/** The line breaks at each gap: a segment ends at a gap's first close */
const segments = computed(() => {
    const breaks = new Set(props.gaps.map(g => g.from))
    const out: Point[][] = [[]]
    for (const p of points.value) {
        out.at(-1)!.push(p)
        if (breaks.has(p.date)) out.push([])
    }
    return out.filter(s => s.length)
})

const domain = computed(() => {
    const values = all.value.map(p => p.v)
    let lo = Math.min(...values)
    let hi = Math.max(...values)
    const pad = Math.max((hi - lo) * 0.08, hi * 0.005, 0.01)
    lo -= pad
    hi += pad
    return { lo, hi }
})
const start = computed(() => all.value[0]?.k ?? 0)
const end = computed(() => Math.max((all.value.at(-1)?.k ?? 1), start.value + 1))
const x = (k: number) => L + (k - start.value) / (end.value - start.value) * (width.value - L - R)
const y = (v: number) => T + (1 - (v - domain.value.lo) / (domain.value.hi - domain.value.lo)) * (H - T - B)
const path = (s: Point[]) => s.map((p, i) => `${i ? 'L' : 'M'}${x(p.k).toFixed(1)} ${y(p.v).toFixed(1)}`).join('')

const cost = computed(() => {
    const c = props.averageCost
    return c != null && c >= domain.value.lo && c <= domain.value.hi ? c : null
})

const grid = computed(() => {
    const { lo, hi } = domain.value
    return [0, 1, 2, 3].map(i => lo + (hi - lo) * (i + 0.5) / 4).map(value => ({ value, label: `$${value >= 1000 ? Math.round(value).toLocaleString('en-US') : value.toFixed(value >= 100 ? 0 : 2)}` }))
})

/** Past about 7 months, days alone don't say which year: the axis shows months and years instead */
const long = computed(() => end.value - start.value > 210)
const lastYear = computed(() => (all.value.at(-1)?.date ?? '').slice(0, 4))

const ticks = computed(() => {
    const span = end.value - start.value
    const count = Math.max(2, Math.min(6, Math.floor((width.value - L) / 90)))
    const out: { k: number, label: string }[] = []
    for (let i = 0; i < count; i++) {
        const k = Math.round(start.value + span * (i + 0.5) / count)
        const d = new Date(k * 86_400_000).toISOString().slice(0, 10)
        const label = long.value ? `${shortDate(d).slice(0, 3)} ’${d.slice(2, 4)}` : shortDate(d)
        // A few days' closes have fewer days than ticks: each label once
        if (out.at(-1)?.label !== label) out.push({ k, label })
    }
    return out
})

function point (e: PointerEvent) {
    const left = box.value!.getBoundingClientRect().left
    at.value = start.value + (e.clientX - left - L) / (width.value - L - R) * (end.value - start.value)
}

/** The point nearest a day, by a binary search: two years is about 500 closes */
function nearest (k: number) {
    const list = all.value
    let lo = 0
    let hi = list.length - 1
    while (hi - lo > 1) {
        const mid = (lo + hi) >> 1
        if (list[mid].k <= k) lo = mid
        else hi = mid
    }
    return Math.abs(list[hi].k - k) < Math.abs(list[lo].k - k) ? list[hi] : list[lo]
}

const tip = computed(() => {
    if (at.value === null || !all.value.length) return null
    const p = nearest(at.value)
    const date = p.date.slice(0, 4) === lastYear.value ? shortDate(p.date) : `${shortDate(p.date)}, ${p.date.slice(0, 4)}`
    return { ...p, title: p === live.value ? 'Now' : `Close on ${date}` }
})

const summary = computed(() => {
    const first = points.value[0]
    const last = points.value.at(-1)
    return first && last ? `Closes from ${money(first.v)} on ${shortDate(first.date)} to ${money(last.v)} on ${shortDate(last.date)}` : 'No closes yet'
})
</script>

<style scoped>
.chart {
    position: relative;
    min-height: 260px;
    touch-action: pan-y;
}

svg {
    display: block;
}

svg text {
    font-size: 13px;
    fill: rgb(var(--v-theme-subtle));
}

.grid {
    stroke: rgb(var(--v-theme-border));
}

.line {
    stroke: rgb(var(--v-theme-chart-1));
    stroke-width: 2;
    stroke-linejoin: round;
}

.solo {
    fill: rgb(var(--v-theme-chart-1));
}

.live {
    fill: rgb(var(--v-theme-surface));
    stroke: rgb(var(--v-theme-chart-1));
    stroke-width: 2;
}

.cost {
    stroke: rgb(var(--v-theme-on-surface));
    stroke-dasharray: 2 4;
}

.cross {
    stroke: rgb(var(--v-theme-subtle));
}

.dot {
    fill: rgb(var(--v-theme-chart-1));
    stroke: rgb(var(--v-theme-surface));
    stroke-width: 2;
}

.tip {
    position: absolute;
    top: 8px;
    width: 160px;
    padding: 8px 10px;
    display: grid;
    gap: 2px;
    font-size: 0.875rem;
    border: 1px solid rgb(var(--v-theme-rule));
    background: rgb(var(--v-theme-surface));
    pointer-events: none;
    font-variant-numeric: tabular-nums;
}
</style>
