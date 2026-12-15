<!-- A stock's returns beside the S&P 500's over the same times, to the last close: one pair of bars per period,
     rises right of the zero line and falls left, each with its value written beside it -->
<template>
    <div>
        <ul class="legend dim">
            <li><i class="own" />{{ symbol }}</li>
            <li><i class="spy" />S&amp;P 500</li>
        </ul>
        <div class="returns" role="table" :aria-label="`${symbol} against the S&P 500, to the last close`">
            <div v-for="r in rows" :key="r.label" class="period" role="row">
                <span class="label text-body-2" role="rowheader">{{ r.label }}</span>
                <div class="pair">
                    <div v-for="b in r.bars" :key="b.key" class="bar" role="cell" :title="`${b.name}: ${signedPercent(b.value)}`">
                        <span class="track" aria-hidden="true">
                            <i class="half fall"><b v-if="b.value != null && b.value < 0" :class="b.key" :style="{ width: `${b.width}%` }" /></i>
                            <i class="half rise"><b v-if="b.value != null && b.value > 0" :class="b.key" :style="{ width: `${b.width}%` }" /></i>
                        </span>
                        <span class="num text-body-2"><span class="d-sr-only">{{ b.name }} </span>{{ signedPercent(b.value) }}</span>
                    </div>
                </div>
            </div>
        </div>
    </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { signedPercent } from '@/composables/budgetFormat'
import type { Stock } from '@/services/investments.service'

const props = defineProps<{ symbol: string, returns: Stock['returns'] }>()

const rows = computed(() => {
    const most = Math.max(...props.returns.flatMap(r => [r.own, r.spy]).map(v => Math.abs(v ?? 0)), 0.01)
    const bar = (key: 'own' | 'spy', name: string, value: number | null) => ({ key, name, value, width: Math.abs(value ?? 0) / most * 100 })
    return props.returns.map(r => ({ label: r.label, bars: [bar('own', props.symbol, r.own), bar('spy', 'S&P 500', r.spy)] }))
})
</script>

<style scoped>
.legend {
    display: flex;
    flex-wrap: wrap;
    gap: 4px 18px;
    margin-bottom: 10px !important;
}

.legend i {
    display: inline-block;
    width: 10px;
    height: 10px;
    margin-right: 7px;
    border-radius: 2px;
}

.returns {
    display: grid;
    gap: 12px;
}

.period {
    display: grid;
    grid-template-columns: 84px minmax(0, 1fr);
    gap: 12px;
    align-items: center;
}

.pair {
    display: grid;
    gap: 2px;
}

.bar {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 72px;
    gap: 12px;
    align-items: center;
}

.bar .num {
    text-align: right;
    white-space: nowrap;
    font-variant-numeric: tabular-nums;
}

.track {
    display: grid;
    grid-template-columns: 1fr 1fr;
    height: 10px;
}

.half {
    display: flex;
    height: 100%;
}

.fall {
    justify-content: flex-end;
    border-right: 1px solid rgb(var(--v-theme-rule));
}

.half b {
    display: block;
    height: 100%;
}

.fall b {
    border-radius: 4px 0 0 4px;
}

.rise b {
    border-radius: 0 4px 4px 0;
}

.own {
    background: rgb(var(--v-theme-chart-1));
}

.spy {
    background: rgb(var(--v-theme-chart-2));
}
</style>
