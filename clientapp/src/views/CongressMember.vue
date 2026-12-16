<!-- One member of Congress (docs/congress-trades-plan.md, "Pages"), at /markets/congress/members/:bioguideId: the last
     30 days on one line of dates, their trades and what each is tied to, their votes, and their committee seats as
     far back as they were recorded. Facts and dates only. Declared in router/index.ts, not under pages/. -->
<template>
    <MoneyPage :title="d?.name ?? 'Member of Congress'" :error="error" :loading="!d && !error && !notFound">
        <template #before>
            <v-btn icon="mdi-arrow-left" variant="text" size="small" to="/markets/congress" aria-label="Back to Congress trades" />
        </template>
        <template #sub>
            <template v-if="d">{{ termLine }}. </template>Data via <a href="https://www.bargo.ai" target="_blank" rel="noopener noreferrer">Bargo</a>.
        </template>
        <template v-if="d" #actions>
            <!-- Opens the drawer, which knows this member from the page it's on -->
            <v-btn v-if="assistant.available" variant="outlined" class="text-none" prepend-icon="mdi-star-four-points-outline" @click="assistant.toggle(true)">
                Ask about {{ d.name }}
            </v-btn>
        </template>

        <div v-if="notFound" class="panel">
            <p>There’s no member of Congress with that id in the record here.</p>
            <v-btn color="primary" variant="flat" class="text-none align-self-start" to="/markets/congress">Back to Congress trades</v-btn>
        </div>

        <template v-if="d">
            <LdaCitation :retrieved-at="d.asOf.lobbying" class="mt-n4" />

            <section class="panel" aria-labelledby="timeline">
                <div class="panel-head">
                    <h2 id="timeline">Last 30 days</h2>
                    <span class="dim">Trades by trade date, and votes</span>
                </div>
                <ol v-if="d.timeline.length" class="plain timeline">
                    <li v-for="day in d.timeline" :key="day.date" class="day">
                        <span class="text-body-2 text-muted text-no-wrap date">{{ dayDate(day.date) }}</span>
                        <div class="d-flex flex-column ga-1">
                            <span v-for="t in day.trades" :key="`t${t.id}`" class="text-body-2">
                                <v-icon icon="mdi-swap-horizontal" size="14" class="text-primary mr-1" />
                                {{ tradeType(t.type) }} <router-link :to="stockPath(t.ticker)" class="sym-link font-weight-bold">{{ t.ticker }}</router-link> {{ t.amountRange }}
                            </span>
                            <span v-for="v in day.votes" :key="`v${v.chamber}${v.number}`" class="text-body-2">
                                <v-icon icon="mdi-vote-outline" size="14" class="text-muted mr-1" />
                                {{ v.cast ?? '—' }} on {{ v.question }}
                            </span>
                        </div>
                    </li>
                </ol>
                <p v-else class="dim">No trades or recorded votes in the last 30 days.</p>
            </section>

            <section class="panel" aria-labelledby="trades">
                <div class="panel-head">
                    <h2 id="trades">Trades</h2>
                    <span class="dim">{{ d.trades.length }} disclosed</span>
                </div>
                <ul v-if="d.trades.length" class="plain d-flex flex-column ga-3">
                    <li v-for="t in d.trades" :key="t.id" class="trade">
                        <div class="d-flex flex-wrap align-baseline ga-2">
                            <router-link :to="stockPath(t.ticker)" class="sym-link font-weight-bold">{{ t.ticker }}</router-link>
                            <span class="text-body-2 text-muted">{{ t.asset }}</span>
                            <span v-if="t.held" class="tag">You hold it</span>
                            <span v-else-if="t.watching" class="tag">Watching</span>
                        </div>
                        <div class="text-body-2">
                            <span class="text-high-emphasis">{{ tradeType(t.type) }}</span> {{ t.amountRange }}
                            · traded {{ fullDate(t.transactionDate) }} · disclosed {{ fullDate(t.disclosureDate) }}, {{ t.daysToDisclose }} {{ t.daysToDisclose === 1 ? 'day' : 'days' }} later
                        </div>
                        <CongressRelated :related="t.related" class="mt-1" />
                    </li>
                </ul>
                <p v-else class="dim">No trades in the record here.</p>
                <p class="dim">Amounts are the ranges members report. A trade can be a spouse’s, a child’s or made by a broker.</p>
            </section>

            <div class="cols">
                <section class="panel" aria-labelledby="votes">
                    <div class="panel-head">
                        <h2 id="votes">Votes</h2>
                        <span class="dim">On bills tied to their trades, and the newest</span>
                    </div>
                    <div v-for="v in d.votes" :key="`${v.chamber}${v.congress}${v.session}${v.number}`" class="ln">
                        <div>
                            <span class="text-high-emphasis">{{ v.cast ?? '—' }}</span>
                            <small>{{ v.question }} · {{ v.result ?? '—' }}</small>
                        </div>
                        <span class="text-body-2 text-muted text-no-wrap">
                            <a v-if="voteLink(v.url)" :href="v.url!" target="_blank" rel="noopener noreferrer">{{ fullDate(v.date) }}</a>
                            <template v-else>{{ fullDate(v.date) }}</template>
                        </span>
                    </div>
                    <p v-if="!d.votes.length" class="dim">No recorded votes loaded for this member yet.</p>
                </section>

                <section class="panel" aria-labelledby="committees">
                    <div class="panel-head">
                        <h2 id="committees">Committees</h2>
                        <span class="dim">{{ d.committees.length ? `Recorded since ${fullDate(firstSeen)}` : '' }}</span>
                    </div>
                    <div v-for="c in d.committees" :key="`${c.thomasId}${c.since}`" class="ln">
                        <div>
                            <span :class="c.until ? 'text-muted' : 'text-high-emphasis'">{{ c.parent ? `${c.parent}: ${c.name}` : c.name }}</span>
                            <small>{{ c.title ? `${c.title} · ` : '' }}{{ c.until ? `Seen ${fullDate(c.since)} to ${fullDate(c.until)}` : `Since ${fullDate(c.since)} or earlier` }}</small>
                        </div>
                    </div>
                    <p v-if="!d.committees.length" class="dim">No committee seats recorded for this member.</p>
                    <p class="dim">Seats are recorded from the day they were first read, so an earlier start isn’t shown.</p>
                </section>
            </div>
        </template>
    </MoneyPage>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { dayDate } from '@/composables/budgetFormat'
import service, { type CongressMember, fullDate, seat, tradeType, voteLink } from '@/services/congressTrades.service'
import { stockPath } from '@/services/investments.service'
import { useAssistantStore } from '@/store/assistant'

const props = defineProps<{ bioguideId: string }>()

const assistant = useAssistantStore()
const d = ref<CongressMember | null>(null)
const error = ref<string | null>(null)
const notFound = ref(false)

const termLine = computed(() => {
  const term = d.value?.terms[0]
  if (!term) return d.value?.current ? 'Serving' : 'Former member'
  return `${seat(term)}${term.party ? `, ${term.party}` : ''}${d.value?.current ? '' : ', former member'}`
})

const firstSeen = computed(() => d.value?.committees.map(c => c.since).sort()[0] ?? '')

async function load () {
  d.value = null
  error.value = null
  notFound.value = false
  const response = await service.getMember(props.bioguideId)
  if (response.statusCode === 404 || response.statusCode === 400) {
    notFound.value = true
    return
  }
  if (!response.success || typeof response.data?.bioguide !== 'string') {
    error.value = 'This member couldn’t be loaded. Try again in a moment.'
    return
  }
  d.value = response.data
}

watch(() => props.bioguideId, load, { immediate: true })
</script>

<style scoped>
.day {
    display: grid;
    grid-template-columns: 110px 1fr;
    gap: 12px;
    padding: 8px 0;
}

.day + .day {
    border-top: 1px solid rgb(var(--v-theme-border));
}

@media (max-width: 600px) {
    .day {
        grid-template-columns: 1fr;
        gap: 2px;
    }
}
</style>
