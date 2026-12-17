<!-- Every held and watched stock's 8-Ks of the last 90 days, newest first, for the Markets News page: the symbol, what
     the filing says in plain words, and its date, linked to the filing on sec.gov. The words are the server's. A search and
     pages of 10, both in the page (SearchList). -->
<template>
    <div class="d-flex flex-column ga-3">
        <v-skeleton-loader v-if="!store.data && !store.error" type="list-item-two-line, list-item-two-line, list-item-two-line" />
        <p v-else-if="store.error" class="dim mb-0">{{ store.error }}</p>
        <template v-else-if="d">
            <SearchList :items="d.items" :text="searchText" label="Search filings" :noun="['filing', 'filings']">
                <template #default="{ items }">
                    <ul v-if="items.length" class="plain">
                        <li v-for="i in items" :key="i.filing.url" class="ln">
                            <div>
                                <span class="text-high-emphasis">
                                    <template v-for="(s, n) in i.symbols" :key="s">
                                        <router-link :to="stockPath(s)" class="sym-link font-weight-bold">{{ s }}</router-link>{{ n < i.symbols.length - 1 ? ', ' : '' }}
                                    </template>
                                    {{ i.filing.items[0]?.text ?? 'filed with the SEC' }}
                                </span>
                                <small v-if="i.filing.items.length > 1">Also {{ also(i.filing) }}</small>
                                <small v-if="i.filing.amended">Corrects or adds to an earlier filing</small>
                                <small>{{ i.owned ? 'You hold it' : 'Watching' }}</small>
                            </div>
                            <a v-if="secLink(i.filing.url)" :href="i.filing.url" target="_blank" rel="noopener noreferrer"
                                class="text-body-2 text-muted text-no-wrap" :aria-label="`The filing on sec.gov, ${shortDate(i.filing.filedOn)}`">{{ shortDate(i.filing.filedOn) }}</a>
                            <span v-else class="text-body-2 text-muted text-no-wrap">{{ shortDate(i.filing.filedOn) }}</span>
                        </li>
                    </ul>
                </template>
            </SearchList>
            <p v-if="!d.items.length && !d.pending && !d.providerDown" class="dim mb-0">No filings worth a line in the last 90 days.</p>
            <p v-if="d.pending" class="dim mb-0">Some companies’ filings are still coming from the SEC.</p>
            <p v-if="d.providerDown" class="dim mb-0">The SEC isn’t answering right now, so some filings may be missing.</p>
        </template>
    </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted } from 'vue'
import { shortDate } from '@/composables/budgetFormat'
import { type Filing, type FilingListItem, secLink, stockPath } from '@/services/investments.service'
import { useInvestmentFilingsStore } from '@/store/investmentFilings'

const store = useInvestmentFilingsStore()
const d = computed(() => store.data)

/** What else a filing says, after its first item */
const also = (f: Filing) => f.items.slice(1).map(x => x.text).join('; ')

/** What a filing can be found by: its symbols, what it says, its form and its day as shown */
const searchText = (i: FilingListItem) => [
    ...i.symbols,
    ...i.filing.items.map(x => x.text),
    i.filing.form,
    shortDate(i.filing.filedOn),
    i.filing.amended ? 'corrects' : '',
    i.owned ? 'you hold it' : 'watching',
].join(' ')

onMounted(() => store.start())
onBeforeUnmount(() => store.stop())
</script>
