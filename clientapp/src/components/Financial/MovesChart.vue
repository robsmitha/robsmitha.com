<!-- What moved the balance today: one bar per holding, in dollars, biggest move first, rises to the right of the
     zero line and falls to the left. Holdings without a live price have no move to show. -->
<template>
    <div v-if="rows.length" class="moves" role="list" aria-label="What moved your balance today">
        <div v-for="r in rows" :key="r.symbol" class="move" role="listitem">
            <span class="sym text-body-2 font-weight-bold text-high-emphasis">{{ r.symbol }}</span>
            <span class="track" aria-hidden="true">
                <i class="half fall"><b v-if="r.change < 0" :style="{ width: `${r.width}%` }" /></i>
                <i class="half rise"><b v-if="r.change > 0" :style="{ width: `${r.width}%` }" /></i>
            </span>
            <span class="num text-body-2" :class="moveClass(r.change)">{{ signedMoney(r.change) }}</span>
        </div>
    </div>
    <p v-else class="dim mb-0">Nothing has moved yet today.</p>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { moveClass, signedMoney } from '@/composables/budgetFormat'
import type { HoldingRow } from '@/services/investments.service'

const props = defineProps<{ holdings: HoldingRow[] }>()

const rows = computed(() => {
    const moved = props.holdings
        .filter((h): h is HoldingRow & { symbol: string, dayChange: number } => !!h.symbol && h.dayChange != null && h.dayChange !== 0)
        .map(h => ({ symbol: h.symbol, change: h.dayChange }))
        .sort((a, b) => Math.abs(b.change) - Math.abs(a.change))
    const most = Math.max(...moved.map(m => Math.abs(m.change)), 0.01)
    return moved.map(m => ({ ...m, width: Math.abs(m.change) / most * 100 }))
})
</script>

<style scoped>
.moves {
    display: grid;
    gap: 6px;
}

.move {
    display: grid;
    grid-template-columns: 56px minmax(0, 1fr) 92px;
    gap: 12px;
    align-items: center;
}

.move .num {
    text-align: right;
    white-space: nowrap;
}

.track {
    display: grid;
    grid-template-columns: 1fr 1fr;
    height: 18px;
}

.half {
    display: flex;
    height: 100%;
}

.fall {
    justify-content: flex-end;
    border-right: 1px solid rgb(var(--v-theme-rule));
}

.fall b {
    background: rgb(var(--v-theme-error));
}

.rise b {
    background: rgb(var(--v-theme-success));
}

.half b {
    display: block;
    height: 100%;
}
</style>
