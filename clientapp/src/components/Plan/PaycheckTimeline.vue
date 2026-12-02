<!-- The plan paycheck by paycheck (docs/paycheck-plan.md §3): what goes to debt, to bills, and what's left to spend,
     with milestones between paychecks. Paychecks that look the same fold into one line. Every number comes from the
     server's preview; this only lays it out. -->
<template>
    <ol class="tl" :aria-label="label">
        <template v-for="(item, i) in items" :key="i">
            <li v-if="item.kind === 'mile'" class="mile" :class="{ 'mile--warn': item.m.warning }">
                <span class="when font-mono">{{ item.m.kind === 'debtfree' ? `After ${longDay(item.m.after)}` : longDay(item.m.after) }}</span>
                <span class="mk" aria-hidden="true">{{ item.m.warning ? '!' : '✓' }}</span>
                <div>
                    <strong class="d-block text-body-1 font-weight-bold text-high-emphasis">{{ item.m.title }}</strong>
                    <p class="text-body-2 mb-0">{{ item.m.text }}</p>
                </div>
            </li>
            <li v-else class="row" :class="`row--${item.row.phase}`">
                <span class="when font-mono">
                    <template v-if="item.kind === 'range'">{{ longDay(item.row.date) }} – {{ longDay(item.to.date) }}<small>{{ item.count }} paychecks, each</small></template>
                    <template v-else>{{ weekday(item.row.date) }} {{ longDay(item.row.date) }}<small v-if="item.row.phase === 'free'">and every paycheck after</small><small v-else-if="item.row.extra">extra paycheck</small></template>
                </span>
                <span class="dot" aria-hidden="true" />
                <div class="nums">
                    <span class="n" :class="{ 'n--zero': !item.row.toDebt }"><small>To debt</small>{{ target(item.row.toDebt) }}</span>
                    <span class="n n--left" :class="{ 'text-error': item.row.left < 0 }"><small>Left to spend</small>{{ target(item.row.left) }}</span>
                    <span class="n n--bills"><small>Bills</small>{{ target(item.row.bills) }}</span>
                    <span v-if="item.kind === 'row' && notes(item.row).length" class="note text-body-2">{{ notes(item.row).join(' · ') }}</span>
                </div>
            </li>
        </template>
    </ol>
</template>

<script lang="ts" setup>
import { computed } from 'vue'
import { target, shortDate } from '@/composables/budgetFormat'
import type { PaycheckMilestone, PaycheckRow } from '@/services/paycheckPlan.service'

const props = defineProps<{
    rows: PaycheckRow[]
    milestones: PaycheckMilestone[]
    label?: string
}>()

type Item =
    | { kind: 'row', row: PaycheckRow }
    | { kind: 'range', row: PaycheckRow, to: PaycheckRow, count: number }
    | { kind: 'mile', m: PaycheckMilestone }

const label = computed(() => props.label ?? 'Paycheck by paycheck: to debt, bills and left to spend')

const notes = (r: PaycheckRow) => r.notes.filter(n => !n.startsWith('Extra paycheck'))

const looksSame = (a: PaycheckRow, b: PaycheckRow) =>
    a.phase === b.phase && Math.abs(a.toDebt - b.toDebt) < 0.5 && Math.abs(a.bills - b.bills) < 0.5 && Math.abs(a.left - b.left) < 0.5

const items = computed<Item[]>(() => {
    const rows = props.rows
    // Each milestone goes after the paycheck it happens on, or the last one before it
    const after = new Map<number, PaycheckMilestone[]>()
    const before: PaycheckMilestone[] = []
    for (const m of props.milestones) {
        let at = -1
        rows.forEach((r, i) => { if (r.date <= m.after) at = i })
        if (at < 0) { before.push(m); continue }
        after.set(at, [...(after.get(at) ?? []), m])
    }
    const out: Item[] = before.map(m => ({ kind: 'mile', m }))
    const foldable = (i: number) => rows[i].phase === 'steady' && !rows[i].extra && notes(rows[i]).length === 0
    for (let i = 0; i < rows.length; i++) {
        let j = i
        // A run ends at a milestone, which then follows the run
        if (foldable(i)) {
            while (j + 1 < rows.length && !after.has(j) && foldable(j + 1) && looksSame(rows[j + 1], rows[i])) j++
        }
        if (j > i) {
            out.push({ kind: 'range', row: rows[i], to: rows[j], count: j - i + 1 })
        } else {
            out.push({ kind: 'row', row: rows[i] })
        }
        for (const m of after.get(j) ?? []) out.push({ kind: 'mile', m })
        i = j
    }
    return out
})

function longDay (iso: string) {
    const year = iso.slice(0, 4)
    return `${shortDate(iso)}${year !== String(new Date().getFullYear()) ? `, ${year}` : ''}`
}

function weekday (iso: string) {
    const [y, m, d] = iso.split('-').map(Number)
    return new Date(y, m - 1, d).toLocaleDateString('en-US', { weekday: 'short' })
}
</script>

<style scoped>
.tl {
    list-style: none;
    margin: 0;
    padding: 0;
    border-top: 2px solid rgb(var(--v-theme-rule));
}

.row,
.mile {
    display: grid;
    grid-template-columns: 170px 18px minmax(0, 1fr);
    gap: 0 14px;
    padding: 12px 0;
    border-bottom: 1px solid rgb(var(--v-theme-border));
}

.row {
    align-items: center;
}

.when {
    font-size: 13px;
    font-weight: 600;
}

.when small {
    display: block;
    font-weight: 400;
    font-size: 11.5px;
    color: rgb(var(--v-theme-subtle));
}

.dot {
    width: 12px;
    height: 12px;
    justify-self: center;
    border: 2px solid rgb(var(--v-theme-primary));
    background: rgb(var(--v-theme-surface));
}

.row--payoff .dot {
    background: rgb(var(--v-theme-primary));
}

.row--free .dot {
    border-radius: 50%;
    border-color: rgb(var(--v-theme-success));
    background: rgb(var(--v-theme-success));
}

.nums {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 6px 28px;
}

.n {
    display: flex;
    flex-direction: column;
    min-width: 120px;
    font-family: var(--font-mono, ui-monospace, monospace);
    font-variant-numeric: tabular-nums;
    font-size: 1.05rem;
    font-weight: 700;
}

.n small {
    font-family: inherit;
    font-size: 11px;
    font-weight: 500;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    color: rgb(var(--v-theme-subtle));
}

.n--zero,
.n--bills {
    color: rgb(var(--v-theme-subtle));
}

.note {
    flex-basis: 100%;
    color: rgb(var(--v-theme-muted));
}

.mile {
    align-items: start;
    background: rgba(var(--v-theme-success), 0.07);
}

.mile--warn {
    background: rgba(var(--v-theme-error), 0.07);
}

.mile .when {
    font-weight: 400;
    font-size: 12px;
    color: rgb(var(--v-theme-success));
    padding-left: 2px;
}

.mile--warn .when {
    color: rgb(var(--v-theme-error));
}

.mk {
    width: 18px;
    height: 18px;
    display: grid;
    place-items: center;
    font-size: 11px;
    font-weight: 800;
    color: rgb(var(--v-theme-on-success));
    background: rgb(var(--v-theme-success));
}

.mile--warn .mk {
    color: rgb(var(--v-theme-on-error));
    background: rgb(var(--v-theme-error));
}

@media (max-width: 720px) {
    .row,
    .mile {
        grid-template-columns: 96px 14px minmax(0, 1fr);
        gap: 0 10px;
    }

    .n {
        min-width: 0;
        font-size: 0.98rem;
    }
}
</style>
