<!-- A company's numbers from Finnhub: margins, yields and ratios as Finnhub gives them, "—" when it hasn't one -->
<template>
    <dl class="keys">
        <div v-for="k in numbers" :key="k.label" class="ln">
            <dt>{{ k.label }}</dt>
            <dd class="num text-high-emphasis">{{ show(k) }}</dd>
        </div>
    </dl>
</template>

<script setup lang="ts">
import type { Stock } from '@/services/investments.service'

defineProps<{ numbers: NonNullable<Stock['keyNumbers']> }>()

const compact = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', notation: 'compact', maximumFractionDigits: 2 })

function show (k: NonNullable<Stock['keyNumbers']>[number]) {
    if (k.value == null) return '—'
    if (k.unit === 'dollars') return compact.format(k.value)
    if (k.unit === 'percent') return `${k.value.toFixed(2)}%`
    return k.value.toFixed(2)
}
</script>

<style scoped>
.keys {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
    column-gap: 32px;
    margin: 0;
}

.keys dd {
    margin: 0;
    font-variant-numeric: tabular-nums;
}
</style>
