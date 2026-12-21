<!-- Markets › Scanners › Settings (docs/market-scanners-plan.md, "Settings"): which lists each scanner checks, and the
     person's own lists of stocks. A scanner's lists are saved with its own Save; a list's changes are saved as they are
     made. Changing what a scanner checks never changes its rule or its record. Every count and limit here is the
     server's. Declared in router/index.ts, so it gets the markets layout once. -->
<template>
    <MoneyPage title="Scanner settings" :error="error" :loading="!page && !error">
        <template #before>
            <v-btn icon="mdi-arrow-left" variant="text" size="small" to="/markets/scanners" aria-label="Back to scanners" />
        </template>
        <template #sub>
            Which stocks each scanner checks, and lists of your own for them to check.
        </template>

        <div v-if="page && !page.available" class="panel">
            <p>Market scanners aren’t on for this site.</p>
        </div>

        <template v-else-if="page">
            <p class="notice" role="note">{{ page.notice }}</p>

            <section v-if="page.ai" class="panel" aria-labelledby="ai">
                <div class="panel-head">
                    <h2 id="ai">The assistant’s reading</h2>
                    <span class="dim">{{ money(page.ai.spent) }} of {{ money(page.ai.limit) }} this month</span>
                </div>
                <div class="ln">
                    <div>
                        <span class="text-high-emphasis">Read the news about my signals overnight</span>
                        <small>{{ page.ai.explain }}</small>
                    </div>
                    <v-switch
                        :model-value="page.ai.reading" color="primary" density="compact" hide-details inset :loading="savingAi" :disabled="savingAi"
                        aria-label="Read the news about my signals overnight" @update:model-value="setReading(!!$event)"
                    />
                </div>
                <p v-if="aiError" class="text-error" role="alert">{{ aiError }}</p>
                <p v-if="page.ai.hostNote" class="say">{{ page.ai.hostNote }}</p>
                <p v-if="page.ai.lastNight" class="dim">{{ page.ai.lastNight }}</p>
                <p class="dim">
                    The month’s figure counts briefings too<template v-if="page.ai.held > 0">, and {{ money(page.ai.held) }} more is held for reading still out</template>.
                    The limit is set in <router-link to="/markets/briefings">briefing settings</router-link>.
                </p>
            </section>

            <section class="panel" aria-labelledby="lists">
                <div class="panel-head">
                    <h2 id="lists">Lists</h2>
                    <span class="dim">{{ page.symbols }} of {{ page.maxSymbols }} stocks and funds</span>
                </div>
                <p class="dim">
                    Your scanners check {{ page.maxSymbols }} stocks and funds at most. What you hold, watch and list counts once each;
                    the sector funds don’t count.
                </p>
                <div v-for="l in builtIn" :key="l.key" class="ln">
                    <div>
                        <span class="text-high-emphasis">{{ l.name }}</span>
                        <small>{{ l.explain }}</small>
                    </div>
                    <span class="num">{{ l.count }}</span>
                </div>

                <ScanListCard
                    v-for="l in own" :key="l.key" :list="l" :short="short" :max-name="page.maxListName" :max-symbols="page.maxListSymbols"
                    @changed="show"
                />

                <form class="new-list" @submit.prevent="makeList">
                    <v-text-field
                        v-model="newName" label="A new list" placeholder="Its name" variant="outlined" density="compact" :maxlength="page.maxListName"
                        :disabled="atMostLists" :hint="atMostLists ? `You have ${page.maxLists} lists, which is the most. Delete one to make another.` : undefined"
                        persistent-hint :error-messages="newError ?? undefined" hide-details="auto" class="name-field"
                        @update:model-value="newError = null"
                    />
                    <v-btn type="submit" color="primary" variant="flat" class="mt-1" prepend-icon="mdi-plus" :loading="making" :disabled="!newName.trim() || atMostLists">
                        Make the list
                    </v-btn>
                </form>
            </section>

            <section v-if="page.shortHistory.length" class="panel" aria-labelledby="history">
                <div class="panel-head">
                    <h2 id="history">Not enough history yet</h2>
                    <span class="dim">{{ count(page.shortHistory.length, 'stock or fund', 'stocks and funds') }}</span>
                </div>
                <p>{{ page.historyNote }}</p>
                <ul class="plain">
                    <li v-for="s in page.shortHistory" :key="s.symbol" class="ln">
                        <div>
                            <span class="text-high-emphasis">{{ s.symbol }}</span>
                            <small v-if="s.name">{{ s.name }}</small>
                        </div>
                        <span class="num">{{ s.bars ? count(s.bars, 'day', 'days') : 'none yet' }}</span>
                    </li>
                </ul>
            </section>

            <section class="panel" aria-labelledby="checks">
                <div class="panel-head">
                    <h2 id="checks">What each scanner checks</h2>
                    <span class="dim">From its next night on</span>
                </div>
                <p class="dim">Changing a scanner’s lists doesn’t change its rule or its record. What it found already stays.</p>

                <div v-for="s in page.scanners" :key="s.key" class="pick">
                    <div class="pick-head">
                        <router-link :to="scannerPath(s.key)" class="text-high-emphasis">{{ s.name }}</router-link>
                        <small class="text-muted">{{ s.direction === 'up' ? 'Up' : 'Down' }} · {{ s.on ? 'on' : 'off' }}</small>
                    </div>
                    <div class="pick-lists" role="group" :aria-label="`Lists for ${s.name}`">
                        <v-checkbox
                            v-for="l in page.lists" :key="l.key" :model-value="chosen[s.key]?.includes(l.key) ?? false" :label="`${l.name} (${l.count})`"
                            density="compact" hide-details :disabled="savingKey === s.key" @update:model-value="toggle(s.key, l.key, !!$event)"
                        />
                    </div>
                    <p v-if="pickError[s.key]" class="text-error" role="alert">{{ pickError[s.key] }}</p>
                    <p v-else-if="dirty(s) && !chosen[s.key]?.length" class="text-error" role="alert">A scanner needs at least one list.</p>
                    <div v-if="dirty(s)" class="d-flex flex-wrap align-center ga-2">
                        <v-btn
                            color="primary" variant="flat" size="small" :loading="savingKey === s.key"
                            :disabled="!chosen[s.key]?.length || (!!savingKey && savingKey !== s.key)" @click="saveLists(s)"
                        >
                            Save
                        </v-btn>
                        <v-btn variant="text" size="small" :disabled="savingKey === s.key" @click="undo(s)">Undo</v-btn>
                        <span class="tag">Not saved</span>
                    </div>
                </div>
            </section>

            <p class="notice" role="note">{{ page.notice }}</p>
        </template>
    </MoneyPage>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import ScanListCard from '@/components/Financial/ScanListCard.vue'
import service, { count, isScanSettings, scannerPath, type ScannerLists, type ScanSettings } from '@/services/scanners.service'
import { money } from '@/composables/budgetFormat'
import { messageOf } from '@/store/briefings'

const page = ref<ScanSettings | null>(null)
const savingAi = ref(false)
const aiError = ref<string | null>(null)
const error = ref<string | null>(null)
/** Each scanner's ticked lists as they are on the page, saved or not */
const chosen = reactive<Record<string, string[]>>({})
const pickError = reactive<Record<string, string | null>>({})
const savingKey = ref<string | null>(null)
const newName = ref('')
const newError = ref<string | null>(null)
const making = ref(false)

const builtIn = computed(() => page.value!.lists.filter(l => l.listId == null))
const own = computed(() => page.value!.lists.filter(l => l.listId != null))
const short = computed(() => new Set(page.value!.shortHistory.map(s => s.symbol)))
const atMostLists = computed(() => own.value.length >= page.value!.maxLists)

const same = (a: string[], b: string[]) => a.length === b.length && a.every(x => b.includes(x))
const dirty = (s: ScannerLists) => !!chosen[s.key] && !same(chosen[s.key], s.lists)

/** Shows a page from the server. Ticks that weren't saved yet are kept, less any list that no longer exists. */
function show (next: ScanSettings) {
    const before = page.value
    const known = new Set(next.lists.map(l => l.key))
    for (const s of next.scanners) {
        const was = before?.scanners.find(x => x.key === s.key)
        const unsaved = was && chosen[s.key] && !same(chosen[s.key], was.lists)
        chosen[s.key] = unsaved ? chosen[s.key].filter(k => known.has(k)) : [...s.lists]
    }
    page.value = next
}

function toggle (key: string, list: string, on: boolean) {
    pickError[key] = null
    const now = (chosen[key] ?? []).filter(k => k !== list)
    chosen[key] = on ? [...now, list] : now
}

function undo (s: ScannerLists) {
    pickError[s.key] = null
    chosen[s.key] = [...s.lists]
}

async function saveLists (s: ScannerLists) {
    savingKey.value = s.key
    pickError[s.key] = null
    const response = await service.saveScannerLists(s.key, chosen[s.key])
    savingKey.value = null
    if (response.success && isScanSettings(response.data)) {
        // What was saved is now what the server says; the others keep their unsaved ticks
        delete chosen[s.key]
        show(response.data)
        return
    }
    pickError[s.key] = messageOf(response, 'That couldn’t be saved. Try again in a moment.')
}

/** The switch shows what the server last said: it moves when the save comes back, not before */
async function setReading (on: boolean) {
    savingAi.value = true
    aiError.value = null
    const response = await service.saveReading(on)
    savingAi.value = false
    if (response.success && isScanSettings(response.data)) show(response.data)
    else aiError.value = messageOf(response, 'That couldn’t be saved. Try again in a moment.')
}

async function makeList () {
    making.value = true
    newError.value = null
    const response = await service.saveList(null, newName.value.trim())
    making.value = false
    if (response.success && isScanSettings(response.data)) {
        newName.value = ''
        show(response.data)
        return
    }
    newError.value = messageOf(response, 'That couldn’t be made. Try again in a moment.')
}

onMounted(async () => {
    const response = await service.settings()
    if (response.success && isScanSettings(response.data)) show(response.data)
    else error.value = messageOf(response, 'The settings couldn’t be loaded. Try again in a moment.')
})
</script>

<style scoped>
.notice {
    max-width: none;
    padding: 10px 14px;
    font-size: 0.9375rem;
    font-weight: 600;
    background: rgb(var(--v-theme-surface-raised));
    box-shadow: inset 3px 0 rgb(var(--v-theme-rule));
}

.num {
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
}

.new-list {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-start;
    gap: 8px;
    padding-top: 16px;
    border-top: 1px solid rgb(var(--v-theme-rule));
}

.name-field {
    flex: 1 1 220px;
    max-width: 360px;
}

.pick {
    padding: 12px 0;
    border-top: 1px solid rgb(var(--v-theme-rule));
}

.pick-head {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 2px 10px;
}

.pick-lists {
    display: flex;
    flex-wrap: wrap;
    gap: 0 18px;
}
</style>
