<route lang="yaml">
meta:
  layout: money
</route>

<!-- Investments (docs/investments-plan.md, phases 1 to 4): what the linked brokerages hold, priced live, a watch
     list and news; each symbol opens its own page (views/InvestmentStock.vue). Shares and what was paid come from
     the brokerage through Plaid; prices, ranges, earnings dates and headlines from the server's market data. The
     economy panel is docs/investments-data-plan.md, Phase 6, from FRED. -->
<template>
    <MoneyPage title="Investments" :sub="sub" :error="store.error" :loading="!d && (store.loading || !store.error)">
        <template v-if="d">
            <p v-if="d.sharesAsOf.length" class="dim mt-n4 mb-0">{{ sharesLine }}</p>

            <div v-if="!hasHoldings" class="card pa-6 text-center">
                <v-icon size="36" class="text-subtle mb-2">mdi-chart-line</v-icon>
                <p class="text-body-1 text-high-emphasis mb-1">No investments linked yet</p>
                <p class="text-body-2 text-muted mb-4">Link a brokerage on Accounts, and what it holds shows here priced live. You can watch stocks below meanwhile.</p>
                <v-btn color="primary" variant="flat" class="text-none" to="/accounts" prepend-icon="mdi-bank-outline">Go to Accounts</v-btn>
            </div>
            <InvestmentFigures v-else :totals="d.totals" />

            <v-alert v-if="d.providerDown" type="warning" variant="tonal" density="compact">
                Live prices can’t be reached right now, so some prices are older. Their times are shown beside them.
            </v-alert>
            <v-alert v-else-if="waitingLong" type="info" variant="tonal" density="compact">
                Waiting on Finnhub’s limit for some figures. They fill in on their own in a moment.
            </v-alert>

            <section v-if="d.alerts.length" class="panel" aria-labelledby="look">
                <div class="panel-head">
                    <h2 id="look">Worth a look</h2>
                </div>
                <AlertList :alerts="d.alerts" />
            </section>

            <section v-if="d.holdings.length" class="panel" aria-labelledby="moved">
                <div class="panel-head">
                    <h2 id="moved">What moved your balance today</h2>
                    <span class="dim">{{ d.market.isOpen ? 'So far today' : `On ${dayDate(d.market.sessionDate)}` }}</span>
                </div>
                <MovesChart :holdings="d.holdings" />
            </section>

            <section v-if="d.holdings.length" class="panel" aria-labelledby="holdings">
                <div class="panel-head">
                    <h2 id="holdings">Holdings</h2>
                </div>
                <HoldingsTable :holdings="d.holdings" :waiting-for-ranges="d.pending.includes('ranges')" />
            </section>

            <section class="panel" aria-labelledby="watch">
                <div class="panel-head">
                    <h2 id="watch">Watch list</h2>
                    <span class="dim">{{ d.watch.length }} of 20</span>
                </div>
                <WatchList :rows="d.watch" />
            </section>

            <section class="panel" aria-labelledby="earnings">
                <div class="panel-head">
                    <h2 id="earnings">Earnings coming up</h2>
                    <span class="dim">Next 90 days</span>
                </div>
                <EarningsList v-if="store.earnings" :earnings="store.earnings" />
                <p v-else-if="store.earningsError" class="dim mb-0">{{ store.earningsError }}</p>
                <v-skeleton-loader v-else type="list-item-two-line, list-item-two-line" />
            </section>

            <section class="panel" aria-labelledby="economy">
                <div class="panel-head">
                    <h2 id="economy">The economy</h2>
                    <span class="dim">From FRED</span>
                </div>
                <EconomyPanel :economy="store.economy" :error="store.economyError" />
            </section>

            <section v-if="hasHoldings || d.watch.length" class="panel" aria-labelledby="news">
                <div class="panel-head">
                    <h2 id="news">News</h2>
                    <span class="dim">Last 3 days</span>
                </div>
                <InvestmentNews />
            </section>

            <section v-if="d.other.length" class="panel" aria-labelledby="other">
                <div class="panel-head">
                    <h2 id="other">Other holdings</h2>
                    <span class="dim">At the brokerage’s value</span>
                </div>
                <div v-for="h in d.other" :key="h.symbol ?? h.name" class="ln">
                    <div>
                        {{ h.symbol ?? h.name }}
                        <small v-if="h.symbol">{{ h.name }}</small>
                        <small v-if="h.note">{{ h.note }}</small>
                    </div>
                    <span class="num">{{ money(h.worth) }}</span>
                </div>
            </section>

            <p v-if="d.totals.leftOutForeign.length" class="dim mb-0">
                Not counted above, because they aren’t in dollars:
                {{ d.totals.leftOutForeign.map(f => `${f.name} (${f.value.toLocaleString('en-US')} ${f.currency})`).join(', ') }}.
            </p>
        </template>
    </MoneyPage>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { clockTime, dayDate, money } from '@/composables/budgetFormat'
import { useInvestmentsStore } from '@/store/investments'

const store = useInvestmentsStore()
const d = computed(() => store.data)
const hasHoldings = computed(() => !!d.value && (d.value.holdings.length > 0 || d.value.other.length > 0))

onMounted(() => store.start())
onBeforeUnmount(() => store.stop())

const sub = computed(() => {
    const data = d.value
    if (!data) return null
    const m = data.market
    const state = m.isOpen
        ? 'Market open'
        : m.holiday ? `Market closed for ${m.holiday}` : 'Market closed'
    const guess = m.known ? '' : ' (going by the clock)'
    return data.pricesAsOf
        ? `${state}${guess}. Prices as of ${clockTime(data.pricesAsOf)}${m.isOpen ? ', refreshed each minute' : ''}.`
        : `${state}${guess}.`
})

/** The brokerage owns the share counts: say when each last sent them */
const sharesLine = computed(() => {
    const list = d.value?.sharesAsOf ?? []
    return `Shares as of ${list.map(s => `${s.institution}’s sync on ${syncDay(s.syncedAt)} at ${clockTime(s.syncedAt)}`).join('; ')}.`
})

const syncDay = (iso: string) => new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })

// "Waiting on Finnhub's limit" only once the wait is noticeable, never for a quick second ask
const waitingLong = ref(false)
let waitingTimer: ReturnType<typeof setTimeout> | null = null
watch(() => d.value?.pending.length ?? 0, pending => {
    if (waitingTimer) clearTimeout(waitingTimer)
    waitingTimer = null
    if (!pending) {
        waitingLong.value = false
        return
    }
    if (!waitingLong.value) waitingTimer = setTimeout(() => (waitingLong.value = true), 5000)
}, { immediate: true })
onBeforeUnmount(() => waitingTimer && clearTimeout(waitingTimer))
</script>

<style scoped>
.card {
    border: 1px solid rgb(var(--v-theme-border));
    background: rgb(var(--v-theme-surface));
}
</style>
