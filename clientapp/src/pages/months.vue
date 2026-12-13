<!-- The bottom line for each month (docs/payday-plan.md): what came in, where it went, and the trend -->
<route lang="yaml">
meta:
  layout: money
</route>

<template>
    <MoneyPage :title="now ? `${monthName(now.month)} ${now.year}` : 'Months'" :sub="now ? (now.isPartial ? 'So far this month' : 'The whole month') : 'Your bottom line for each month'" :error="error" :loading="loading">
        <template v-if="now">
            <section class="lines" aria-label="This month">
                <div v-for="b in bars" :key="b.label" class="line">
                    <span>{{ b.label }}</span>
                    <span class="track" aria-hidden="true"><i :class="b.tone" :style="{ width: `${b.width}%` }" /></span>
                    <strong class="num" :class="{ 'text-error': b.value < 0 }">{{ dollars(b.value) }}</strong>
                </div>
                <p class="dim">
                    <template v-if="now.spendingPercent !== null">Spending was {{ now.spendingPercent }}% of income{{ now.isPartial ? ' so far' : '' }}. </template>
                    <template v-if="now.saved > 0">{{ dollars(now.saved) }} was moved to savings. </template>
                    <template v-if="now.leftOver < 0">{{ now.isPartial ? 'Bills are often paid before the month’s last paycheck arrives. What you set aside the payday before covers them.' : 'More went out than came in. If you’d set money aside the month before, that covered it.' }}</template>
                </p>
            </section>

            <div class="cols">
                <section class="panel" aria-labelledby="by-month">
                    <h2 id="by-month">Month by month</h2>
                    <div class="scroll">
                        <table class="plain">
                            <thead><tr><th scope="col">Month</th><th scope="col">Income</th><th scope="col">Spending</th><th scope="col">Debt</th><th scope="col">Left over</th></tr></thead>
                            <tbody>
                                <tr v-for="m in newest" :key="keyOf(m)">
                                    <td><router-link :to="{ path: '/budget', query: { month: keyOf(m) } }">{{ monthName(m.month).slice(0, 3) }} {{ m.year }}</router-link>{{ m.isPartial ? ', so far' : '' }}</td>
                                    <td>{{ dollars(m.income) }}</td><td>{{ dollars(m.spending) }}</td><td>{{ dollars(m.debtPaid) }}</td>
                                    <td :class="{ 'text-error': m.leftOver < 0 }">{{ dollars(m.leftOver) }}</td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                </section>
                <section class="panel share" aria-labelledby="share">
                    <h2 id="share">Spending as a share of income</h2>
                    <div v-for="m in months" :key="keyOf(m)" class="pct">
                        <span>{{ monthName(m.month).slice(0, 3) }}</span>
                        <span class="track" aria-hidden="true"><i class="t-spend" :style="{ width: `${Math.min(100, m.spendingPercent ?? 0)}%` }" /></span>
                        <span class="num">{{ m.spendingPercent === null ? 'No income' : `${m.spendingPercent}%` }}</span>
                    </div>
                </section>
            </div>
            <p class="dim">Income counts once a paycheck arrives. Card payments aren’t spending, because each purchase was counted the day you made it.</p>
        </template>
    </MoneyPage>
</template>

<script lang="ts" setup>
import { computed, onMounted, ref } from 'vue'
import paydayService, { type MoneyMonth } from '@/services/payday.service'
import { dollars, monthName } from '@/composables/budgetFormat'

/** Oldest first */
const months = ref<MoneyMonth[]>([])
const loading = ref(true)
const error = ref<string | null>(null)

onMounted(async () => {
    const response = await paydayService.getMonths(12)
    loading.value = false
    if (response.success && Array.isArray(response.data)) months.value = response.data
    else error.value = 'Your months couldn’t be loaded. Try again in a moment.'
})

const now = computed(() => months.value.at(-1) ?? null)
const newest = computed(() => [...months.value].reverse())
const keyOf = (m: MoneyMonth) => `${m.year}-${String(m.month).padStart(2, '0')}`

const bars = computed(() => {
    const m = now.value!
    const most = Math.max(m.income, m.spending, m.debtPaid, Math.abs(m.leftOver), 1)
    return [
        { label: 'Income', value: m.income, tone: 't-income' },
        { label: 'Spending', value: m.spending, tone: 't-spend' },
        { label: 'Debt payments', value: m.debtPaid, tone: 't-debt' },
        { label: 'Left over', value: m.leftOver, tone: m.leftOver < 0 ? 't-short' : 't-left' },
    ].map(b => ({ ...b, width: Math.abs(b.value) / most * 100 }))
})
</script>

<style scoped>
.lines {
    padding-top: 8px;
    border-top: 2px solid rgb(var(--v-theme-rule));
}

.line {
    display: grid;
    grid-template-columns: clamp(96px, 14vw, 150px) minmax(0, 1fr) 84px;
    gap: 14px;
    align-items: center;
    padding: 7px 0;
}

.line strong {
    font-weight: 600;
    text-align: right;
}

.track {
    height: 28px;
    background: rgb(var(--v-theme-surface-raised));
}

.track i {
    display: block;
    height: 100%;
}

.t-income { background: rgb(var(--v-theme-rule)); }
.t-spend { background: rgb(var(--v-theme-subtle)); }
.t-debt { background: rgb(var(--v-theme-chart-1)); }
.t-left { background: rgb(var(--v-theme-primary)); }
.t-short { background: rgb(var(--v-theme-error)); }

.share {
    gap: 2px;
}

.pct {
    display: grid;
    grid-template-columns: 40px minmax(0, 1fr) 80px;
    gap: 12px;
    align-items: center;
    padding: 5px 0;
}

.pct .track {
    height: 18px;
}

.pct .num {
    text-align: right;
    white-space: nowrap;
}
</style>
