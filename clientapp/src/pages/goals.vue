<route lang="yaml">
meta:
  layout: money
</route>

<template>
    <MoneyPage title="Savings goals" :sub="sub" :error="store.error" :loading="!d && store.loading">
        <template #actions><v-btn color="primary" prepend-icon="mdi-plus" @click="editing = {}">New goal</v-btn></template>

        <template v-if="d">
            <dl v-if="d.goals.length" class="figs">
                <div><dt>Needed this month</dt><dd>{{ dollars(d.neededThisMonth) }}</dd><small>{{ paused ? 'For goals that aren’t paused' : 'Across all goals' }}</small></div>
                <div><dt>Saved so far</dt><dd>{{ dollars(d.totalSaved) }}</dd></div>
            </dl>
            <v-alert v-for="a in overClaimed" :key="a.financialAccountId" type="warning" variant="tonal" density="compact">
                Goals kept in {{ a.name }} add up to {{ money(a.allocated) }}, but it holds {{ money(a.balance) }}. Some of that money isn’t really there.
            </v-alert>

            <div v-if="!d.goals.length" class="card pa-6 text-center">
                <v-icon size="36" class="text-subtle mb-2">mdi-piggy-bank-outline</v-icon>
                <p class="text-body-1 text-high-emphasis mb-1">No goals yet</p>
                <p class="text-body-2 text-muted mb-4">Property taxes, insurance, gifts, an emergency fund: anything you know is coming.</p>
                <v-btn color="primary" variant="flat" class="text-none" prepend-icon="mdi-plus" @click="editing = {}">New goal</v-btn>
            </div>

            <div class="goals">
                <article v-for="g in d.goals" :key="g.savingsGoalId" class="card pa-5 d-flex flex-column">
                    <div class="d-flex align-start ga-3 mb-4">
                        <span class="icon-box"><v-icon class="text-muted">{{ g.icon ?? 'mdi-piggy-bank-outline' }}</v-icon></span>
                        <div class="flex-grow-1 min-width-0">
                            <h2 class="text-subtitle-1 font-weight-bold text-high-emphasis text-truncate">{{ g.name }}</h2>
                            <p class="text-caption text-subtle mb-0">Due {{ fullDate(g.dueDate) }}</p>
                        </div>
                        <span v-if="g.isPaused" class="tag text-medium-emphasis">Paused</span>
                        <v-chip v-else size="small" variant="tonal" :color="goalChip(g).color" :prepend-icon="goalChip(g).icon" class="flex-shrink-0">{{ goalChip(g).label }}</v-chip>
                    </div>

                    <div class="d-flex align-baseline justify-space-between mb-2">
                        <span class="text-h6 font-weight-bold text-high-emphasis">{{ money(g.saved) }}</span>
                        <span class="text-body-2 text-muted">of {{ target(g.targetAmount) }}</span>
                    </div>
                    <BudgetBar :spent="g.saved" :available="g.targetAmount" :color="g.isPaused ? 'rule' : g.status === 'Behind' || g.status === 'Overdue' ? 'error' : 'success'" :expected="g.isPaused ? null : g.expectedByNow" verb="saved" />
                    <p class="dim mt-1 mb-4">{{ g.isPaused ? 'Starts again on its own when the debt is gone.' : `Even pace today: ${money(g.expectedByNow)}` }}</p>

                    <div class="aside-box d-flex align-center justify-space-between px-3 py-2 mb-4 text-body-2">
                        <span class="text-muted">Set aside</span>
                        <span v-if="g.isPaused" class="text-high-emphasis">Nothing for now</span>
                        <span v-else-if="g.requiredMonthly > 0"><span class="font-weight-bold text-high-emphasis">{{ money(g.requiredMonthly) }}</span><span class="text-subtle">/mo × {{ g.monthsLeft }}</span></span>
                        <span v-else class="text-high-emphasis">Nothing more needed</span>
                    </div>

                    <ul class="plain text-caption text-muted d-flex flex-column ga-1 mb-4">
                        <li><v-icon size="14" class="text-subtle mr-1">mdi-repeat</v-icon>{{ cycleText(g) }}</li>
                        <li><v-icon size="14" class="text-subtle mr-1">mdi-bank-outline</v-icon>{{ whereText(g) }}</li>
                        <li v-if="g.contributedThisMonth"><v-icon size="14" class="text-subtle mr-1">mdi-check</v-icon>{{ money(g.contributedThisMonth) }} added this month</li>
                    </ul>

                    <details v-if="g.contributions.length || g.pastCycles.length" class="text-body-2 mb-4">
                        <summary class="text-muted">History</summary>
                        <ul class="plain mt-2 d-flex flex-column ga-1">
                            <li v-for="c in g.contributions" :key="c.goalContributionId" class="d-flex align-center ga-2 text-caption">
                                <span class="text-subtle date">{{ shortDate(c.date) }}</span>
                                <span class="flex-grow-1 text-muted text-truncate">{{ c.note ?? (c.source === 'Transfer' ? 'Transfer' : 'Added') }}</span>
                                <span class="text-high-emphasis">{{ money(c.amount) }}</span>
                                <v-btn icon="mdi-close" size="x-small" variant="text" :loading="removing === c.goalContributionId" :disabled="!!removing" :aria-label="`Remove ${money(c.amount)} on ${shortDate(c.date)}`" @click="remove(c.goalContributionId)" />
                            </li>
                            <li v-for="p in [...g.pastCycles].reverse()" :key="p.start" class="d-flex justify-space-between text-caption text-subtle">
                                <span>Cycle ending {{ shortDate(p.due) }}, {{ p.due.slice(0, 4) }}</span><span>{{ money(p.saved) }} of {{ target(p.target) }}</span>
                            </li>
                        </ul>
                    </details>

                    <div class="mt-auto d-flex ga-2">
                        <v-btn v-if="g.fundingMode === 'Shared'" variant="outlined" class="text-none flex-grow-1" prepend-icon="mdi-plus" @click="adding = g">Add money</v-btn>
                        <v-btn icon="mdi-pencil-outline" variant="outlined" size="small" :aria-label="`Edit ${g.name}`" @click="editing = g" />
                    </div>
                </article>
            </div>

            <section v-if="d.goals.length" class="panel">
                <h2>How this works</h2>
                <p>Each goal’s amount is what it still needed when the month began, split over the months left. It comes off your paychecks before the extra does.</p>
                <p v-if="paused">If a goal is for a bill you know is coming, edit it and choose to keep saving while you pay off debt.</p>
                <p v-else>You’re on track within 5% of a straight line from the start to the due date. The mark on each bar shows where that line is today.</p>
            </section>
        </template>
    </MoneyPage>

    <GoalDialog :goal="editing" @close="editing = null" />
    <GoalMoneyDialog :goal="adding" @close="adding = null" />
</template>

<script lang="ts" setup>
import { computed, onMounted, ref } from 'vue'
import { useGoalsStore } from '@/store/goals'
import type { Goal } from '@/services/goal.service'
import { dollars, goalChip, money, monthName, shortDate, target } from '@/composables/budgetFormat'

const store = useGoalsStore()
const editing = ref<Partial<Goal> | null>(null)
const adding = ref<Goal | null>(null)

onMounted(() => store.fetch())

/** The added money being taken back out */
const removing = ref<number | null>(null)
async function remove (id: number) {
    removing.value = id
    await store.removeContribution(id)
    removing.value = null
}

const d = computed(() => store.data)
const paused = computed(() => (d.value?.goals ?? []).some(g => g.isPaused))
const sub = computed(() => paused.value
    ? 'Paused until the debts that charge interest are paid off. They start again on their own after that.'
    : 'Money for things you know are coming. It comes off each payday before the extra.')
const overClaimed = computed(() => (d.value?.accounts ?? []).filter(a => a.unallocated < -0.5))

const fullDate = (iso: string) => `${shortDate(iso)}, ${iso.slice(0, 4)}`

function cycleText (g: Goal) {
    if (g.cycle === 'OneTime') return 'Once'
    const every = g.cycle === 'Annual' ? 'Every year' : g.cycle === 'Semiannual' ? 'Every 6 months' : 'Every 3 months'
    const [y, m, day] = g.dueDate.split('-').map(Number)
    const next = new Date(y, m - 1, day + 1)
    const then = `${monthName(next.getMonth() + 1).slice(0, 3)} ${next.getDate()}`
    return g.cycleEnd === 'Reset' ? `${every} · starts over ${then}` : `${every} · keeps the extra on ${then}`
}

function whereText (g: Goal) {
    if (g.fundingMode === 'Dedicated') return `${g.linkedAccountName} (its balance)`
    return g.linkedAccountName ? `Logged, kept in ${g.linkedAccountName}` : 'Logged by hand'
}
</script>

<style scoped>
.goals {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(100%, 320px), 1fr));
    gap: 24px;
}

.card {
    border: 1px solid rgb(var(--v-theme-border));
    background: rgb(var(--v-theme-surface));
}

.icon-box {
    display: grid;
    place-items: center;
    width: 40px;
    height: 40px;
    flex: none;
    background: rgb(var(--v-theme-surface-raised));
}

.aside-box {
    background: rgb(var(--v-theme-surface-raised));
}

.plain {
    list-style: none;
    padding: 0;
    margin: 0;
}

.min-width-0 {
    min-width: 0;
}

.date {
    width: 48px;
    flex: none;
}

summary {
    cursor: pointer;
}

</style>
