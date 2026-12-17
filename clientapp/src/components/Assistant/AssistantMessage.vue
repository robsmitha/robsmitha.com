<template>
    <div class="d-flex flex-column ga-3">
        <!-- Bargo's terms: "Data via Bargo", clickable, seen first and beside the trades it credits -->
        <a v-if="bargo?.url" :href="bargo.url" target="_blank" rel="noopener noreferrer" class="credit text-caption text-subtle align-self-start">{{ bargo.text }}</a>

        <!-- Text only: **bold** is the one formatting allowed, and nothing is rendered as HTML -->
        <p class="text-body-2 answer mb-0">
            <template v-for="(part, i) in parts" :key="i"><strong v-if="part.bold">{{ part.text }}</strong><template v-else>{{ part.text }}</template></template>
        </p>

        <div v-if="reply.highlights.length" class="highlights" :style="{ '--n': reply.highlights.length }">
            <div v-for="h in reply.highlights" :key="h.label" class="highlight px-3 py-2">
                <div class="font-mono text-caption text-subtle text-truncate">{{ h.label }}</div>
                <div class="font-mono text-subtitle-2 font-weight-bold text-high-emphasis text-truncate">{{ h.value }}</div>
                <!-- A market figure says where it came from and when -->
                <!-- Wraps rather than cuts off: the date is the point -->
                <div v-if="h.provider || h.asOf || h.briefing" class="font-mono text-caption text-subtle source-line">{{ sourceLine(h) }}</div>
            </div>
        </div>

        <!-- Words quoted from a web page or a company's filing, checked on the server against what it said; text only, with where it's from and its date -->
        <figure v-for="q in reply.quotes ?? []" :key="q.url + q.text" class="quote ma-0 pl-3">
            <blockquote class="text-body-2 mb-1">“{{ q.text }}”</blockquote>
            <figcaption class="font-mono text-caption text-subtle">
                <a v-if="isHttps(q.url)" :href="q.url" target="_blank" rel="noopener noreferrer" class="credit">{{ q.site }}</a><template v-else>{{ q.site }}</template><template v-if="q.date"> · {{ when(q.date) }}</template>
            </figcaption>
        </figure>

        <AssistantChart v-if="reply.chart" :chart="reply.chart" />

        <AssistantActionCard
            v-if="reply.action"
            :action="reply.action"
            :busy="store.busyActionId === reply.action.id"
            :note="store.notes[reply.action.id] ?? null"
            @confirm="(rule: boolean | null) => store.act(reply.action!, 'confirm', rule)"
            @cancel="store.act(reply.action!, 'cancel')"
            @undo="store.act(reply.action!, 'undo')"
            @navigate="$emit('navigate')"
        />

        <details v-if="reply.steps.length" class="text-caption text-subtle how">
            <summary>How I got this</summary>
            <ul class="mt-1 mb-0">
                <li v-for="s in reply.steps" :key="s">{{ s }}</li>
            </ul>
        </details>

        <!-- Outside pages the answer used: filings on sec.gov and headlines' own links, opened in a new tab -->
        <section v-if="reply.sources?.length" aria-label="Sources">
            <h4 class="font-mono text-caption text-subtle mb-1">Sources</h4>
            <ul class="sources d-flex flex-column ga-1">
                <li v-for="s in reply.sources" :key="s.url" class="text-body-2">
                    <a :href="s.url" target="_blank" rel="noopener noreferrer" class="link d-inline-flex align-center ga-1">
                        {{ s.label }}<v-icon size="12">mdi-open-in-new</v-icon>
                    </a>
                    <span class="font-mono text-caption text-subtle ml-1">{{ s.site ?? siteOf(s.url) }}</span>
                </li>
            </ul>
        </section>

        <!-- Every page the web search returned for this answer, with its site and date: the answer was written after reading them -->
        <section v-if="webPages.length" aria-label="From the web">
            <h4 class="font-mono text-caption text-subtle mb-1">From the web</h4>
            <ul class="sources d-flex flex-column ga-1">
                <li v-for="w in webPages" :key="w.url" class="text-body-2">
                    <a :href="w.url" target="_blank" rel="noopener noreferrer" class="link d-inline-flex align-center ga-1">
                        {{ w.title }}<v-icon size="12">mdi-open-in-new</v-icon>
                    </a>
                    <span class="font-mono text-caption text-subtle ml-1">{{ [w.site, w.date ? when(w.date) : null].filter(Boolean).join(' · ') }}</span>
                </li>
            </ul>
        </section>

        <!-- The notices the data's providers ask for -->
        <p v-for="c in otherCredits" :key="c.kind" class="text-caption text-subtle mb-0">
            <a v-if="c.url" :href="c.url" target="_blank" rel="noopener noreferrer" class="credit">{{ c.text }}</a>
            <template v-else>{{ c.text }}</template>
        </p>

        <div v-if="reply.links.length" class="d-flex flex-column align-start">
            <router-link v-for="l in reply.links" :key="l.to" :to="l.to" class="link text-body-2 font-weight-bold d-inline-flex align-center ga-1" @click="$emit('navigate')">
                {{ l.label }}<v-icon size="14">mdi-arrow-right</v-icon>
            </router-link>
        </div>

        <div v-if="last && reply.followUps.length" class="d-flex flex-wrap ga-2">
            <v-btn
                v-for="f in reply.followUps" :key="f" size="small" variant="outlined" rounded="pill" class="text-none follow"
                :disabled="disabled" @click="$emit('ask', f)"
            >{{ f }}</v-btn>
        </div>
    </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import type { AssistantHighlight, AssistantReply } from '@/services/assistant.service'
import { useAssistantStore } from '@/store/assistant'
import { monthLabel, shortDate } from '@/composables/budgetFormat'
import { localToday } from '@/services/budget.service'

const props = defineProps<{ reply: AssistantReply, last: boolean, disabled: boolean }>()
defineEmits<{ ask: [question: string], navigate: [] }>()
const store = useAssistantStore()

const parts = computed(() => props.reply.answer.split(/\*\*(.+?)\*\*/g).map((text, i) => ({ text, bold: i % 2 === 1 })).filter(p => p.text))

const Providers: Record<string, string> = { finnhub: 'Finnhub', massive: 'Massive', sec: 'SEC', fred: 'FRED', bank: 'Your bank', bargo: 'Bargo', lda: 'LDA.gov' }

const bargo = computed(() => props.reply.credits?.find(c => c.kind === 'bargo') ?? null)
const otherCredits = computed(() => (props.reply.credits ?? []).filter(c => c.kind !== 'bargo'))

/** "Dec 14" this year; "Dec 31, 2025" for a company's figures or a trade from another year */
function day (iso: string): string {
    return iso.slice(0, 4) === localToday().slice(0, 4) ? shortDate(iso) : `${shortDate(iso)}, ${iso.slice(0, 4)}`
}

/** The server's dates as people say them: "2026-12-14 4:00 PM ET" → "Dec 14, 4:00 PM ET", a range → "Mar 3 – Dec 14", "2026-11" → "November 2026" */
function when (asOf: string): string {
    const range = asOf.split('..')
    if (range.length === 2) return `${when(range[0])} – ${when(range[1])}`
    const m = /^(\d{4}-\d{2}-\d{2})(?: (.+))?$/.exec(asOf)
    if (m) return m[2] ? `${day(m[1])}, ${m[2]}` : day(m[1])
    return /^\d{4}-\d{2}$/.test(asOf) ? monthLabel(asOf) : asOf
}

/** Beside a figure from a briefing, the others are said to be now */
const fromBriefing = computed(() => props.reply.highlights.some(h => h.briefing))

/** "From your Jan 12 briefing · Finnhub · Jan 11", "Now · Finnhub · Jan 14, 10:42 AM ET", "SEC · Dec 31, 2025" */
const sourceLine = (h: AssistantHighlight) => [
    h.briefing ? `From your ${day(h.briefing)} briefing` : fromBriefing.value ? 'Now' : null,
    h.provider ? (Providers[h.provider] ?? h.provider) : null,
    h.asOf ? when(h.asOf) : null,
].filter(Boolean).join(' · ')

/** The server sends only https pages; anything else isn't made a link */
function isHttps (url: string) {
    return /^https:\/\//i.test(url)
}

const webPages = computed(() => (props.reply.web ?? []).filter(w => isHttps(w.url)))

function siteOf (url: string) {
    try {
        return new URL(url).hostname.replace(/^www\./, '')
    } catch {
        return ''
    }
}
</script>

<style scoped>
.answer {
    line-height: 1.55;
    color: rgb(var(--v-theme-on-surface));
}

.highlights {
    display: grid;
    grid-template-columns: repeat(var(--n), minmax(0, 1fr));
    gap: 8px;
}

.highlight {
    border-radius: 10px;
    background: rgb(var(--v-theme-surface-raised));
    min-width: 0;
}

.how summary {
    cursor: pointer;
    min-height: 28px;
    display: flex;
    align-items: center;
}

.how ul {
    padding-left: 18px;
    line-height: 1.6;
}

.link {
    min-height: 32px;
    text-decoration: none;
    color: rgb(var(--v-theme-primary));
}

.link:hover {
    text-decoration: underline;
    text-underline-offset: 3px;
}

.source-line {
    line-height: 1.35;
    overflow-wrap: anywhere;
}

.quote {
    border-left: 2px solid rgb(var(--v-theme-border));
}

.quote blockquote {
    line-height: 1.5;
}

.sources {
    list-style: none;
    padding: 0;
    margin: 0;
}

.credit {
    color: inherit;
    text-underline-offset: 3px;
}

.follow {
    border-color: rgb(var(--v-theme-border));
    color: rgb(var(--v-theme-on-surface));
    letter-spacing: normal;
}
</style>
