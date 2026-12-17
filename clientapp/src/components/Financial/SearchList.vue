<!-- A list searched and paged in the page itself, for the Markets lists that arrive whole (headlines, filings, the
     calendar, insiders). Nothing is asked of the server: every word typed has to be somewhere in an item's text, in
     any case. The slot gets the items on the current page; the list's own "none yet" text stays with the page, since
     it's about the list, not the search. -->
<template>
    <div ref="root" class="d-flex flex-column ga-3">
        <v-text-field v-if="searchable && items.length" :model-value="query" :label="label" density="compact" variant="outlined" prepend-inner-icon="mdi-magnify"
            clearable hide-details single-line class="search" @update:model-value="v => query = v ?? ''" />
        <p v-if="query.trim() && found.length" class="text-body-2 text-muted mb-0" aria-live="polite">
            {{ plural(found.length, noun[0], noun[1]) }} of {{ items.length.toLocaleString('en-US') }} match
        </p>

        <slot :items="pageItems" />

        <p v-if="items.length && !found.length" class="dim mb-0" aria-live="polite">
            Nothing matches “{{ query.trim() }}”.
            <v-btn variant="text" :ripple="false" class="link" @click="query = ''">Clear the search</v-btn>
        </p>
        <div v-if="searchable && found.length > size" class="pager">
            <span class="text-body-2 text-muted">{{ rangeText }}</span>
            <v-pagination v-model="page" :length="pageCount" :total-visible="5" density="comfortable" :aria-label="`Pages of ${noun[1]}`" />
        </div>
    </div>
</template>

<script setup lang="ts" generic="T">
import { computed, nextTick, ref, watch } from 'vue'

const props = withDefaults(defineProps<{
    items: T[]
    /** Everything a person might search an item by: its words, names, symbols and dates as shown */
    text: (item: T) => string
    /** The search box's label, such as "Search headlines" */
    label: string
    /** One and many, for "3 headlines of 40 match" */
    noun: [string, string]
    size?: number
    /** False for a short list elsewhere: just the items, no search and no pages */
    searchable?: boolean
}>(), { size: 10, searchable: true })

defineSlots<{ default(props: { items: T[] }): unknown }>()

const root = ref<HTMLElement>()
const query = ref('')
const page = ref(1)

const words = computed(() => query.value.toLowerCase().split(/\s+/).filter(Boolean))
const found = computed(() => {
    if (!words.value.length) return props.items
    return props.items.filter(item => {
        const text = props.text(item).toLowerCase()
        return words.value.every(w => text.includes(w))
    })
})

const pageCount = computed(() => Math.max(1, Math.ceil(found.value.length / props.size)))
const pageItems = computed(() => !props.searchable ? props.items : found.value.slice((page.value - 1) * props.size, page.value * props.size))

const plural = (n: number, one: string, many: string) => `${n.toLocaleString('en-US')} ${n === 1 ? one : many}`

const rangeText = computed(() => {
    const first = (page.value - 1) * props.size + 1
    const last = Math.min(found.value.length, page.value * props.size)
    return `${first.toLocaleString('en-US')}–${last.toLocaleString('en-US')} of ${plural(found.value.length, props.noun[0], props.noun[1])}`
})

// A new search starts at the first page. A list that reloads underneath (headlines still coming in) keeps the page
// someone is reading, unless it got shorter than that.
watch(query, () => { page.value = 1 })
watch(pageCount, count => { if (page.value > count) page.value = count })

// After choosing a page, the list's top comes back into view if it had scrolled off
watch(page, async (now, before) => {
    if (now === before) return
    await nextTick()
    if (root.value && root.value.getBoundingClientRect().top < 0) root.value.scrollIntoView({ behavior: 'smooth', block: 'start' })
})
</script>

<style scoped>
.search {
    max-width: 420px;
}

.pager {
    display: flex;
    flex-wrap: wrap;
    gap: 12px 20px;
    align-items: center;
    justify-content: space-between;
}
</style>
