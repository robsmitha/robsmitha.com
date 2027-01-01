<!-- News read overnight against what the person wrote (docs/market-daily-plan.md, Release 5): the switch, with what it
     sends said before it's turned on, what came of last night, and what was found. Each quote is the item's own words,
     found in its text by code, and shown as text. The switch covers all the person's notes, not only this stock's. -->
<template>
    <div v-if="reading?.available" class="d-flex flex-column ga-2">
        <h3>News against your reasons</h3>
        <div class="ln">
            <div>
                <span class="text-high-emphasis">Let the assistant read my reasons</span>
                <small>For every stock you wrote about. {{ reading.explain }}</small>
                <small>{{ reading.warning }}</small>
            </div>
            <v-switch
                :model-value="reading.on" color="primary" density="compact" hide-details inset :loading="saving && 'primary'" :disabled="saving"
                aria-label="Let the assistant read my reasons" @update:model-value="set(!!$event)"
            />
        </div>
        <p v-if="error" class="text-error" role="alert">{{ error }}</p>
        <p v-if="reading.hostNote" class="say">{{ reading.hostNote }}</p>
        <p v-if="reading.on && reading.lastNight" class="dim">{{ reading.lastNight }}</p>
        <div v-for="(f, i) in reading.findings" :key="i" class="ln">
            <div>
                <span class="text-high-emphasis">“{{ f.quote }}”</span>
                <small>
                    <a v-if="topicHref(f.url)" :href="topicHref(f.url)!" target="_blank" rel="noopener noreferrer nofollow">{{ f.source }} ↗</a>
                    <template v-else>{{ f.source }}</template>
                    · {{ shortDate(f.date) }}{{ f.earlier ? ' · read against an earlier version of what you wrote' : '' }}
                </small>
            </div>
            <span class="tag" :class="f.stance === 'contradicts' ? 'text-warning' : 'text-muted'">{{ f.stance === 'contradicts' ? 'Against' : 'For' }}</span>
        </div>
    </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { shortDate } from '@/composables/budgetFormat'
import { topicHref } from '@/services/briefings.service'
import service, { type ReasonReading } from '@/services/stockNotes.service'
import { message } from '@/store/payday'

const props = defineProps<{ symbol: string }>()

const reading = ref<ReasonReading | null>(null)
const saving = ref(false)
const error = ref<string | null>(null)

const isReading = (data: unknown): data is ReasonReading => typeof (data as ReasonReading | null)?.available === 'boolean'

async function load () {
    const response = await service.getReading(props.symbol)
    if (response.success && isReading(response.data)) reading.value = response.data
}

/** Shows the new choice at once; if it isn't saved, the old one comes back with the reason */
async function set (on: boolean) {
    if (!reading.value || saving.value) return
    reading.value.on = on
    saving.value = true
    error.value = null
    const response = await service.setReading(props.symbol, on)
    saving.value = false
    if (response.success && isReading(response.data)) {
        reading.value = response.data
        return
    }
    reading.value.on = !on
    error.value = message(response.errorMessage, 'That wasn’t saved. Try again in a moment.')
}

load()
</script>

<style scoped>
h3 {
    font-size: 1rem;
    font-weight: 600;
}
</style>
