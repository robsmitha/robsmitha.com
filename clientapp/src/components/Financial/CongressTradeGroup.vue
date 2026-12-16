<!-- One member's trades disclosed on one day (docs/congress-trades-plan.md, "Pages"): the member, their seat when
     they traded, and the first trade, with "and N more" opening the rest. Each trade shows what was reported, as
     reported: the stock, bought or sold, the amount range, the dates, and what it's tied to in the record. -->
<template>
    <li class="group">
        <div class="d-flex flex-wrap align-baseline ga-2 mb-1">
            <router-link v-if="group.member.bioguide && linkMember" :to="memberPath(group.member.bioguide)" class="font-weight-bold">{{ group.member.name }}</router-link>
            <span v-else class="font-weight-bold text-high-emphasis">{{ group.member.name }}</span>
            <span class="text-body-2 text-muted">{{ seat(group.member) }}{{ group.member.party ? `, ${group.member.party}` : '' }}</span>
            <span class="text-body-2 text-muted ml-auto">Disclosed {{ fullDate(group.disclosureDate) }}</span>
        </div>
        <ul class="plain d-flex flex-column ga-3">
            <li v-for="t in shown" :key="t.id" class="trade">
                <div class="d-flex flex-wrap align-baseline ga-2">
                    <router-link :to="stockPath(t.ticker)" class="sym-link font-weight-bold">{{ t.ticker }}</router-link>
                    <span class="text-body-2 text-truncate asset">{{ t.asset }}</span>
                    <span v-if="t.held" class="tag">You hold it</span>
                    <span v-else-if="t.watching" class="tag">Watching</span>
                </div>
                <div class="text-body-2">
                    <span class="text-high-emphasis">{{ tradeType(t.type) }}</span> {{ t.amountRange }}<template v-if="t.count > 1"> (listed {{ t.count }} times)</template>
                    · traded {{ fullDate(t.transactionDate) }} · disclosed {{ t.daysToDisclose }} {{ t.daysToDisclose === 1 ? 'day' : 'days' }} later
                </div>
                <CongressRelated :related="t.related" class="mt-1" />
            </li>
        </ul>
        <div class="d-flex flex-wrap ga-4 mt-1">
            <v-btn v-if="group.trades.length > 1" variant="text" :ripple="false" class="link" @click="open = !open">
                {{ open ? 'Show fewer' : `and ${group.trades.length - 1} more` }}
            </v-btn>
            <!-- Opens the drawer with a question about these trades, answered with facts and dates only -->
            <v-btn v-if="assistant.available" variant="text" :ripple="false" class="link" @click="assistant.askAbout(question)">Ask about this</v-btn>
        </div>
    </li>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { fullDate, memberPath, seat, type TradeGroup, tradeType } from '@/services/congressTrades.service'
import { stockPath } from '@/services/investments.service'
import { useAssistantStore } from '@/store/assistant'

const props = withDefaults(defineProps<{ group: TradeGroup, linkMember?: boolean }>(), { linkMember: true })

const assistant = useAssistantStore()
const open = ref(false)
const shown = computed(() => open.value ? props.group.trades : props.group.trades.slice(0, 1))

/** The question "Ask about this" sends. Names and tickers come from the filings, so only plain name characters go in. */
const question = computed(() => {
    const name = props.group.member.name.replace(/[^\p{L}\p{N} .,'-]/gu, '').slice(0, 60)
    const tickers = [...new Set(props.group.trades.map(t => t.ticker.replace(/[^A-Za-z0-9.-]/g, '').slice(0, 10)))].filter(Boolean).slice(0, 8).join(', ')
    return `What did ${name} disclose on ${fullDate(props.group.disclosureDate)}${tickers ? ` (${tickers})` : ''}, and what is each trade linked to?`
})
</script>

<style scoped>
.group + .group {
    padding-top: 16px;
    border-top: 1px solid rgb(var(--v-theme-border));
}

.asset {
    max-width: 32ch;
    color: rgb(var(--v-theme-subtle));
}
</style>
