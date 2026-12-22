<!-- One link between a member's trade and the public record (docs/congress-trades-plan.md, "Where trades and votes
     meet"): who, which stock, what they reported and when, then the link in words. On Congress's Overview and Links. -->
<template>
    <div>
        <div class="d-flex flex-wrap align-baseline ga-2 mb-1">
            <router-link v-if="row.member.bioguide" :to="memberPath(row.member.bioguide)" class="font-weight-bold">{{ row.member.name }}</router-link>
            <span v-else class="font-weight-bold text-high-emphasis">{{ row.member.name }}</span>
            <router-link :to="stockPath(row.trade.ticker)" class="sym-link font-weight-bold">{{ row.trade.ticker }}</router-link>
            <span class="text-body-2 text-muted">{{ tradeType(row.trade.type) }} {{ row.trade.amountRange }}, {{ fullDate(row.trade.transactionDate) }}</span>
        </div>
        <CongressRelated :related="related" />
    </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { fullDate, memberPath, type Related, type TradeLinkRow, tradeType } from '@/services/congressTrades.service'
import { stockPath } from '@/services/investments.service'

const props = defineProps<{ row: TradeLinkRow }>()

const related = computed<Related>(() => ({ state: 'links', reason: null, links: [props.row.link] }))
</script>
