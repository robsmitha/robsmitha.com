<!-- Markets › Congress › Overview (docs/congress-trades-plan.md, "Split into pages"): what's new for the person at a
     glance. Their stocks, the most traded, how many filed on time, how many choices wait, and the newest links, each
     leading to the page that has all of it. Facts and dates only: no scores, no ranking of members, nothing said about
     why. Declared in router/index.ts at /markets/congress, not under pages/, so it gets the markets layout once. -->
<template>
    <MoneyPage title="Congress trades" :error="store.pageError" :loading="!page && !store.pageError">
        <!-- In the header, so it shows before anything loads and above the fold on a phone -->
        <template #sub>
            Stock trades members of Congress disclosed, with their votes, committees and the companies’ lobbying.
            Data via <a href="https://www.bargo.ai" target="_blank" rel="noopener noreferrer">Bargo</a>.
        </template>

        <template v-if="page && !page.licensed">
            <div class="panel">
                <p>Congress trades aren’t available on this site.</p>
            </div>
        </template>

        <template v-else-if="page">
            <p class="dim mt-n4">{{ asOfLine }}</p>
            <LdaCitation :retrieved-at="page.asOf.lobbying" class="mt-n6" />

            <section v-if="store.waiting" class="panel" aria-labelledby="waiting">
                <div class="d-flex flex-wrap align-center ga-4">
                    <span class="big-count" aria-hidden="true">{{ store.waiting }}</span>
                    <div class="flex-grow-1">
                        <h2 id="waiting">{{ plural(store.waiting, 'choice waits', 'choices wait') }} for you</h2>
                        <p class="dim">Until you choose, the trades they touch show “Not checked” instead of links.</p>
                    </div>
                    <v-btn color="primary" variant="outlined" class="text-none" to="/markets/congress/review">Make the choices</v-btn>
                </div>
            </section>

            <div class="cols">
                <section class="panel" aria-labelledby="yours">
                    <div class="panel-head">
                        <h2 id="yours">In stocks you hold or watch</h2>
                        <span class="dim">Disclosed in the last 90 days</span>
                    </div>
                    <ul v-if="page.owned.length" class="plain">
                        <CongressTradeGroup v-for="g in page.owned.slice(0, OWNED)" :key="`${g.member.slug}:${g.disclosureDate}`" :group="g" />
                    </ul>
                    <p v-else-if="page.hasStocks" class="dim">No member disclosed a trade in what you hold or watch.</p>
                    <p v-else class="dim">You don’t hold or watch any stocks yet. <router-link to="/markets/watch">Add some to your watch list</router-link>.</p>
                    <router-link v-if="page.owned.length" :to="{ path: '/markets/congress/trades', query: { mine: '1' } }" class="font-weight-bold">
                        {{ page.owned.length > OWNED ? `See all ${page.owned.length} filings in Trades` : 'See them in Trades' }}
                    </router-link>
                </section>

                <div class="col">
                    <section class="panel" aria-labelledby="most">
                        <div class="panel-head">
                            <h2 id="most">Most traded, 90 days</h2>
                            <span class="dim">By members trading it</span>
                        </div>
                        <table v-if="page.mostTraded.length" class="plain">
                            <thead>
                                <tr><th>Stock</th><th class="num">Members</th><th class="num">Bought</th><th class="num">Sold</th></tr>
                            </thead>
                            <tbody>
                                <tr v-for="m in page.mostTraded" :key="m.ticker">
                                    <td>
                                        <router-link :to="tradesOf(m.ticker)" class="sym-link font-weight-bold" :aria-label="`${m.ticker}: its trades`">{{ m.ticker }}</router-link>
                                        <span v-if="m.held || m.watching" class="tag ml-2">{{ m.held ? 'You hold it' : 'Watching' }}</span>
                                    </td>
                                    <td class="num">{{ m.members }}</td>
                                    <td class="num">{{ m.purchases }}</td>
                                    <td class="num">{{ m.sales }}</td>
                                </tr>
                            </tbody>
                        </table>
                        <p v-else class="dim">None in the last 90 days.</p>
                        <p v-if="page.mostTraded.length" class="dim">A ticker opens its trades.</p>
                    </section>

                    <section class="panel" aria-labelledby="ontime">
                        <div class="panel-head">
                            <h2 id="ontime">Disclosed on time</h2>
                            <span class="dim">Last 90 days</span>
                        </div>
                        <dl class="figs">
                            <div>
                                <dt>Within {{ page.onTime.limitDays }} days</dt>
                                <dd class="text-high-emphasis">{{ page.onTime.onTime }}</dd>
                                <small>of {{ page.onTime.disclosed }} disclosed</small>
                            </div>
                            <div>
                                <dt>Later</dt>
                                <dd class="text-high-emphasis">{{ page.onTime.late }}</dd>
                                <small>counted from the trade date</small>
                            </div>
                        </dl>
                    </section>
                </div>
            </div>

            <section class="panel" aria-labelledby="newest">
                <div class="panel-head">
                    <h2 id="newest">Where trades and votes meet</h2>
                    <router-link v-if="page.links.length" to="/markets/congress/links" class="font-weight-bold">
                        {{ page.links.length > NEWEST ? `See all ${page.links.length}` : 'See them with how they’re made' }}
                    </router-link>
                </div>
                <ul v-if="page.links.length" class="plain d-flex flex-column ga-4">
                    <li v-for="(row, i) in page.links.slice(0, NEWEST)" :key="i">
                        <CongressLinkRow :row="row" />
                    </li>
                </ul>
                <p v-else class="dim">None found yet. Links need the member matched, the company’s lobbying client chosen, and the votes and reports loaded.</p>
            </section>

            <nav class="more" aria-label="More about Congress">
                <router-link to="/markets/congress/trades" class="more-card">
                    <span class="font-weight-bold">Trades</span>
                    <span class="text-body-2 text-muted">Every trade, searchable and filtered, each read out in words.</span>
                </router-link>
                <router-link to="/markets/congress/links" class="more-card">
                    <span class="font-weight-bold">Links</span>
                    <span class="text-body-2 text-muted">Where a trade meets a vote, a committee seat or a company’s lobbying.</span>
                </router-link>
                <router-link to="/markets/congress/votes" class="more-card">
                    <span class="font-weight-bold">Votes &amp; bills</span>
                    <span class="text-body-2 text-muted">Bills on members trading stock, and the latest votes in both chambers.</span>
                </router-link>
            </nav>
        </template>
    </MoneyPage>
</template>

<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { useCongressTradesStore } from '@/store/congressTrades'

/** How many of the person's filings and of the links show here; their pages have the rest */
const OWNED = 4
const NEWEST = 3

const store = useCongressTradesStore()
const page = computed(() => store.page)

const plural = (n: number, one: string, many: string) => `${n.toLocaleString('en-US')} ${n === 1 ? one : many}`

/** The trades table, searched for one stock */
const tradesOf = (ticker: string) => ({ path: '/markets/congress/trades', query: { q: ticker } })

const when = (iso: string | null) => iso ? new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : 'not yet'
const asOfLine = computed(() => {
  const a = page.value?.asOf
  if (!a) return ''
  return `Trades as of ${when(a.trades)} · votes as of ${when(a.houseVotes ?? a.senateVotes)} · committees as of ${when(a.committees)} · lobbying as of ${when(a.lobbying)}`
})

onMounted(() => store.ensurePage())
</script>

<style scoped>
.big-count {
    min-width: 36px;
    border-radius: 10px;
    padding: 0 8px;
    font-family: var(--font-display);
    font-size: 1.25rem;
    font-weight: 700;
    line-height: 36px;
    text-align: center;
    color: rgb(var(--v-theme-on-primary));
    background: rgb(var(--v-theme-primary));
}

.more {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
    gap: 16px;
}

.more-card {
    display: flex;
    flex-direction: column;
    gap: 4px;
    padding: 18px 20px;
    color: rgb(var(--v-theme-on-surface));
    text-decoration: none;
    background: rgb(var(--v-theme-surface));
    border: 1px solid rgb(var(--v-theme-border));
}

.more-card:hover,
.more-card:focus-visible {
    border-color: rgb(var(--v-theme-primary));
}
</style>
