<!-- Markets › Congress trades (docs/congress-trades-plan.md): members' stock trades as they disclosed them, and what
     ties each to the public record. Facts and dates only: no scores, no ranking of members, nothing said about why.
     Declared in router/index.ts at /markets/congress, not under pages/, so it gets the markets layout once. -->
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

            <CongressReview v-if="store.review" :review="store.review" />

            <section class="panel" aria-labelledby="trades">
                <div class="panel-head">
                    <h2 id="trades">Stock trades</h2>
                    <span class="dim">Newest disclosure first</span>
                </div>
                <div class="d-flex flex-wrap ga-3">
                    <v-btn-toggle :model-value="store.filter.chamber ?? 'both'" density="compact" variant="outlined" divided mandatory color="primary"
                        aria-label="Chamber" @update:model-value="setChamber">
                        <v-btn value="both" class="text-none">Both</v-btn>
                        <v-btn value="house" class="text-none">House</v-btn>
                        <v-btn value="senate" class="text-none">Senate</v-btn>
                    </v-btn-toggle>
                    <v-btn-toggle :model-value="store.filter.type ?? 'all'" density="compact" variant="outlined" divided mandatory color="primary"
                        aria-label="Bought or sold" @update:model-value="setType">
                        <v-btn value="all" class="text-none">All</v-btn>
                        <v-btn value="purchase" class="text-none">Bought</v-btn>
                        <v-btn value="sale" class="text-none">Sold</v-btn>
                    </v-btn-toggle>
                </div>
                <v-skeleton-loader v-if="!store.list && !store.listError" type="list-item-three-line, list-item-three-line" />
                <p v-else-if="store.listError && !store.list" class="dim">{{ store.listError }}</p>
                <template v-else-if="store.list">
                    <v-progress-linear v-if="store.listLoading && store.filter.page === 1" indeterminate color="primary" height="2" />
                    <ul v-if="store.list.groups.length" class="plain">
                        <CongressTradeGroup v-for="g in store.list.groups" :key="`${g.member.slug}:${g.disclosureDate}`" :group="g" />
                    </ul>
                    <p v-else class="dim">{{ page.asOf.trades ? 'No trades for this choice.' : 'Trades come in twice a day. The first are on their way.' }}</p>
                    <v-btn v-if="store.list.more" variant="outlined" class="text-none align-self-start" :loading="store.listLoading" @click="store.more()">
                        More trades
                    </v-btn>
                    <p v-if="store.listError" class="dim">{{ store.listError }}</p>
                </template>
                <p class="dim">
                    Amounts are the ranges members report, not exact figures. A trade can be a spouse’s, a child’s or made by a
                    broker. The law asks for disclosure within {{ page.onTime.limitDays }} days.
                </p>
            </section>

            <div class="cols">
                <section class="panel" aria-labelledby="yours">
                    <div class="panel-head">
                        <h2 id="yours">In stocks you hold or watch</h2>
                        <span class="dim">Disclosed in the last 90 days</span>
                    </div>
                    <ul v-if="page.owned.length" class="plain">
                        <CongressTradeGroup v-for="g in page.owned" :key="`${g.member.slug}:${g.disclosureDate}`" :group="g" />
                    </ul>
                    <p v-else-if="page.hasStocks" class="dim">No member disclosed a trade in what you hold or watch.</p>
                    <p v-else class="dim">You don’t hold or watch any stocks yet. <router-link to="/markets/watch">Add some to your watch list</router-link>.</p>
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
                                        <router-link :to="stockPath(m.ticker)" class="sym-link font-weight-bold">{{ m.ticker }}</router-link>
                                        <span v-if="m.held || m.watching" class="tag ml-2">{{ m.held ? 'You hold it' : 'Watching' }}</span>
                                    </td>
                                    <td class="num">{{ m.members }}</td>
                                    <td class="num">{{ m.purchases }}</td>
                                    <td class="num">{{ m.sales }}</td>
                                </tr>
                            </tbody>
                        </table>
                        <p v-else class="dim">None in the last 90 days.</p>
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

            <section class="panel" aria-labelledby="meet">
                <div class="panel-head">
                    <h2 id="meet">Where trades and votes meet</h2>
                    <span class="dim">Last 90 days</span>
                </div>
                <ul v-if="page.links.length" class="plain d-flex flex-column ga-4">
                    <li v-for="(row, i) in page.links" :key="i">
                        <div class="d-flex flex-wrap align-baseline ga-2 mb-1">
                            <router-link v-if="row.member.bioguide" :to="memberPath(row.member.bioguide)" class="font-weight-bold">{{ row.member.name }}</router-link>
                            <router-link :to="stockPath(row.trade.ticker)" class="sym-link font-weight-bold">{{ row.trade.ticker }}</router-link>
                            <span class="text-body-2 text-muted">{{ tradeType(row.trade.type) }} {{ row.trade.amountRange }}, {{ fullDate(row.trade.transactionDate) }}</span>
                        </div>
                        <CongressRelated :related="{ state: 'links', reason: null, links: [row.link] }" />
                    </li>
                </ul>
                <p v-else class="dim">None found yet. Links need the member matched, the company’s lobbying client chosen, and the votes and reports loaded.</p>
                <details>
                    <summary class="text-body-2">How links are made</summary>
                    <div class="d-flex flex-column ga-2 mt-2 text-body-2">
                        <p>A link is a fact on the record, never a reason for a trade. A trade can be a spouse’s, a child’s or made by a broker, and a lobbying report covers a whole quarter.</p>
                        <p><strong>Lobbying:</strong> the company’s lobbying report for a quarter near the trade names a bill, the number fits the bill’s title, and the member voted on that bill (or the same bill under another number). Reports naming fewer bills come first. When the vote was within 30 days of the trade, the days between are shown.</p>
                        <p><strong>Committees:</strong> on the trade date the member sat on a committee covering the company’s industry, by this list:</p>
                        <ul class="plain">
                            <li v-for="c in page.coverage" :key="c.industry" class="text-muted">{{ c.industry }}: {{ c.committees.join('; ') }}</li>
                        </ul>
                    </div>
                </details>
            </section>

            <div class="cols">
                <section class="panel" aria-labelledby="bills">
                    <div class="panel-head">
                        <h2 id="bills">Bills on members trading stock</h2>
                    </div>
                    <div v-for="b in page.stockTradingBills" :key="b.bill" class="bill">
                        <div>
                            <a v-if="billLink(b.url)" :href="b.url!" target="_blank" rel="noopener noreferrer" class="font-weight-bold">{{ b.bill }}</a>
                            <span v-else class="font-weight-bold">{{ b.bill }}</span>
                            <span class="text-body-2"> {{ b.title }}</span>
                        </div>
                        <small class="d-block text-muted">{{ b.status ?? 'No roll call vote yet' }}</small>
                        <div v-for="v in b.votes" :key="`${v.vote.chamber}${v.vote.number}`" class="mt-1 text-body-2">
                            <span class="text-muted">{{ voteLabel(v.vote) }}, {{ fullDate(v.vote.date) }}: {{ v.vote.result ?? '—' }}, {{ v.yes }} yes, {{ v.no }} no.</span>
                            <template v-if="v.members.length">
                                Members on this page:
                                <template v-for="(m, n) in v.members" :key="m.bioguide">
                                    <router-link :to="memberPath(m.bioguide)">{{ m.name }}</router-link> {{ m.cast }}{{ n < v.members.length - 1 ? ', ' : '' }}
                                </template>
                            </template>
                        </div>
                    </div>
                </section>

                <section class="panel" aria-labelledby="latest">
                    <div class="panel-head">
                        <h2 id="latest">Latest votes</h2>
                        <span class="dim">Both chambers</span>
                    </div>
                    <div v-for="v in page.latestVotes" :key="`${v.vote.chamber}${v.vote.congress}${v.vote.session}${v.vote.number}`" class="ln">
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
                            <a v-if="voteLink(v.vote.url)" :href="v.vote.url!" target="_blank" rel="noopener noreferrer">{{ v.vote.chamber === 'senate' ? 'Senate' : 'House' }}, {{ shortDate(v.vote.date) }}</a>
                            <template v-else>{{ v.vote.chamber === 'senate' ? 'Senate' : 'House' }}, {{ shortDate(v.vote.date) }}</template>
                        </span>
                    </div>
                    <p v-if="!page.latestVotes.length" class="dim">Votes come in through the day. The first are on their way.</p>
                </section>
            </div>
        </template>
    </MoneyPage>
</template>

<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { shortDate } from '@/composables/budgetFormat'
import { billLink, fullDate, memberPath, tradeType, voteLabel, voteLink } from '@/services/congressTrades.service'
import { stockPath } from '@/services/investments.service'
import { useCongressTradesStore } from '@/store/congressTrades'

const store = useCongressTradesStore()
const page = computed(() => store.page)

const when = (iso: string | null) => iso ? new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : 'not yet'
const asOfLine = computed(() => {
  const a = page.value?.asOf
  if (!a) return ''
  return `Trades as of ${when(a.trades)} · votes as of ${when(a.houseVotes ?? a.senateVotes)} · committees as of ${when(a.committees)} · lobbying as of ${when(a.lobbying)}`
})

const setChamber = (v: string) => store.setFilter({ chamber: v === 'house' || v === 'senate' ? v : null })
const setType = (v: string) => store.setFilter({ type: v === 'purchase' || v === 'sale' ? v : null })

onMounted(() => store.load())
</script>

<style scoped>
.bill + .bill {
    padding-top: 12px;
    border-top: 1px solid rgb(var(--v-theme-border));
}
</style>
