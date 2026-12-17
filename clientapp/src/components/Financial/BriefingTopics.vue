<!-- Topics (docs/market-briefings-review.md, Phase 5), a panel on the Briefings page at #topics. A topic follows a
     question the person cares about and tells only what's new. It's read from their own words by the assistant (one
     call, checked by code) or added ready-made (no call), and kept as a draft until they start it. Here a topic can only
     be narrowed: a stock, source, figure or search taken off, when it comes changed, its own email turned on or off.
     Every word about a topic is the server's; the person's own words and anything from a filing or the web are shown
     as text, never HTML. -->
<template>
    <section v-if="!store.unavailable" id="topics" class="panel" aria-labelledby="topics-title">
        <div class="panel-head">
            <h2 id="topics-title">Topics</h2>
            <v-btn v-if="t" variant="outlined" size="small" class="text-none flex-shrink-0" prepend-icon="mdi-plus" :disabled="!!store.working"
                @click="openNew">New topic</v-btn>
        </div>

        <v-skeleton-loader v-if="!t && !store.error" type="list-item-two-line, list-item-two-line" class="bg-transparent" />
        <p v-else-if="!t" class="text-body-2 text-error" role="alert">{{ store.error }}</p>

        <template v-else>
            <p class="dim">
                A topic follows a question you care about and tells you only what’s new: from saved figures, companies’ filings and
                headlines<template v-if="t.webSearch">, and the web when you ask it to</template>. It comes in your digest, or in its own email.
            </p>
            <p v-if="!t.briefingsOn" class="text-body-2">Briefings are off, so started topics don’t run. Previews still work.</p>

            <div v-if="readyLeft.length" class="field">
                <span id="ready-label">Ready-made</span>
                <div class="d-flex flex-wrap ga-2" role="group" aria-labelledby="ready-label">
                    <v-btn
                        v-for="r in readyLeft" :key="r.key" variant="outlined" size="small" rounded="pill" class="text-none" prepend-icon="mdi-plus"
                        :title="`${r.what}. ${r.when}.`" :loading="store.working === `add:${r.key}`" :disabled="busyElse(`add:${r.key}`)"
                        @click="addReady(r.key)"
                    >{{ r.title }}</v-btn>
                </div>
                <small>Each is added as a draft to look over before you start it. Adding one costs nothing.</small>
            </div>
            <p v-if="store.problem?.topic === 0" class="text-body-2 text-error" role="alert">{{ store.problem.text }}</p>

            <p v-if="!t.topics.length" class="dim">No topics yet. Describe one in your own words, or add a ready-made one.</p>

            <div v-for="topic in t.topics" :id="`topic-${topic.id}`" :key="topic.id" class="topic" :class="{ fresh: fresh === topic.id }">
                <div class="d-flex align-start justify-space-between ga-3">
                    <div class="d-flex flex-column ga-1">
                        <h3 class="text-subtitle-1 font-weight-bold">{{ topic.reading.title }}</h3>
                        <small class="dim">{{ stateLine(topic) }}</small>
                    </div>
                    <v-btn
                        v-if="topic.state === 'draft'" color="primary" variant="flat" size="small" class="text-none flex-shrink-0"
                        :loading="store.working === `start:${topic.id}`" :disabled="busyElse(`start:${topic.id}`)" @click="store.start(topic.id)"
                    >Start</v-btn>
                    <v-switch
                        v-else :model-value="topic.state === 'on'" density="compact" hide-details inset color="primary" class="flex-grow-0"
                        :label="topic.state === 'on' ? 'On' : 'Paused'" :loading="store.working === `pause:${topic.id}` && 'primary'"
                        :disabled="busyElse(`pause:${topic.id}`)" :aria-label="`${topic.reading.title}: on or paused`"
                        @update:model-value="(v: boolean | null) => store.pause(topic.id, !v)"
                    />
                </div>

                <p v-if="topic.words" class="text-body-2">You asked: “{{ topic.words }}”</p>
                <ul class="lines text-body-2">
                    <li v-for="(line, i) in topic.plain" :key="i">{{ line }}</li>
                </ul>
                <p v-for="(line, i) in topic.leftOut" :key="`left-${i}`" class="text-body-2 text-muted">{{ line }}</p>
                <p v-if="topic.stale.length" class="text-body-2">
                    You no longer hold or watch {{ andList(topic.stale) }}. Take {{ topic.stale.length === 1 ? 'it' : 'them' }} off under
                    “Change what it reads” if you’re done with {{ topic.stale.length === 1 ? 'it' : 'them' }}.
                </p>
                <div v-if="topic.suggestion && topic.state === 'on'" class="say d-flex flex-wrap align-center ga-2">
                    <span class="text-body-2">{{ topic.suggestion }}</span>
                    <v-btn variant="text" :ripple="false" class="link text-none" :loading="store.working === `pause:${topic.id}`"
                        :disabled="busyElse(`pause:${topic.id}`)" @click="store.pause(topic.id, true)">Pause it</v-btn>
                </div>

                <v-btn variant="text" :ripple="false" class="link text-none align-self-start" :append-icon="isOpen(topic) ? 'mdi-chevron-up' : 'mdi-chevron-down'"
                    :aria-expanded="isOpen(topic)" @click="toggle(topic)">
                    {{ isOpen(topic) ? 'Hide what it reads' : 'Change what it reads' }}
                </v-btn>

                <!-- Only narrowing: each chip taken off saves at once, and comes back with the reason if it doesn't -->
                <div v-if="isOpen(topic)" class="d-flex flex-column">
                    <div v-if="topic.reading.follows.length" class="field">
                        <span>Stocks</span>
                        <div class="d-flex flex-wrap ga-2">
                            <v-chip v-for="f in topic.reading.follows" :key="f" size="small" variant="outlined" :title="followTitle(topic, f)"
                                closable :close-label="`Stop following ${followLabel(f)}`" :disabled="savingElse(topic, 'follows')"
                                @click:close="drop(topic, 'follows', f)">{{ followLabel(f) }}</v-chip>
                        </div>
                        <v-progress-linear v-if="saving(topic, 'follows')" indeterminate color="primary" height="2" />
                    </div>

                    <div class="field">
                        <span>Reads</span>
                        <div class="d-flex flex-wrap ga-2">
                            <v-chip v-for="x in topic.reading.sources" :key="x" size="small" variant="outlined"
                                :closable="topic.reading.sources.length > 1" :close-label="`Stop reading ${sourceLabel(x)}`" :disabled="savingElse(topic, 'sources')"
                                @click:close="drop(topic, 'sources', x)">{{ sourceLabel(x) }}</v-chip>
                        </div>
                        <v-progress-linear v-if="saving(topic, 'sources')" indeterminate color="primary" height="2" />
                        <small v-if="topic.reading.sources.length === 1">A topic has to read something, so the last one stays.</small>
                    </div>

                    <div v-if="topic.reading.sources.includes('saved') && topic.reading.facts.length" class="field">
                        <span>Saved figures and events</span>
                        <div class="d-flex flex-wrap ga-2">
                            <v-chip v-for="x in topic.reading.facts" :key="x" size="small" variant="outlined"
                                closable :close-label="`Stop reading ${factLabel(x)}`" :disabled="savingElse(topic, 'facts')"
                                @click:close="drop(topic, 'facts', x)">{{ factLabel(x) }}</v-chip>
                        </div>
                        <v-progress-linear v-if="saving(topic, 'facts')" indeterminate color="primary" height="2" />
                    </div>

                    <div v-if="topic.reading.sources.includes('filings') && topic.reading.filingTerms.length" class="field">
                        <span>Words it looks for in filings</span>
                        <div class="d-flex flex-wrap ga-2">
                            <v-chip v-for="x in topic.reading.filingTerms" :key="x" size="small" variant="outlined"
                                closable :close-label="`Stop looking for ${x}`" :disabled="savingElse(topic, 'filingTerms')"
                                @click:close="drop(topic, 'filingTerms', x)">“{{ x }}”</v-chip>
                        </div>
                        <v-progress-linear v-if="saving(topic, 'filingTerms')" indeterminate color="primary" height="2" />
                    </div>

                    <div v-if="topic.reading.sources.includes('web') && topic.reading.searchTerms.length" class="field">
                        <span>Web searches</span>
                        <div class="d-flex flex-wrap ga-2">
                            <v-chip v-for="x in topic.reading.searchTerms" :key="x" size="small" variant="outlined"
                                closable :close-label="`Stop searching for ${x}`" :disabled="savingElse(topic, 'searchTerms')"
                                @click:close="drop(topic, 'searchTerms', x)">“{{ x }}”</v-chip>
                        </div>
                        <v-progress-linear v-if="saving(topic, 'searchTerms')" indeterminate color="primary" height="2" />
                        <small>Searches never name a stock you hold or watch unless you typed it, and never your amounts.</small>
                    </div>

                    <div class="field">
                        <span>When</span>
                        <div class="d-flex flex-wrap ga-3">
                            <v-select :model-value="topic.reading.every" :items="TOPIC_EVERY" label="How often" density="compact" variant="outlined" hide-details
                                class="when" :loading="saving(topic, 'every') && 'primary'" :disabled="savingElse(topic, 'every')"
                                @update:model-value="(v: 'week' | 'month') => store.save('every', { id: topic.id, every: v })" />
                            <v-select :model-value="topic.reading.day" :items="DAY_ITEMS" label="Day" density="compact" variant="outlined" hide-details
                                class="when" :loading="saving(topic, 'day') && 'primary'" :disabled="savingElse(topic, 'day')"
                                @update:model-value="(v: string) => store.save('day', { id: topic.id, day: v })" />
                        </div>
                        <small>
                            {{ topic.reading.every === 'month' ? 'On the first of that weekday each month' : 'Each week' }}, at your digest’s time.
                            A market holiday moves it to the next market day.
                        </small>
                    </div>

                    <div class="ln">
                        <div>
                            <span>Its own email</span>
                            <small v-if="topic.reading.ownEmail && !t.canEmail">On, once your address is confirmed. Until then it comes in your digest.</small>
                            <small v-else-if="topic.reading.ownEmail">On: emailed by itself when there’s something new, with its own stop link.</small>
                            <small v-else>Off: it comes in your digest.</small>
                        </div>
                        <v-switch :model-value="topic.reading.ownEmail" density="compact" hide-details inset color="primary" class="flex-grow-0"
                            :loading="saving(topic, 'ownEmail') && 'primary'" :disabled="savingElse(topic, 'ownEmail') || (!topic.reading.ownEmail && !t.canEmail)"
                            :aria-label="`${topic.reading.title}: its own email`"
                            @update:model-value="(v: boolean | null) => store.save('ownEmail', { id: topic.id, ownEmail: !!v })" />
                    </div>
                    <small class="dim">Here you can only take things away. To add to a topic, describe it again with New topic.</small>
                </div>

                <p v-if="store.problem?.topic === topic.id" class="text-body-2 text-error" role="alert">{{ store.problem.text }}</p>

                <div class="d-flex flex-wrap align-center ga-2">
                    <v-btn variant="outlined" size="small" class="text-none" :loading="store.working === `preview:${topic.id}`"
                        :disabled="busyElse(`preview:${topic.id}`)" @click="run(topic.id, true)">Preview</v-btn>
                    <v-btn v-if="topic.state !== 'draft'" variant="outlined" size="small" class="text-none" :loading="store.working === `run:${topic.id}`"
                        :disabled="busyElse(`run:${topic.id}`)" @click="run(topic.id, false)">Run now</v-btn>
                    <template v-if="deleting === topic.id">
                        <span class="text-body-2">Delete this topic? Its past updates stay.</span>
                        <v-btn color="error" variant="flat" size="small" class="text-none" :loading="store.working === `delete:${topic.id}`"
                            :disabled="busyElse(`delete:${topic.id}`)" @click="remove(topic.id)">Delete</v-btn>
                        <v-btn variant="text" size="small" class="text-none" :disabled="store.working === `delete:${topic.id}`" @click="deleting = null">Keep it</v-btn>
                    </template>
                    <v-btn v-else variant="text" :ripple="false" class="link text-none" :disabled="!!store.working" @click="deleting = topic.id">Delete</v-btn>
                </div>
                <small v-if="store.working === `preview:${topic.id}` || store.working === `run:${topic.id}`" class="dim" role="status">
                    Reading its sources. This can take up to a minute.
                </small>
                <small v-else-if="topic.state === 'draft'" class="dim">A preview shows what it would find now, on the page only. Nothing it finds is kept.</small>

                <div v-if="topic.runs.length" class="d-flex flex-column ga-1">
                    <small class="dim">Updates</small>
                    <ul class="runs text-body-2">
                        <li v-for="p in topic.runs" :key="p.period">
                            <router-link v-if="p.id" :to="briefingPath(p.id)">{{ runLine(p) }}</router-link>
                            <span v-else>{{ runLine(p) }}</span>
                            <span class="text-muted"> · {{ pastLine(p, topic.reading.title).how }}</span>
                        </li>
                    </ul>
                </div>
                <small class="dim">This month: {{ money(topic.monthCost) }}</small>
            </div>

            <small v-if="t.topics.length || t.monthCost" class="dim">
                Topics this month: {{ money(t.monthCost) }}, part of your monthly limit for the assistant’s writing.
            </small>
        </template>

        <v-dialog v-model="newOpen" max-width="560" :persistent="store.working === 'read'">
            <v-card color="surface" rounded="lg">
                <v-card-title class="text-subtitle-1 font-weight-bold pt-4 px-5">New topic</v-card-title>
                <v-card-text class="px-5 d-flex flex-column ga-3">
                    <template v-if="t?.canRead">
                        <p class="text-body-2 mb-0">
                            Say what you want to follow, in your own words. The assistant reads it into a topic and code checks it: a topic follows only stocks
                            you hold or watch or name here, and a web search never names what you hold unless you typed it.
                        </p>
                        <v-textarea v-model="words" label="What do you want to follow?" placeholder="What are chip makers saying about new export rules?"
                            :counter="t.mostWords" :maxlength="t.mostWords" rows="3" auto-grow variant="outlined" :disabled="store.working === 'read'" />
                        <p v-if="store.readError" class="text-body-2 text-error mb-0" role="alert">{{ store.readError }}</p>
                        <p class="text-caption text-muted mb-0">
                            Reading it is one call to the assistant, counted toward your monthly limit. It’s kept as a draft, and nothing runs until you start it.
                        </p>
                    </template>
                    <p v-else class="text-body-2 mb-0">{{ t?.cantRead ?? 'The assistant can’t read a topic right now.' }} You can add a ready-made topic instead.</p>
                </v-card-text>
                <v-card-actions class="px-5 pb-4">
                    <v-spacer />
                    <v-btn variant="text" class="text-none" :disabled="store.working === 'read'" @click="newOpen = false">Cancel</v-btn>
                    <v-btn v-if="t?.canRead" color="primary" variant="flat" class="text-none" :loading="store.working === 'read'" :disabled="!wordsOk"
                        @click="read">Read it</v-btn>
                </v-card-actions>
            </v-card>
        </v-dialog>
    </section>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { money } from '@/composables/budgetFormat'
import {
    DAYS, TOPIC_EVERY, TOPIC_FACTS, TOPIC_SOURCES, type PastBriefing, type Topic, type TopicChange, briefingPath, dayLabel, newYorkDay, newYorkTime,
    pastLine,
} from '@/services/briefings.service'
import { useBriefingTopicsStore } from '@/store/briefingTopics'

const store = useBriefingTopicsStore()
const router = useRouter()
const route = useRoute()
const t = computed(() => store.data)

const DAY_ITEMS = DAYS.map(d => ({ value: d.value, title: { mon: 'Monday', tue: 'Tuesday', wed: 'Wednesday', thu: 'Thursday', fri: 'Friday' }[d.value] }))

/** Ready-made topics the person doesn't have yet */
const readyLeft = computed(() => t.value?.readyMade.filter(r => !r.added) ?? [])

/** Another control is working: this one waits */
const busyElse = (mine: string) => !!store.working && store.working !== mine
const saving = (topic: Topic, field: string) => store.working === `save:${topic.id}:${field}`
const savingElse = (topic: Topic, field: string) => busyElse(`save:${topic.id}:${field}`)

const andList = (parts: string[]) => parts.length < 2 ? parts.join('') : `${parts.slice(0, -1).join(', ')}${parts.length > 2 ? ',' : ''} and ${parts[parts.length - 1]}`

function stateLine (topic: Topic) {
    if (topic.state === 'draft') return 'Draft: nothing runs until you start it.'
    if (topic.state === 'paused') return topic.pausedReason === 'empty' ? 'Paused: 8 runs in a row found nothing new.' : 'Paused.'
    if (!t.value?.briefingsOn) return 'On, but briefings are off, so it doesn’t run.'
    const how = topic.reading.ownEmail && t.value.canEmail ? 'in its own email' : 'in your digest'
    return topic.nextRunAt ? `Next: ${newYorkDay(topic.nextRunAt)}, ${how}, at ${newYorkTime(topic.nextRunAt)} New York time.` : `On, ${how}.`
}

/** A followed stock's chip: its symbol, or what @held and @all stand for */
function followLabel (f: string) {
    if (f === '@held') return 'Every stock you hold'
    if (f === '@all') return 'Every stock you hold or watch'
    return f
}
/** Its name, and whether it's held or watched, on hover */
function followTitle (topic: Topic, f: string) {
    const stock = topic.stocks.find(s => s.symbol === f)
    return stock ? `${stock.name}${stock.owned ? ', held' : ', watched'}` : f.startsWith('@') ? followLabel(f) : `${f}: not held or watched now`
}
const sourceLabel = (x: string) => TOPIC_SOURCES[x] ?? x
const factLabel = (x: string) => TOPIC_FACTS[x] ?? x

/** A run in the topic's list: "Fri, Jan 15: 2 new" */
const runLine = (p: PastBriefing) => `${dayLabel(p.date)}: ${p.state === 'skipped' && p.reason === 'nothing-new' ? 'nothing new' : `${p.items} new`}`

// ---- What it reads: open for drafts, closed for started topics until asked

const opened = ref<Record<number, boolean>>({})
const isOpen = (topic: Topic) => opened.value[topic.id] ?? topic.state === 'draft'
const toggle = (topic: Topic) => { opened.value = { ...opened.value, [topic.id]: !isOpen(topic) } }

type ListField = 'follows' | 'sources' | 'facts' | 'filingTerms' | 'searchTerms'

/** Takes one thing off a list: shown at once, back with the reason if it isn't saved */
function drop (topic: Topic, field: ListField, value: string) {
    const kept = topic.reading[field].filter(x => x !== value)
    if (field === 'sources' && !kept.length) {
        store.problem = { topic: topic.id, text: 'A topic has to read something. Keep at least one of its sources.' }
        return
    }
    store.save(field, { id: topic.id, [field]: kept } as TopicChange)
}

// ---- Adding, running and deleting

const deleting = ref<number | null>(null)
const fresh = ref<number | null>(null)

/** The new topic, shown and briefly marked */
async function show (id: number) {
    fresh.value = id
    await nextTick()
    document.getElementById(`topic-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
    setTimeout(() => { if (fresh.value === id) fresh.value = null }, 2400)
}

async function addReady (key: string) {
    const id = await store.addReady(key)
    if (id) show(id)
}

async function remove (id: number) {
    await store.remove(id)
    if (!store.problem) deleting.value = null
}

async function run (id: number, preview: boolean) {
    const made = await store.run(id, preview)
    if (made?.id) {
        router.push(briefingPath(made.id))
        return
    }
    // A run with no page: the list says what happened
    if (made) await store.load()
}

// ---- New topic, in the person's own words

const newOpen = ref(false)
const words = ref('')
const wordsOk = computed(() => !!t.value && words.value.trim().length > 0 && words.value.trim().length <= t.value.mostWords)

function openNew () {
    store.readError = null
    newOpen.value = true
}

async function read () {
    const id = await store.read(words.value.trim())
    if (!id) return
    newOpen.value = false
    words.value = ''
    show(id)
}

onMounted(async () => {
    await store.load()
    // The drawer's link to a confirmed topic, and the email's "Topic settings": the panel is there once the topics are in
    if (route.hash === '#topics') {
        await nextTick()
        document.getElementById('topics')?.scrollIntoView({ behavior: 'smooth' })
    }
})
</script>

<style scoped>
#topics {
    scroll-margin-top: 72px;
}

.field {
    display: grid;
    gap: 6px;
    padding: 10px 0;
    border-top: 1px solid rgb(var(--v-theme-border));
}

.field small {
    font-size: 0.875rem;
    color: rgb(var(--v-theme-subtle));
}

.topic {
    display: grid;
    gap: 8px;
    padding: 14px 0;
    border-top: 1px solid rgb(var(--v-theme-border));
    scroll-margin-top: 72px;
    transition: background-color 0.6s ease;
}

.topic.fresh {
    background: rgb(var(--v-theme-surface-raised));
}

.topic h3 {
    line-height: 1.3;
}

.lines {
    display: grid;
    gap: 2px;
}

.runs {
    display: grid;
    gap: 2px;
}

.when {
    max-width: 180px;
}
</style>
