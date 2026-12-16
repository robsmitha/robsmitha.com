<!-- What waits for the person (docs/congress-trades-plan.md, "Review"): names in the trades no single member fits,
     and lobbying clients a company could be. Shown only when something waits. Each choice is its own button, and
     only the one tapped spins. -->
<template>
    <section v-if="hasWaiting || decided.length" class="panel" aria-labelledby="review">
        <div class="panel-head">
            <h2 id="review">Needs your choice</h2>
            <span class="dim">Links use only what you choose here</span>
        </div>
        <v-alert v-if="store.saveError" type="warning" variant="tonal" density="compact" role="alert">{{ store.saveError }}</v-alert>

        <div v-for="m in review.members" :key="m.slug" class="ln">
            <div>
                <span class="text-high-emphasis">{{ m.name }}</span>
                <small>{{ seat(m) }} · {{ m.trades }} {{ m.trades === 1 ? 'trade' : 'trades' }} · Which member is this?</small>
                <div class="d-flex flex-wrap ga-2 mt-2">
                    <v-btn v-for="c in m.candidates" :key="c.bioguide!" size="small" variant="outlined" class="text-none"
                        :loading="store.saving === `member:${m.slug}:${c.bioguide}`" :disabled="!!store.saving && store.saving !== `member:${m.slug}:${c.bioguide}`"
                        @click="store.chooseMember(m.slug, c.bioguide)">
                        {{ c.name }} ({{ seat(c) }}{{ c.party ? `, ${c.party}` : '' }})
                    </v-btn>
                    <v-btn size="small" variant="text" class="text-none" :loading="store.saving === `member:${m.slug}:none`"
                        :disabled="!!store.saving && store.saving !== `member:${m.slug}:none`" @click="store.chooseMember(m.slug, null)">
                        Not a member of Congress
                    </v-btn>
                </div>
            </div>
        </div>

        <div v-for="c in waitingClients" :key="`${c.ticker}:${c.clientName}`" class="ln">
            <div>
                <span class="text-high-emphasis">Is “{{ c.clientName }}” {{ c.company }} ({{ c.ticker }})?</span>
                <small>The lobbying client’s name in {{ c.records }} {{ c.records === 1 ? 'record' : 'records' }} at LDA.gov, one per lobbying firm</small>
            </div>
            <div class="d-flex ga-2">
                <v-btn size="small" color="primary" variant="flat" class="text-none" :loading="busy(c, true)" :disabled="other(c, true)"
                    @click="store.decideClient(c.ticker, c.clientName, true)">Yes</v-btn>
                <v-btn size="small" variant="outlined" class="text-none" :loading="busy(c, false)" :disabled="other(c, false)"
                    @click="store.decideClient(c.ticker, c.clientName, false)">No</v-btn>
            </div>
        </div>

        <details v-if="decided.length">
            <summary class="text-body-2">Companies you’ve decided ({{ decided.length }})</summary>
            <div v-for="c in decided" :key="`${c.ticker}:${c.clientName}`" class="ln">
                <div>
                    <span>{{ c.ticker }}: “{{ c.clientName }}”</span>
                    <small>{{ c.status === 'approved' ? 'Is the company: its reports are read' : 'Isn’t the company: never read' }}</small>
                </div>
                <v-btn variant="text" :ripple="false" class="link" :loading="busy(c, c.status !== 'approved')" :disabled="other(c, c.status !== 'approved')"
                    @click="store.decideClient(c.ticker, c.clientName, c.status !== 'approved')">
                    {{ c.status === 'approved' ? 'It isn’t' : 'It is' }}
                </v-btn>
            </div>
        </details>

        <details v-if="review.billChecks.length">
            <summary class="text-body-2">Bill numbers whose titles don’t fit ({{ review.billChecks.length }})</summary>
            <p class="dim my-2">Never linked: the number written in the report doesn’t match the bill’s own title.</p>
            <div v-for="(b, i) in review.billChecks" :key="i" class="ln">
                <div>
                    <span>{{ b.client }}, {{ b.period }}: {{ b.billWritten }}</span>
                    <small>Written beside it: {{ b.titleWritten ?? 'no title' }}</small>
                    <small>The bill’s title: {{ b.actualTitle ?? 'not found at Congress.gov' }}</small>
                </div>
            </div>
        </details>
    </section>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { type CongressReview, seat } from '@/services/congressTrades.service'
import { useCongressTradesStore } from '@/store/congressTrades'

const props = defineProps<{ review: CongressReview }>()
const store = useCongressTradesStore()

type Client = CongressReview['clients'][number]
const waitingClients = computed(() => props.review.clients.filter(c => c.status === 'suggested'))
const decided = computed(() => props.review.clients.filter(c => c.status !== 'suggested'))
const hasWaiting = computed(() => props.review.members.length > 0 || waitingClients.value.length > 0 || props.review.billChecks.length > 0)

const key = (c: Client, approve: boolean) => `client:${c.ticker}:${c.clientName}:${approve}`
const busy = (c: Client, approve: boolean) => store.saving === key(c, approve)
const other = (c: Client, approve: boolean) => !!store.saving && store.saving !== key(c, approve)
</script>
