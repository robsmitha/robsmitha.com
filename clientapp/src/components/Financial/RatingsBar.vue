<!-- Analysts' ratings now and 3 months before: buy, hold and sell as shares of one bar, with the counts written out -->
<template>
    <div class="d-flex flex-column ga-4">
        <ul class="legend dim">
            <li><i class="buy" />Buy</li>
            <li><i class="hold" />Hold</li>
            <li><i class="sell" />Sell</li>
        </ul>
        <div v-for="r in rows" :key="r.when" class="rating">
            <div class="d-flex justify-space-between ga-3 text-body-2">
                <span class="text-high-emphasis">{{ r.when }}</span>
                <span class="text-muted">{{ r.rating.buy }} buy · {{ r.rating.hold }} hold · {{ r.rating.sell }} sell</span>
            </div>
            <span class="bar" role="img" :aria-label="`${r.when}: ${r.rating.buy} buy, ${r.rating.hold} hold, ${r.rating.sell} sell`">
                <b v-for="s in r.segments" :key="s.key" :class="s.key" :style="{ flexGrow: s.count }" />
            </span>
        </div>
    </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { monthLabel } from '@/composables/budgetFormat'
import type { Rating } from '@/services/investments.service'

const props = defineProps<{ now: Rating, before: Rating | null }>()

const rows = computed(() => [
    { when: `${monthLabel(props.now.period.slice(0, 7))}`, rating: props.now },
    ...(props.before ? [{ when: `${monthLabel(props.before.period.slice(0, 7))} (3 months before)`, rating: props.before }] : []),
].map(r => ({
    ...r,
    segments: (['buy', 'hold', 'sell'] as const).map(key => ({ key, count: r.rating[key] })).filter(s => s.count > 0),
})))
</script>

<style scoped>
.legend {
    display: flex;
    flex-wrap: wrap;
    gap: 4px 18px;
}

.legend i {
    display: inline-block;
    width: 10px;
    height: 10px;
    margin-right: 7px;
    border-radius: 2px;
}

.rating {
    display: grid;
    gap: 6px;
}

.bar {
    display: flex;
    gap: 2px;
    height: 12px;
}

.bar b {
    display: block;
    flex-basis: 0;
    min-width: 2px;
}

.bar b:first-child {
    border-radius: 4px 0 0 4px;
}

.bar b:last-child {
    border-radius: 0 4px 4px 0;
}

.bar b:only-child {
    border-radius: 4px;
}

.buy {
    background: rgb(var(--v-theme-chart-1));
}

.hold {
    background: rgb(var(--v-theme-subtle));
}

.sell {
    background: rgb(var(--v-theme-chart-2));
}
</style>
