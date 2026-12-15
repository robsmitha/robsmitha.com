<!-- The Investments page's headline: worth now, today, today against the S&P 500, and gain since bought. Every
     number comes from the server; this only words what it sent. -->
<template>
    <dl class="figs">
        <div>
            <dt>Worth now</dt>
            <dd class="text-high-emphasis">{{ money(t.worth) }}</dd>
            <small>{{ t.count }} {{ t.count === 1 ? 'holding' : 'holdings' }}{{ foreignNote }}</small>
        </div>
        <div>
            <dt>Today</dt>
            <dd :class="moveClass(t.dayChange)">{{ signedMoney(t.dayChange) }}</dd>
            <small>{{ t.dayChangePercent == null ? 'No live prices yet' : signedPercent(t.dayChangePercent) }}{{ leavesOut(t.dayLeavesOut) }}</small>
        </div>
        <div>
            <dt>Against the S&amp;P 500</dt>
            <dd :class="moveClass(t.versusSpyPoints)">{{ points }}</dd>
            <small>{{ t.spyChangePercent == null ? 'No price for the S&P 500 yet' : `The S&P 500 is ${signedPercent(t.spyChangePercent)} today` }}</small>
        </div>
        <div>
            <dt>Gain since you bought</dt>
            <dd :class="moveClass(t.gain)">{{ signedMoney(t.gain) }}</dd>
            <small>{{ t.gainPercent == null ? 'What you paid isn’t known' : signedPercent(t.gainPercent) }}{{ leavesOut(t.gainLeavesOut) }}</small>
        </div>
    </dl>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { money, moveClass, signedMoney, signedPercent } from '@/composables/budgetFormat'
import type { InvestmentTotals } from '@/services/investments.service'

const props = defineProps<{ totals: InvestmentTotals }>()
const t = computed(() => props.totals)

/** Percentage points ahead of or behind the index: "+0.40 pts" */
const points = computed(() => {
    const p = t.value.versusSpyPoints
    if (p == null) return '—'
    const text = `${Math.abs(p).toFixed(2)} pts`
    return p > 0 ? `+${text}` : p < 0 ? `−${text}` : 'Even'
})

const foreignNote = computed(() => {
    const n = t.value.leftOutForeign.length
    return n ? `, not counting ${n} in another currency` : ''
})

function leavesOut (names: string[]) {
    if (!names.length) return ''
    return names.length === 1 ? `, without ${names[0]}` : `, without ${names.length} holdings`
}
</script>
