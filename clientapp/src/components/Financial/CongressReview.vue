<!-- What waits for the person (docs/congress-trades-plan.md, "Review" and "The page, easier to read"): names in the
     trades no single member fits, lobbying clients a company could be, bill numbers that are never linked, and every
     choice already made. A tab for each with its count, a few at a time, each row saying in words what's on the
     filing, why it's asking and what to choose. Each choice is its own button, and only the one tapped spins. -->
<template>
    <section v-if="visible" id="review" class="panel" aria-labelledby="review-title">
        <template v-if="collapsed">
            <div class="d-flex flex-wrap align-center justify-space-between ga-3">
                <div class="d-flex flex-wrap align-baseline ga-3">
                    <h2 id="review-title">Needs your choice</h2>
                    <span class="text-body-2 text-muted">
                        <template v-if="waiting">{{ plural(waiting, 'choice waits', 'choices wait') }}. Until you choose, the trades they touch show “Not checked”.</template>
                        <template v-else>Nothing waits for a choice. What you’ve decided can be seen or changed.</template>
                    </span>
                </div>
                <v-btn variant="outlined" class="text-none" @click="show">{{ waiting ? 'Show the choices' : 'See your choices' }}</v-btn>
            </div>
        </template>

        <template v-else>
            <div class="panel-head">
                <h2 id="review-title">Needs your choice</h2>
                <div class="d-flex flex-wrap align-center ga-3">
                    <span class="text-body-2 text-muted">{{ decided.length }} of {{ decided.length + waiting }} decided</span>
                    <v-progress-linear :model-value="progress" color="success" bg-color="border" bg-opacity="1" height="6" class="progress"
                        :aria-label="`${decided.length} of ${decided.length + waiting} decided`" />
                    <v-btn variant="text" :ripple="false" class="link" @click="hide">Hide for now</v-btn>
                </div>
            </div>
            <p class="intro">
                Most names and companies are matched by themselves. These are the ones that aren’t guessed. Until you
                choose, the trades they touch show <strong>Not checked</strong> instead of links. A choice never changes a
                trade: it only decides which records are read.
            </p>

            <v-alert v-if="store.saveError" type="warning" variant="tonal" density="compact" role="alert">{{ store.saveError }}</v-alert>
            <div v-if="store.lastChoice" class="say say--good d-flex flex-wrap align-baseline ga-3" role="status">
                <span>✓ {{ store.lastChoice.text }}</span>
                <v-btn variant="text" :ripple="false" class="link" :loading="undoing" :disabled="!!store.saving && !undoing"
                    @click="store.lastChoice.undo()">Undo</v-btn>
            </div>

            <v-tabs v-model="tab" color="primary" show-arrows height="56" aria-label="Kinds of choice">
                <v-tab v-for="t in tabs" :key="t.key" :value="t.key" class="text-none">
                    <span class="count">{{ t.count }}</span>{{ t.label }}
                </v-tab>
            </v-tabs>
            <p class="dim">{{ tabs.find(t => t.key === tab)?.desc }}</p>

            <!-- Who filed: one name a row, read across -->
            <div v-if="tab === 'who'">
                <p v-if="!review.members.length" class="dim">No names wait. Every name in the trades is matched, or you’ve said who it is.</p>
                <div v-for="m in shown(review.members)" :key="m.slug" class="who-row">
                    <div class="d-flex flex-column ga-1">
                        <span class="overline">On the filing</span>
                        <span class="text-subtitle-1 font-weight-bold">“{{ m.name }}”</span>
                        <span class="text-body-2">{{ seat(m) }} · {{ plural(m.trades, 'trade', 'trades') }}</span>
                        <span v-if="m.firstTraded" class="text-body-2 text-muted">{{ tradedSpan(m.firstTraded, m.lastTraded) }}</span>
                    </div>
                    <div class="d-flex flex-column ga-1">
                        <span class="overline">Why it’s asking</span>
                        <span class="text-body-2">{{ why(m.candidates.length) }}</span>
                    </div>
                    <div class="d-flex flex-column ga-2">
                        <span class="overline">Which member is this?</span>
                        <v-btn v-for="c in m.candidates" :key="c.bioguide!" variant="outlined" block height="auto" class="text-none cand"
                            :loading="store.saving === `member:${m.slug}:${c.bioguide}`" :disabled="!!store.saving && store.saving !== `member:${m.slug}:${c.bioguide}`"
                            @click="store.chooseMember(m.slug, c.bioguide, `“${m.name}” is ${c.name}.`)">
                            <span class="d-flex flex-column align-start ga-1 py-2">
                                <span class="font-weight-bold">{{ c.name }}</span>
                                <span class="text-body-2 text-muted">{{ candidateLine(c) }}</span>
                            </span>
                        </v-btn>
                        <v-btn variant="text" :ripple="false" class="link align-self-start" :loading="store.saving === `member:${m.slug}:none`"
                            :disabled="!!store.saving && store.saving !== `member:${m.slug}:none`"
                            @click="store.chooseMember(m.slug, null, `“${m.name}” isn’t a member of Congress.`)">
                            Not a member of Congress
                        </v-btn>
                    </div>
                </div>
            </div>

            <!-- Lobbying names: by company, the person's stocks and the most traded first -->
            <div v-else-if="tab === 'names'" class="d-flex flex-column ga-3">
                <p class="say">
                    To tie a trade to lobbying, the page looks up the company’s name in lobbying records. That also turns up
                    look-alikes: a trade group, a charity, a firm with a similar name. Answer for each name. Only the ones you say
                    yes to are used, so a member’s trade is never tied to someone else’s lobbying.
                </p>
                <div v-if="exact.length" class="bulk">
                    <span class="grow">{{ plural(exact.length, 'name is', 'names are') }} exactly a company’s own name, the usual case.</span>
                    <v-btn v-if="!asking" variant="outlined" class="text-none" :disabled="!!store.saving" @click="asking = true">
                        Say yes to {{ exact.length === 1 ? 'it' : `all ${exact.length}` }}…
                    </v-btn>
                    <span v-else class="d-flex flex-wrap align-center ga-3">
                        <span class="text-body-2 text-muted">You can change any of them under Decided.</span>
                        <v-btn color="primary" variant="flat" class="text-none" :loading="store.saving === 'clients:bulk'"
                            :disabled="!!store.saving && store.saving !== 'clients:bulk'" @click="markExact">Yes to {{ exact.length === 1 ? 'it' : `all ${exact.length}` }}</v-btn>
                        <v-btn variant="text" :ripple="false" class="link" :disabled="store.saving === 'clients:bulk'" @click="asking = false">Cancel</v-btn>
                    </span>
                </div>
                <p v-if="!companies.length" class="dim">No lobbying names wait.</p>
                <div v-for="co in shown(companies)" :key="co.ticker" class="company">
                    <div class="d-flex flex-wrap align-baseline ga-2">
                        <span class="text-subtitle-1 font-weight-bold">{{ co.company }}</span>
                        <span class="font-weight-bold text-muted">{{ co.ticker }}</span>
                        <span v-if="co.held || co.watching" class="tag">{{ co.held ? 'You hold it' : 'You watch it' }}</span>
                        <span class="ml-auto text-body-2 text-muted">Decides links for {{ plural(co.trades, 'trade', 'trades') }}</span>
                    </div>
                    <div v-for="c in co.names" :key="c.clientName" class="name">
                        <!-- The question, then buttons that say what each answer does -->
                        <div class="grow d-flex flex-column">
                            <span class="font-weight-bold">Is “{{ c.clientName }}” {{ co.company }}?</span>
                            <span class="text-body-2 text-muted">
                                {{ c.exact ? 'Exactly the company’s name' : 'Not exactly the company’s name' }} ·
                                listed by {{ plural(c.records, 'lobbying firm', 'lobbying firms') }}
                            </span>
                        </div>
                        <div class="d-flex flex-wrap ga-2">
                            <v-btn color="primary" variant="flat" class="text-none" :loading="busy(c, true)" :disabled="other(c, true)"
                                @click="store.decideClient(c.ticker, c.clientName, true, `Yes: “${c.clientName}” is ${c.company}, so its lobbying is used.`)">
                                Yes, use its lobbying
                            </v-btn>
                            <v-btn variant="outlined" class="text-none" :loading="busy(c, false)" :disabled="other(c, false)"
                                @click="store.decideClient(c.ticker, c.clientName, false, `No: “${c.clientName}” isn’t ${c.company}, so its lobbying is ignored.`)">
                                No, ignore it
                            </v-btn>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Bill numbers: nothing to choose -->
            <div v-else-if="tab === 'bills'" class="d-flex flex-column ga-3">
                <p class="text-body-2">
                    <strong>Nothing to do here.</strong> These lobbying reports give a bill number whose own title doesn’t fit the
                    words written beside it, so they’re never linked. They’re listed so you know why a link you might expect is missing.
                </p>
                <p v-if="!review.billChecks.length" class="dim">None.</p>
                <v-table v-else density="compact" class="bills">
                    <thead>
                        <tr>
                            <th scope="col">Lobbying client</th>
                            <th scope="col">Quarter</th>
                            <th scope="col">Number written</th>
                            <th scope="col">Words beside it</th>
                            <th scope="col">That bill’s own title</th>
                        </tr>
                    </thead>
                    <tbody>
                        <tr v-for="(b, i) in shown(review.billChecks)" :key="i">
                            <th scope="row">{{ b.client }}</th>
                            <td>{{ b.period }}</td>
                            <td class="font-weight-bold">{{ b.billWritten }}</td>
                            <td :class="{ none: !b.titleWritten }">{{ b.titleWritten ?? 'No title written' }}</td>
                            <td :class="{ none: !b.actualTitle }">{{ b.actualTitle ?? 'Not found at Congress.gov' }}</td>
                        </tr>
                    </tbody>
                </v-table>
            </div>

            <!-- Decided: every choice, newest first -->
            <div v-else>
                <p v-if="!decided.length" class="dim">You haven’t made a choice yet.</p>
                <div v-for="d in shown(decided)" :key="d.key" class="ln">
                    <div>
                        <span><strong>{{ d.head }}</strong> “{{ d.name }}”</span>
                        <small>{{ d.status }}</small>
                    </div>
                    <v-btn variant="text" :ripple="false" class="link" :loading="store.saving === d.saving"
                        :disabled="!!store.saving && store.saving !== d.saving" @click="d.run()">{{ d.action }}</v-btn>
                </div>
            </div>

            <div v-if="current.length" class="pager">
                <span class="text-body-2 text-muted">{{ rangeText }}</span>
                <v-pagination v-if="pageCount > 1" v-model="page" :length="pageCount" :total-visible="5" density="comfortable" aria-label="Pages of choices" />
            </div>
        </template>
    </section>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { shortDate } from '@/composables/budgetFormat'
import { type CongressReview, type ReviewCandidate, type ReviewClient, seat } from '@/services/congressTrades.service'
import { type ReviewTab, useCongressTradesStore } from '@/store/congressTrades'

const props = defineProps<{ review: CongressReview }>()
const store = useCongressTradesStore()

const plural = (n: number, one: string, many: string) => `${n.toLocaleString('en-US')} ${n === 1 ? one : many}`

const waitingClients = computed(() => props.review.clients.filter(c => c.status === 'suggested'))
const waiting = computed(() => props.review.members.length + waitingClients.value.length)

type Company = { ticker: string, company: string, held: boolean, watching: boolean, trades: number, names: ReviewClient[] }

/** Waiting names by company, in the server's order: the person's stocks first, then the most traded */
const companies = computed(() => {
  const byTicker = new Map<string, Company>()
  for (const c of waitingClients.value) {
    let co = byTicker.get(c.ticker)
    if (!co) {
      co = { ticker: c.ticker, company: c.company, held: c.held, watching: c.watching, trades: c.trades, names: [] }
      byTicker.set(c.ticker, co)
    }
    co.names.push(c)
  }
  return [...byTicker.values()]
})

/** Names that are exactly their company's own: what "Say yes to all" sends, at most 100 at once */
const exact = computed(() => waitingClients.value.filter(c => c.exact).slice(0, 100))

type Decided = { key: string, at: string, head: string, name: string, status: string, action: string, saving: string, run: () => Promise<boolean> }

const decided = computed<Decided[]>(() => [
  ...props.review.decidedMembers.map(m => ({
    key: `m:${m.slug}`,
    at: m.decidedAt,
    head: 'Who filed',
    name: m.name,
    status: m.chosen ? `Is ${m.chosen.name} (${seat(m.chosen)}${m.chosen.party ? `, ${m.chosen.party}` : ''})` : 'Not a member of Congress: the trades stay listed, with no member page',
    action: 'Choose again',
    saving: `member:${m.slug}:reopen`,
    run: () => store.reopenMember(m.slug),
  })),
  ...props.review.clients.filter(c => c.status !== 'suggested').map(c => {
    const yes = c.status === 'approved'
    return {
      key: `c:${c.ticker}:${c.clientName}`,
      at: c.decidedAt ?? '',
      head: c.ticker,
      name: c.clientName,
      status: yes ? `Yes, it’s ${c.company}: its lobbying is used` : `No, it isn’t ${c.company}: its lobbying is ignored`,
      action: yes ? 'Change to no' : 'Change to yes',
      saving: `client:${c.ticker}:${c.clientName}:${!yes}`,
      run: () => store.decideClient(c.ticker, c.clientName, !yes),
    }
  }),
].sort((a, b) => b.at.localeCompare(a.at)))

const visible = computed(() => waiting.value > 0 || decided.value.length > 0 || props.review.billChecks.length > 0)

// Collapsed when the person hid it, or when nothing waits until they ask to see their choices
const opened = ref(false)
const collapsed = computed(() => store.reviewHidden || (waiting.value === 0 && !opened.value))
const show = () => {
  opened.value = true
  store.hideReview(false)
}
const hide = () => {
  opened.value = false
  store.hideReview(true)
}

const progress = computed(() => {
  const total = decided.value.length + waiting.value
  return total ? decided.value.length / total * 100 : 100
})

const tabs = computed(() => [
  { key: 'who' as const, count: props.review.members.length, label: 'Who filed', desc: 'Names on filings that fit more than one member, or none.', size: 5, what: ['name', 'names'] },
  { key: 'names' as const, count: waitingClients.value.length, label: 'Lobbying names', desc: 'Names found in lobbying records: is each one the company?', size: 5, what: ['company', 'companies'] },
  { key: 'bills' as const, count: props.review.billChecks.length, label: 'Bill numbers', desc: 'Never linked: for your information only.', size: 10, what: ['bill number', 'bill numbers'] },
  { key: 'decided' as const, count: decided.value.length, label: 'Decided', desc: 'Every choice you’ve made, newest first. A change takes effect on the next hourly run.', size: 10, what: ['choice', 'choices'] },
])

const firstWaiting = (): ReviewTab => props.review.members.length ? 'who' : waitingClients.value.length ? 'names' : 'decided'
const tab = ref<ReviewTab>(firstWaiting())
const page = ref(1)
watch(tab, () => {
  page.value = 1
  asking.value = false
})

// "Choose it in Needs your choice" on a trade opens the right tab
watch(() => store.reviewTab, requested => {
  if (!requested) return
  tab.value = requested
  store.reviewTab = null
})

const current = computed<unknown[]>(() => tab.value === 'who' ? props.review.members
  : tab.value === 'names' ? companies.value
    : tab.value === 'bills' ? props.review.billChecks
      : decided.value)
const size = computed(() => tabs.value.find(t => t.key === tab.value)!.size)
const pageCount = computed(() => Math.max(1, Math.ceil(current.value.length / size.value)))
// A choice takes its row away: stay on the last page there is
watch(pageCount, count => {
  if (page.value > count) page.value = count
})
const shown = <T, >(items: T[]) => items.slice((page.value - 1) * size.value, page.value * size.value)

const rangeText = computed(() => {
  const t = tabs.value.find(t => t.key === tab.value)!
  const first = (page.value - 1) * size.value + 1
  const last = Math.min(current.value.length, page.value * size.value)
  return `${first}–${last} of ${plural(current.value.length, t.what[0], t.what[1])}`
})

const asking = ref(false)
const markExact = async () => {
  const choices = exact.value.map(c => ({ ticker: c.ticker, clientName: c.clientName, approve: true }))
  if (await store.decideClients(choices, `Yes to ${plural(choices.length, 'name', 'names')}: their lobbying is used.`)) asking.value = false
}

const undoing = computed(() => !!store.saving?.endsWith(':undo'))

const why = (candidates: number) => candidates === 0
  ? 'No member with this name sat in that seat on those dates.'
  : candidates === 1
    ? 'One member could be meant, but the name or the seat on the filing doesn’t fit them exactly.'
    : `The name fits ${candidates} members who served on those dates.`

const candidateLine = (c: ReviewCandidate) => {
  const years = c.firstYear == null ? '' : c.lastYear == null ? `since ${c.firstYear}` : `${c.firstYear}–${c.lastYear}`
  return [c.party, seat(c), years].filter(Boolean).join(' · ')
}

const tradedSpan = (first: string, last: string | null) =>
  !last || last === first ? `Traded ${shortDate(first)}, ${first.slice(0, 4)}` : `Traded ${shortDate(first)} – ${shortDate(last)}, ${last.slice(0, 4)}`

const key = (c: ReviewClient, approve: boolean) => `client:${c.ticker}:${c.clientName}:${approve}`
const busy = (c: ReviewClient, approve: boolean) => store.saving === key(c, approve)
const other = (c: ReviewClient, approve: boolean) => !!store.saving && store.saving !== key(c, approve)
</script>

<style scoped>
.intro {
    max-width: 78ch;
    line-height: 1.55;
}

.progress {
    width: 140px;
    flex: none;
}

.count {
    margin-right: 8px;
    font-family: var(--font-display);
    font-size: 1.25rem;
    font-weight: 700;
}

.overline {
    font-size: 0.8125rem;
    font-weight: 600;
    letter-spacing: 0.04em;
    text-transform: uppercase;
    color: rgb(var(--v-theme-subtle));
}

.who-row {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
    gap: 16px 28px;
    padding: 18px 0;
    border-top: 1px solid rgb(var(--v-theme-border));
}

/* A candidate is two lines that wrap in a narrow column, read from the left */
.cand :deep(.v-btn__content) {
    justify-content: flex-start;
    width: 100%;
    text-align: left;
    white-space: normal;
}

.bulk {
    display: flex;
    flex-wrap: wrap;
    gap: 10px 16px;
    align-items: center;
    padding: 12px 14px;
    border: 1px solid rgb(var(--v-theme-border));
}

.grow {
    flex: 1 1 300px;
    min-width: 0;
}

.company {
    display: flex;
    flex-direction: column;
    gap: 10px;
    padding: 16px 18px;
    border: 1px solid rgb(var(--v-theme-border));
}

.name {
    display: flex;
    flex-wrap: wrap;
    gap: 10px 18px;
    align-items: center;
    padding: 10px 14px;
    background: rgb(var(--v-theme-surface-raised));
}

.bills th,
.bills td {
    text-align: left;
    vertical-align: top;
}

.bills .none {
    font-style: italic;
    color: rgb(var(--v-theme-subtle));
}

.pager {
    display: flex;
    flex-wrap: wrap;
    gap: 10px 16px;
    align-items: center;
    justify-content: space-between;
    padding-top: 12px;
    border-top: 1px solid rgb(var(--v-theme-border));
}
</style>
