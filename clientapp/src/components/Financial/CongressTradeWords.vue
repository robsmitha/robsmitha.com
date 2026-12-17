<!-- One trade read out in words (docs/congress-trades-plan.md, "The page, easier to read"): who reported what and
     when, a line from the trade to its disclosure against the law's limit, and what it's tied to in the record, with
     "Not checked" saying why and where to fix it. Facts and dates only: never why a member traded. -->
<template>
    <div class="words">
        <span class="overline">The trade, in words</span>
        <h3 class="text-h6 font-display">{{ row.member.name }} {{ verb.toLowerCase() }} {{ row.trade.ticker }}</h3>
        <p class="text-body-2">{{ sentence }}</p>

        <div aria-hidden="true">
            <div class="track">
                <span class="track__fill" :style="{ width: `${fill}%` }" />
                <span class="track__start" />
                <span class="track__end" :style="{ left: `${fill}%` }" />
                <span class="track__limit" :style="{ left: `${limitAt}%` }" />
            </div>
            <!-- A key in time order, each with its mark from the line, so it reads right at any width -->
            <div class="d-flex flex-wrap ga-3 text-caption text-muted">
                <span v-for="k in keys" :key="k.mark" class="key" :class="{ 'text-warning': k.warn }">
                    <span :class="`key__${k.mark}`" />{{ k.text }}
                </span>
            </div>
        </div>

        <div class="block">
            <span class="overline">On the record</span>
            <CongressRelated v-if="row.trade.related.state === 'links'" :related="row.trade.related" />
            <p v-else-if="row.trade.related.state === 'none'" class="text-body-2">
                <strong>Nothing found.</strong> Every check was made: the company’s lobbying reports, the member’s votes on the
                bills they name, and the member’s committees on the trade date.
            </p>
            <div v-else class="unchecked text-body-2">
                <em>Not checked<template v-if="row.trade.related.reason">: {{ row.trade.related.reason }}</template>.</em>
                <template v-if="waiting">
                    {{ ' ' }}{{ waiting === 'who' ? 'It waits on you to say which member this name is.' : `It waits on you to say which lobbying names are ${row.trade.ticker}’s company.` }}
                    <v-btn variant="text" :ripple="false" class="link" @click="$emit('choose', waiting)">Choose it in Needs your choice</v-btn>
                </template>
            </div>
            <small class="text-muted">A link is a fact on the record, never a reason for a trade.</small>
        </div>

        <div v-if="row.filingTrades > 1 && !inFiling" class="block text-body-2">
            <span>Part of {{ row.member.name }}’s filing of {{ shortDate(row.trade.disclosureDate) }}, with {{ row.filingTrades }} trades.</span>
            <v-btn variant="text" :ripple="false" class="link align-self-start" @click="$emit('filing')">Show that filing</v-btn>
        </div>

        <div class="d-flex flex-wrap ga-4 text-body-2">
            <router-link v-if="row.member.bioguide" :to="memberPath(row.member.bioguide)">Member page</router-link>
            <router-link :to="stockPath(row.trade.ticker)">{{ row.trade.ticker }} stock page</router-link>
            <!-- Opens the drawer with a question about this trade, answered with facts and dates only -->
            <v-btn v-if="assistant.available" variant="text" :ripple="false" class="link" @click="assistant.askAbout(question)">Ask about this</v-btn>
        </div>
    </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { shortDate } from '@/composables/budgetFormat'
import { fullDate, memberPath, seat, type TradeRow, tradeType } from '@/services/congressTrades.service'
import { stockPath } from '@/services/investments.service'
import { useAssistantStore } from '@/store/assistant'

const props = defineProps<{
    row: TradeRow
    limitDays: number
    /** The choice that would let this trade be checked, when one waits */
    waiting?: 'who' | 'names' | null
    /** The table already shows only this filing */
    inFiling?: boolean
}>()
defineEmits<{ filing: [], choose: [tab: 'who' | 'names'] }>()

const assistant = useAssistantStore()

const verb = computed(() => tradeType(props.row.trade.type))
const doing = computed(() => {
    switch (verb.value) {
        case 'Bought': { return 'buying' }
        case 'Sold': { return 'selling' }
        case 'Sold part': { return 'selling part of a holding in' }
        case 'Exchanged': { return 'exchanging' }
        default: { return `a ${verb.value.toLowerCase()} of` }
    }
})

const late = computed(() => props.row.trade.daysToDisclose > props.limitDays)
const daysText = computed(() => {
    const d = props.row.trade.daysToDisclose
    return `Disclosed ${shortDate(props.row.trade.disclosureDate)}, ${d} ${d === 1 ? 'day' : 'days'} later${late.value ? ` (${d - props.limitDays} past the limit)` : ''}`
})

const keys = computed(() => {
    const traded = { mark: 'start', text: `Traded ${shortDate(props.row.trade.transactionDate)}`, warn: false }
    const disclosed = { mark: 'end', text: daysText.value, warn: late.value }
    const limit = { mark: 'limit', text: `${props.limitDays}-day limit`, warn: true }
    return late.value ? [traded, limit, disclosed] : [traded, disclosed, limit]
})

// The line runs from the trade to a little past the limit, or to the disclosure when that came later
const span = computed(() => Math.max(Math.round(props.limitDays * 4 / 3), props.row.trade.daysToDisclose))
const fill = computed(() => Math.min(100, Math.max(0, props.row.trade.daysToDisclose / span.value * 100)))
const limitAt = computed(() => props.limitDays / span.value * 100)

const sentence = computed(() => {
    const t = props.row.trade
    const m = props.row.member
    const who = `${m.name} (${seat(m)}${m.party ? `, ${m.party}` : ''})`
    const mine = t.held ? ' You hold this stock.' : t.watching ? ' You watch this stock.' : ''
    const times = t.count > 1 ? ` The filing lists it ${t.count} times.` : ''
    const matched = m.bioguide ? '' : ' The name on the filing isn’t matched to a member yet.'
    return `${who} reported ${doing.value} ${t.asset} (${t.ticker}) for ${t.amountRange} on ${fullDate(t.transactionDate)}, and disclosed it on ` +
        `${fullDate(t.disclosureDate)}, ${t.daysToDisclose} ${t.daysToDisclose === 1 ? 'day' : 'days'} later.${times}${mine}${matched}`
})

/** The question "Ask about this" sends. Names and tickers come from the filings, so only plain name characters go in. */
const question = computed(() => {
    const name = props.row.member.name.replace(/[^\p{L}\p{N} .,'-]/gu, '').slice(0, 60)
    const ticker = props.row.trade.ticker.replace(/[^A-Za-z0-9.-]/g, '').slice(0, 10)
    return `What did ${name} disclose on ${fullDate(props.row.trade.disclosureDate)}${ticker ? ` (${ticker})` : ''}, and what is each trade linked to?`
})
</script>

<style scoped>
.words {
    display: flex;
    flex-direction: column;
    gap: 14px;
}

.words h3 {
    margin: 0;
    line-height: 1.25;
}

.words p {
    margin: 0;
    line-height: 1.55;
}

.overline {
    font-size: 0.8125rem;
    font-weight: 600;
    letter-spacing: 0.04em;
    text-transform: uppercase;
    color: rgb(var(--v-theme-subtle));
}

.block {
    display: flex;
    flex-direction: column;
    gap: 8px;
    padding-top: 12px;
    border-top: 1px solid rgb(var(--v-theme-border));
}

.unchecked {
    padding: 10px 12px;
    border: 1px dashed rgb(var(--v-theme-subtle));
    line-height: 1.5;
}

/* Trade to disclosure, with the law's limit marked */
.track {
    position: relative;
    height: 26px;
}

.track > span {
    position: absolute;
}

.track__fill {
    left: 0;
    top: 11px;
    height: 4px;
    background: rgb(var(--v-theme-rule));
}

.track::before {
    content: "";
    position: absolute;
    left: 0;
    right: 0;
    top: 11px;
    height: 4px;
    background: rgb(var(--v-theme-border));
}

.track__start,
.track__end {
    top: 7px;
    width: 12px;
    height: 12px;
    border-radius: 50%;
}

.track__start {
    left: 0;
    background: rgb(var(--v-theme-rule));
}

.track__end {
    margin-left: -6px;
    background: rgb(var(--v-theme-surface));
    border: 2px solid rgb(var(--v-theme-rule));
}

.track__limit {
    top: 2px;
    width: 2px;
    height: 22px;
    background: rgb(var(--v-theme-warning));
}

/* A long label wraps beside its mark, which stays on the first line */
.key {
    display: inline-flex;
    align-items: flex-start;
    gap: 6px;
}

.key__start,
.key__end {
    flex: none;
    margin-top: 5px;
    width: 9px;
    height: 9px;
    border-radius: 50%;
}

.key__start {
    background: rgb(var(--v-theme-rule));
}

.key__end {
    border: 2px solid rgb(var(--v-theme-rule));
}

.key__limit {
    flex: none;
    margin-top: 4px;
    width: 2px;
    height: 12px;
    background: rgb(var(--v-theme-warning));
}
</style>
