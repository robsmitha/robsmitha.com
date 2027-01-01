<!-- A scanner's signals split by one kind of fact known the night each fired: with a mark against them, and without
     (docs/market-daily-plan.md, Release 4). Used once for the live record and once for the backtest, never mixed. -->
<template>
    <div>
        <template v-for="s in splits" :key="s.kind">
            <div v-for="side in sides(s)" :key="side.label" class="ln">
                <div>
                    <span class="text-high-emphasis">{{ side.label }}</span>
                    <small>{{ [recordLine(side.record), ...recordRest(side.record)].join(' · ') }}</small>
                </div>
                <span v-if="side.record.caution && side.record.closed" class="tag">{{ side.record.caution }}</span>
            </div>
            <p v-if="s.verdict" class="dim">{{ s.verdict }}</p>
            <p v-if="s.notRead" class="dim">{{ count(s.notRead, 'match', 'matches') }} in neither: that fact couldn’t be looked up for the day.</p>
        </template>
    </div>
</template>

<script setup lang="ts">
import { count, type FactSplit, recordLine, recordRest } from '@/services/scanners.service'

defineProps<{ splits: FactSplit[] }>()

const NAMES: Record<string, string> = { short_interest: 'Short interest', quality: 'Company quality' }

const sides = (s: FactSplit) => {
    const name = NAMES[s.kind] ?? s.kind
    return [{ label: `${name} pointed against it`, record: s.against }, { label: `${name} didn’t`, record: s.without }]
}
</script>
