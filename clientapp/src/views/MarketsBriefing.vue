<!-- One market briefing (docs/market-briefings-review.md), at /markets/briefings/:id: every item as it was sent, with
     the prices then and now, and any correction made since. Every word is the server's; nothing from a filing or a
     news site is ever HTML here. The email's "#item-n" links land on their item. Declared in router/index.ts. -->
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
                <p v-for="(n, i) in c!.notes" :key="i" class="text-body-2">{{ n }}</p>
            </div>

            <p v-if="c!.nothingNewLine" class="say">{{ c!.nothingNewLine }}</p>

            <template v-for="item in c!.items" :key="item.number">
                <p v-if="b.emailed && item.number === c!.emailCount + 1" class="dim only-here">On this page only: the email had the first {{ c!.emailCount }}.</p>
                <section :id="`item-${item.number}`" class="panel item" :aria-labelledby="`item-${item.number}-head`">
                    <div class="panel-head">
                        <h2 :id="`item-${item.number}-head`" class="d-flex align-baseline ga-3">
                            <span class="number num">{{ item.number }}</span>
                            <router-link v-if="item.topic === 'stock' && item.symbol" :to="stockPath(item.symbol)" class="sym-link">{{ item.heading }}</router-link>
                            <span v-else>{{ item.heading }}</span>
                        </h2>
                        <span v-if="item.relation" class="dim">{{ capital(item.relation) }}</span>
                    </div>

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
                </section>
            </template>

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
                <p v-if="c!.sources.length" class="dim">Sources: {{ andList(c!.sources) }}.</p>
                <p class="dim">Moves and news are matched by date only. Nothing here says why a price moved. Facts, not advice.</p>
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
import service, { type BriefingPage, dayLabel, headlineHref, newYorkDay, newYorkTime, safeHref } from '@/services/briefings.service'
import { stockPath } from '@/services/investments.service'

const props = defineProps<{ id: string }>()
const route = useRoute()

const b = ref<BriefingPage | null>(null)
const c = computed(() => b.value?.content ?? null)
const error = ref<string | null>(null)
const notFound = ref(false)

const title = computed(() => {
  if (!c.value) return 'Market briefing'
  return b.value!.kind === 'preview' ? `Today’s briefing, ${dayLabel(c.value.date)}` : `Market briefing, ${dayLabel(c.value.date)}`
})

const when = (iso: string) => `${newYorkTime(iso)} ET`

const subLine = computed(() => {
  const page = b.value!
  const content = page.content
  const how = page.kind === 'preview'
    ? `Made ${when(content.builtAt)}, on this page only, and nothing in it counts as told.`
    : page.state === 'sent' && page.deliveredAt ? `Emailed ${when(page.deliveredAt)}.`
    : page.state === 'late' ? 'Ready too late to email, so it’s on this page only.'
    : page.state === 'unknown' ? 'The email may not have arrived.'
    : 'On this page.'
  const covers = `Covers ${newYorkDay(content.coversFrom)}, ${when(content.coversFrom)} to ${newYorkDay(content.coversTo)}, ${when(content.coversTo)}.`
  return [how, covers, content.pricesLine].filter(Boolean).join(' ')
})

const nowOf = (symbol: string | null) => symbol ? b.value?.now?.prices.find(p => p.symbol === symbol) ?? null : null
const correctionsOf = (n: number) => b.value?.corrections.filter(x => x.itemNumber === n) ?? []
const isPath = (href: string) => href.startsWith('/') && !href.startsWith('//')
const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)
const shares = (n: number) => `${n.toLocaleString('en-US', { maximumFractionDigits: 4 })} ${n === 1 ? 'share' : 'shares'}`
const andList = (parts: string[]) => parts.length < 2 ? parts.join('') : `${parts.slice(0, -1).join(', ')}${parts.length > 2 ? ',' : ''} and ${parts[parts.length - 1]}`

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
  const response = await service.get(props.id)
  if (response.statusCode === 404) {
    notFound.value = true
    return
  }
  if (!response.success || !Array.isArray(response.data?.content?.items)) {
    error.value = 'This briefing couldn’t be loaded. Try again in a moment.'
    return
  }
  b.value = response.data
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
</style>
