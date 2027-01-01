<!-- Why the person owns or watches this stock, what would change their mind, the checks code runs each night, and a day
     to look again (docs/market-daily-plan.md, Release 2). An edit makes a new version and the old ones stay readable.
     A check with missing data says so; it never reads as fine. Give it :key="symbol", so one stock's words never show on
     another's page. -->
<template>
    <section v-if="shown" id="reasons" class="panel" aria-labelledby="reasons-head">
        <div class="panel-head">
            <h2 id="reasons-head">{{ heading }}</h2>
            <div v-if="note && !editing && written" class="d-flex ga-4">
                <v-btn variant="text" :ripple="false" class="link text-none" @click="edit">Change it</v-btn>
                <v-btn variant="text" :ripple="false" class="link text-none" @click="confirming = true">Delete</v-btn>
            </div>
        </div>

        <v-skeleton-loader v-if="!note && !error" type="paragraph" />
        <p v-if="error" class="text-error" role="alert">
            {{ error }}
            <v-btn v-if="!note" variant="text" :ripple="false" class="link text-none" :loading="loading" @click="load">Try again</v-btn>
        </p>

        <form v-if="editing" class="d-flex flex-column ga-4" @submit.prevent="save">
            <v-textarea v-model="draft.why" :label="note!.owned ? 'Why I own it' : 'Why I’m watching it'" variant="outlined" auto-grow rows="3" :counter="MOST" :maxlength="MOST" />
            <v-textarea v-model="draft.changeMind" label="What would change my mind" variant="outlined" auto-grow rows="2" :counter="MOST" :maxlength="MOST" />

            <div class="d-flex flex-column ga-3">
                <h3>Checks</h3>
                <p class="dim">Run each night on saved closes and SEC filings. Your briefing can tell you when one is met: turn on “Your reasons” in its settings.</p>
                <div v-for="(check, i) in draft.checks" :key="check.key" class="d-flex flex-wrap align-center ga-2">
                    <v-select v-model="check.kind" :items="CHECKS" label="Tell me when" density="compact" variant="outlined" hide-details class="kind" />
                    <v-text-field
                        v-if="unitOf(check.kind)" v-model="check.value" type="number" step="any" density="compact" variant="outlined" hide-details class="level"
                        :label="unitOf(check.kind) === 'price' ? 'Price' : 'Percent'" :prefix="unitOf(check.kind) === 'price' ? '$' : undefined"
                        :suffix="unitOf(check.kind) === 'percent' ? '%' : undefined"
                    />
                    <v-btn icon="mdi-close" size="small" variant="text" :aria-label="`Remove check ${i + 1}`" @click="draft.checks.splice(i, 1)" />
                </div>
                <v-btn v-if="draft.checks.length < note!.mostChecks" variant="text" :ripple="false" class="link text-none align-self-start" prepend-icon="mdi-plus" @click="addCheck">
                    Add a check
                </v-btn>
            </div>

            <DateField v-model="draft.reviewOn" label="Look again on (optional)" density="compact" clearable class="review" />

            <p v-if="saveError" class="text-error" role="alert">
                {{ saveError }}
                <v-btn v-if="conflicted" variant="text" :ripple="false" class="link text-none" :loading="loading" @click="reload">Show the newest and drop my changes</v-btn>
            </p>
            <div class="d-flex ga-2">
                <v-btn type="submit" color="primary" variant="flat" class="text-none" :loading="saving" :disabled="!canSave">Save</v-btn>
                <v-btn variant="text" class="text-none" :disabled="saving" @click="editing = false">Cancel</v-btn>
            </div>
        </form>

        <template v-else-if="note && !written">
            <p class="dim">
                Write down why {{ note.owned ? 'you own' : 'you’re watching' }} {{ symbol }} and what would change your mind, before the price gives you a reason to rewrite it.
            </p>
            <v-btn color="primary" variant="tonal" class="text-none justify-self-start" @click="edit">Write it down</v-btn>
        </template>

        <template v-else-if="note">
            <p v-if="!note.owned && !note.watching" class="say">You no longer hold or watch {{ symbol }}. What you wrote stays until you delete it.</p>
            <p v-if="note.reviewDue" class="say">You asked to look at this again on {{ day(note.reviewOn!) }}.</p>
            <p v-if="note.why" class="words">{{ note.why }}</p>
            <div v-if="note.changeMind">
                <h3>What would change my mind</h3>
                <p class="words">{{ note.changeMind }}</p>
            </div>
            <div v-if="note.checks.length">
                <h3>Checks</h3>
                <div v-for="(check, i) in note.checks" :key="i" class="ln">
                    <div>
                        <span class="text-high-emphasis">{{ check.words }}</span>
                        <small>{{ check.detail }}{{ check.since ? ` Since ${day(check.since)}.` : '' }}</small>
                    </div>
                    <span class="tag" :class="{ 'text-warning': check.state === 'met', 'text-muted': check.state !== 'met' }">{{ STATES[check.state] }}</span>
                </div>
            </div>
            <p class="dim">
                <template v-if="note.reviewOn && !note.reviewDue">Look again on {{ day(note.reviewOn) }}. </template>
                <template v-if="note.changedAt">{{ note.earlier.length ? 'Changed' : 'Written' }} {{ savedDay(note.changedAt) }}.</template>
            </p>
            <details v-if="note.earlier.length">
                <summary>See what it said before ({{ note.earlier.length }})</summary>
                <div v-for="old in note.earlier" :key="old.version" class="ln">
                    <div>
                        <small>Saved {{ savedDay(old.savedAt) }}</small>
                        <p v-if="old.why" class="words">{{ old.why }}</p>
                        <p v-if="old.changeMind" class="words"><strong>What would change my mind:</strong> {{ old.changeMind }}</p>
                        <small v-for="(words, i) in old.checks" :key="i">{{ words }}</small>
                        <small v-if="old.reviewOn">Look again on {{ day(old.reviewOn) }}</small>
                    </div>
                </div>
            </details>
            <ReasonReading v-if="note.why || note.changeMind" :key="note.version" :symbol="symbol" />
        </template>

        <v-dialog v-model="confirming" max-width="440" :persistent="removing">
            <v-card color="surface" rounded="lg">
                <v-card-title class="text-subtitle-1 font-weight-bold pt-4 px-5">Delete what you wrote about {{ symbol }}?</v-card-title>
                <v-card-text class="px-5">
                    Every earlier version and its checks go too. This can’t be undone.
                    <p v-if="removeError" class="text-error mt-3 mb-0" role="alert">{{ removeError }}</p>
                </v-card-text>
                <v-card-actions class="px-5 pb-4">
                    <v-spacer />
                    <v-btn variant="text" class="text-none" :disabled="removing" @click="confirming = false">Keep it</v-btn>
                    <v-btn color="error" variant="flat" class="text-none" :loading="removing" @click="remove">Delete</v-btn>
                </v-card-actions>
            </v-card>
        </v-dialog>
    </section>
</template>

<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { shortDate } from '@/composables/budgetFormat'
import service, { CHECKS, type CheckKind, type StockNote } from '@/services/stockNotes.service'
import { message } from '@/store/payday'

/** As many characters as the server keeps in each box */
const MOST = 1000

const STATES = { met: 'Met', not_met: 'Not met', not_known: 'Not known' }

const props = defineProps<{ symbol: string, owned: boolean, watching: boolean }>()

const note = ref<StockNote | null>(null)
const loading = ref(false)
const error = ref<string | null>(null)
/** A host from before notes: the panel isn't shown */
const missing = ref(false)

const written = computed(() => !!note.value?.version)
const shown = computed(() => !missing.value && (written.value || editing.value || props.owned || props.watching))
const heading = computed(() => (note.value?.owned ?? props.owned) || !(note.value?.watching ?? props.watching) ? 'Why I own it' : 'Why I’m watching it')

const day = (iso: string) => `${shortDate(iso)}, ${iso.slice(0, 4)}`
/** The New York day something was saved, with its year: a note is kept for years */
const savedFormat = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', month: 'short', day: 'numeric', year: 'numeric' })
const savedDay = (at: string) => savedFormat.format(new Date(at))
const isNote = (data: unknown): data is StockNote => typeof (data as StockNote | null)?.version === 'number'

async function load () {
    loading.value = true
    const response = await service.get(props.symbol)
    loading.value = false
    if (response.statusCode === 404) {
        missing.value = true
        return
    }
    if (!response.success || !isNote(response.data)) {
        error.value = 'What you wrote couldn’t be loaded.'
        return
    }
    error.value = null
    note.value = response.data
}

// ---- Changing it

type DraftCheck = { key: number, kind: CheckKind, value: string | number | null }

const editing = ref(false)
const saving = ref(false)
const saveError = ref<string | null>(null)
/** It was changed somewhere else since it was opened */
const conflicted = ref(false)
const draft = reactive({ why: '', changeMind: '', reviewOn: null as string | null, checks: [] as DraftCheck[] })
let keys = 0

const unitOf = (kind: CheckKind) => CHECKS.find(c => c.value === kind)?.unit ?? null
const isSet = (check: DraftCheck) => unitOf(check.kind) === null || (check.value !== null && check.value !== '' && Number.isFinite(Number(check.value)))
const canSave = computed(() => draft.checks.every(isSet) && !!(draft.why.trim() || draft.changeMind.trim() || draft.reviewOn || draft.checks.length))

function edit () {
    const from = note.value!
    draft.why = from.why
    draft.changeMind = from.changeMind
    draft.reviewOn = from.reviewOn
    draft.checks = from.checks.map(c => ({ key: ++keys, kind: c.kind, value: c.value }))
    saveError.value = null
    conflicted.value = false
    editing.value = true
}

const addCheck = () => draft.checks.push({ key: ++keys, kind: 'price_below', value: null })

async function save () {
    if (saving.value || !canSave.value) return
    saving.value = true
    saveError.value = null
    const response = await service.save({
        symbol: props.symbol,
        why: draft.why,
        changeMind: draft.changeMind,
        reviewOn: draft.reviewOn,
        checks: draft.checks.map(c => ({ kind: c.kind, value: unitOf(c.kind) === null ? null : Number(c.value) })),
        version: note.value!.version,
    })
    saving.value = false
    if (response.success && isNote(response.data)) {
        note.value = response.data
        editing.value = false
        return
    }
    conflicted.value = response.statusCode === 409
    saveError.value = message(response.errorMessage, 'That wasn’t saved. Your words are still here: try again in a moment.')
}

async function reload () {
    await load()
    if (error.value) saveError.value = error.value
    else editing.value = false
}

// ---- Deleting it

const confirming = ref(false)
const removing = ref(false)
const removeError = ref<string | null>(null)

async function remove () {
    removing.value = true
    removeError.value = null
    const response = await service.remove(props.symbol)
    removing.value = false
    if (!response.success || !isNote(response.data)) {
        removeError.value = message(response.errorMessage, 'It wasn’t deleted. Try again in a moment.')
        return
    }
    note.value = response.data
    confirming.value = false
}

load()

// Watched, or no longer: the server says which, and whether there can be a note. Not while someone is typing.
watch(() => [props.owned, props.watching], () => { if (!editing.value) load() })
</script>

<style scoped>
/* Under the panel's own title */
h3 {
    font-size: 1rem;
    font-weight: 600;
}

/* The person's own line breaks, as text */
.words {
    white-space: pre-line;
    overflow-wrap: anywhere;
}

.kind {
    flex: 1 1 260px;
    max-width: 420px;
}

.level {
    flex: 0 1 150px;
}

.review {
    max-width: 280px;
}

.justify-self-start {
    justify-self: start;
}
</style>
