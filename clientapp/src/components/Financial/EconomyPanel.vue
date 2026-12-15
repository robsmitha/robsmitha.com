<!-- The economy on /investments (docs/investments-data-plan.md, Phase 6): the Fed's rate, the 10-year Treasury,
     inflation and unemployment, and the reports coming up. Every number is FRED's, as the server sent it; this only
     words it, and rounds it for display. -->
<template>
    <div class="economy">
        <template v-if="e && !e.providerDown">
            <p v-if="e.stale" class="dim mb-0">FRED isn’t answering. These are from {{ savedDay }}.</p>

            <dl class="figs">
                <div>
                    <dt>The Fed’s rate</dt>
                    <template v-if="e.fedRate">
                        <dd class="text-high-emphasis">{{ pct(e.fedRate.low, 2) }} to {{ pct(e.fedRate.high, 2) }}</dd>
                        <small>{{ fedNote }}</small>
                    </template>
                    <dd v-else class="text-subtle">—</dd>
                </div>
                <div>
                    <dt>10-year Treasury</dt>
                    <template v-if="e.treasury10">
                        <dd class="text-high-emphasis">{{ pct(e.treasury10.value, 2) }}</dd>
                        <small>{{ dated(e.treasury10.date) }}{{ e.treasury10.yearEarlier == null ? '' : `; a year earlier ${pct(e.treasury10.yearEarlier, 2)}` }}</small>
                    </template>
                    <dd v-else class="text-subtle">—</dd>
                </div>
                <div>
                    <dt>Inflation</dt>
                    <template v-if="e.inflation">
                        <dd class="text-high-emphasis">{{ pct(e.inflation.value, 1) }}</dd>
                        <small>{{ inflationNote }}</small>
                    </template>
                    <dd v-else class="text-subtle">—</dd>
                </div>
                <div>
                    <dt>Unemployment</dt>
                    <template v-if="e.unemployment">
                        <dd class="text-high-emphasis">{{ pct(e.unemployment.value, 1) }}</dd>
                        <small>{{ monthName(e.unemployment.month) }}{{ out(e.unemployment.releasedOn) }}</small>
                    </template>
                    <dd v-else class="text-subtle">—</dd>
                </div>
            </dl>

            <div>
                <h3 class="text-body-1 font-weight-medium mb-1">Coming up</h3>
                <ul>
                    <li v-for="r in e.coming" :key="r.key" class="ln">
                        <span>{{ r.name }}</span>
                        <span v-if="r.date" class="text-medium-emphasis">{{ dayDate(r.date) }}, {{ r.key === 'fed' ? '2:00 PM' : '8:30 AM' }} ET</span>
                        <span v-else-if="r.key === 'fed'" class="dim text-right">
                            Not listed yet. <a href="https://www.federalreserve.gov/monetarypolicy/fomccalendars.htm" target="_blank" rel="noopener">The Fed’s calendar</a>
                        </span>
                        <span v-else class="dim">Next date not posted yet</span>
                    </li>
                </ul>
            </div>
        </template>

        <p v-else-if="e?.providerDown" class="dim mb-0">FRED isn’t answering. Try again later.</p>
        <p v-else-if="error" class="dim mb-0">{{ error }}</p>
        <v-skeleton-loader v-else type="list-item-two-line, list-item-two-line, list-item, list-item" />

        <p class="dim mb-0">
            This product uses the FRED® API but is not endorsed or certified by the Federal Reserve Bank of St. Louis.
            <a href="https://fred.stlouisfed.org/docs/api/terms_of_use.html" target="_blank" rel="noopener">FRED’s terms</a>.
            Source: U.S. Bureau of Labor Statistics and Federal Reserve Board, via FRED.
        </p>
    </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { dayDate, monthLabel, monthName as nameOfMonth, shortDate } from '@/composables/budgetFormat'
import type { Economy } from '@/services/investments.service'

const props = defineProps<{ economy: Economy | null, error: string | null }>()
const e = computed(() => props.economy)

const thisYear = new Date().getFullYear()

const pct = (value: number, places: number) => `${value.toFixed(places)}%`

/** "Dec 10", with the year when it isn't this one */
const dated = (iso: string) => +iso.slice(0, 4) === thisYear ? shortDate(iso) : `${shortDate(iso)}, ${iso.slice(0, 4)}`

/** "November" for a month this year, "November 2025" otherwise */
const monthName = (iso: string) => +iso.slice(0, 4) === thisYear ? nameOfMonth(+iso.slice(5, 7)) : monthLabel(iso.slice(0, 7))

const out = (iso: string | null) => iso ? `, out ${dated(iso)}` : ''

const fedNote = computed(() => {
    const r = e.value?.fedRate
    if (!r) return ''
    if (r.setOn) return `Target range. Set ${dated(r.setOn)}`
    return r.setBefore ? `Target range. Set before ${monthLabel(r.setBefore.slice(0, 7)).replace(/^(\w{3})\w*/, '$1')}` : 'Target range'
})

const inflationNote = computed(() => {
    const i = e.value?.inflation
    if (!i) return ''
    const core = i.core == null ? '' : `. Without food and energy ${pct(i.core, 1)}`
    return `Prices in ${monthName(i.month)} against a year before${core}${out(i.releasedOn)}`
})

const savedDay = computed(() => {
    const at = e.value?.savedAt
    return at ? new Date(at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : 'earlier'
})
</script>

<style scoped>
.economy {
    display: grid;
    gap: 18px;
}

.economy .ln > :last-child {
    text-align: right;
}
</style>
