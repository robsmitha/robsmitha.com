<!-- Stocks and funds followed without owning them. Search by name or symbol, pick one, and add it; each row has its own
     Remove, which disables only that row while it goes. -->
<template>
    <div class="d-flex flex-column ga-3">
        <div class="d-flex flex-wrap align-start ga-2">
            <v-autocomplete
                v-model="picked"
                v-model:search="typed"
                :items="results"
                item-title="symbol"
                item-value="symbol"
                :item-props="itemProps"
                :loading="searching"
                no-filter
                return-object
                hide-no-data
                clearable
                density="compact"
                variant="outlined"
                label="Add a stock or fund"
                placeholder="Name or symbol"
                :disabled="full"
                :hint="full ? `Your watch list holds ${MAX}. Remove one to add another.` : undefined"
                persistent-hint
                class="search"
            />
            <v-btn color="primary" variant="flat" class="text-none mt-1" prepend-icon="mdi-plus"
                :loading="!!picked && store.busy === picked.symbol" :disabled="!picked || picked.watching || !!store.busy || full" @click="add">
                Add
            </v-btn>
        </div>
        <v-alert v-if="store.watchError" type="warning" variant="tonal" density="compact" role="alert">{{ store.watchError }}</v-alert>

        <p v-if="!rows.length" class="dim mb-0">Nothing watched yet. Add a stock you’re thinking about, or one to compare yours with.</p>
        <div v-else class="scroll">
            <table class="plain watch">
                <thead>
                    <tr>
                        <th>Stock</th>
                        <th class="text-right">Price</th>
                        <th class="text-right">Today</th>
                        <th class="text-right d-none d-md-table-cell">52 weeks</th>
                        <th class="d-none d-md-table-cell">52-week range</th>
                        <th><span class="d-sr-only">Remove</span></th>
                    </tr>
                </thead>
                <tbody>
                    <tr v-for="w in rows" :key="w.symbol">
                        <td>
                            <router-link :to="stockPath(w.symbol)" class="sym-link d-block text-body-2 font-weight-bold text-high-emphasis">{{ w.symbol }}</router-link>
                            <span class="d-block text-caption text-subtle text-truncate name">{{ w.name }}</span>
                            <span v-if="w.owned" class="d-block text-caption text-muted">You hold it too</span>
                            <span v-if="w.note" class="d-block text-caption text-muted">{{ w.note }}</span>
                        </td>
                        <td class="num text-right" :class="{ 'text-muted': w.priceSource !== 'live' }">{{ w.price == null ? '—' : money(w.price) }}</td>
                        <td class="num text-right" :class="moveClass(w.dayChangePercent)">{{ signedPercent(w.dayChangePercent) }}</td>
                        <td class="num text-right d-none d-md-table-cell" :class="moveClass(w.yearChangePercent)">{{ signedPercent(w.yearChangePercent) }}</td>
                        <td class="d-none d-md-table-cell">
                            <RangeBar v-if="w.range52" :range="w.range52" :price="w.price" />
                            <span v-else class="text-subtle">—</span>
                        </td>
                        <td class="text-right">
                            <v-btn icon="mdi-close" size="small" variant="text" :aria-label="`Stop watching ${w.symbol}`"
                                :loading="store.busy === w.symbol" :disabled="!!store.busy" @click="store.removeWatch(w.symbol)" />
                        </td>
                    </tr>
                </tbody>
            </table>
        </div>
    </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { money, moveClass, signedPercent } from '@/composables/budgetFormat'
import { stockPath, type SymbolResult, type WatchRow } from '@/services/investments.service'
import { useInvestmentsStore } from '@/store/investments'

const MAX = 20
const props = defineProps<{ rows: WatchRow[] }>()
const store = useInvestmentsStore()

const full = computed(() => props.rows.length >= MAX)
const typed = ref<string>()
const picked = ref<SymbolResult | null>(null)
const results = ref<SymbolResult[]>([])
const searching = ref(false)

function itemProps (r: SymbolResult) {
    const tag = r.watching ? 'Already watching' : r.owned ? 'You hold it' : r.kind === 'fund' ? 'Fund' : null
    return { title: r.symbol, subtitle: [r.name, tag].filter(Boolean).join(' · '), disabled: r.watching }
}

// Search 400 ms after the last key, and only show the answer to the newest search
let timer: ReturnType<typeof setTimeout> | null = null
let latest = 0
watch(typed, text => {
    if (timer) clearTimeout(timer)
    const q = text?.trim() ?? ''
    if (picked.value && q === picked.value.symbol) return   // the box showing what was picked
    if (q.length === 0 || q.length > 40) {
        results.value = []
        searching.value = false
        return
    }
    searching.value = true
    timer = setTimeout(async () => {
        const mine = ++latest
        const found = await store.search(q)
        if (mine !== latest) return
        results.value = found?.results ?? []
        searching.value = false
    }, 400)
})
onBeforeUnmount(() => timer && clearTimeout(timer))

async function add () {
    const pick = picked.value
    if (!pick) return
    if (await store.addWatch(pick.symbol)) {
        picked.value = null
        typed.value = undefined
        results.value = []
    }
}
</script>

<style scoped>
.search {
    flex: 1 1 260px;
    max-width: 420px;
}

.watch {
    width: 100%;
}

.watch .num {
    white-space: nowrap;
    font-variant-numeric: tabular-nums;
}

.name {
    max-width: 220px;
}
</style>
