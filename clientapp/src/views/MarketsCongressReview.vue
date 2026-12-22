<!-- Markets › Congress › Needs your choice (docs/congress-trades-plan.md, "Split into pages"): names in the trades no
     single member fits, lobbying names a company could be, bill numbers never linked, and every choice made. Always
     open here; the menu's count says when something waits. The tab is in the address (?tab=names), so a "Not
     checked" trade can open the one that would check it. -->
<template>
    <MoneyPage title="Needs your choice" :error="store.reviewError" :loading="!store.review && !store.reviewError">
        <template #sub>
            Most names and companies are matched by themselves. These are the ones that aren’t guessed. Until you choose,
            the trades they touch show <strong>Not checked</strong> instead of links. A choice never changes a trade: it
            only decides which records are read.
        </template>

        <template v-if="store.page && !store.page.licensed">
            <div class="panel">
                <p>Congress trades aren’t available on this site.</p>
            </div>
        </template>

        <template v-else-if="store.review">
            <LdaCitation v-if="store.page" :retrieved-at="store.page.asOf.lobbying" class="mt-n4" />
            <CongressReview :review="store.review" :tab="tab" @update:tab="setTab" />
        </template>
    </MoneyPage>
</template>

<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { REVIEW_TABS, type ReviewTab, useCongressTradesStore } from '@/store/congressTrades'

const store = useCongressTradesStore()
const route = useRoute()
const router = useRouter()

const tab = computed<ReviewTab | null>(() => {
    const t = route.query.tab
    return typeof t === 'string' && (REVIEW_TABS as string[]).includes(t) ? t as ReviewTab : null
})

/** The tab chosen goes in the address, without a new step in history */
const setTab = (value: ReviewTab) => {
    if (value !== tab.value) router.replace({ query: { ...route.query, tab: value } })
}

// The review is read fresh: the menu's count may be from earlier. The shared sections say whether trades are licensed.
onMounted(() => Promise.all([store.loadReview(), store.ensurePage()]))
</script>
