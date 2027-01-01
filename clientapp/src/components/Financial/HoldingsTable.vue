<!-- Each holding priced live, sortable by name, today, worth and gain. On a phone, price, gain and share are hidden.
     A holding held in more than one account says so under its name. -->
<template>
    <div class="scroll">
        <table class="plain holdings">
            <thead>
                <tr>
                    <th><v-btn variant="text" :ripple="false" class="link" @click="sortBy('symbol')">Holding{{ arrow('symbol') }}</v-btn></th>
                    <th class="text-right">Shares</th>
                    <th class="text-right d-none d-md-table-cell">Price</th>
                    <th class="text-right"><v-btn variant="text" :ripple="false" class="link" @click="sortBy('day')">Today{{ arrow('day') }}</v-btn></th>
                    <th class="text-right"><v-btn variant="text" :ripple="false" class="link" @click="sortBy('worth')">Worth{{ arrow('worth') }}</v-btn></th>
                    <th class="text-right d-none d-md-table-cell"><v-btn variant="text" :ripple="false" class="link" @click="sortBy('gain')">Gain{{ arrow('gain') }}</v-btn></th>
                    <th class="text-right d-none d-md-table-cell">Share</th>
                    <th class="d-none d-lg-table-cell">52-week range</th>
                </tr>
            </thead>
            <tbody>
                <tr v-for="h in sorted" :key="h.symbol ?? h.name">
                    <td>
                        <router-link v-if="h.symbol" :to="stockPath(h.symbol)" class="sym-link d-block text-body-2 font-weight-bold text-high-emphasis">{{ h.symbol }}</router-link>
                        <span v-else class="d-block text-body-2 font-weight-bold text-high-emphasis">{{ h.name }}</span>
                        <span v-if="h.symbol" class="d-block text-caption text-subtle text-truncate name">{{ h.name }}</span>
                        <span v-if="h.accounts.length > 1" class="d-block text-caption text-subtle">In {{ h.accounts.length }} accounts</span>
                        <span v-if="h.note" class="d-block text-caption text-muted">{{ h.note }}</span>
                        <span v-if="noReason(h)" class="d-block text-caption text-subtle">No reason written</span>
                    </td>
                    <td class="num text-right">{{ shares(h.shares) }}</td>
                    <td class="num text-right d-none d-md-table-cell" :class="{ 'text-muted': h.priceSource !== 'live' }">
                        {{ h.price == null ? '—' : money(h.price) }}
                        <span v-if="h.priceSource !== 'live'" class="d-block text-caption text-subtle">{{ priceAge(h) }}</span>
                    </td>
                    <td class="num text-right" :class="moveClass(h.dayChange)">
                        {{ signedMoney(h.dayChange) }}
                        <span v-if="h.dayChangePercent != null" class="d-block text-caption">{{ signedPercent(h.dayChangePercent) }}</span>
                    </td>
                    <td class="num text-right text-high-emphasis">{{ money(h.worth) }}</td>
                    <td class="num text-right d-none d-md-table-cell" :class="moveClass(h.gain)">
                        {{ signedMoney(h.gain) }}
                        <span v-if="h.gainPercent != null" class="d-block text-caption">{{ signedPercent(h.gainPercent) }}</span>
                    </td>
                    <td class="num text-right d-none d-md-table-cell text-muted">{{ h.weightPercent.toFixed(1) }}%</td>
                    <td class="d-none d-lg-table-cell">
                        <RangeBar v-if="h.range52" :range="h.range52" :price="h.price" />
                        <span v-else class="text-subtle">{{ waitingForRanges ? '…' : '—' }}</span>
                    </td>
                </tr>
            </tbody>
        </table>
    </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { clockTime, money, moveClass, shortDate, signedMoney, signedPercent } from '@/composables/budgetFormat'
import { stockPath, type HoldingRow } from '@/services/investments.service'

type SortKey = 'symbol' | 'day' | 'worth' | 'gain'

const props = defineProps<{
    holdings: HoldingRow[]
    waitingForRanges?: boolean
    /** The stocks the person wrote a reason for owning; left out, nothing is marked */
    reasons?: string[]
}>()

const noReason = (h: HoldingRow) => !!props.reasons && h.kind === 'stock' && !!h.symbol && !props.reasons.includes(h.symbol)

const sortKey = ref<SortKey>('worth')
const descending = ref(true)

function sortBy (key: SortKey) {
    if (sortKey.value === key) descending.value = !descending.value
    else {
        sortKey.value = key
        descending.value = key !== 'symbol'
    }
}

function arrow (key: SortKey) {
    return sortKey.value === key ? (descending.value ? ' ↓' : ' ↑') : ''
}

const sorted = computed(() => {
    const value = (h: HoldingRow): number | string => {
        switch (sortKey.value) {
            case 'symbol': return h.symbol ?? h.name
            case 'day': return h.dayChange ?? Number.NEGATIVE_INFINITY
            case 'gain': return h.gain ?? Number.NEGATIVE_INFINITY
            default: return h.worth
        }
    }
    const sign = descending.value ? -1 : 1
    return [...props.holdings].sort((a, b) => {
        const x = value(a)
        const y = value(b)
        return sign * (typeof x === 'string' ? x.localeCompare(String(y)) : x - (y as number))
    })
})

const shareFormat = new Intl.NumberFormat('en-US', { maximumFractionDigits: 4 })
function shares (n: number) {
    return shareFormat.format(n)
}

/** An older price says how old, so nobody reads it as live */
function priceAge (h: HoldingRow) {
    if (h.priceSource === 'bank') return h.bankPriceAsOf ? `Bank’s, ${shortDate(h.bankPriceAsOf)}` : 'Bank’s price'
    return h.priceAsOf ? `As of ${clockTime(h.priceAsOf)}` : 'Last known'
}
</script>

<style scoped>
.holdings {
    width: 100%;
}

.holdings .num {
    white-space: nowrap;
    font-variant-numeric: tabular-nums;
}

.name {
    max-width: 220px;
}
</style>
