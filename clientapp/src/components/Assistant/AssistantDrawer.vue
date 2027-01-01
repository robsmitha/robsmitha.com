<template>
    <v-navigation-drawer
        v-if="store.available || store.messages.length"
        :model-value="store.open"
        location="right"
        temporary
        :width="smAndDown ? width : 420"
        color="surface"
        class="assistant"
        aria-label="Budget assistant"
        @update:model-value="v => store.toggle(v)"
    >
        <div class="d-flex flex-column fill">
            <header class="d-flex align-center ga-3 pl-5 pr-2 py-3 head">
                <span class="badge" aria-hidden="true"><v-icon size="18">mdi-star-four-points-outline</v-icon></span>
                <div class="flex-grow-1 min-width-0">
                    <h2 class="text-subtitle-2 font-weight-bold text-high-emphasis mb-0">Assistant</h2>
                    <p v-if="store.usage" class="font-mono text-caption mb-0" :class="store.outOfQuestions ? 'text-warning' : 'text-subtle'">
                        {{ store.usage.remainingToday }} of {{ store.usage.dailyLimit }} questions left today
                    </p>
                </div>
                <v-btn icon="mdi-history" variant="text" :aria-label="showHistory ? 'Back to the conversation' : 'Earlier conversations'" :aria-pressed="showHistory" @click="toggleHistory" />
                <v-btn v-if="store.messages.length" icon="mdi-square-edit-outline" variant="text" aria-label="New conversation" :disabled="store.sending || !!store.busyActionId" @click="store.newConversation(); showHistory = false" />
                <v-btn icon="mdi-close" variant="text" aria-label="Close assistant" @click="store.toggle(false)" />
            </header>

            <div ref="scroller" class="flex-grow-1 body px-5 py-5">
                <!-- Earlier conversations, kept only when the person switched history on (docs/agent-first-plan.md §12) -->
                <section v-if="showHistory" aria-label="Earlier conversations">
                    <h3 class="text-h6 font-weight-bold text-high-emphasis mb-1">Earlier conversations</h3>
                    <v-switch
                        :model-value="store.keepsHistory" color="primary" density="compact" hide-details inset class="mb-1" :loading="working === 'keep' && 'primary'" :disabled="!!working"
                        label="Keep my history" @update:model-value="(v: boolean | null) => during('keep', () => store.setKeepHistory(!!v))"
                    />
                    <p class="text-caption text-subtle mb-4">
                        {{ store.keepsHistory ? 'Questions and answers are kept for 12 months so you can come back to them. Only you can see them.' : 'Off: conversations end when you close or refresh the page.' }}
                    </p>
                    <v-skeleton-loader v-if="store.conversations === null" type="list-item-two-line@3" />
                    <p v-else-if="!store.conversations.length" class="text-body-2 text-subtle">Nothing kept yet.</p>
                    <ul v-else class="history d-flex flex-column ga-2">
                        <li v-for="c in store.conversations" :key="c.id" class="d-flex align-center ga-1">
                            <button type="button" class="suggestion flex-grow-1 min-width-0" :disabled="!!working" :aria-busy="working === c.id" @click="openConversation(c.id)">
                                <v-progress-linear v-if="working === c.id" indeterminate color="primary" height="2" class="mb-1" />
                                <span class="d-block text-body-2 text-high-emphasis text-truncate">{{ c.title }}</span>
                                <span class="d-block font-mono text-caption text-subtle">{{ c.surface === 'planner' ? 'Plan' : 'Assistant' }} · {{ when(c.lastAt) }} · {{ c.exchanges }} {{ c.exchanges === 1 ? 'question' : 'questions' }}</span>
                            </button>
                            <v-btn icon="mdi-delete-outline" size="small" variant="text" :loading="working === `delete-${c.id}`" :disabled="!!working" :aria-label="'Delete ' + c.title" @click="during(`delete-${c.id}`, () => store.deleteConversation(c.id))" />
                        </li>
                    </ul>
                </section>

                <template v-else-if="!store.messages.length">
                    <template v-if="onMarkets">
                        <h3 class="text-h6 font-weight-bold text-high-emphasis mb-1">Ask about your investments</h3>
                        <p class="text-body-2 text-muted mb-6">
                            How your holdings and the stocks you watch have moved, what they've filed and when they report, and the economy's numbers. Every figure says where it's from and when. Facts only: it won't tell you what to buy or sell.
                        </p>
                    </template>
                    <template v-else>
                        <h3 class="text-h6 font-weight-bold text-high-emphasis mb-1">Ask about your money</h3>
                        <p class="text-body-2 text-muted mb-6">
                            Plain questions about your spending, budget, bills, goals and debt. Answers come from your linked accounts, with links to the transactions behind them.
                        </p>
                    </template>
                    <section v-for="g in shownSuggestions" :key="g.title" class="mb-5">
                        <h4 class="group-label mb-2">{{ g.title }}</h4>
                        <div class="d-flex flex-column ga-2">
                            <button v-for="q in g.questions" :key="q" type="button" class="suggestion text-body-2" :disabled="store.outOfQuestions" @click="send(q)">{{ q }}</button>
                        </div>
                    </section>
                </template>

                <div v-else class="d-flex flex-column ga-5" aria-live="polite">
                    <template v-for="(m, i) in store.messages" :key="m.id">
                        <div v-if="m.role === 'user'" class="question text-body-2">{{ m.text }}</div>
                        <AssistantMessage
                            v-else-if="m.role === 'assistant'"
                            :reply="m.reply"
                            :last="i === store.messages.length - 1"
                            :disabled="store.sending || store.outOfQuestions"
                            @ask="send"
                            @navigate="onNavigate"
                        />
                        <div v-else class="notice d-flex ga-3 pa-4" :class="`notice--${m.kind}`" role="alert">
                            <v-icon size="20" :color="m.kind === 'limit' ? 'warning' : undefined" class="flex-shrink-0">
                                {{ m.kind === 'limit' ? 'mdi-clock-outline' : 'mdi-alert-circle-outline' }}
                            </v-icon>
                            <span class="text-body-2">{{ m.text }}</span>
                        </div>
                    </template>

                    <div v-if="store.sending" role="status" class="working pa-4">
                        <div class="d-flex align-center ga-3 text-body-2 text-high-emphasis">
                            <span class="dots" aria-hidden="true"><span /><span /><span /></span>
                            {{ onMarkets ? 'Looking up the figures' : 'Looking through your accounts' }}
                        </div>
                        <p class="text-caption text-subtle mt-1 mb-0">{{ onMarkets ? 'Usually 10 to 40 seconds' : 'Usually 5 to 15 seconds' }}</p>
                    </div>
                </div>
            </div>

            <form class="composer px-4 pt-3 pb-4" @submit.prevent="send(draft)">
                <!-- On a briefing's page: what the question is about. The server reads the briefing; only its id and the item go. -->
                <div v-if="briefingHere" class="d-flex align-center mb-2 min-width-0">
                    <v-chip
                        size="small" variant="tonal" color="primary" prepend-icon="mdi-newspaper-variant-outline" class="about"
                        :closable="focusItem != null" close-label="Ask about the whole briefing"
                        @click:close="store.briefingFocus = { briefing: briefingHere, item: null, heading: null }"
                    >
                        <span class="text-truncate">{{ focusItem != null ? `About item ${focusItem.item}${focusItem.heading ? `, ${focusItem.heading}` : ''}` : 'About this briefing' }}</span>
                    </v-chip>
                </div>
                <v-textarea
                    ref="input"
                    v-model="draft"
                    rows="1" max-rows="5" auto-grow
                    maxlength="500"
                    variant="outlined" density="comfortable" color="primary" hide-details
                    class="field"
                    aria-label="Ask about your money"
                    :placeholder="store.outOfQuestions ? 'Back after midnight' : store.messages.length ? 'Ask a follow-up' : onMarkets ? 'Ask about your investments or a stock' : 'Ask about your spending, budget or goals'"
                    :disabled="store.outOfQuestions"
                    @keydown.enter.exact.prevent="send(draft)"
                >
                    <template #append-inner>
                        <v-btn
                            type="submit" icon="mdi-arrow-up" color="primary" variant="flat" rounded="lg" size="small"
                            aria-label="Send" :loading="store.sending" :disabled="!draft.trim() || store.outOfQuestions"
                        />
                    </template>
                </v-textarea>
                <p class="text-caption text-subtle text-center mt-2 mb-0">
                    Reads only your linked accounts. Changes happen only when you confirm them.
                </p>
            </form>
        </div>

        <!-- What a confirm or undo did, like the pages' own snackbars -->
        <v-snackbar :model-value="!!store.snack" location="top" :timeout="3500" rounded="lg" role="status" @update:model-value="v => { if (!v) store.snack = null }">
            <span class="d-flex align-center ga-2"><v-icon color="success" size="18">mdi-check-circle</v-icon>{{ store.snack }}</span>
        </v-snackbar>
    </v-navigation-drawer>
</template>

<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useDisplay } from 'vuetify'
import { useAssistantStore } from '@/store/assistant'
import { useAuthStore } from '@/store/auth'

const store = useAssistantStore()
const auth = useAuthStore()
const route = useRoute()
const { smAndDown, width } = useDisplay()

const draft = ref('')
const showHistory = ref(false)

function toggleHistory () {
    showHistory.value = !showHistory.value
    if (showHistory.value) store.fetchConversations()
}

/** What the history list is doing: opening one (its id), deleting one, or turning history on or off */
const working = ref<string | null>(null)
async function during (what: string, action: () => Promise<unknown>) {
    working.value = what
    await action()
    working.value = null
}

async function openConversation (id: string) {
    await during(id, () => store.openConversation(id))
    showHistory.value = false
}

// A conversation opened from a page's link, or a first answer while the list was open: show it
watch(() => store.conversationId, id => { if (id) showHistory.value = false })

const when = (iso: string) => new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
const scroller = ref<HTMLElement | null>(null)
const input = ref<{ focus: () => void, $el?: HTMLElement } | null>(null)

const suggestions = [
    { title: 'Payday', questions: ['What do I pay this payday?', 'Will checking run low before my next paycheck?', 'What was left over last month?'] },
    { title: 'Spending', questions: ['How much have I spent at Starbucks total?', 'Is my grocery spending pretty steady?', 'Where did my money go last month?'] },
    { title: 'Budget', questions: ['Am I on track this month?', 'How much can I still spend on restaurants?'] },
    { title: 'Bills, goals and debt', questions: ['Did any of my subscriptions go up?', 'Am I on track for my goals?', 'When will my debt be paid off?', 'What if I paid $50 more a month on it?'] },
]

/** The path's parts after /markets: ['stocks', 'ACME'], ['congress', 'members', 'A000001'], ['news'] */
const marketPath = computed(() => route.path.split('/').filter(Boolean).slice(1).map(p => { try { return decodeURIComponent(p) } catch { return '' } }))

/** On Markets: the stock whose page is open, or none */
const stockSymbol = computed(() => {
    const [kind, s] = marketPath.value
    return onMarkets.value && kind === 'stocks' && s && /^[A-Za-z0-9.-]{1,12}$/.test(s) ? s.toUpperCase() : null
})

/** On Congress pages: questions about members' trades. A member's page tells the assistant which member. */
const congressSuggestions = computed(() => {
    const [first, second] = marketPath.value
    if (!onMarkets.value || first !== 'congress') return []
    return second === 'members'
        ? [{ title: 'This member', questions: ['What has this member traded lately?', 'Did this member trade anything I hold?', 'What committees is this member on?'] }]
        : [{ title: 'Congress trades', questions: ['Which members of Congress traded stocks I own?', 'How many trades did each party report this quarter?', 'How long do members take to disclose their trades?', 'Did members on Armed Services trade defense stocks?'] }]
})

const marketSuggestions = computed(() => [
    ...(briefingHere.value
        ? [{ title: 'This briefing', questions: ['What has changed since this briefing?', 'How have my holdings done since this briefing?', 'What’s coming up this week?'] }]
        : []),
    ...congressSuggestions.value,
    ...(marketPath.value[0] === 'scanners'
        ? [{ title: 'Your scanners', questions: ['What did my scanners find lately?', 'Which of my open signals have something against them?', 'How have my scanners done so far?'] }]
        : []),
    ...(stockSymbol.value
        ? [{ title: stockSymbol.value, questions: [`How has ${stockSymbol.value} done this year against SPY?`, `When does ${stockSymbol.value} report next?`, `What has ${stockSymbol.value} filed lately?`, `What do analysts say about ${stockSymbol.value}?`] }]
        : []),
    { title: 'Your investments', questions: ['How did my portfolio do this month?', 'How concentrated am I, by industry?', 'What’s new in my stocks this week?'] },
    { title: 'Markets', questions: ['What’s the Fed’s rate, and when’s the next inflation report?', 'How has SPY done this year?'] },
    { title: 'Your money', questions: ['What do I pay this payday?'] },
])

const shownSuggestions = computed(() => onMarkets.value ? marketSuggestions.value : suggestions)

// Whether the person can use it (signed in, with budget access, and switched on)
watch(() => auth.signedIn, signedIn => { if (signedIn) store.fetchUsage() }, { immediate: true })

/** Pages that tell the assistant what you were looking at */
const Pages = ['payday', 'budget', 'transactions', 'debt', 'months', 'goals', 'plan']
/** Markets' pages, by their path after /markets, as the assistant knows them */
const MarketPages: Record<string, string> = {
    '': 'markets', watch: 'markets-watch', news: 'markets-news', calendar: 'markets-calendar', congress: 'markets-congress', briefings: 'markets-briefings',
}

const onMarkets = computed(() => route.path.split('/')[1] === 'markets')

/** On a briefing's page (/markets/briefings/:id), its id */
const briefingHere = computed(() => {
    const [first, id] = marketPath.value
    return onMarkets.value && first === 'briefings' && id && /^[A-Za-z0-9_-]{22}$/.test(id) ? id : null
})

/** The item "Ask about this" was tapped on, when it's on this briefing */
const focusItem = computed(() => {
    const f = store.briefingFocus
    return f && f.briefing === briefingHere.value && f.item != null ? f : null
})

// Another page: the next question isn't about that item any more
watch(briefingHere, (now, before) => { if (now !== before) store.briefingFocus = null })

type PageContext = { page: string | null, month: string | null, symbol?: string | null, bioguide?: string | null, briefing?: string | null, item?: number | null }

function pageContext (): PageContext {
    if (onMarkets.value) {
        const [first, second, id] = marketPath.value
        if (first === 'stocks') return { page: 'markets-stock', month: null, symbol: stockSymbol.value }
        if (briefingHere.value) return { page: 'markets-briefing', month: null, briefing: briefingHere.value, item: focusItem.value?.item ?? null }
        if (first === 'scanners') return { page: second === 'signals' ? 'markets-signal' : 'markets-scanners', month: null }
        if (first === 'congress' && second === 'members') return { page: 'markets-member', month: null, bioguide: id && /^[A-Z]\d{6}$/.test(id) ? id : null }
        return { page: MarketPages[first ?? ''] ?? 'markets', month: null }
    }
    const page = route.path.split('/')[1] ?? ''
    const month = typeof route.query.month === 'string' && /^\d{4}-\d{2}$/.test(route.query.month) ? route.query.month : null
    return Pages.includes(page) ? { page, month } : { page: null, month: null }
}

/**
 * A question a page asked for. A starter is sent with this page's context; "Ask about this" puts the question in the box
 * and waits for the person to send or change it (as does a starter while another question is on its way).
 */
watch(() => store.pending, pending => {
    if (!pending) return
    store.pending = null
    showHistory.value = false
    if (pending.send && !store.sending && !store.outOfQuestions) {
        send(pending.text)
        return
    }
    draft.value = pending.text
    nextTick(() => {
        input.value?.focus()
        // The cursor at the end, ready to send or to add to
        const box = input.value?.$el?.querySelector('textarea')
        box?.setSelectionRange(box.value.length, box.value.length)
    })
})

async function send (question: string) {
    const text = question.trim()
    if (!text || store.sending || store.outOfQuestions) return
    draft.value = ''
    const { page, month, symbol, bioguide, briefing, item } = pageContext()
    await store.ask(text, page, month, { symbol, bioguide, briefing, item })
}

/** Links close the drawer on a phone, where it covers the page */
function onNavigate () {
    if (smAndDown.value) store.toggle(false)
}

// Keep the newest message in view, and put the cursor in the box when the drawer opens
watch(() => [store.messages.length, store.sending], () => nextTick(() => {
    scroller.value?.scrollTo({ top: scroller.value.scrollHeight, behavior: 'smooth' })
}))
watch(() => store.open, open => { if (open) nextTick(() => input.value?.focus()) })
</script>

<style scoped>
.assistant :deep(.v-navigation-drawer__content) {
    overflow: hidden;
}

.fill {
    height: 100%;
}

.head {
    border-bottom: 1px solid rgb(var(--v-theme-border));
}

.badge {
    display: grid;
    place-items: center;
    width: 32px;
    height: 32px;
    flex: none;
    border-radius: 10px;
    color: rgb(var(--v-theme-primary));
    background: rgba(var(--v-theme-primary), 0.14);
}

.min-width-0 {
    min-width: 0;
}

.about {
    max-width: 100%;
}

.body {
    overflow-y: auto;
    min-height: 0;
}

.group-label {
    font-family: var(--font-mono, monospace);
    font-size: 11px;
    font-weight: 500;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: rgb(var(--v-theme-subtle));
}

.suggestion {
    text-align: left;
    min-height: 44px;
    padding: 10px 14px;
    border-radius: 12px;
    border: 1px solid rgb(var(--v-theme-border));
    background: rgb(var(--v-theme-surface-raised));
    color: rgb(var(--v-theme-on-surface));
    cursor: pointer;
}

.suggestion:hover:not(:disabled),
.suggestion:focus-visible {
    border-color: rgb(var(--v-theme-primary));
    outline: none;
}

.suggestion:disabled {
    opacity: 0.5;
    cursor: default;
}

.question {
    align-self: flex-end;
    max-width: 85%;
    padding: 10px 14px;
    border-radius: 14px 14px 4px 14px;
    line-height: 1.45;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
    color: rgb(var(--v-theme-on-surface-variant));
    background: rgb(var(--v-theme-surface-variant));
}

.notice {
    border-radius: 12px;
    background: rgb(var(--v-theme-surface-raised));
}

.notice--limit {
    background: rgba(var(--v-theme-warning), 0.1);
    border: 1px solid rgba(var(--v-theme-warning), 0.35);
}

.working {
    border-radius: 12px;
    background: rgb(var(--v-theme-surface-raised));
}

.dots {
    display: inline-flex;
    gap: 4px;
}

.dots span {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: rgb(var(--v-theme-primary));
    animation: pulse 1.2s ease-in-out infinite;
}

.dots span:nth-child(2) {
    animation-delay: 0.2s;
}

.dots span:nth-child(3) {
    animation-delay: 0.4s;
}

@keyframes pulse {
    0%, 100% { opacity: 0.25; }
    50% { opacity: 1; }
}

@media (prefers-reduced-motion: reduce) {
    .dots span {
        animation: none;
        opacity: 0.7;
    }
}

.composer {
    border-top: 1px solid rgb(var(--v-theme-border));
}

.field :deep(textarea) {
    font-size: 0.875rem;
}

/* Send stays beside the last line as the question grows */
.field :deep(.v-field__append-inner) {
    align-items: flex-end;
    padding: 6px 0;
}

.history {
    list-style: none;
    padding: 0;
    margin: 0;
}
</style>
