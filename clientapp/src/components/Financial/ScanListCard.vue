<!-- One of a person's own scanner lists on the scanner settings page: its name, what is on it, and adding, taking off,
     renaming and deleting. Every change is saved as it is made and answers with the whole settings page, which the
     parent then shows; nothing is counted or decided here. -->
<template>
    <div class="own">
        <div class="own-head">
            <template v-if="!renaming">
                <h3>{{ list.name }}</h3>
                <span class="dim">{{ count(list.count, 'stock or fund', 'stocks and funds') }}</span>
                <v-spacer />
                <v-btn variant="text" size="small" :disabled="busy" @click="startRename">Rename</v-btn>
                <v-btn v-if="!confirming" variant="text" size="small" :disabled="busy" @click="confirming = true">Delete</v-btn>
            </template>
            <form v-else class="d-flex flex-wrap align-start ga-2 flex-grow-1" @submit.prevent="rename">
                <v-text-field
                    v-model="name" label="List name" variant="outlined" density="compact" :maxlength="maxName" :error-messages="nameError ?? undefined"
                    hide-details="auto" class="name-field" autofocus @update:model-value="nameError = null"
                />
                <v-btn type="submit" color="primary" variant="flat" class="mt-1" :loading="working === 'rename'" :disabled="!name.trim()">Save</v-btn>
                <v-btn variant="text" class="mt-1" :disabled="busy" @click="renaming = false">Cancel</v-btn>
            </form>
        </div>

        <div v-if="confirming" class="say" role="alert">
            <p class="mb-2">
                Delete “{{ list.name }}”? Scanners stop checking it; one that checked nothing else goes back to its usual lists.
                Signals already found stay, and are still followed.
            </p>
            <v-btn variant="text" color="error" :loading="working === 'delete'" @click="remove">Delete it</v-btn>
            <v-btn variant="text" :disabled="busy" @click="confirming = false">Keep it</v-btn>
        </div>

        <p v-if="error" class="text-error" role="alert">{{ error }}</p>

        <ul v-if="list.symbols.length" class="plain syms">
            <li v-for="s in list.symbols" :key="s.symbol">
                <div class="sym">
                    <router-link :to="stockPath(s.symbol)" class="text-high-emphasis font-weight-bold">{{ s.symbol }}</router-link>
                    <small class="text-muted text-truncate">{{ s.name }}</small>
                </div>
                <span v-if="short.has(s.symbol)" class="tag">{{ s.bars ? `${count(s.bars, 'day', 'days')} of bars so far` : 'No bars yet' }}</span>
                <v-btn
                    icon="mdi-close" size="small" variant="text" :aria-label="`Take ${s.symbol} off ${list.name}`"
                    :loading="working === s.symbol" :disabled="busy" @click="takeOff(s.symbol)"
                />
            </li>
        </ul>
        <p v-else class="dim">Nothing on it yet.</p>

        <div class="d-flex flex-wrap align-start ga-2">
            <v-autocomplete
                v-model="picked" v-model:search="typed" :items="results" item-title="symbol" item-value="symbol" :item-props="itemProps"
                :loading="searching" no-filter return-object hide-no-data clearable density="compact" variant="outlined"
                :label="`Add to ${list.name}`" placeholder="Name or symbol" :disabled="full" :hint="full ? fullHint : undefined"
                :error-messages="addError ?? undefined" persistent-hint hide-details="auto" class="search"
            />
            <v-btn
                color="primary" variant="flat" class="mt-1" prepend-icon="mdi-plus" :loading="working === 'add'"
                :disabled="!ready || busy || full" @click="add"
            >
                Add
            </v-btn>
        </div>
    </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import investments, { stockPath, type SymbolResult } from '@/services/investments.service'
import service, { count, isScanSettings, type ScanListRow, type ScanSettings } from '@/services/scanners.service'
import { messageOf } from '@/store/briefings'

const props = defineProps<{
    list: ScanListRow
    /** Symbols with fewer saved bars than the longest look-back needs, as the server lists them */
    short: Set<string>
    maxName: number
    maxSymbols: number
}>()
const emit = defineEmits<{ changed: [page: ScanSettings] }>()

/** What is being saved right now: 'add', 'rename', 'delete', or the symbol being taken off */
const working = ref<string | null>(null)
const busy = computed(() => working.value !== null)
const error = ref<string | null>(null)
const addError = ref<string | null>(null)
const nameError = ref<string | null>(null)
const renaming = ref(false)
const confirming = ref(false)
const name = ref('')

const full = computed(() => props.list.count >= props.maxSymbols)
const fullHint = computed(() => `A list holds ${props.maxSymbols}. Take one off to add another.`)

const typed = ref<string>()
const picked = ref<SymbolResult | null>(null)
const results = ref<SymbolResult[]>([])
const searching = ref(false)
/** Something is picked and the box still shows it: text typed over a pick isn't added as that pick */
const ready = computed(() => {
    const q = typed.value?.trim() ?? ''
    return !!picked.value && (q === '' || q.toUpperCase() === picked.value.symbol)
})

function itemProps (r: SymbolResult) {
    const on = props.list.symbols.some(s => s.symbol === r.symbol)
    const tag = on ? 'Already on this list' : r.owned ? 'You hold it' : r.watching ? 'On your watch list' : r.kind === 'fund' ? 'Fund' : null
    return { title: r.symbol, subtitle: [r.name, tag].filter(Boolean).join(' · '), disabled: on }
}

// Search 400 ms after the last key, and only show the answer to the newest search
let timer: ReturnType<typeof setTimeout> | null = null
let latest = 0
watch(typed, text => {
    if (timer) clearTimeout(timer)
    const q = text?.trim() ?? ''
    if (picked.value && q === picked.value.symbol) return   // the box showing what was picked
    addError.value = null
    if (q.length === 0 || q.length > 40) {
        results.value = []
        searching.value = false
        return
    }
    searching.value = true
    timer = setTimeout(async () => {
        const mine = ++latest
        const response = await investments.search(q)
        if (mine !== latest) return
        searching.value = false
        if (!response.success || !Array.isArray(response.data?.results)) {
            results.value = []
            addError.value = messageOf(response, 'Search isn’t working right now. Try again in a moment.')
            return
        }
        results.value = response.data.results
        if (response.data.retryAfterSeconds != null) addError.value = `Finnhub’s limit is reached for the moment. Try again in ${response.data.retryAfterSeconds} seconds.`
        else if (response.data.providerDown) addError.value = 'Finnhub isn’t answering right now. Try again in a minute.'
    }, 400)
})
onBeforeUnmount(() => timer && clearTimeout(timer))

/** Sends one change and hands the page that comes back to the parent. Returns what went wrong, or null. */
async function send (what: string, call: () => Promise<any>, fallback: string): Promise<string | null> {
    working.value = what
    error.value = null
    const response = await call()
    working.value = null
    if (response.success && isScanSettings(response.data)) {
        emit('changed', response.data)
        return null
    }
    return messageOf(response, fallback)
}

async function add () {
    const pick = picked.value
    if (!pick || !ready.value) return
    addError.value = await send('add', () => service.addListSymbol(props.list.listId!, pick.symbol), 'That couldn’t be added. Try again in a moment.')
    if (addError.value) return
    picked.value = null
    typed.value = undefined
    results.value = []
}

async function takeOff (symbol: string) {
    error.value = await send(symbol, () => service.removeListSymbol(props.list.listId!, symbol), 'That couldn’t be taken off. Try again in a moment.')
}

function startRename () {
    name.value = props.list.name
    nameError.value = null
    confirming.value = false
    renaming.value = true
}

async function rename () {
    nameError.value = await send('rename', () => service.saveList(props.list.listId, name.value.trim()), 'That couldn’t be renamed. Try again in a moment.')
    if (!nameError.value) renaming.value = false
}

async function remove () {
    error.value = await send('delete', () => service.deleteList(props.list.listId!), 'That couldn’t be deleted. Try again in a moment.')
    if (error.value) confirming.value = false
}
</script>

<style scoped>
.own {
    padding: 14px 0;
    border-top: 1px solid rgb(var(--v-theme-rule));
}

.own-head {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 4px 10px;
    min-height: 44px;
}

.own-head h3 {
    margin: 0;
}

.name-field {
    flex: 1 1 220px;
    max-width: 360px;
}

.syms {
    margin: 4px 0 16px;
}

.syms li {
    display: flex;
    align-items: center;
    gap: 10px;
    min-height: 44px;
}

.sym {
    flex: 1 1 auto;
    min-width: 0;
    display: flex;
    flex-direction: column;
}

.search {
    flex: 1 1 240px;
    max-width: 420px;
}
</style>
