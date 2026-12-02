<template>
    <v-breadcrumbs :items="breadcrumbs" class="px-4 pt-4 font-mono text-caption"></v-breadcrumbs>

    <PageHero eyebrow="> finance / views" tone="teal" art="arcs" compact>
        <h1 class="hero-title font-weight-bold mb-2">Views</h1>
        <p class="text-body-2 hero-label mb-0">
            Ask to see something and get a page of live numbers for it. Save the ones you want to come back to; pinned ones show first.
        </p>
    </PageHero>

    <v-container class="body py-6">
        <div class="d-flex flex-column ga-8">
            <PlanWorkspace page="plan" placeholder="What do you want to see? “Costco each month this year”, “my cards this month”…" :examples="examples" />

            <section class="card">
                <header class="px-5 py-3 head">
                    <h2 class="text-subtitle-1 font-weight-bold text-high-emphasis mb-0">Saved views</h2>
                </header>
                <p v-if="!planner.views.length" class="text-body-2 text-subtle pa-5 mb-0">None yet. Ask for one above, then tap “Save view”.</p>
                <ul v-else class="plain">
                    <li v-for="v in planner.views" :key="v.id" class="d-flex align-center ga-2 pr-3">
                        <router-link :to="`/views/${v.id}`" class="row d-flex align-center ga-3 px-5 py-3 flex-grow-1 min-width-0">
                            <v-icon size="18" :class="v.pinned ? 'text-primary' : 'text-subtle'">{{ v.pinned ? 'mdi-pin' : 'mdi-view-dashboard-outline' }}</v-icon>
                            <span class="flex-grow-1 text-body-2 text-high-emphasis text-truncate">{{ v.title }}</span>
                            <span class="font-mono text-caption text-subtle">{{ v.blocks }} blocks</span>
                        </router-link>
                        <v-btn icon="mdi-delete-outline" size="small" variant="text" :aria-label="`Delete ${v.title}`" @click="remove(v.id)" />
                    </li>
                </ul>
            </section>
        </div>
    </v-container>
</template>

<script lang="ts" setup>
import { onMounted } from 'vue'
import { usePlannerStore } from '@/store/planner'
import plannerService from '@/services/planner.service'

const planner = usePlannerStore()
const breadcrumbs = [
    { title: 'HOME', disabled: false, to: '/' },
    { title: 'PLAN', disabled: false, to: '/plan' },
    { title: 'VIEWS', disabled: true },
]
const examples = [
    'Show me what I spend at Costco each month',
    'Make me a dashboard of my cards and debt payoff',
    'Show me where my money went this month',
]

onMounted(() => planner.fetchViews())

async function remove (id: string) {
    await plannerService.deleteView(id)
    await planner.fetchViews()
}
</script>

<style scoped>
.body {
    max-width: 1280px;
}

.card {
    border-radius: 12px;
    border: 1px solid rgb(var(--v-theme-border));
    background: rgb(var(--v-theme-surface));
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

.row {
    color: inherit;
    text-decoration: none;
}

.row:hover,
.row:focus-visible {
    background: rgb(var(--v-theme-surface-raised));
    outline: none;
}

.min-width-0 {
    min-width: 0;
}

.hero-title {
    font-size: clamp(1.6rem, 1.5vw + 1rem, 2.2rem);
    line-height: 1.1;
}

.hero-label {
    opacity: 0.72;
}
</style>
