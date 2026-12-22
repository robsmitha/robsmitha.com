<!-- Markets › Congress › Links (docs/congress-trades-plan.md, "Split into pages" and "Rules for linking trades to
     votes"): trades of the last 90 days that meet the public record, strongest first, with how links are made beside
     them. A link is a fact on the record, never a reason for a trade. -->
<template>
    <MoneyPage title="Where trades and votes meet" :error="store.pageError" :loading="!page && !store.pageError">
        <template #sub>
            Trades disclosed in the last 90 days that touch the public record: a vote on a bill the company lobbied on, or
            a committee seat over the company’s industry.
        </template>

        <template v-if="page && !page.licensed">
            <div class="panel">
                <p>Congress trades aren’t available on this site.</p>
            </div>
        </template>

        <template v-else-if="page">
            <LdaCitation :retrieved-at="page.asOf.lobbying" class="mt-n4" />

            <div v-if="page.links.length">
                <v-btn-toggle v-model="kind" density="compact" variant="outlined" divided mandatory color="primary" aria-label="Kind of link">
                    <v-btn value="all" class="text-none">All · {{ page.links.length }}</v-btn>
                    <v-btn value="lobbying" class="text-none" :disabled="!counts.lobbying">Lobbying · {{ counts.lobbying }}</v-btn>
                    <v-btn value="committee" class="text-none" :disabled="!counts.committee">Committees · {{ counts.committee }}</v-btn>
                </v-btn-toggle>
            </div>

            <div class="split">
                <section class="panel" aria-label="Links">
                    <ul v-if="rows.length" class="plain d-flex flex-column ga-4">
                        <li v-for="(row, i) in rows.slice(0, shown)" :key="i" class="row">
                            <CongressLinkRow :row="row" />
                        </li>
                    </ul>
                    <p v-else class="dim">None found yet. Links need the member matched, the company’s lobbying client chosen, and the votes and reports loaded.</p>
                    <div v-if="rows.length > shown" class="d-flex flex-wrap align-center ga-3">
                        <span class="text-body-2 text-muted">{{ shown }} of {{ rows.length }} shown</span>
                        <v-btn variant="text" :ripple="false" class="link" @click="shown += STEP">Show {{ Math.min(STEP, rows.length - shown) }} more</v-btn>
                    </div>
                </section>

                <aside class="panel how" aria-labelledby="how">
                    <h2 id="how">How links are made</h2>
                    <p>A link is a fact on the record, never a reason for a trade. A trade can be a spouse’s, a child’s or made by a broker, and a lobbying report covers a whole quarter.</p>
                    <p><strong>Lobbying:</strong> the company’s lobbying report for a quarter near the trade names a bill, the number fits the bill’s title, and the member voted on that bill (or the same bill under another number). Reports naming fewer bills come first. When the vote was within 30 days of the trade, the days between are shown.</p>
                    <p><strong>Committees:</strong> on the trade date the member sat on a committee covering the company’s industry, by this list:</p>
                    <ul class="plain d-flex flex-column ga-1">
                        <li v-for="c in page.coverage" :key="c.industry" class="text-body-2 text-muted">{{ c.industry }}: {{ c.committees.join('; ') }}</li>
                    </ul>
                    <p v-if="store.waiting" class="text-body-2 text-muted">
                        Some trades show “Not checked” until you choose.
                        <router-link to="/markets/congress/review">{{ store.waiting === 1 ? '1 choice waits' : `${store.waiting} choices wait` }}</router-link>.
                    </p>
                </aside>
            </div>
        </template>
    </MoneyPage>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useCongressTradesStore } from '@/store/congressTrades'

/** Links shown at first, and added by each "Show more" */
const STEP = 20

const store = useCongressTradesStore()
const page = computed(() => store.page)

const kind = ref<'all' | 'lobbying' | 'committee'>('all')
const shown = ref(STEP)
watch(kind, () => { shown.value = STEP })

const counts = computed(() => ({
    lobbying: page.value?.links.filter(r => r.link.kind === 'lobbying').length ?? 0,
    committee: page.value?.links.filter(r => r.link.kind === 'committee').length ?? 0,
}))

/** In the server's order, strongest first; the filter only narrows */
const rows = computed(() => (page.value?.links ?? []).filter(r => kind.value === 'all' || r.link.kind === kind.value))

onMounted(() => store.ensurePage())
</script>

<style scoped>
.split {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(260px, 340px);
    gap: 24px;
    align-items: start;
}

@media (max-width: 960px) {
    .split {
        grid-template-columns: minmax(0, 1fr);
    }
}

.row + .row {
    padding-top: 16px;
    border-top: 1px solid rgb(var(--v-theme-border));
}

.how p {
    line-height: 1.55;
}
</style>
