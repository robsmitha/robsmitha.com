<!-- Markets › Congress › Trades (docs/congress-trades-plan.md, "Split into pages"): every trade members disclosed,
     searched and filtered, a page at a time, the chosen one read out in words. The filters live in the address
     (?q=NVDA&days=30), so Overview can link to one stock's trades and Back returns to what was shown. -->
<template>
    <MoneyPage title="Trades" :error="store.pageError" :loading="!page && !store.pageError">
        <template #sub>
            Each row is one trade a member reported: who, what, which stock and when. Choose one to read it in words, with
            what it’s tied to in the public record.
        </template>

        <template v-if="page && !page.licensed">
            <div class="panel">
                <p>Congress trades aren’t available on this site.</p>
            </div>
        </template>

        <template v-else-if="page">
            <LdaCitation :retrieved-at="page.asOf.lobbying" class="mt-n4" />
            <CongressTradesTable :limit-days="page.onTime.limitDays" :as-of-trades="page.asOf.trades" />
        </template>
    </MoneyPage>
</template>

<script setup lang="ts">
import { computed, onMounted, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { filterFromQuery, filterToQuery, useCongressTradesStore } from '@/store/congressTrades'

const PATH = '/markets/congress/trades'

const store = useCongressTradesStore()
const route = useRoute()
const router = useRouter()
const page = computed(() => store.page)

const same = (a: Record<string, string>, b: Record<string, string>) => JSON.stringify(a) === JSON.stringify(b)

// The table's filters changed: the address follows, without a new step in history for each one
watch(() => store.filter, f => {
    if (route.path !== PATH) return
    const wanted = filterToQuery(f)
    if (!same(wanted, filterToQuery(filterFromQuery(route.query)))) router.replace({ query: wanted })
}, { deep: true })

// The address changed (Back, or a link here): the table follows
watch(() => route.query, query => {
    if (route.path !== PATH) return
    const wanted = filterFromQuery(query)
    if (!same(filterToQuery(wanted), filterToQuery(store.filter))) store.applyFilter(wanted)
})

// The limit on disclosure days and the "as of" dates come from the shared sections; the review says which "Not
// checked" trades wait on a choice. The trades themselves are read fresh each visit: new ones come in twice a day.
onMounted(() => Promise.all([store.ensurePage(), store.ensureReview(), store.applyFilter(filterFromQuery(route.query), true)]))
</script>
