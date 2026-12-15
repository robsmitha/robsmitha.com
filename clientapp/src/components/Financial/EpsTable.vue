<!-- The last four quarters' earnings per share against what analysts expected, newest first -->
<template>
    <div class="scroll">
        <table class="plain eps">
            <thead>
                <tr>
                    <th>Quarter ending</th>
                    <th class="text-right">Expected</th>
                    <th class="text-right">Actual</th>
                    <th class="text-right">Difference</th>
                </tr>
            </thead>
            <tbody>
                <tr v-for="q in eps" :key="q.period">
                    <td>{{ shortDate(q.period) }}, {{ q.period.slice(0, 4) }}</td>
                    <td class="num text-right">{{ q.expected == null ? '—' : money(q.expected) }}</td>
                    <td class="num text-right text-high-emphasis">{{ q.actual == null ? '—' : money(q.actual) }}</td>
                    <td class="num text-right" :class="moveClass(q.surprisePercent)">{{ signedPercent(q.surprisePercent) }}</td>
                </tr>
            </tbody>
        </table>
    </div>
</template>

<script setup lang="ts">
import { money, moveClass, shortDate, signedPercent } from '@/composables/budgetFormat'
import type { Stock } from '@/services/investments.service'

defineProps<{ eps: NonNullable<Stock['eps']> }>()
</script>

<style scoped>
.eps {
    width: 100%;
}

.eps .num {
    white-space: nowrap;
    font-variant-numeric: tabular-nums;
}
</style>
