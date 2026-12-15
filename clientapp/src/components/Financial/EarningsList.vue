<!-- Earnings reports coming up for what is held and watched, soonest first -->
<template>
    <div>
        <ul v-if="earnings.upcoming.length" class="plain">
            <li v-for="e in earnings.upcoming" :key="e.symbol" class="ln">
                <div>
                    <span class="text-high-emphasis"><router-link :to="`/investments/${e.symbol}`" class="sym-link font-weight-bold">{{ e.symbol }}</router-link> {{ dayDate(e.date) }}</span>
                    <small>{{ [hourText(e.hour), e.epsExpected == null ? null : `${money(e.epsExpected)} a share expected`].filter(Boolean).join(' · ') || e.name }}</small>
                </div>
                <span class="tag text-medium-emphasis">{{ e.owned ? 'You hold it' : 'Watching' }}</span>
            </li>
        </ul>
        <p v-else-if="!earnings.pending" class="dim mb-0">No reports in the next 90 days.</p>
        <p v-if="earnings.noDate.length" class="dim mt-2 mb-0">No date set yet: {{ earnings.noDate.join(', ') }}.</p>
        <p v-if="earnings.pending" class="dim mt-2 mb-0">Some dates are still coming from Finnhub.</p>
    </div>
</template>

<script setup lang="ts">
import { dayDate, money } from '@/composables/budgetFormat'
import type { Earnings, UpcomingEarnings } from '@/services/investments.service'

defineProps<{ earnings: Earnings }>()

function hourText (hour: UpcomingEarnings['hour']) {
    return hour === 'before-open' ? 'Before the open' : hour === 'after-close' ? 'After the close' : null
}
</script>
