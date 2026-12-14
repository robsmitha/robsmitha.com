<template>
    <v-dialog :model-value="open" max-width="600" scrollable @update:model-value="v => { if (!v) $emit('close') }">
        <v-card color="surface" rounded="lg">
            <v-card-title class="text-subtitle-1 font-weight-bold pt-4 px-5">Income</v-card-title>
            <v-card-text class="px-5" style="max-height: 70vh">
                <p class="text-body-2 text-muted mb-4">
                    Paychecks count in the month of their payday. Ones still to come count at their usual amount.
                </p>

                <span class="label d-block mb-2">Paychecks</span>
                <v-skeleton-loader v-if="loading && !store.streams.length" type="list-item-two-line" class="mb-4" />
                <p v-else-if="!store.streams.length" class="text-body-2 text-subtle mb-4">None yet. They show up here once a few have arrived, or you can type yours in.</p>
                <ul class="list mb-4">
                    <li v-for="s in store.streams" :key="s.incomeStreamId" class="py-3">
                        <template v-if="editing?.incomeStreamId === s.incomeStreamId">
                            <div class="edit-grid">
                                <v-text-field v-model="editing.name" label="Name" density="compact" variant="outlined" hide-details />
                                <v-select v-model="editing.frequency" :items="frequencies" label="How often" density="compact" variant="outlined" hide-details />
                                <DateField v-model="editing.anchorDate" label="A recent payday" density="compact" />
                                <v-text-field v-model.number="editing.expectedAmount" type="number" step="0.01" prefix="$" label="Usual take-home" density="compact" variant="outlined" hide-details />
                            </div>
                            <div class="d-flex ga-2 mt-3">
                                <v-btn size="small" color="primary" variant="flat" class="text-none" :loading="busy === 'edit'" :disabled="!!busy" @click="save(editing, 'edit')">Save</v-btn>
                                <v-btn size="small" variant="text" class="text-none" :disabled="!!busy" @click="editing = null">Cancel</v-btn>
                            </div>
                        </template>
                        <div v-else class="d-flex align-center ga-3">
                            <v-icon class="text-subtle">mdi-cash-plus</v-icon>
                            <div class="flex-grow-1 min-width-0">
                                <span class="d-block text-body-2 text-high-emphasis text-truncate">{{ s.name }}</span>
                                <span class="d-block font-mono text-caption text-subtle">
                                    {{ frequencyLabel[s.frequency] }}<template v-if="s.nextPayday"> · next {{ dayDate(s.nextPayday) }}</template>
                                </span>
                            </div>
                            <span class="font-mono text-body-2 text-high-emphasis">{{ money(s.expectedAmount) }}</span>
                            <v-btn icon="mdi-pencil-outline" variant="text" size="small" :aria-label="`Edit ${s.name}`" @click="editing = { ...s }" />
                            <v-btn icon="mdi-close" variant="text" size="small" :loading="busy === `remove-${s.incomeStreamId}`" :disabled="!!busy" :aria-label="`Stop counting ${s.name}`" @click="remove(s.incomeStreamId)" />
                        </div>
                    </li>
                </ul>

                <template v-if="store.proposals.length">
                    <span class="label d-block mb-2">Found in your deposits</span>
                    <ul class="list mb-4">
                        <li v-for="p in store.proposals" :key="p.merchantKey" class="d-flex align-center ga-3 py-3">
                            <v-icon class="text-subtle">mdi-help-circle-outline</v-icon>
                            <div class="flex-grow-1 min-width-0">
                                <span class="d-block text-body-2 text-high-emphasis text-truncate">{{ p.name }}</span>
                                <span class="d-block font-mono text-caption text-subtle">{{ frequencyLabel[p.frequency] }} · {{ p.deposits }} deposits · about {{ money(p.expectedAmount) }}</span>
                            </div>
                            <v-btn size="small" variant="outlined" color="primary" class="text-none" prepend-icon="mdi-plus" :loading="busy === p.merchantKey" :disabled="!!busy" @click="save(p, p.merchantKey)">Count it</v-btn>
                        </li>
                    </ul>
                </template>

                <form v-if="adding" class="mb-5" @submit.prevent="save(adding, 'add')">
                    <div class="edit-grid">
                        <v-text-field v-model="adding.name" label="Who pays you" density="compact" variant="outlined" hide-details />
                        <v-text-field v-model.number="adding.expectedAmount" type="number" min="0" step="0.01" prefix="$" label="Take-home each time" density="compact" variant="outlined" hide-details />
                        <v-select v-model="adding.frequency" :items="frequencies" label="How often" density="compact" variant="outlined" hide-details />
                        <DateField v-model="adding.anchorDate" label="Any payday" density="compact" />
                    </div>
                    <div class="d-flex ga-2 mt-3">
                        <v-btn size="small" color="primary" variant="flat" type="submit" :loading="busy === 'add'" :disabled="!!busy || !adding.name || !adding.expectedAmount || !adding.anchorDate">Save</v-btn>
                        <v-btn size="small" variant="text" @click="adding = null">Cancel</v-btn>
                    </div>
                </form>
                <v-btn v-else size="small" variant="outlined" class="mb-5" prepend-icon="mdi-plus" @click="adding = { name: '', frequency: 'Biweekly', anchorDate: '' }">Type in a paycheck</v-btn>

                <span class="label d-block mb-2">{{ monthTitle }}</span>
                <v-switch v-model="useOverride" density="compact" hide-details inset color="primary" :loading="busy === 'clear' && 'primary'" :disabled="!!busy" label="Type in this month’s income instead" />
                <div v-if="useOverride" class="d-flex ga-2 mt-2">
                    <v-text-field v-model.number="override" type="number" step="0.01" prefix="$" density="compact" variant="outlined" hide-details aria-label="This month’s income" />
                    <v-btn color="primary" variant="flat" class="text-none" :loading="busy === 'override'" :disabled="!!busy" @click="saveOverride(override, 'override')">Save</v-btn>
                </div>

                <p v-if="error" class="text-caption text-error mt-3" role="alert">{{ error }}</p>
            </v-card-text>
            <v-card-actions class="justify-end">
                <v-btn variant="text" class="text-none" @click="$emit('close')">Done</v-btn>
            </v-card-actions>
        </v-card>
    </v-dialog>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useBudgetStore } from '@/store/budget'
import type { IncomeStream, PayFrequency } from '@/services/budget.service'
import { dayDate, money, monthName } from '@/composables/budgetFormat'

const props = defineProps<{ open: boolean }>()
defineEmits<{ close: [] }>()

const store = useBudgetStore()
const editing = ref<IncomeStream | null>(null)
/** A paycheck typed in before any deposit has arrived */
const adding = ref<Partial<IncomeStream> | null>(null)
/** The button that's working; the others wait for it */
const busy = ref<string | null>(null)
const loading = ref(false)
const error = ref<string | null>(null)
const useOverride = ref(false)
const override = ref<number | null>(null)

const frequencyLabel: Record<PayFrequency, string> = { Weekly: 'Every week', Biweekly: 'Every 2 weeks', Semimonthly: 'Twice a month', Monthly: 'Monthly' }
const frequencies = Object.entries(frequencyLabel).map(([value, title]) => ({ value, title }))

const monthTitle = computed(() => `${monthName(store.month)} ${store.year}`)

watch(() => props.open, open => {
    if (!open) return
    loading.value = true
    store.fetchStreams().finally(() => { loading.value = false })
    editing.value = null
    adding.value = null
    error.value = null
    useOverride.value = store.data?.income.override != null
    override.value = store.data?.income.override ?? store.data?.income.total ?? null
})

// Turning the box off goes back to counting paychecks
watch(useOverride, on => {
    if (!on && store.data?.income.override != null) saveOverride(null, 'clear')
})

async function save (stream: Partial<IncomeStream>, what: string) {
    busy.value = what
    // With no payer to go by, the server matches deposits of about this size ("entered:" keys)
    error.value = await store.saveStream(stream.merchantKey ? stream : { ...stream, merchantKey: `entered:${stream.name!.trim().toLowerCase()}` })
    busy.value = null
    if (!error.value) editing.value = adding.value = null
}

async function remove (id: number) {
    busy.value = `remove-${id}`
    error.value = await store.removeStream(id)
    busy.value = null
}

async function saveOverride (amount: number | null, what: 'override' | 'clear') {
    busy.value = what
    error.value = await store.setIncomeOverride(amount)
    busy.value = null
    // If turning it off didn't save, the switch goes back to what's saved
    if (error.value && what === 'clear') useOverride.value = true
}
</script>

<style scoped>
.label {
    font-family: var(--font-mono, monospace);
    font-size: 0.7rem;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: rgb(var(--v-theme-subtle));
}

.list {
    list-style: none;
    padding: 0;
    margin: 0;
}

.list > li + li {
    border-top: 1px solid rgb(var(--v-theme-border));
}

.min-width-0 {
    min-width: 0;
}

.edit-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 8px;
}

@media (max-width: 520px) {
    .edit-grid {
        grid-template-columns: minmax(0, 1fr);
    }
}
</style>
