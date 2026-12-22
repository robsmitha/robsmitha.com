<!-- Markets › Congress › Votes & bills (docs/congress-trades-plan.md, "Split into pages"): the bills on members
     trading stock, with how members who disclosed trades voted on them, and the newest roll call votes in both
     chambers. Votes link only to the Clerk and senate.gov, bills only to Congress.gov. -->
<template>
    <MoneyPage title="Votes & bills" :error="store.pageError" :loading="!page && !store.pageError">
        <template #sub>The bills that would change how members trade stock, and the newest roll call votes in both chambers.</template>

        <template v-if="page && !page.licensed">
            <div class="panel">
                <p>Congress trades aren’t available on this site.</p>
            </div>
        </template>

        <template v-else-if="page">
            <p class="dim mt-n4">House votes as of {{ when(page.asOf.houseVotes) }} · Senate votes as of {{ when(page.asOf.senateVotes) }}</p>

            <section class="panel" aria-labelledby="bills">
                <div class="panel-head">
                    <h2 id="bills">Bills on members trading stock</h2>
                    <span v-if="page.stockTradingBills.length" class="dim">{{ page.stockTradingBills.length === 1 ? '1 bill' : `${page.stockTradingBills.length} bills` }}</span>
                </div>
                <div v-if="page.stockTradingBills.length" class="bills">
                    <div v-for="b in page.stockTradingBills" :key="b.bill" class="bill">
                        <div>
                            <a v-if="billLink(b.url)" :href="b.url!" target="_blank" rel="noopener noreferrer" class="font-weight-bold">{{ b.bill }}</a>
                            <span v-else class="font-weight-bold">{{ b.bill }}</span>
                        </div>
                        <span v-if="b.title" class="text-body-2">{{ b.title }}</span>
                        <small class="text-muted">{{ b.status ?? 'No roll call vote yet' }}</small>
                        <div v-for="v in b.votes" :key="`${v.vote.chamber}${v.vote.number}`" class="vote text-body-2">
                            <span class="text-muted">{{ voteLabel(v.vote) }}, {{ fullDate(v.vote.date) }}: {{ v.vote.result ?? '—' }}, {{ v.yes }} yes, {{ v.no }} no.</span>
                            <template v-if="v.members.length">
                                Members with disclosed trades:
                                <template v-for="(m, n) in v.members" :key="m.bioguide">
                                    <router-link :to="memberPath(m.bioguide)">{{ m.name }}</router-link> {{ m.cast }}{{ n < v.members.length - 1 ? ', ' : '' }}
                                </template>
                            </template>
                        </div>
                    </div>
                </div>
                <p v-else class="dim">None listed yet.</p>
            </section>

            <section class="panel" aria-labelledby="latest">
                <div class="panel-head">
                    <h2 id="latest">Latest votes</h2>
                    <v-btn-toggle v-if="page.latestVotes.length" v-model="chamber" density="compact" variant="outlined" divided mandatory color="primary" aria-label="Chamber">
                        <v-btn value="both" class="text-none">Both</v-btn>
                        <v-btn value="house" class="text-none">House</v-btn>
                        <v-btn value="senate" class="text-none">Senate</v-btn>
                    </v-btn-toggle>
                </div>
                <div v-for="v in votes" :key="`${v.vote.chamber}${v.vote.congress}${v.vote.session}${v.vote.number}`" class="ln">
                    <div>
                        <span class="text-high-emphasis">{{ v.vote.question }}</span>
                        <small>
                            <template v-if="v.bill">
                                <a v-if="billLink(v.billUrl)" :href="v.billUrl!" target="_blank" rel="noopener noreferrer">{{ v.bill }}</a>
                                <template v-else>{{ v.bill }}</template><template v-if="v.billTitle">, {{ v.billTitle }}</template> ·
                            </template>
                            {{ v.vote.result ?? '—' }}, {{ v.yes }} yes, {{ v.no }} no
                        </small>
                    </div>
                    <span class="text-body-2 text-muted text-no-wrap">
                        <a v-if="voteLink(v.vote.url)" :href="v.vote.url!" target="_blank" rel="noopener noreferrer">{{ chamberName(v.vote.chamber) }}, {{ shortDate(v.vote.date) }}</a>
                        <template v-else>{{ chamberName(v.vote.chamber) }}, {{ shortDate(v.vote.date) }}</template>
                    </span>
                </div>
                <p v-if="!page.latestVotes.length" class="dim">Votes come in through the day. The first are on their way.</p>
                <p v-else-if="!votes.length" class="dim">None from the {{ chamberName(chamber === 'senate' ? 'senate' : 'house') }} among the latest.</p>
            </section>
        </template>
    </MoneyPage>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { shortDate } from '@/composables/budgetFormat'
import { billLink, type Chamber, fullDate, memberPath, voteLabel, voteLink } from '@/services/congressTrades.service'
import { useCongressTradesStore } from '@/store/congressTrades'

const store = useCongressTradesStore()
const page = computed(() => store.page)

const chamber = ref<'both' | Chamber>('both')
const votes = computed(() => (page.value?.latestVotes ?? []).filter(v => chamber.value === 'both' || v.vote.chamber === chamber.value))

const chamberName = (c: Chamber) => c === 'senate' ? 'Senate' : 'House'
const when = (iso: string | null) => iso ? new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : 'not yet'

onMounted(() => store.ensurePage())
</script>

<style scoped>
.bills {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
    gap: 16px;
}

.bill {
    display: flex;
    flex-direction: column;
    gap: 6px;
    padding: 16px;
    border: 1px solid rgb(var(--v-theme-border));
}

.vote {
    padding-top: 8px;
    border-top: 1px solid rgb(var(--v-theme-border));
}
</style>
