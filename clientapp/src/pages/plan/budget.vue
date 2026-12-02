<template>
    <v-breadcrumbs :items="breadcrumbs" class="px-4 pt-4 font-mono text-caption"></v-breadcrumbs>

    <PageHero eyebrow="> finance / plan / budget" tone="plum" art="arcs" compact>
        <h1 class="hero-title font-weight-bold mb-2">Budget builder</h1>
        <p class="text-body-2 hero-label mb-0">
            Describe the month you want. Every target comes back as a draft with a reason under it, shown right in the budget below. Same budget as the
            <router-link to="/budget" class="hero-link">Budget page</router-link>.
        </p>
        <div class="d-flex flex-wrap align-center ga-2 mt-5">
            <v-btn icon="mdi-chevron-left" size="small" variant="outlined" color="hero-ink" aria-label="Previous month" @click="step(-1)" />
            <span class="font-mono text-body-1 font-weight-bold month">{{ monthTitle }}</span>
            <v-btn icon="mdi-chevron-right" size="small" variant="outlined" color="hero-ink" aria-label="Next month" @click="step(1)" />
        </div>
    </PageHero>

    <v-container class="body py-6">
        <div class="d-flex flex-column ga-8">
            <PlanWorkspace page="plan-budget" :page-month="pageMonth" :placeholder="`Describe ${monthTitle}’s budget…`" :examples="examples" :category-ids="categoryIds" />

            <v-alert v-if="budget.error" type="warning" variant="tonal" density="compact">{{ budget.error }}</v-alert>
            <v-skeleton-loader v-if="!m && budget.loading" type="table" />

            <!-- The month, with the open draft's targets shown in place -->
            <section v-else-if="m" class="card">
                <header class="d-flex flex-wrap align-center justify-space-between ga-2 px-5 py-3 head">
                    <div>
                        <h2 class="text-subtitle-1 font-weight-bold text-high-emphasis mb-0">{{ monthTitle }}</h2>
                        <p class="text-caption text-subtle mb-0">
                            <template v-if="draftTargets.size">Highlighted lines are in the draft and change when you apply it.</template>
                            <template v-else>Targets as they are now.</template>
                        </p>
                    </div>
                    <dl class="totals">
                        <div><dt>Income</dt><dd>{{ money(m.income.total) }}</dd></div>
                        <div><dt>Set aside</dt><dd>{{ money(m.committed) }}</dd></div>
                        <div><dt>Not yet assigned</dt><dd :class="{ 'text-error': unassignedAfter < 0 }">{{ money(m.unassigned) }}<template v-if="draftTargets.size"> → {{ money(unassignedAfter) }}</template></dd></div>
                    </dl>
                </header>
                <div class="scroll">
                    <table class="table text-body-2">
                        <thead class="font-mono text-caption text-subtle">
                            <tr><th scope="col" class="pl-5">Category</th><th scope="col" class="text-right">Spent</th><th scope="col" class="text-right pr-5">Target</th></tr>
                        </thead>
                        <tbody>
                            <tr v-for="l in lines" :key="l.categoryId" :class="{ changed: draftTargets.has(l.name) }">
                                <td class="pl-5">
                                    <span class="d-flex align-center ga-2">
                                        <v-icon size="18" class="text-subtle">{{ l.icon ?? 'mdi-tag-outline' }}</v-icon>
                                        <span class="text-high-emphasis">{{ l.name }}</span>
                                    </span>
                                    <span v-if="draftTargets.get(l.name)?.note" class="d-block text-caption text-subtle why">{{ draftTargets.get(l.name)?.note }}</span>
                                </td>
                                <td class="text-right font-mono">{{ money(l.spent) }}</td>
                                <td class="text-right font-mono pr-5">
                                    <template v-if="draftTargets.has(l.name)">
                                        <s class="text-subtle mr-2">{{ target(l.target) }}</s><span class="after">{{ draftTargets.get(l.name)?.after }}</span>
                                    </template>
                                    <span v-else class="text-high-emphasis">{{ l.target ? target(l.target) : '—' }}</span>
                                </td>
                            </tr>
                        </tbody>
                    </table>
                </div>
            </section>
        </div>
    </v-container>
</template>

<script lang="ts" setup>
import { computed, onMounted, watch } from 'vue'
import { useBudgetStore } from '@/store/budget'
import { usePlannerStore } from '@/store/planner'
import { money, monthLabel, target } from '@/composables/budgetFormat'

const budget = useBudgetStore()
const planner = usePlannerStore()
const breadcrumbs = [
    { title: 'HOME', disabled: false, to: '/' },
    { title: 'PLAN', disabled: false, to: '/plan' },
    { title: 'BUDGET BUILDER', disabled: true },
]

onMounted(() => budget.fetchMonth())
watch(() => planner.draft?.status, status => { if (status === 'confirmed' || status === 'undone') budget.fetchMonth() })

const m = computed(() => budget.data)
const pageMonth = computed(() => `${budget.year}-${String(budget.month).padStart(2, '0')}`)
const monthTitle = computed(() => monthLabel(pageMonth.value))

const examples = computed(() => [
    `Build ${monthTitle.value} from my last 3 months`,
    'Keep dining under $400 and put $300 toward property taxes',
    'Same as last month, but $200 less on shopping',
])

function step (by: number) {
    const date = new Date(budget.year, budget.month - 1 + by, 1)
    budget.go(date.getFullYear(), date.getMonth() + 1)
}

/** Category ids by name, so the draft panel can change a target line */
const categoryIds = computed(() => Object.fromEntries((m.value?.lines ?? []).map(l => [l.name, l.categoryId])))

/** The open draft's targets for this month, by category name */
const draftTargets = computed(() => {
    const map = new Map<string, { after: string, note: string | null }>()
    const draft = planner.draft
    if (draft?.status !== 'proposed') return map
    for (const a of draft.actions) {
        if (a.kind !== 'Targets' || a.status !== 'proposed' || !a.title.endsWith(monthTitle.value)) continue
        for (const c of a.changes) map.set(c.label, { after: c.after, note: c.note ?? null })
    }
    return map
})

const amount = (text: string) => Number(text.replace(/[^0-9.]/g, ''))
const unassignedAfter = computed(() => {
    const data = m.value
    if (!data) return 0
    let delta = 0
    for (const l of data.lines) {
        const t = draftTargets.value.get(l.name)
        if (t) delta += amount(t.after) - l.target
    }
    return data.unassigned - delta
})

/** Lines in the draft first, then the rest by group as the Budget page orders them */
const lines = computed(() => {
    const list = [...(m.value?.lines ?? [])]
    return list.sort((a, b) => Number(draftTargets.value.has(b.name)) - Number(draftTargets.value.has(a.name)))
})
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

.totals {
    display: flex;
    flex-wrap: wrap;
    gap: 4px 28px;
    margin: 0;
}

.totals dt {
    font-family: var(--font-mono, monospace);
    font-size: 11px;
    letter-spacing: 0.05em;
    text-transform: uppercase;
    color: rgb(var(--v-theme-subtle));
}

.totals dd {
    margin: 0;
    font-family: var(--font-mono, monospace);
    font-weight: 700;
    color: rgb(var(--v-theme-on-surface));
}

.scroll {
    overflow-x: auto;
}

.table {
    width: 100%;
    min-width: 520px;
    border-collapse: collapse;
}

.table th {
    font-weight: 500;
    text-align: left;
    padding: 8px 12px 8px 0;
    text-transform: uppercase;
    letter-spacing: 0.04em;
}

.table td {
    padding: 10px 12px 10px 0;
    border-top: 1px solid rgb(var(--v-theme-border));
    vertical-align: top;
}

.table .text-right {
    text-align: right;
}

.changed {
    background: rgba(var(--v-theme-primary), 0.06);
}

.why {
    margin-left: 26px;
}

.after {
    color: rgb(var(--v-theme-on-surface));
    font-weight: 700;
    padding: 1px 6px;
    border-radius: 5px;
    background: rgba(var(--v-theme-primary), 0.14);
}

.month {
    min-width: 150px;
    text-align: center;
}

.hero-title {
    font-size: clamp(1.6rem, 1.5vw + 1rem, 2.2rem);
    line-height: 1.1;
}

.hero-label {
    opacity: 0.72;
}

.hero-link {
    color: inherit;
}
</style>
