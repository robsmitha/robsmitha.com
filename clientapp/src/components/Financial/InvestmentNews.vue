<!-- Headlines from the last 3 days: about what you hold or watch, or about one stock on its page. Ones with a hidden
     phrase are left out unless you ask to see them. Headlines are Finnhub's text, shown as text. A search and pages
     of 10, both in the page (SearchList). -->
<template>
    <div class="d-flex flex-column ga-3">
        <v-btn-toggle v-if="!symbol" :model-value="store.choice" mandatory density="compact" variant="outlined" divided
            class="choice" @update:model-value="store.choose">
            <v-btn value="all" class="text-none">All</v-btn>
            <v-btn value="holdings" class="text-none">Holdings</v-btn>
            <v-btn value="watch" class="text-none">Watch list</v-btn>
        </v-btn-toggle>

        <v-skeleton-loader v-if="!d" type="list-item-two-line, list-item-two-line, list-item-two-line" />
        <template v-else>
            <p v-if="store.error" class="dim mb-0">{{ store.error }}</p>
            <SearchList :items="shown" :text="searchText" label="Search headlines" :noun="['headline', 'headlines']">
                <template #default="{ items }">
                    <ul v-if="items.length" class="plain news" :class="{ refreshing: store.loading }">
                        <li v-for="n in items" :key="n.id" class="ln">
                            <div>
                                <a :href="n.url" target="_blank" rel="noopener noreferrer nofollow" class="text-high-emphasis">{{ n.headline }}</a>
                                <small>
                                    {{ [n.source, when(n.at)].filter(Boolean).join(' · ') }}
                                    <template v-if="!symbol">
                                        ·
                                        <template v-for="(s, i) in n.symbols" :key="s">
                                            <router-link :to="stockPath(s)" class="sym-link">{{ s }}</router-link>{{ i < n.symbols.length - 1 ? ', ' : '' }}
                                        </template>
                                    </template>
                                </small>
                            </div>
                            <span v-if="n.hidden" class="tag text-medium-emphasis">Hidden</span>
                        </li>
                    </ul>
                </template>
            </SearchList>
            <p v-if="!shown.length && !d.pending" class="dim mb-0">{{ emptyText }}</p>
            <p v-if="d.pending" class="dim mb-0">Some headlines are still coming from Finnhub.</p>
            <p v-if="d.providerDown" class="dim mb-0">Finnhub isn’t answering for some headlines right now.</p>

            <p v-if="d.hiddenCount && !d.filter.showHidden" class="dim mb-0">
                {{ d.hiddenCount }} {{ d.hiddenCount === 1 ? 'headline' : 'headlines' }} hidden.
                <v-btn variant="text" :ripple="false" class="link" :loading="store.saving === 'showHidden'" :disabled="!!store.saving"
                    @click="store.saveShowHidden(true)">Show them</v-btn>
            </p>

            <details class="hidden-phrases">
                <summary class="text-body-2 text-medium-emphasis">Hidden headlines</summary>
                <div class="d-flex flex-column ga-2 pt-3">
                    <p class="dim mb-0">A headline with any of these in it is hidden. Capitals don’t matter.</p>
                    <v-combobox :model-value="d.filter.phrases" multiple chips closable-chips clearable density="compact" variant="outlined"
                        label="Phrases" hint="Type a phrase and press Enter" persistent-hint :loading="store.saving === 'phrases'"
                        :disabled="store.saving === 'showHidden'" @update:model-value="phrases" />
                    <div class="d-flex flex-wrap align-center ga-4">
                        <v-switch :model-value="d.filter.showHidden" label="Show hidden headlines, marked" color="primary" hide-details inset
                            density="compact" :loading="store.saving === 'showHidden'" :disabled="store.saving === 'phrases'"
                            @update:model-value="v => store.saveShowHidden(!!v)" />
                        <v-btn v-if="!d.filter.usingDefaults" variant="text" :ripple="false" class="link" :disabled="!!store.saving"
                            @click="store.savePhrases(null)">Use the suggested phrases</v-btn>
                    </div>
                    <v-alert v-if="store.saveError" type="warning" variant="tonal" density="compact" role="alert">{{ store.saveError }}</v-alert>
                </div>
            </details>
        </template>
    </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, watch } from 'vue'
import { clockTime } from '@/composables/budgetFormat'
import { type NewsItem, stockPath } from '@/services/investments.service'
import { useInvestmentNewsStore } from '@/store/investmentNews'

const props = defineProps<{ symbol?: string }>()
const store = useInvestmentNewsStore()
const d = computed(() => store.data)

const shown = computed(() => (d.value?.items ?? []).filter(n => d.value!.filter.showHidden || !n.hidden))
const emptyText = computed(() => d.value?.items.length
    ? 'Every headline from the last 3 days is hidden.'
    : props.symbol ? `No headlines about ${props.symbol} in the last 3 days.`
    : store.choice === 'watch' ? 'No headlines about your watch list in the last 3 days.'
    : 'No headlines about what you hold or watch in the last 3 days.')

/** Today's show the time, older ones the day */
function when (iso: string) {
    const at = new Date(iso)
    return at.toDateString() === new Date().toDateString()
        ? clockTime(iso)
        : at.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}

/** What a headline can be found by: its words, where it's from, its symbols and its day as shown */
const searchText = (n: NewsItem) => `${n.headline} ${n.source} ${n.symbols.join(' ')} ${when(n.at)}`

function phrases (value: unknown) {
    const list = (Array.isArray(value) ? value : []).map(v => String(v).trim()).filter(Boolean)
    store.savePhrases(list)
}

onMounted(() => store.start(props.symbol ?? null))
onBeforeUnmount(() => store.stop())
watch(() => props.symbol, s => store.start(s ?? null))
</script>

<style scoped>
.choice {
    align-self: flex-start;
}

.news a {
    text-decoration: none;
}

.news a:hover {
    text-decoration: underline;
}

.news.refreshing {
    opacity: 0.6;
}


.hidden-phrases summary {
    cursor: pointer;
}
</style>
