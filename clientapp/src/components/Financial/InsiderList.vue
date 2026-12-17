<!-- Insiders' trades in shares over the last 90 days, newest first, and what they bought less what they sold. A search
     and pages of 10, both in the page (SearchList). -->
<template>
    <div class="d-flex flex-column ga-2">
        <p class="text-body-2 mb-0" :class="net == null || net === 0 ? 'text-muted' : 'text-high-emphasis'">{{ netLine }}</p>
        <!-- The line above is about every trade; the search only narrows the list -->
        <SearchList :items="trades" :text="searchText" label="Search insiders" :noun="['trade', 'trades']">
            <template #default="{ items }">
                <ul v-if="items.length" class="plain">
                    <li v-for="(t, i) in items" :key="`${t.date}:${t.name}:${t.kind}:${t.shares}:${i}`" class="ln">
                        <div>
                            <span class="text-high-emphasis">{{ t.name }}</span>
                            <small>{{ what(t) }}</small>
                        </div>
                        <span class="text-body-2 text-muted">{{ shortDate(t.date) }}</span>
                    </li>
                </ul>
            </template>
        </SearchList>
    </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { money, shortDate } from '@/composables/budgetFormat'
import type { Stock } from '@/services/investments.service'

const props = defineProps<{ trades: NonNullable<Stock['insiders']>, net: number | null }>()

const count = (n: number) => `${n.toLocaleString('en-US')} ${n === 1 ? 'share' : 'shares'}`

const netLine = computed(() => {
    const n = props.net ?? 0
    if (!props.trades.length) return 'No trades by insiders in the last 90 days.'
    if (n === 0) return 'Insiders didn’t buy or sell on the market in the last 90 days, on balance.'
    return n > 0
        ? `Insiders bought ${count(n)} more than they sold in the last 90 days.`
        : `Insiders sold ${count(-n)} more than they bought in the last 90 days.`
})

/** What a trade can be found by: who, what they did as written, and the day as shown */
const searchText = (t: NonNullable<Stock['insiders']>[number]) => `${t.name} ${what(t)} ${shortDate(t.date)}`

function what (t: NonNullable<Stock['insiders']>[number]) {
    const at = t.price == null ? '' : ` at ${money(t.price)}`
    switch (t.kind) {
        case 'purchase': return `Bought ${count(t.shares)}${at}`
        case 'sale': return `Sold ${count(t.shares)}${at}`
        case 'award': return `Was given ${count(t.shares)} as pay`
        case 'options-used': return `Used options for ${count(t.shares)}${at}`
        case 'tax-withheld': return `${count(t.shares)} withheld for tax${at}`
        case 'gift': return `Gave ${count(t.shares)}`
        default: return `${count(t.shares)} changed hands${at}`
    }
}
</script>
