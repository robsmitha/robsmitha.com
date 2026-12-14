<!-- One paycheck: a bar showing how it splits, then each part as a step to check off. Without `live`, the same list
     as an estimate, with nothing to check. -->
<template>
    <div>
        <div v-if="parts.length" class="split" role="img" :aria-label="`How ${exact(plan.takeHome)} splits: ${parts.map(p => `${p.title} ${exact(p.step.amount)}`).join(', ')}`">
            <i v-for="p in parts" :key="p.key" :class="[p.tone, { paid: p.step.done }]" :style="{ flexGrow: p.step.amount }" />
        </div>
        <ul>
            <li v-for="p in rows" :key="p.key">
                <component :is="live ? 'label' : 'div'" :for="live ? `step-${p.key}` : undefined" class="step" :class="{ 'step--live': live, 'step--done': p.step.done }">
                    <span v-if="live" class="check">
                        <v-progress-circular v-if="store.busy === p.key" indeterminate color="primary" size="22" width="2" :aria-label="`Saving ${p.title}`" />
                        <!-- The server decides; until it answers, the box shows what's saved -->
                        <v-checkbox-btn
                            v-else :id="`step-${p.key}`" :model-value="p.step.done" :disabled="!!store.busy" color="primary" density="compact"
                            :aria-label="`${p.title}, ${exact(p.step.amount)}`" @update:model-value="(done: boolean) => store.setStep(plan.payday, p.step, done)"
                        />
                    </span>
                    <u :class="p.tone" aria-hidden="true" />
                    <span class="what">
                        <b>{{ p.title }}</b>
                        <span class="dim">{{ p.detail }}</span>
                        <span v-if="p.step.short > 0" class="note text-error">This paycheck is {{ exact(p.step.short) }} short of the full {{ exact(p.step.amount + p.step.short) }}.</span>
                        <span v-if="p.stale && !p.step.done" class="note text-warning">The balance is from {{ p.stale }}. Check it on the card’s site before you pay.</span>
                        <span v-if="p.step.looksPaid" class="note text-success">A payment this size is already on the account. If that was this one, check it off.</span>
                        <span v-if="p.step.notSeen" class="note text-error">You marked this paid, but it hasn’t shown up on the account. Check that it went through.</span>
                    </span>
                    <span class="amt">{{ exact(p.step.amount) }}</span>
                </component>
            </li>
        </ul>
    </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import type { PaydayCard, PaydayPlan, PaydayStep } from '@/services/payday.service'
import { stepKey, usePaydayStore } from '@/store/payday'
import { shortDate, target as exact } from '@/composables/budgetFormat'

const props = defineProps<{ plan: PaydayPlan, cards: PaydayCard[], live?: boolean }>()
const store = usePaydayStore()

/** Cards in greys, debts in the chart colors, and the extra in the accent */
const cardTones = ['t-card1', 't-card2']
const debtTones = ['t-debt1', 't-debt2', 't-debt3']

const rows = computed(() => {
    let card = 0
    let debt = 0
    return props.plan.steps.map(step => {
        const tone = step.kind === 'Bills' ? 't-bills'
            : step.kind === 'Card' ? cardTones[card++ % cardTones.length]
                : step.kind === 'Debt' ? debtTones[debt++ % debtTones.length]
                    : step.kind === 'Goals' ? 't-goals' : 't-extra'
        const account = step.kind === 'Card' ? props.cards.find(c => c.financialAccountId === step.refId) : undefined
        return {
            key: stepKey(step),
            step,
            tone,
            title: title(step),
            detail: detail(step),
            stale: account?.isStale ? (account.balanceAsOf ? shortDate(account.balanceAsOf.slice(0, 10)) : 'a while ago') : null,
        }
    })
})
const parts = computed(() => rows.value.filter(p => p.step.amount > 0))

function title (s: PaydayStep) {
    switch (s.kind) {
        case 'Bills': return 'Set aside for bills'
        case 'Card': return `Pay ${s.name}`
        case 'Debt': return `Pay ${s.name}`
        case 'Goals': return 'Set aside for savings goals'
        case 'ExtraDebt': return `Extra to ${s.name}`
        default: return 'Extra to savings'
    }
}

function detail (s: PaydayStep) {
    switch (s.kind) {
        case 'Bills': return 'Stays in checking until they’re due'
        case 'Card': return s.carried > 0 ? `Includes ${exact(s.carried)} carried over from before` : `Everything charged since ${shortDate(props.plan.previousPayday)}`
        case 'Debt': return 'The regular payment'
        case 'Goals': return 'Goals you chose to keep going'
        case 'ExtraDebt': return 'Everything that’s left'
        default: return 'Everything that’s left'
    }
}

</script>

<style scoped>
.split {
    display: flex;
    gap: 2px;
    height: 56px;
    margin-bottom: 4px;
}

.split i {
    flex-basis: 0;
    min-width: 3px;
    transition: opacity 0.2s;
}

.split .paid {
    opacity: 0.32;
}

.t-bills { background: rgb(var(--v-theme-rule)); }
.t-card1 { background: rgb(var(--v-theme-subtle)); }
.t-card2 { background: rgba(var(--v-theme-subtle), 0.6); }
.t-debt1 { background: rgb(var(--v-theme-chart-1)); }
.t-debt2 { background: rgb(var(--v-theme-chart-2)); }
.t-debt3 { background: rgb(var(--v-theme-chart-3)); }
.t-goals { background: rgb(var(--v-theme-success)); }
.t-extra { background: rgb(var(--v-theme-primary)); }

.step {
    display: grid;
    grid-template-columns: 12px minmax(0, 1fr) auto;
    gap: 4px 12px;
    align-items: center;
    padding: 13px 0;
    border-top: 1px solid rgb(var(--v-theme-border));
}

.step--live {
    grid-template-columns: 28px 12px minmax(0, 1fr) auto;
    cursor: pointer;
}

li:first-child .step {
    border-top: 0;
}

.check {
    display: grid;
    place-items: center;
    height: 28px;
}

.step u {
    width: 12px;
    height: 12px;
}

.what > * {
    display: block;
}

.what b,
.amt {
    font-weight: 600;
}

.note {
    font-size: 0.875rem;
}

.amt {
    font-family: var(--font-display);
    font-size: 1.2rem;
    font-variant-numeric: tabular-nums;
}

.step--done b {
    text-decoration: line-through;
}

.step--done b,
.step--done .amt {
    color: rgb(var(--v-theme-subtle));
}

@media (prefers-reduced-motion: reduce) {
    .split i {
        transition: none;
    }
}
</style>
