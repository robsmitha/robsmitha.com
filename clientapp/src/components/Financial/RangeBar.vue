<!-- Where a price sits between its 52-week low and high, with a tick for the average cost when it falls inside.
     The positions come from the server; this only draws them. -->
<template>
    <div class="range" :aria-label="label" role="img">
        <span class="track">
            <i v-if="range.costAt != null" class="cost" :style="{ left: `${range.costAt}%` }" />
            <b class="at" :style="{ left: `${range.at}%` }" />
        </span>
        <span v-if="ends" class="ends text-caption text-subtle"><span>{{ target(range.low) }}</span><span>{{ target(range.high) }}</span></span>
    </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { money, target } from '@/composables/budgetFormat'
import type { Range52 } from '@/services/investments.service'

const props = defineProps<{ range: Range52, price?: number | null, ends?: boolean }>()

const label = computed(() => {
    const r = props.range
    const where = r.at >= 98 ? 'at its 52-week high' : r.at <= 2 ? 'at its 52-week low' : `${Math.round(r.at)}% of the way from the 52-week low to the high`
    return `${props.price != null ? money(props.price) + ', ' : ''}${where} (${money(r.low)} to ${money(r.high)})`
})
</script>

<style scoped>
.range {
    display: grid;
    gap: 2px;
    min-width: 96px;
}

.track {
    position: relative;
    display: block;
    height: 6px;
    background: rgb(var(--v-theme-surface-raised));
    border: 1px solid rgb(var(--v-theme-border));
}

.at,
.cost {
    position: absolute;
    top: 50%;
    transform: translate(-50%, -50%);
}

.at {
    width: 10px;
    height: 10px;
    border-radius: 50%;
    background: rgb(var(--v-theme-on-surface));
}

.cost {
    width: 2px;
    height: 14px;
    background: rgb(var(--v-theme-chart-1));
}

.ends {
    display: flex;
    justify-content: space-between;
    gap: 8px;
    white-space: nowrap;
}
</style>
