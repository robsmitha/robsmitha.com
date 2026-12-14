<!-- Each debt's balance: solid for what happened, dashed for the plan. The page has the same numbers in a table. -->
<template>
    <div>
        <ul v-if="series.length > 1" class="legend dim">
            <li v-for="s in series" :key="s.id"><i :style="{ background: s.color }" />{{ s.name }}</li>
        </ul>
        <div ref="box" class="chart" @pointermove="point" @pointerleave="at = null">
            <svg v-if="width" :width="width" :height="H" role="img" :aria-label="summary">
                <g v-for="g in grid" :key="g.value">
                    <line :x1="L" :x2="width - R" :y1="g.y" :y2="g.y" class="grid" />
                    <text :x="L - 8" :y="g.y + 4" text-anchor="end">{{ g.label }}</text>
                </g>
                <text v-for="t in ticks" :key="t.k" :x="x(t.k)" :y="H - 6">{{ t.label }}</text>
                <g v-for="e in ends" :key="e.k">
                    <line :x1="x(e.k)" :x2="x(e.k)" :y1="T - 8" :y2="H - B" class="end" />
                    <text :x="x(e.k) - 6" :y="T - 12" text-anchor="end">{{ e.label }}</text>
                </g>
                <g v-for="s in series" :key="s.id" fill="none" :stroke="s.color" stroke-width="2">
                    <path v-if="s.past.length > 1" :d="path(s.past)" />
                    <path v-if="s.ahead.length > 1" :d="path(s.ahead)" stroke-dasharray="6 5" />
                </g>
                <g v-for="s in series" :key="s.id">
                    <circle v-if="s.now" :cx="x(s.now.k)" :cy="y(s.now.v)" r="5" :fill="s.color" class="dot" />
                    <text v-if="s.label" :x="s.label.x" :y="s.label.y" class="name">{{ s.name }}</text>
                </g>
                <line v-if="tip" :x1="x(tip.k)" :x2="x(tip.k)" :y1="T" :y2="H - B" class="cross" />
            </svg>
            <div v-if="tip" class="tip" :style="{ left: `${Math.min(x(tip.k) + 10, width - 190)}px` }">
                <strong>{{ tip.title }}</strong>
                <span v-for="r in tip.rows" :key="r.id"><i :style="{ background: r.color }" />{{ r.name }}<b>{{ dollars(r.value) }}</b></span>
            </div>
        </div>
    </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import type { Debt, DebtPlan } from '@/services/debt.service'
import { dollars, monthName } from '@/composables/budgetFormat'

const props = defineProps<{ plan: DebtPlan, debts: Debt[] }>()

const H = 300
const L = 48
const R = 12
const T = 28
const B = 28
const colors = ['--v-theme-chart-1', '--v-theme-chart-2', '--v-theme-chart-3']

type Point = { k: number, v: number }

const box = ref<HTMLElement | null>(null)
const width = ref(0)
const at = ref<number | null>(null)
let observer: ResizeObserver | undefined
onMounted(() => {
    observer = new ResizeObserver(e => { width.value = Math.floor(e[0].contentRect.width) })
    observer.observe(box.value!)
})
onBeforeUnmount(() => observer?.disconnect())

/** A date as months since year 0: January 16, 2027 is about 24324.5 */
function months (iso: string) {
    const [yy, m, d] = iso.split('-').map(Number)
    return yy * 12 + m - 1 + (d - 1) / new Date(yy, m, 0).getDate()
}
const label = (k: number) => `${monthName((k % 12) + 1).slice(0, 3)} ${Math.floor(k / 12)}`

const balances = computed(() => props.plan.payday?.balances ?? [])
const start = computed(() => Math.floor(Math.min(...balances.value.map(b => months(b.date)), months(props.plan.selected.schedule[0]?.month ?? '2027-01-01'))))
const deadlines = computed(() => (props.plan.payday?.deadlines ?? []).map(d => {
    const debt = props.debts.find(x => x.debtId === d.debtId)
    return { k: Math.ceil(months(d.payoffBy)), label: debt?.promoApr === 0 && !debt.payoffBy ? '0% ends' : `${debt?.name ?? 'Debt'} due` }
}))
/** Far enough to see the last one paid off, or its deadline, and never past six years */
const end = computed(() => {
    const rows = props.plan.selected.schedule
    const last = rows.length ? months(rows[rows.length - 1].month) + 1 : start.value + 12
    return Math.min(start.value + 72, Math.max(start.value + 6, last, ...deadlines.value.map(d => d.k)) + 1)
})
const ends = computed(() => deadlines.value.filter((d, i, all) => d.k < end.value && all.findIndex(o => o.k === d.k) === i))

const max = computed(() => {
    const top = Math.max(...balances.value.map(b => b.balance), ...props.debts.map(d => d.balance), 1)
    const p = 10 ** Math.floor(Math.log10(top))
    return [1, 1.5, 2, 3, 4, 5, 7.5, 10].map(n => n * p).find(n => n >= top)!
})
const x = (k: number) => L + (k - start.value) / (end.value - start.value) * (width.value - L - R)
const y = (v: number) => T + (1 - v / max.value) * (H - T - B)
const path = (points: Point[]) => points.map((p, i) => `${i ? 'L' : 'M'}${x(p.k).toFixed(1)} ${y(p.v).toFixed(1)}`).join('')

const grid = computed(() => [0, max.value / 3, max.value * 2 / 3, max.value].map(value => ({
    value, y: y(value), label: value >= 1000 ? `$${+(value / 1000).toFixed(1)}K` : `$${Math.round(value)}`,
})))
const ticks = computed(() => {
    const every = Math.max(1, Math.ceil((end.value - start.value) / Math.max(2, Math.floor((width.value - L) / 90))))
    const out: { k: number, label: string }[] = []
    for (let k = start.value; k < end.value && x(k) < width.value - 56; k += every) out.push({ k, label: label(k) })
    return out
})

const series = computed(() => {
    const list = props.debts.map((d, i) => {
        const past = balances.value.filter(b => b.debtId === d.debtId).map(b => ({ k: months(b.date), v: b.balance }))
        const now = past.at(-1) ?? null
        const ahead: Point[] = now ? [now] : []
        for (const row of props.plan.selected.schedule) {
            const line = row.debts.find(l => l.debtId === d.debtId)
            const k = months(row.month) + 1
            if (!line || (now && (k <= now.k || now.v <= 0)) || k > end.value) continue
            ahead.push({ k, v: line.end })
            if (line.end <= 0) break
        }
        return { id: d.debtId, name: d.name, color: i < colors.length ? `rgb(var(${colors[i]}))` : 'rgb(var(--v-theme-subtle))', past, now, ahead, label: null as { x: number, y: number } | null }
    })
    // Names sit above today's dot, pushed apart when two balances are close
    let above = -Infinity
    for (const s of [...list].sort((a, b) => (b.now?.v ?? 0) - (a.now?.v ?? 0))) {
        if (!s.now || s.now.v <= 0) continue
        const top = Math.max(y(s.now.v) - 12, above + 18)
        above = top
        s.label = { x: x(s.now.k) + 10, y: top }
    }
    return list
})

function point (e: PointerEvent) {
    const left = box.value!.getBoundingClientRect().left
    at.value = start.value + (e.clientX - left - L) / (width.value - L - R) * (end.value - start.value)
}

/** The nearest point the plan or the past has, for every debt at once */
const tip = computed(() => {
    if (at.value === null) return null
    const all = series.value.flatMap(s => [...s.past, ...s.ahead].map(p => p.k))
    if (!all.length) return null
    const k = all.reduce((best, p) => Math.abs(p - at.value!) < Math.abs(best - at.value!) ? p : best)
    const whole = Number.isInteger(k)
    return {
        k,
        title: whole ? `Start of ${label(k)}` : 'Today',
        rows: series.value.map(s => ({ id: s.id, name: s.name, color: s.color, value: [...s.past, ...s.ahead].find(p => p.k === k)?.v ?? (k > (s.ahead.at(-1)?.k ?? 0) ? 0 : null) }))
            .filter((r): r is typeof r & { value: number } => r.value !== null),
    }
})

const summary = computed(() => series.value.map(s => {
    const last = s.ahead.at(-1)
    return `${s.name}: ${dollars(s.now?.v ?? 0)} today${last && last !== s.now ? `, ${dollars(last.v)} at the start of ${label(last.k)}` : ''}`
}).join('. '))
</script>

<style scoped>
.chart {
    position: relative;
    min-height: 300px;
    touch-action: pan-y;
}

svg {
    display: block;
}

svg text {
    font-size: 13px;
    fill: rgb(var(--v-theme-subtle));
}

svg .name {
    font-weight: 600;
    fill: rgb(var(--v-theme-on-surface));
}

.grid {
    stroke: rgb(var(--v-theme-border));
}

.end {
    stroke: rgb(var(--v-theme-on-surface));
    stroke-dasharray: 2 4;
}

.cross {
    stroke: rgb(var(--v-theme-subtle));
}

.dot {
    stroke: rgb(var(--v-theme-background));
    stroke-width: 2;
}

.legend {
    display: flex;
    flex-wrap: wrap;
    gap: 4px 18px;
    margin-bottom: 6px !important;
}

.legend i,
.tip i {
    display: inline-block;
    width: 10px;
    height: 10px;
    margin-right: 7px;
}

.tip {
    position: absolute;
    top: 32px;
    width: 180px;
    padding: 8px 10px;
    display: grid;
    gap: 2px;
    font-size: 0.875rem;
    border: 1px solid rgb(var(--v-theme-rule));
    background: rgb(var(--v-theme-surface));
    pointer-events: none;
}

.tip span {
    display: flex;
    align-items: center;
}

.tip b {
    margin-left: auto;
    font-weight: 600;
    font-variant-numeric: tabular-nums;
}
</style>
