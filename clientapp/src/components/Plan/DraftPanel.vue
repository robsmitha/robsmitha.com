<template>
    <!-- A draft (docs/agent-first-plan.md §2): every change it would make, the plan it would leave, and Apply -->
    <section class="draft" :class="`draft--${draft.status}`" aria-labelledby="draft-title">
        <header class="d-flex flex-wrap align-center ga-3 px-5 py-4 head">
            <span class="badge" aria-hidden="true"><v-icon size="18">{{ draft.status === 'confirmed' ? 'mdi-check' : 'mdi-file-document-edit-outline' }}</v-icon></span>
            <div class="flex-grow-1 min-width-0">
                <h2 id="draft-title" class="text-subtitle-1 font-weight-bold text-high-emphasis mb-0">{{ draft.title }}</h2>
                <p class="font-mono text-caption text-subtle mb-0">{{ statusLine }}</p>
            </div>
            <v-chip size="small" variant="tonal" :color="statusColor" class="font-mono">{{ statusLabel }}</v-chip>
        </header>

        <div class="px-5 py-4 d-flex flex-column ga-5">
            <!-- The plan this draft would leave, worked out by the same engine the Debt page uses -->
            <div v-if="open && draft.simulation" class="d-flex flex-column ga-3">
                <div class="d-flex flex-wrap align-center justify-space-between ga-2">
                    <h3 class="text-subtitle-2 font-weight-bold text-high-emphasis mb-0">If you apply this</h3>
                    <v-btn-toggle v-if="hasRanges" v-model="highEnd" density="compact" variant="outlined" divided mandatory class="toggle">
                        <v-btn :value="false" size="small" class="text-none">Low end of ranges</v-btn>
                        <v-btn :value="true" size="small" class="text-none">High end</v-btn>
                    </v-btn-toggle>
                </div>
                <v-skeleton-loader v-if="simulating && !sim" type="image" height="200" />
                <template v-else-if="sim">
                    <dl class="stats">
                        <div><dt>Debt-free</dt><dd>{{ sim.payoff.summary.neverPaysOff ? 'Never at this pace' : sim.payoff.summary.debtFreeMonth ? monthLabel(sim.payoff.summary.debtFreeMonth.slice(0, 7)) : 'Now' }}</dd></div>
                        <div><dt>Interest to go</dt><dd>{{ money(sim.payoff.summary.totalInterest) }}</dd></div>
                        <div v-for="x in paidOff" :key="x.name"><dt>{{ x.name }} paid off</dt><dd>{{ x.month }}</dd></div>
                    </dl>
                    <v-alert v-for="m in sim.payoff.missed ?? []" :key="m.debtId" type="error" variant="tonal" density="compact" class="text-body-2">
                        {{ nameOf(m.debtId) }} would still owe {{ money(m.stillOwed) }} after its pay-off-by date ({{ shortDate(m.payoffBy) }}, {{ m.payoffBy.slice(0, 4) }}).
                    </v-alert>
                    <v-alert v-for="w in otherWarnings" :key="w" type="warning" variant="tonal" density="compact" class="text-body-2">{{ w }}</v-alert>
                    <DebtBalanceChart v-if="chartDebts.length && sim.payoff.schedule.length" :debts="chartDebts" :schedule="sim.payoff.schedule" />
                </template>
                <p v-else-if="simError" class="text-body-2 text-error mb-0">{{ simError }}</p>
            </div>

            <div class="d-flex flex-column ga-2">
                <h3 class="text-subtitle-2 font-weight-bold text-high-emphasis mb-1">{{ open ? 'Changes' : 'What it changed' }}</h3>
                <article v-for="a in draft.actions" :key="a.id" class="change pa-4" :class="{ 'change--off': open && skipped.has(a.id) }">
                    <div class="d-flex ga-3 align-start">
                        <v-checkbox-btn
                            v-if="open && draft.canApply"
                            :model-value="!skipped.has(a.id)" color="primary" density="compact" class="flex-shrink-0 check"
                            :aria-label="`Include: ${a.title}`" @update:model-value="(v: boolean | null) => toggle(a.id, !!v)"
                        />
                        <v-icon v-else size="20" class="flex-shrink-0 mt-1" :color="a.status === 'confirmed' ? 'success' : undefined">{{ iconFor(a.kind) }}</v-icon>
                        <div class="flex-grow-1 min-width-0">
                            <div class="d-flex flex-wrap align-center ga-2">
                                <span class="text-body-2 font-weight-bold text-high-emphasis">{{ a.title }}</span>
                                <v-chip v-if="!open && a.status !== 'confirmed'" size="x-small" variant="tonal" class="font-mono">{{ a.status }}</v-chip>
                            </div>
                            <p v-if="a.subtitle" class="text-caption text-subtle mb-0">{{ a.subtitle }}</p>

                            <ul v-if="a.changes.length" class="lines mt-2">
                                <li v-for="c in a.changes" :key="c.label" class="text-body-2">
                                    <span class="text-muted">{{ c.label }}</span>
                                    <span class="font-mono"><s class="text-subtle">{{ c.before }}</s> <span class="after">{{ c.after }}</span></span>
                                    <span v-if="c.note" class="note text-caption text-subtle">{{ c.note }}</span>
                                    <v-btn v-if="editable(a) && editField(a, c.label)" size="x-small" variant="text" class="text-none edit" :aria-label="`Change ${c.label}`"
                                        @click="startEdit(a, c.label, c.after)">Change</v-btn>
                                </li>
                            </ul>
                            <ul v-if="a.facts.length" class="lines mt-2">
                                <li v-for="f in a.facts" :key="f.label" class="text-body-2"><span class="text-muted">{{ f.label }}</span><span class="font-mono">{{ f.value }}</span></li>
                            </ul>
                            <p v-for="w in a.warnings" :key="w" class="text-caption text-warning mt-2 mb-0">{{ w }}</p>

                            <form v-if="editing?.id === a.id" class="d-flex flex-wrap align-center ga-2 mt-3" @submit.prevent="saveEdit">
                                <v-text-field
                                    v-model="editing.value" :type="editing.kind === 'date' ? 'date' : 'number'" :prefix="editing.kind === 'money' ? '$' : undefined"
                                    :label="editing.label" density="compact" variant="outlined" hide-details class="edit-field" autofocus
                                />
                                <v-btn type="submit" size="small" color="primary" variant="flat" class="text-none" :loading="store.busy === 'revise'">Update</v-btn>
                                <v-btn size="small" variant="text" class="text-none" @click="editing = null">Cancel</v-btn>
                                <p v-if="editError" class="w-100 text-caption text-error mb-0" role="alert">{{ editError }}</p>
                            </form>

                            <p v-if="!open && a.result" class="text-caption text-success mt-2 mb-0">{{ a.result }}</p>
                        </div>
                    </div>
                </article>
            </div>

            <v-alert v-if="store.note" :type="store.note.kind === 'error' ? 'error' : 'info'" variant="tonal" density="compact" class="text-body-2" role="alert">{{ store.note.text }}</v-alert>
            <p v-if="draft.result" class="text-body-2 text-high-emphasis mb-0">{{ draft.result }}</p>
        </div>

        <footer v-if="open || draft.canUndo" class="d-flex flex-wrap align-center justify-space-between ga-3 px-5 py-4 foot">
            <span class="text-body-2 text-muted">
                <template v-if="open && !draft.canApply">You can view this draft but not apply it. Ask the account owner.</template>
                <template v-else-if="open">{{ included }} of {{ draft.actions.length }} changes selected. Nothing changes until you apply.</template>
                <template v-else>You can undo this until {{ until }}.</template>
            </span>
            <div class="d-flex ga-2">
                <template v-if="open">
                    <v-btn variant="text" class="text-none" :disabled="!!store.busy" :loading="store.busy === 'discard'" @click="store.act('discard')">Discard</v-btn>
                    <v-btn color="primary" variant="flat" class="text-none" :disabled="!draft.canApply || !included || !!store.busy" :loading="store.busy === 'apply'"
                        @click="store.act('apply', [...skipped])">Apply {{ included }} {{ included === 1 ? 'change' : 'changes' }}</v-btn>
                </template>
                <v-btn v-else variant="outlined" class="text-none" prepend-icon="mdi-undo" :loading="store.busy === 'undo'" :disabled="!!store.busy" @click="store.act('undo')">Undo</v-btn>
            </div>
        </footer>
    </section>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import debtService, { type Debt, type SimulateResult } from '@/services/debt.service'
import type { AssistantAction } from '@/services/assistant.service'
import type { AssistantDraft } from '@/services/planner.service'
import { usePlannerStore } from '@/store/planner'
import { money, monthLabel, shortDate } from '@/composables/budgetFormat'

const props = defineProps<{
    draft: AssistantDraft
    /** Category ids by name, so a target line can be changed (the budget builder passes them) */
    categoryIds?: Record<string, number>
}>()
const store = usePlannerStore()

const open = computed(() => props.draft.status === 'proposed')
const skipped = ref(new Set<string>())
watch(() => props.draft.id, () => { skipped.value = new Set() })
const included = computed(() => props.draft.actions.filter(a => a.status === 'proposed' && !skipped.value.has(a.id)).length)

function toggle (id: string, on: boolean) {
    const next = new Set(skipped.value)
    if (on) next.delete(id); else next.add(id)
    skipped.value = next
}

const statusLabel = computed(() => ({ proposed: 'Draft', confirmed: 'Applied', cancelled: 'Discarded', expired: 'Expired', undone: 'Undone', failed: 'Not applied' })[props.draft.status])
const statusColor = computed(() => props.draft.status === 'confirmed' ? 'success' : props.draft.status === 'proposed' ? 'primary' : props.draft.status === 'failed' ? 'error' : undefined)
const time = (iso: string) => new Date(iso).toLocaleString('en-US', { weekday: 'short', hour: 'numeric', minute: '2-digit' })
const until = computed(() => props.draft.undoUntil ? time(props.draft.undoUntil) : '')
const statusLine = computed(() => open.value ? `Open until ${time(props.draft.expiresAt)}` : `Drafted ${time(props.draft.createdAt)}`)

const icons: Record<string, string> = {
    Debt: 'mdi-credit-card-outline', DebtPayment: 'mdi-calendar-check-outline', DebtPlan: 'mdi-chart-timeline-variant', CardJob: 'mdi-card-account-details-outline',
    Targets: 'mdi-wallet-outline', Target: 'mdi-wallet-outline', Watch: 'mdi-bell-outline', Rule: 'mdi-auto-fix', Category: 'mdi-tag-outline',
}
const iconFor = (kind: string) => icons[kind] ?? 'mdi-swap-horizontal'

// ---- editing one change in place ----

type Edit = { id: string, label: string, kind: 'money' | 'date', value: string, patch: (value: string) => Record<string, unknown> }
const editing = ref<Edit | null>(null)
const editError = ref<string | null>(null)

const editable = (a: AssistantAction) => open.value && props.draft.canApply && a.status === 'proposed'
const number = (text: string) => Number(text.replace(/[^0-9.]/g, ''))

/** Which line of a change can be edited, and what it becomes in the request */
function editField (a: AssistantAction, label: string): Omit<Edit, 'id' | 'value'> | null {
    switch (a.kind) {
        case 'Debt':
            if (label === 'Monthly payment') return { label, kind: 'money', patch: v => ({ planned_payment: Number(v) }) }
            if (label === 'New charges a month') return { label, kind: 'money', patch: v => ({ expected_monthly_charges: Number(v) }) }
            return null
        case 'DebtPlan':
            return label === 'Shared monthly amount' ? { label, kind: 'money', patch: v => ({ monthly_amount: Number(v) }) } : null
        case 'DebtPayment':
            if (label === 'Amount') return { label, kind: 'money', patch: v => ({ amount: Number(v), amount_high: null }) }
            if (label === 'Date') return { label, kind: 'date', patch: v => ({ date: v }) }
            return null
        case 'Targets': {
            const id = props.categoryIds?.[label]
            return id ? { label: `${label} target`, kind: 'money', patch: v => ({ targets: [{ category_id: id, amount: Number(v) }] }) } : null
        }
        case 'Target':
            return label === 'Target' ? { label, kind: 'money', patch: v => ({ amount: Number(v) }) } : null
        default:
            return null
    }
}

function startEdit (a: AssistantAction, label: string, current: string) {
    const field = editField(a, label)
    if (!field) return
    editError.value = null
    editing.value = { ...field, id: a.id, value: field.kind === 'money' ? String(number(current)) : current }
}

async function saveEdit () {
    const e = editing.value
    if (!e || e.value === '') return
    editError.value = await store.revise(e.id, e.patch(e.value))
    if (!editError.value) editing.value = null
}

// A dated payment has no "change" line when it's new: its amount is in the title, so it gets an Amount edit here
watch(() => props.draft, d => {
    for (const a of d.actions) {
        if (a.kind === 'DebtPayment' && !a.changes.length && a.status === 'proposed') {
            const m = a.title.match(/^Pay (\$[\d,.]+)(?:–[\d,.]+)? to .+ on (.+)$/)
            if (m) a.changes = [{ label: 'Amount', before: 'none', after: m[1], note: null }]
        }
    }
}, { immediate: true })

// ---- the plan it would leave ----

const highEnd = ref(false)
const sim = ref<SimulateResult | null>(null)
const simulating = ref(false)
const simError = ref<string | null>(null)
const hasRanges = computed(() => (props.draft.simulation?.payments ?? []).some(p => p.amountHigh != null))

let seq = 0
async function simulate () {
    const plan = props.draft.simulation
    if (!open.value || !plan) { sim.value = null; return }
    const mine = ++seq
    simulating.value = true
    const response = await debtService.simulate({ ...plan, useHighEnd: highEnd.value })
    if (mine !== seq) return
    simulating.value = false
    if (response.success && response.data?.payoff) {
        sim.value = response.data
        simError.value = null
    } else {
        simError.value = 'The plan couldn’t be worked out. The changes below can still be applied.'
    }
}
watch(() => [props.draft.simulation, highEnd.value, props.draft.status], simulate, { immediate: true, deep: true })

const nameOf = (id: number) => sim.value?.debts.find(d => d.debtId === id)?.name ?? 'A debt'
/** The chart takes the Debt page's debt shape; only the id, name and balance are drawn */
const chartDebts = computed(() => (sim.value?.debts ?? []).filter(d => d.balance > 0).map(d => ({ debtId: d.debtId, name: d.name, balance: d.balance }) as Debt))
const paidOff = computed(() => (sim.value?.debts ?? []).filter(d => d.balance > 0 && d.paidOffMonth).slice(0, 3)
    .map(d => ({ name: d.name, month: monthLabel(d.paidOffMonth!.slice(0, 7)) })))
const otherWarnings = computed(() => (sim.value?.payoff.warnings ?? []).filter(w => !w.includes('pay-off-by date')))
</script>

<style scoped>
.draft {
    border-radius: 14px;
    border: 1px solid rgb(var(--v-theme-border));
    background: rgb(var(--v-theme-surface));
}

.draft--proposed {
    border-color: rgba(var(--v-theme-primary), 0.55);
    box-shadow: 0 0 0 1px rgba(var(--v-theme-primary), 0.25);
}

.head {
    border-bottom: 1px solid rgb(var(--v-theme-border));
}

.foot {
    border-top: 1px solid rgb(var(--v-theme-border));
    background: rgb(var(--v-theme-surface-raised));
    border-radius: 0 0 14px 14px;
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

.stats {
    display: flex;
    flex-wrap: wrap;
    gap: 8px 32px;
    margin: 0;
}

.stats dt {
    font-family: var(--font-mono, monospace);
    font-size: 11px;
    letter-spacing: 0.05em;
    text-transform: uppercase;
    color: rgb(var(--v-theme-subtle));
}

.stats dd {
    margin: 0;
    font-family: var(--font-mono, monospace);
    font-weight: 700;
    font-size: 1.05rem;
    color: rgb(var(--v-theme-on-surface));
}

.change {
    border-radius: 12px;
    border: 1px solid rgb(var(--v-theme-border));
    background: rgb(var(--v-theme-surface-raised));
}

.change--off {
    opacity: 0.55;
}

.change--off .text-high-emphasis {
    text-decoration: line-through;
}

.check {
    margin-top: -6px;
}

.lines {
    list-style: none;
    padding: 0;
    margin: 0;
    display: flex;
    flex-direction: column;
    gap: 4px;
}

.lines li {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 4px 12px;
}

.lines .note {
    flex-basis: 100%;
}

.after {
    color: rgb(var(--v-theme-on-surface));
    font-weight: 700;
    padding: 1px 6px;
    border-radius: 5px;
    background: rgba(var(--v-theme-primary), 0.14);
}

.edit {
    margin-left: auto;
}

.edit-field {
    max-width: 200px;
}

.toggle :deep(.v-btn) {
    letter-spacing: 0;
}
</style>
