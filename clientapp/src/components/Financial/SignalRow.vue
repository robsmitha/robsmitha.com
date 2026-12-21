<!-- One signal in a list (docs/market-scanners-plan.md, Part 7). The same row, the same size and the same weight for
     a signal that reached its target, one that was invalidated and one that ran out of time: only the words differ,
     and the server wrote them. The whole row opens the signal's page. -->
<template>
    <li class="signal-row">
        <router-link :to="signalPath(signal.signalId)" class="row-link">
            <span class="top">
                <strong class="text-high-emphasis">{{ signal.symbol }}</strong>
                <span class="tag">{{ stateLabel(signal) }}</span>
                <span v-if="signal.held" class="tag">You hold it</span>
                <span v-if="signal.foundLate" class="tag">Found late</span>
                <span v-if="signal.backtest" class="tag">Backtest</span>
                <span v-if="signal.traded" class="tag">You traded it</span>
                <span v-if="signal.readAgainst" class="tag">{{ signal.readAgainst === 1 ? '1 item read against it' : `${signal.readAgainst} items read against it` }}</span>
                <span v-if="dated" class="when">{{ signal.backtest ? 'Matched' : 'Fired' }} {{ dayLabel(signal.firedOn) }}</span>
            </span>
            <span class="line">{{ rest }}</span>
        </router-link>
    </li>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { dayLabel, type SignalLine, signalPath, stateLabel } from '@/services/scanners.service'

/** dated: say the day it fired, in a list that runs over many nights */
const props = defineProps<{ signal: SignalLine, dated?: boolean }>()

/** The server's line without the symbol it starts with, which the row shows in bold */
const rest = computed(() => {
    const start = `${props.signal.symbol} · `
    return props.signal.line.startsWith(start) ? props.signal.line.slice(start.length) : props.signal.line
})
</script>

<style scoped>
.signal-row + .signal-row {
    border-top: 1px solid rgb(var(--v-theme-border));
}

.row-link {
    display: grid;
    gap: 2px;
    padding: 10px 0;
    min-height: 48px;
    color: inherit !important;
    text-decoration: none !important;
}

.row-link:hover .line {
    text-decoration: underline;
}

.top {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 4px 8px;
}

.when {
    font-size: 0.8125rem;
    color: rgb(var(--v-theme-subtle));
}

.line {
    font-size: 0.9375rem;
    color: rgb(var(--v-theme-muted));
    font-variant-numeric: tabular-nums;
}
</style>
