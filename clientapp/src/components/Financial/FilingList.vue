<!-- A stock's 8-Ks of the last 90 days that say something, newest first, each linked to the filing on sec.gov -->
<template>
    <p v-if="!filings.length" class="text-body-2 text-muted mb-0">No filings worth a line in the last 90 days.</p>
    <ul v-else class="plain">
        <li v-for="f in filings" :key="f.url" class="ln">
            <div>
                <span class="text-high-emphasis">{{ capital(f.items[0]?.text ?? 'Filed with the SEC') }}</span>
                <small v-if="f.items.length > 1">Also {{ f.items.slice(1).map(i => i.text).join('; ') }}</small>
                <small v-if="f.amended">Corrects or adds to an earlier filing</small>
            </div>
            <a v-if="secLink(f.url)" :href="f.url" target="_blank" rel="noopener noreferrer" class="text-body-2 text-muted text-no-wrap">{{ shortDate(f.filedOn) }}</a>
            <span v-else class="text-body-2 text-muted text-no-wrap">{{ shortDate(f.filedOn) }}</span>
        </li>
    </ul>
</template>

<script setup lang="ts">
import { shortDate } from '@/composables/budgetFormat'
import { secLink, type Filing } from '@/services/investments.service'

defineProps<{ filings: Filing[] }>()

const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)
</script>
