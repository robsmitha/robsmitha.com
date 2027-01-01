<!-- One market briefing (docs/market-briefings-review.md), at /markets/briefings/:id: every item as it was sent, with
     the prices then and now, and any correction made since. Every word is the server's; nothing from a filing or a
     news site is ever HTML here. The email's "#item-n" links land on their item. Declared in router/index.ts.
     Phase 2: each item can be marked Useful or Not useful, and asked about in the drawer, which gets only the
     briefing's id and the item's number. Phase 3: the assistant's summary and short text, as the email had them, shown
     as text above code's facts, which they were checked against. Phase 4: an alert's page, with why it came (or why it
     was held back) and the person's other alerts that day. Phase 5: a topic's update, with each item's source and any
     words quoted from a filing or web page (as text, in quotes), the story so far and open threads; and a digest's
     "Your topics". The drawer can't read a topic's items yet, so a topic's page doesn't offer to ask about them; nor a
     scanner briefing's (docs/scanner-email-plan.md), which ScanBriefing shows as the email had it. -->
<template>
    <MoneyPage :title="title" :error="error" :loading="!b && !error && !notFound">
        <template #before>
            <v-btn icon="mdi-arrow-left" variant="text" size="small" to="/markets/briefings" aria-label="Back to Briefings" />
        </template>
        <template v-if="b" #sub>{{ subLine }}</template>

        <div v-if="notFound" class="panel">
            <p>This briefing isn’t here. Briefings are kept 400 days.</p>
            <v-btn color="primary" variant="flat" class="text-none align-self-start" to="/markets/briefings">Back to Briefings</v-btn>
        </div>

        <template v-if="b">
            <div class="d-flex flex-column ga-1 mt-n4">
                <p v-if="c!.congressCredit" class="dim">
                    This briefing includes Congress trade data. Data via <a href="https://www.bargo.ai" target="_blank" rel="noopener noreferrer">Bargo</a>.
                </p>
                <p v-if="b.now" class="dim">
                    What was sent stays as sent. Prices marked Now are from {{ b.now.at ? `${newYorkDay(b.now.at)}, ${newYorkTime(b.now.at)} ET` : 'when you opened this page' }}.
                </p>
                <p v-if="c!.heldLine" class="text-body-2">{{ c!.heldLine }}</p>
                <p v-for="(n, i) in c!.notes" :key="i" class="text-body-2">{{ n }}</p>
            </div>

            <div v-if="assistant.available && !run && !c!.scan" class="d-flex flex-wrap align-center ga-2">
                <v-btn variant="tonal" color="primary" size="small" class="text-none" prepend-icon="mdi-star-four-points-outline" @click="askAboutBriefing">
                    Ask about this briefing
                </v-btn>
                <template v-if="b.starters.length">
                    <span class="dim">Try:</span>
                    <v-btn
                        v-for="q in b.starters" :key="q" variant="text" :ripple="false" class="link text-none"
                        :disabled="assistant.sending || assistant.outOfQuestions" @click="assistant.askNow(q, wholeBriefing)"
                    >{{ q }}</v-btn>
                </template>
            </div>

            <p v-if="c!.nothingNewLine" class="say">{{ c!.nothingNewLine }}</p>
            <p v-if="c!.summary" class="say">{{ c!.summary }}</p>

            <template v-if="c!.scan">
                <ScanBriefing :scan="c!.scan">
                    <template #marks>
                        <UsefulButtons label="Were these useful?" :value="marks[SIGNALS_ITEM]" :saving="savingMark(SIGNALS_ITEM)" :busy="!!marking" @mark="mark(SIGNALS_ITEM, $event)" />
                    </template>
                </ScanBriefing>
                <p v-if="markError?.item === SIGNALS_ITEM" class="text-body-2 text-error" role="alert">{{ markError.text }}</p>
                <v-btn variant="outlined" class="text-none align-self-start" to="/markets/scanners">Open your scanners</v-btn>
            </template>

            <!-- A topic's update: code found each item, and checked the assistant's words and quotes against it -->
            <template v-if="run">
                <div class="d-flex flex-column ga-1">
                    <p v-if="run.why" class="text-body-2">{{ run.why }}</p>
                    <p v-if="run.lookedAt" class="dim">{{ run.lookedAt }}</p>
                    <p v-if="run.pauseLine" class="text-body-2">{{ run.pauseLine }}</p>
                </div>
                <p v-if="!run.items.length" class="say">Nothing new in this topic{{ run.preview ? ' right now' : '' }}.</p>

                <section v-for="item in run.items" :id="`item-${item.number}`" :key="item.number" class="panel item" :aria-labelledby="`item-${item.number}-head`">
                    <div class="panel-head">
                        <h2 :id="`item-${item.number}-head`" class="d-flex align-center ga-3">
                            <span class="number num">{{ item.number }}</span>
                            <span class="tag">{{ TOPIC_MARKS[item.mark] ?? item.mark }}</span>
                            <router-link v-if="item.symbol" :to="stockPath(item.symbol)" class="sym-link">{{ item.symbol }}</router-link>
                        </h2>
                        <div v-if="!run.preview" class="d-flex align-center" role="group" :aria-label="`Was item ${item.number} useful?`">
                            <v-btn
                                v-for="choice in [true, false]" :key="String(choice)" size="small" variant="text" class="text-none"
                                :color="marks[item.number] === choice ? 'primary' : undefined"
                                :prepend-icon="marks[item.number] === choice ? (choice ? 'mdi-thumb-up' : 'mdi-thumb-down') : (choice ? 'mdi-thumb-up-outline' : 'mdi-thumb-down-outline')"
                                :aria-pressed="marks[item.number] === choice"
                                :loading="marking?.item === item.number && marking.useful === choice"
                                :disabled="!!marking && !(marking.item === item.number && marking.useful === choice)"
                                @click="mark(item.number, choice)"
                            >{{ choice ? 'Useful' : 'Not useful' }}</v-btn>
                        </div>
                    </div>
                    <p v-if="markError?.item === item.number" class="text-body-2 text-error" role="alert">{{ markError.text }}</p>
                    <p class="written">{{ item.text }}</p>
                    <!-- Words copied from the filing or page, checked word for word against it: untrusted text, never HTML -->
                    <blockquote v-if="item.quote" class="quote text-body-2">“{{ item.quote }}”</blockquote>
                    <div class="line">
                        <small>{{ item.source }}</small>
                    </div>
                    <a v-if="topicHref(item.url)" :href="topicHref(item.url)!" target="_blank" rel="noopener noreferrer nofollow" class="text-body-2 align-self-start">
                        {{ item.kind === 'filing' ? 'Read the filing' : 'Open the page' }} ↗
                    </a>
                </section>

                <section v-if="run.story" class="panel" aria-labelledby="story">
                    <div class="panel-head">
                        <h2 id="story">The story so far</h2>
                        <span v-if="run.storySince" class="dim">Since {{ dayLabel(run.storySince) }}</span>
                    </div>
                    <p>{{ run.story }}</p>
                </section>

                <section v-if="run.threads.length" class="panel" aria-labelledby="threads">
                    <div class="panel-head"><h2 id="threads">Open threads</h2></div>
                    <div v-for="(x, i) in run.threads" :key="i" class="ln">
                        <span>{{ x.text }}</span>
                        <span class="text-muted text-no-wrap">{{ dayLabel(x.date) }}</span>
                    </div>
                </section>
            </template>

            <template v-for="item in c!.items" :key="item.number">
                <p v-if="b.emailed && item.number === c!.emailCount + 1" class="dim only-here">On this page only: the email had the first {{ c!.emailCount }}.</p>
                <section :id="`item-${item.number}`" class="panel item" :aria-labelledby="`item-${item.number}-head`">
                    <div class="panel-head">
                        <div class="d-flex flex-wrap align-baseline head-left">
                            <h2 :id="`item-${item.number}-head`" class="d-flex align-baseline ga-3">
                                <span class="number num">{{ item.number }}</span>
                                <router-link v-if="item.topic === 'stock' && item.symbol" :to="stockPath(item.symbol)" class="sym-link">{{ item.heading }}</router-link>
                                <span v-else>{{ item.heading }}</span>
                            </h2>
                            <span v-if="item.relation" class="dim">{{ capital(item.relation) }}</span>
                        </div>
                        <!-- Saved as soon as it's tapped; tapping the one that's on takes the mark off -->
                        <div class="d-flex align-center" role="group" :aria-label="`Was item ${item.number} useful?`">
                            <v-btn
                                v-for="choice in [true, false]" :key="String(choice)" size="small" variant="text" class="text-none"
                                :color="marks[item.number] === choice ? 'primary' : undefined"
                                :prepend-icon="marks[item.number] === choice ? (choice ? 'mdi-thumb-up' : 'mdi-thumb-down') : (choice ? 'mdi-thumb-up-outline' : 'mdi-thumb-down-outline')"
                                :aria-pressed="marks[item.number] === choice"
                                :loading="marking?.item === item.number && marking.useful === choice"
                                :disabled="!!marking && !(marking.item === item.number && marking.useful === choice)"
                                @click="mark(item.number, choice)"
                            >{{ choice ? 'Useful' : 'Not useful' }}</v-btn>
                        </div>
                    </div>
                    <p v-if="markError?.item === item.number" class="text-body-2 text-error" role="alert">{{ markError.text }}</p>

                    <!-- The assistant's short version, as the email had it; code's facts it was checked against follow -->
                    <p v-if="item.written" class="written">{{ item.written }}</p>

                    <div v-for="line in item.lines" :key="line.key" class="line">
                        <p><span v-if="line.mark" class="tag mr-2">{{ line.mark }}</span>{{ line.text }}</p>
                        <small>{{ line.source }}</small>
                    </div>

                    <ul v-if="item.tickers.length" class="plain d-flex flex-wrap ga-3 text-body-2">
                        <li v-for="t in item.tickers" :key="t.ticker">
                            <router-link :to="stockPath(t.ticker)" class="sym-link font-weight-bold">{{ t.ticker }}</router-link>:
                            {{ t.trades }} {{ t.trades === 1 ? 'trade' : 'trades' }}
                        </li>
                    </ul>

                    <div v-if="item.then" class="scroll">
                        <table class="plain then">
                            <thead>
                                <tr><th></th><th>As sent</th><th>Now</th></tr>
                            </thead>
                            <tbody>
                                <tr>
                                    <td>Price</td>
                                    <td class="num">
                                        <template v-if="item.then.price != null">
                                            {{ money(item.then.price) }}<small v-if="item.then.priceDate">, {{ dayLabel(item.then.priceDate) }}</small>
                                            <small v-if="item.then.dayChangePercent != null" :class="moveClass(item.then.dayChangePercent)"> {{ signedPercent(item.then.dayChangePercent) }} that day</small>
                                        </template>
                                        <template v-else>—</template>
                                    </td>
                                    <td class="num">
                                        <template v-if="nowOf(item.symbol)">
                                            {{ money(nowOf(item.symbol)!.price) }}
                                            <small v-if="nowOf(item.symbol)!.dayChangePercent != null" :class="moveClass(nowOf(item.symbol)!.dayChangePercent)">
                                                {{ signedPercent(nowOf(item.symbol)!.dayChangePercent) }} today
                                            </small>
                                        </template>
                                        <template v-else>{{ b.now ? '—' : 'Not available now' }}</template>
                                    </td>
                                </tr>
                                <tr v-if="item.then.shares != null">
                                    <td>Your shares</td>
                                    <td class="num">{{ shares(item.then.shares) }}<template v-if="item.then.worth != null">, worth {{ money(item.then.worth) }}</template></td>
                                    <td class="num">{{ nowOf(item.symbol)?.worth != null ? `Worth ${money(nowOf(item.symbol)!.worth!)}` : '—' }}</td>
                                </tr>
                            </tbody>
                        </table>
                    </div>

                    <div v-if="item.headlines.length" class="d-flex flex-column ga-1">
                        <small class="text-muted">Published the same day. Matched by date only.</small>
                        <ul class="plain d-flex flex-column ga-1 text-body-2">
                            <li v-for="h in item.headlines" :key="h.url">
                                <a v-if="headlineHref(h.url)" :href="headlineHref(h.url)!" target="_blank" rel="noopener noreferrer nofollow">“{{ h.headline }}”</a>
                                <span v-else>“{{ h.headline }}”</span>
                                <span class="text-muted"> {{ h.site }} · {{ newYorkTime(h.at) }}</span>
                            </li>
                        </ul>
                    </div>

                    <div v-for="(fix, i) in correctionsOf(item.number)" :key="i" class="say">
                        <p class="text-body-2"><strong>Corrected {{ newYorkDay(fix.correctedAt) }}:</strong> {{ fix.now }}</p>
                        <p class="text-body-2 text-muted">It said: {{ fix.was }}</p>
                    </div>

                    <div v-if="item.links.length" class="d-flex flex-wrap ga-4 text-body-2">
                        <template v-for="link in item.links" :key="link.href">
                            <router-link v-if="isPath(link.href)" :to="link.href">{{ link.label }} ›</router-link>
                            <a v-else-if="safeHref(link.href)" :href="safeHref(link.href)!" target="_blank" rel="noopener noreferrer">{{ link.label }} ↗</a>
                        </template>
                    </div>

                    <!-- "Ask about this" puts a question in the drawer's box and waits; a "Try" question is asked at once -->
                    <div v-if="assistant.available" class="d-flex flex-wrap align-center ga-2">
                        <v-btn variant="text" :ripple="false" class="link text-none" prepend-icon="mdi-star-four-points-outline" @click="askAboutItem(item)">
                            Ask about this
                        </v-btn>
                        <template v-if="startersOf(item.number).length">
                            <span class="dim">Try:</span>
                            <v-btn
                                v-for="q in startersOf(item.number)" :key="q" variant="text" :ripple="false" class="link text-none"
                                :disabled="assistant.sending || assistant.outOfQuestions" @click="assistant.askNow(q, focusOf(item))"
                            >{{ q }}</v-btn>
                        </template>
                    </div>
                </section>
            </template>

            <!-- The person's own checks and days to look again. Code wrote each line; what they typed stays on the stock's page. -->
            <section v-if="c!.reasons?.items.length" id="item-192" class="panel" aria-labelledby="your-reasons">
                <div class="panel-head">
                    <h2 id="your-reasons">Your reasons</h2>
                    <UsefulButtons label="Was this useful?" :value="marks[REASONS_ITEM]" :saving="savingMark(REASONS_ITEM)" :busy="!!marking" @mark="mark(REASONS_ITEM, $event)" />
                </div>
                <p v-if="markError?.item === REASONS_ITEM" class="text-body-2 text-error" role="alert">{{ markError.text }}</p>
                <div v-for="(r, i) in c!.reasons.items" :key="i" class="ln">
                    <span>{{ r.text }}</span>
                    <router-link :to="stockPath(r.symbol)" class="text-no-wrap">See what you wrote ›</router-link>
                </div>
            </section>

            <!-- Last night's scanner signals, and ones that closed. The order isn't a ranking. -->
            <section v-if="c!.signals" id="item-191" class="panel" aria-labelledby="signals">
                <div class="panel-head">
                    <h2 id="signals">Scanner signals</h2>
                    <UsefulButtons
                        v-if="c!.signals.new.length || c!.signals.closed.length" label="Were these useful?" :value="marks[SIGNALS_ITEM]"
                        :saving="savingMark(SIGNALS_ITEM)" :busy="!!marking" @mark="mark(SIGNALS_ITEM, $event)"
                    />
                </div>
                <p v-if="markError?.item === SIGNALS_ITEM" class="text-body-2 text-error" role="alert">{{ markError.text }}</p>
                <p v-if="c!.signals.note">{{ c!.signals.note }}</p>
                <template v-for="part in signalParts" :key="part.title">
                    <h3>{{ part.title }}</h3>
                    <div v-for="s in part.items" :key="s.signalId" class="ln">
                        <router-link :to="signalPath(s.signalId)">{{ s.text }}</router-link>
                    </div>
                    <p v-if="part.more" class="dim">And {{ part.more }} more on your scanners’ page.</p>
                </template>
                <p class="dim">
                    <template v-if="c!.signals.new.length || c!.signals.closed.length">The order isn’t a ranking. A signal is a rule that matched, not advice. </template>
                    <router-link to="/markets/scanners">Open your scanners</router-link>
                </p>
            </section>

            <!-- A digest's topic updates, each carried once, linking to its own page -->
            <section v-if="c!.topicUpdates?.length" class="panel" aria-labelledby="your-topics">
                <div class="panel-head"><h2 id="your-topics">Your topics</h2></div>
                <div v-for="u in c!.topicUpdates" :key="u.id" class="d-flex flex-column ga-1 carry">
                    <router-link :to="briefingPath(u.id)" class="font-weight-bold">{{ u.title }} · {{ u.newCount }} new</router-link>
                    <ul class="d-flex flex-column ga-1 text-body-2">
                        <li v-for="(l, i) in u.lines" :key="i">{{ l }}</li>
                    </ul>
                    <small v-if="u.more" class="dim">And {{ u.more }} more on its page.</small>
                    <small v-if="u.webUsed" class="dim">Some of it came from a web search. Web pages aren’t official sources the way filings are.</small>
                </div>
            </section>

            <!-- Kept conversations asked from this briefing ("Keep my history" on) -->
            <section v-if="b.questions.length" class="panel" aria-labelledby="asked">
                <div class="panel-head"><h2 id="asked">Your questions about this</h2></div>
                <div v-for="q in b.questions" :key="q.id" class="ln">
                    <v-btn
                        variant="text" :ripple="false" class="link text-none question" :loading="opening === q.id"
                        :disabled="!!opening || assistant.sending" @click="openQuestion(q.id)"
                    >{{ q.title }}</v-btn>
                    <span class="text-muted text-no-wrap">{{ newYorkDay(q.lastAt) }}</span>
                </div>
            </section>

            <!-- An alert's page: the person's other alerts that day, emailed or held back -->
            <section v-if="b.sameDay?.length" class="panel" aria-labelledby="same-day">
                <div class="panel-head"><h2 id="same-day">Your other alerts that day</h2></div>
                <div v-for="p in b.sameDay" :key="p.period" class="ln">
                    <router-link v-if="p.id" :to="briefingPath(p.id)">{{ pastLine(p).what }}</router-link>
                    <span v-else>{{ pastLine(p).what }}</span>
                    <span class="text-muted text-no-wrap">{{ pastLine(p).how }}</span>
                </div>
            </section>

            <section v-if="c!.lastWeek.length" class="panel" aria-labelledby="last-week">
                <div class="panel-head"><h2 id="last-week">Last week</h2></div>
                <p v-for="(l, i) in c!.lastWeek" :key="i" :class="i === 0 ? 'dim' : 'text-body-2'">{{ l }}</p>
            </section>

            <section v-if="c!.coming.length" class="panel" aria-labelledby="coming">
                <div class="panel-head"><h2 id="coming">{{ c!.comingTitle }}</h2></div>
                <div v-for="(x, i) in c!.coming" :key="i" class="ln">
                    <span>{{ x.text }}</span>
                    <span class="text-muted text-no-wrap">{{ dayLabel(x.date) }}</span>
                </div>
            </section>

            <div class="d-flex flex-column ga-2 foot">
                <p v-if="c!.notChecked.length" class="text-body-2">
                    <strong>Not checked:</strong> {{ c!.notChecked.join('; ') }}. That isn’t the same as nothing found.
                </p>
                <p v-if="c!.why" class="text-body-2">{{ c!.why }}</p>
                <p v-if="run?.webUsed" class="text-body-2">
                    Some of this came from a web search. Web pages aren’t official sources the way filings are; what’s quoted is as the page had it.
                </p>
                <p v-if="writingLine" class="dim">{{ writingLine }}</p>
                <p v-if="c!.sources.length" class="dim">Sources: {{ andList(c!.sources) }}.</p>
                <p v-if="c!.scan" class="dim">Past results don’t predict future ones. Facts, not advice.</p>
                <p v-else class="dim">Moves and news are matched by date only. Nothing here says why a price moved. Facts, not advice.</p>
                <p v-if="c!.fredNotice" class="dim">
                    This product uses the FRED® API but is not endorsed or certified by the Federal Reserve Bank of St. Louis.
                </p>
            </div>
        </template>
    </MoneyPage>
</template>

<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { money, moveClass, signedPercent } from '@/composables/budgetFormat'
import service, {
  REASONS_ITEM, SIGNALS_ITEM, TOPIC_MARKS, type BriefingItem, type BriefingMark, type BriefingPage, briefingPath, dayLabel, headlineHref, newYorkDay, newYorkTime, pastLine, safeHref,
  topicHref,
} from '@/services/briefings.service'
import { stockPath } from '@/services/investments.service'
import { signalPath } from '@/services/scanners.service'
import { type BriefingFocus, useAssistantStore } from '@/store/assistant'
import { messageOf } from '@/store/briefings'

const props = defineProps<{ id: string }>()
const route = useRoute()
const assistant = useAssistantStore()

const b = ref<BriefingPage | null>(null)
const c = computed(() => b.value?.content ?? null)
/** A topic's update (Phase 5); null for a digest or an alert */
const run = computed(() => c.value?.topic ?? null)
const error = ref<string | null>(null)
const notFound = ref(false)

const title = computed(() => {
  if (!c.value) return 'Market briefing'
  if (run.value) return b.value!.kind === 'topic-preview' ? `Preview: ${run.value.title}` : `${run.value.title}, ${dayLabel(c.value.date)}`
  if (b.value!.kind === 'scan') return `Scanner briefing, ${dayLabel(c.value.date)}`
  if (b.value!.kind === 'alert') return `Alert, ${dayLabel(c.value.date)}`
  return b.value!.kind === 'preview' ? `Today’s briefing, ${dayLabel(c.value.date)}` : `Market briefing, ${dayLabel(c.value.date)}`
})

const when = (iso: string) => `${newYorkTime(iso)} ET`

const subLine = computed(() => {
  const page = b.value!
  const content = page.content
  if (content.topic) {
    const how = content.topic.preview
      ? `A preview made ${when(content.builtAt)}, on this page only. Nothing it found was kept, and it wasn’t emailed.`
      : page.state === 'sent' && page.deliveredAt ? `Emailed ${when(page.deliveredAt)}.`
      : page.state === 'unknown' ? 'The email may not have arrived.'
      : page.state === 'skipped' && page.reason === 'nothing-new' ? 'Nothing new, so nothing was sent.'
      : content.topic.forDigest ? 'In your digest, and on this page.'
      : 'On this page.'
    return [how, content.topic.covers].filter(Boolean).join(' ')
  }
  if (page.kind === 'scan') {
    const sent = page.state === 'sent' && page.deliveredAt ? `Emailed ${when(page.deliveredAt)}.`
      : page.state === 'unknown' ? 'The email may not have arrived.'
      : page.state === 'ready' || page.state === 'sending' ? 'Waiting to be emailed.'
      : 'Not emailed.'
    return `${sent} As it was that night: your scanners’ page has where each signal stands now.`
  }
  if (page.kind === 'alert') {
    const sent = page.state === 'sent' && page.deliveredAt ? `Emailed ${when(page.deliveredAt)}.`
      : page.state === 'unknown' ? 'The email may not have arrived.'
      : page.state === 'skipped' ? 'Kept on this page, not emailed.'
      : page.state === 'late' ? 'Not emailed: too late to be news.'
      : 'Being sent.'
    return [sent, `Found at ${when(content.builtAt)}.`, content.pricesLine].filter(Boolean).join(' ')
  }
  const how = page.kind === 'preview'
    ? `Made ${when(content.builtAt)}, on this page only, and nothing in it counts as told.`
    : page.state === 'sent' && page.deliveredAt ? `Emailed ${when(page.deliveredAt)}.`
    : page.state === 'late' ? 'Ready too late to email, so it’s on this page only.'
    : page.state === 'unknown' ? 'The email may not have arrived.'
    : 'On this page.'
  const covers = `Covers ${newYorkDay(content.coversFrom)}, ${when(content.coversFrom)} to ${newYorkDay(content.coversTo)}, ${when(content.coversTo)}.`
  return [how, covers, content.pricesLine].filter(Boolean).join(' ')
})

/** Who wrote the short text, or why code did; nothing when the person turned the assistant's writing off */
const writingLine = computed(() => {
  const content = c.value
  if (!content) return null
  if (content.writtenBy === 'assistant') {
    return content.topic
      ? 'The assistant wrote this update from what code found, and code checked every number, date and quote in it against the sources.'
      : 'The assistant wrote the short text from the facts code found, and code checked every number and date in it against them. The facts are under each item.'
  }
  const what = content.topic ? 'this update' : 'this briefing'
  switch (content.writingNote) {
    case 'limit': return `Code wrote ${what}: your monthly limit for the assistant’s writing was reached.`
    case 'site-limit': return `Code wrote ${what}: this site’s monthly limit for the assistant’s writing was reached.`
    case 'checks': return `Code wrote ${what}: the assistant’s version didn’t pass code’s checks, so it wasn’t used.`
    case 'refused': return `Code wrote ${what}: the assistant didn’t write one.`
    case 'time': return `Code wrote ${what}: the assistant’s version wasn’t ready in time.`
    case 'error': return `Code wrote ${what}: the assistant couldn’t be reached.`
    default: return null
  }
})

const nowOf = (symbol: string | null) => symbol ? b.value?.now?.prices.find(p => p.symbol === symbol) ?? null : null
const correctionsOf = (n: number) => b.value?.corrections.filter(x => x.itemNumber === n) ?? []
const isPath = (href: string) => href.startsWith('/') && !href.startsWith('//')
const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)
const shares = (n: number) => `${n.toLocaleString('en-US', { maximumFractionDigits: 4 })} ${n === 1 ? 'share' : 'shares'}`
const andList = (parts: string[]) => parts.length < 2 ? parts.join('') : `${parts.slice(0, -1).join(', ')}${parts.length > 2 ? ',' : ''} and ${parts[parts.length - 1]}`

const signalParts = computed(() => {
  const s = c.value?.signals
  return s ? [{ title: 'New', items: s.new, more: s.moreNew }, { title: 'Closed', items: s.closed, more: s.moreClosed }].filter(x => x.items.length) : []
})

// ---- Useful and Not useful

/** The person's marks, by item number; a tap shows at once */
const marks = ref<Record<number, boolean>>({})
/** The mark being saved: only its button spins, and the others wait */
const marking = ref<{ item: number, useful: boolean } | null>(null)
/** The choice being saved for one block, for its button's spinner */
const savingMark = (item: number) => marking.value?.item === item ? marking.value.useful : null
const markError = ref<{ item: number, text: string } | null>(null)

const marksFrom = (list: BriefingMark[]): Record<number, boolean> => Object.fromEntries(list.map(m => [m.item, m.useful]))

const withMark = (item: number, useful: boolean | null | undefined) => {
  const next = { ...marks.value }
  if (useful == null) delete next[item]
  else next[item] = useful
  return next
}

async function mark (item: number, useful: boolean) {
  if (marking.value) return
  const before = marks.value[item] as boolean | undefined
  const next = before === useful ? null : useful
  marking.value = { item, useful }
  markError.value = null
  marks.value = withMark(item, next)
  const response = await service.mark(props.id, item, next)
  marking.value = null
  if (response.success && Array.isArray(response.data)) {
    marks.value = marksFrom(response.data)
    return
  }
  // Not saved: back as it was, with the reason
  marks.value = withMark(item, before)
  markError.value = { item, text: messageOf(response, 'That mark wasn’t saved. Try again in a moment.') }
}

// ---- Asking about it in the drawer

const wholeBriefing = computed<BriefingFocus>(() => ({ briefing: props.id, item: null, heading: null }))
const focusOf = (item: BriefingItem): BriefingFocus => ({ briefing: props.id, item: item.number, heading: item.heading })
const startersOf = (n: number) => b.value?.itemStarters.find(s => s.item === n)?.questions ?? []

function askAboutBriefing () {
  assistant.askAbout(b.value?.starters[0] ?? 'What has changed since this briefing?', wholeBriefing.value)
}

function askAboutItem (item: BriefingItem) {
  assistant.askAbout(startersOf(item.number)[0] ?? 'Tell me more about this.', focusOf(item))
}

/** A kept conversation from this briefing, opened in the drawer */
const opening = ref<string | null>(null)
async function openQuestion (id: string) {
  opening.value = id
  await assistant.showConversation(id)
  opening.value = null
}

/** The email's "#item-n" link: its item, clear of the app bar, once it's on the page */
async function toItem () {
  if (!route.hash.startsWith('#item-')) return
  await nextTick()
  const el = document.getElementById(route.hash.slice(1))
  if (el) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 76, behavior: 'smooth' })
}

async function load () {
  b.value = null
  error.value = null
  notFound.value = false
  marks.value = {}
  markError.value = null
  const response = await service.get(props.id)
  if (response.statusCode === 404) {
    notFound.value = true
    return
  }
  if (!response.success || !Array.isArray(response.data?.content?.items)) {
    error.value = 'This briefing couldn’t be loaded. Try again in a moment.'
    return
  }
  // A host from before Phase 2 sends none of these: the page shows without them
  const page = response.data as BriefingPage
  b.value = { ...page, marks: page.marks ?? [], starters: page.starters ?? [], itemStarters: page.itemStarters ?? [], questions: page.questions ?? [] }
  marks.value = marksFrom(b.value.marks)
  toItem()
}

watch(() => props.id, load, { immediate: true })
</script>

<style scoped>
.item .number {
    display: inline-grid;
    place-items: center;
    min-width: 1.75rem;
    height: 1.75rem;
    border: 1px solid rgb(var(--v-theme-border));
    font-size: 0.875rem;
}

.line {
    display: grid;
    gap: 2px;
}

/* The assistant's short version leads; code's facts, with their sources, follow */
.written {
    font-size: 1.0625rem;
    line-height: 1.55;
}

.line small,
.then small {
    font-size: 0.8125rem;
    color: rgb(var(--v-theme-subtle));
}

.then td:first-child {
    color: rgb(var(--v-theme-subtle));
}

.only-here {
    padding-top: 8px;
}

.foot {
    padding-top: 14px;
    border-top: 1px solid rgb(var(--v-theme-border));
}

.head-left {
    gap: 4px 12px;
}

/* Words quoted from a filing or a web page, as the source had them */
.quote {
    margin: 0;
    padding: 2px 0 2px 12px;
    border-left: 2px solid rgb(var(--v-theme-border));
    color: rgb(var(--v-theme-subtle));
    max-width: 68ch;
}

.carry {
    padding: 10px 0;
    border-top: 1px solid rgb(var(--v-theme-border));
}

.panel-head + .carry {
    border-top: 0;
}

/* A kept question's title, as long as it is, wrapping like text */
.question.v-btn {
    height: auto !important;
    white-space: normal;
    text-align: left;
    justify-content: flex-start;
}
</style>
