<template>
    <v-breadcrumbs :items="breadcrumbs" class="px-4 pt-4 font-mono text-caption"></v-breadcrumbs>

    <PageHero eyebrow="> finance / plan" tone="plum" art="arcs" compact>
        <h1 class="hero-title font-weight-bold mb-2">Plan</h1>
        <p class="text-body-2 hero-label mb-0">
            Say what you want in plain words. You get a draft of every change, worked out from your accounts, and nothing changes until you apply it.
        </p>
        <nav class="d-flex flex-wrap ga-2 mt-5" aria-label="Plan pages">
            <v-btn v-for="l in tools" :key="l.to" :to="l.to" color="hero-ink" variant="outlined" rounded="pill" size="small" class="text-none" :prepend-icon="l.icon">{{ l.title }}</v-btn>
        </nav>
    </PageHero>

    <v-container class="body py-6">
        <div class="d-flex flex-column ga-8">
            <!-- Notices: things that happened since the last sync that a plan should know about (§7) -->
            <section v-if="store.notices.length" aria-label="Worth knowing" class="d-flex flex-column ga-2">
                <article v-for="n in store.notices" :key="n.key" class="notice d-flex flex-wrap align-start ga-3 pa-4" :class="`notice--${n.tone}`">
                    <v-icon size="20" :color="n.tone === 'warning' ? 'warning' : 'info'" class="flex-shrink-0 mt-1">{{ n.tone === 'warning' ? 'mdi-alert-outline' : 'mdi-bell-outline' }}</v-icon>
                    <div class="flex-grow-1 min-width-0">
                        <h2 class="text-body-1 font-weight-bold text-high-emphasis mb-1">{{ n.title }}</h2>
                        <p class="text-body-2 text-muted mb-0">{{ n.text }}</p>
                    </div>
                    <div class="d-flex flex-wrap align-center ga-2">
                        <v-btn v-if="n.ask" size="small" color="primary" variant="tonal" class="text-none" :disabled="planner.sending" @click="workspace?.send(n.ask)">Update the plan</v-btn>
                        <v-btn v-if="n.link" size="small" variant="text" class="text-none" :to="n.link.to">{{ n.link.label }}</v-btn>
                        <v-btn icon="mdi-close" size="small" variant="text" :aria-label="`Dismiss: ${n.title}`" @click="store.dismissNotice(n.key)" />
                    </div>
                </article>
            </section>

            <PlanWorkspace ref="workspace" page="plan" placeholder="What do you want to plan? A payoff, a month’s budget, a view of your spending…" :examples="examples" />

            <div class="lists">
                <section class="card">
                    <header class="d-flex align-center justify-space-between px-5 py-3 head">
                        <h2 class="text-subtitle-1 font-weight-bold text-high-emphasis mb-0">Recent drafts</h2>
                        <span class="font-mono text-caption text-subtle">last 7 days</span>
                    </header>
                    <p v-if="!store.drafts.length" class="text-body-2 text-subtle pa-5 mb-0">Drafts you ask for show up here. Each one stays open for 24 hours, and an applied one can be undone for 24 hours.</p>
                    <ul v-else class="plain">
                        <li v-for="d in store.drafts" :key="d.id">
                            <button type="button" class="row-btn d-flex align-center ga-3 px-5 py-3" @click="store.openDraft(d.id)">
                                <span class="flex-grow-1 min-width-0 text-left">
                                    <span class="d-block text-body-2 text-high-emphasis text-truncate">{{ d.title }}</span>
                                    <span class="d-block font-mono text-caption text-subtle">{{ d.changes }} {{ d.changes === 1 ? 'change' : 'changes' }} · {{ when(d.createdAt) }}</span>
                                </span>
                                <v-chip size="x-small" variant="tonal" :color="d.status === 'confirmed' ? 'success' : d.status === 'proposed' ? 'primary' : undefined" class="font-mono">{{ statusWord(d.status) }}</v-chip>
                            </button>
                        </li>
                    </ul>
                </section>

                <section class="card">
                    <header class="d-flex align-center justify-space-between px-5 py-3 head">
                        <h2 class="text-subtitle-1 font-weight-bold text-high-emphasis mb-0">Your views</h2>
                        <router-link to="/views" class="text-body-2 text-primary">All views</router-link>
                    </header>
                    <p v-if="!store.views.length" class="text-body-2 text-subtle pa-5 mb-0">Ask to see something, like “Show me what I spend at Costco each month”, and save the view to find it here.</p>
                    <ul v-else class="plain">
                        <li v-for="v in store.views.slice(0, 6)" :key="v.id">
                            <router-link :to="`/views/${v.id}`" class="row-btn d-flex align-center ga-3 px-5 py-3">
                                <v-icon size="18" class="text-subtle">{{ v.pinned ? 'mdi-pin' : 'mdi-view-dashboard-outline' }}</v-icon>
                                <span class="flex-grow-1 text-body-2 text-high-emphasis text-truncate">{{ v.title }}</span>
                                <span class="font-mono text-caption text-subtle">{{ v.blocks }} blocks</span>
                            </router-link>
                        </li>
                    </ul>
                </section>
            </div>
        </div>
    </v-container>
</template>

<script lang="ts" setup>
import { onMounted, ref } from 'vue'
import { usePlannerStore } from '@/store/planner'
import PlanWorkspace from '@/components/Plan/PlanWorkspace.vue'

const store = usePlannerStore()
const planner = store
const workspace = ref<InstanceType<typeof PlanWorkspace> | null>(null)

const breadcrumbs = [
    { title: 'HOME', disabled: false, to: '/' },
    { title: 'DASHBOARD', disabled: false, to: '/dashboard' },
    { title: 'PLAN', disabled: true },
]

const tools = [
    { title: 'Payoff planner', to: '/plan/debt', icon: 'mdi-chart-timeline-variant' },
    { title: 'Budget builder', to: '/plan/budget', icon: 'mdi-wallet-outline' },
    { title: 'Cards', to: '/cards', icon: 'mdi-credit-card-outline' },
    { title: 'Views', to: '/views', icon: 'mdi-view-dashboard-outline' },
]

const examples = [
    'I moved $14,100 to a 0% balance transfer card until Sep 2028. How much a month to finish on time?',
    'Build this month’s budget from my last 3 months, with dining under $400',
    'Did my debt go down this month?',
    'Show me what I spend at Costco each month',
]

onMounted(() => {
    store.fetchNotices()
    store.fetchDrafts()
    store.fetchViews()
})

const when = (iso: string) => new Date(iso).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
const statusWord = (s: string) => ({ proposed: 'Open', confirmed: 'Applied', cancelled: 'Discarded', expired: 'Expired', undone: 'Undone', failed: 'Not applied' })[s] ?? s
</script>

<style scoped>
.body {
    max-width: 1280px;
}

.min-width-0 {
    min-width: 0;
}

.notice {
    border-radius: 12px;
    border: 1px solid rgb(var(--v-theme-border));
    background: rgb(var(--v-theme-surface));
}

.notice--warning {
    border-color: rgba(var(--v-theme-warning), 0.45);
    background: rgba(var(--v-theme-warning), 0.06);
}

.lists {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 24px;
}

@media (min-width: 960px) {
    .lists {
        grid-template-columns: repeat(2, minmax(0, 1fr));
    }
}

.card {
    border-radius: 12px;
    border: 1px solid rgb(var(--v-theme-border));
    background: rgb(var(--v-theme-surface));
    min-width: 0;
}

.head {
    border-bottom: 1px solid rgb(var(--v-theme-border));
}

.plain {
    list-style: none;
    margin: 0;
    padding: 0;
}

.plain li + li {
    border-top: 1px solid rgb(var(--v-theme-border));
}

.row-btn {
    width: 100%;
    font: inherit;
    color: inherit;
    text-decoration: none;
    background: transparent;
    cursor: pointer;
}

.row-btn:hover,
.row-btn:focus-visible {
    background: rgb(var(--v-theme-surface-raised));
    outline: none;
}

.hero-title {
    font-size: clamp(1.6rem, 1.5vw + 1rem, 2.2rem);
    line-height: 1.1;
}

.hero-label {
    opacity: 0.72;
}
</style>
