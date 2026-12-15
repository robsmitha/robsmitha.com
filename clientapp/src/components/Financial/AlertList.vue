<!-- "Worth a look": one line per alert, the server's numbers in a sentence -->
<template>
    <ul class="plain alerts">
        <li v-for="a in alerts" :key="a.symbol" class="ln">
            <span>
                <router-link :to="stockPath(a.symbol)" class="sym-link font-weight-bold text-high-emphasis">{{ a.symbol }}</router-link> {{ sentence(a) }}
                <template v-if="a.kind === 'filing' && a.filing">
                    (<a v-if="secLink(a.filing.url)" :href="a.filing.url" target="_blank" rel="noopener noreferrer" class="text-medium-emphasis">SEC filing, {{ shortDate(a.filing.filedOn) }}</a><template v-else>SEC filing, {{ shortDate(a.filing.filedOn) }}</template>)
                </template>
            </span>
            <span class="tag text-medium-emphasis">{{ a.owned ? 'You hold it' : 'Watching' }}</span>
        </li>
    </ul>
</template>

<script setup lang="ts">
import { money, shortDate } from '@/composables/budgetFormat'
import { secLink, stockPath, type Alert } from '@/services/investments.service'

defineProps<{ alerts: Alert[] }>()

const pct = (n: number | null) => n == null ? '' : `${Math.abs(n).toFixed(2)}%`
const today = (n: number | null) => n == null ? '' : `, ${n > 0 ? 'up' : n < 0 ? 'down' : 'flat'} ${pct(n)} today`

function sentence (a: Alert) {
    switch (a.kind) {
        case 'new-high': return `reached a new 52-week high${today(a.percent)}`
        case 'new-low': return `fell to a new 52-week low${today(a.percent)}`
        case 'near-high': return `is ${pct(a.percent)} below its 52-week high`
        case 'big-move': return `${(a.percent ?? 0) > 0 ? 'rose' : 'fell'} ${pct(a.percent)}, more than twice the market’s move`
        case 'reported': {
            const when = a.reportedOn ? ` on ${shortDate(a.reportedOn)}` : ''
            if (a.epsActual == null) return `reported earnings${when}`
            const expected = a.epsExpected == null ? '' : ` against ${money(a.epsExpected)} expected`
            return `reported earnings${when}: ${money(a.epsActual)} a share${expected}`
        }
        case 'filing': {
            const items = a.filing?.items ?? []
            if (!items.length) return 'filed with the SEC'
            return items.length > 1 ? `${items[0].text}, and more` : items[0].text
        }
    }
}
</script>

<style scoped>
.alerts .ln {
    align-items: center;
}
</style>
