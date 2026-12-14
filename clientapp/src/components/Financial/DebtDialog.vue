<!-- One debt: what it costs, and how it's paid each month -->
<template>
    <v-dialog :model-value="!!debt" max-width="600" scrollable @update:model-value="v => { if (!v) $emit('close') }">
        <v-card v-if="draft" color="surface">
            <v-card-title class="text-h6 font-weight-bold pt-5 px-6">{{ debt?.debtId ? draft.name : 'Add a debt' }}</v-card-title>
            <v-card-text class="px-6">
                <form id="debt-form" class="grid" @submit.prevent="save">
                    <v-text-field v-model="draft.name" label="Name" maxlength="100" density="comfortable" variant="outlined" hide-details class="wide" required />
                    <v-text-field v-if="!linked" v-model.number="draft.balance" type="number" min="0" step="0.01" prefix="$" label="Owed now" density="comfortable" variant="outlined" hide-details />
                    <v-text-field v-model.number="draft.apr" type="number" min="0" max="100" step="0.01" suffix="%" label="Interest rate" density="comfortable" variant="outlined" hide-details />
                    <v-text-field v-model.number="draft.minimumPayment" type="number" min="0" step="1" prefix="$" label="Minimum each month" density="comfortable" variant="outlined" hide-details />

                    <h3 class="wide">What you’ll pay</h3>
                    <v-text-field
                        v-model.number="draft.plannedPayment" type="number" min="0" step="1" prefix="$" label="Payment each month" placeholder="Just the minimum" persistent-placeholder
                        density="comfortable" variant="outlined" hide-details
                    />
                    <v-select v-model="startMonth" :items="startMonths" label="Starting (minimum until then)" density="comfortable" variant="outlined" hide-details />

                    <v-checkbox v-model="promo" density="comfortable" hide-details color="primary" class="wide" label="It has a 0% or lower rate for now" />
                    <template v-if="promo">
                        <v-text-field v-model.number="draft.promoApr" type="number" min="0" max="100" step="0.01" suffix="%" label="Rate for now" density="comfortable" variant="outlined" hide-details />
                        <DateField v-model="draft.promoEndsOn" label="Last day of that rate" density="comfortable" />
                        <v-checkbox
                            v-model="draft.isDeferredInterest" density="compact" hide-details color="primary" class="wide"
                            label="If it isn’t paid off by then, all the interest from the start is added"
                        />
                    </template>
                    <div class="wide"><DateField v-model="draft.payoffBy" :label="promo ? 'Pay off by (if not the date above)' : 'Pay off by (optional)'" density="comfortable" clearable /></div>
                </form>

                <div v-if="debt?.debtId && !linked && accounts.length" class="link-box">
                    <h3>Is this account linked now?</h3>
                    <p class="text-body-2 text-muted">Choose it, and its balance and payments will come from the bank. The rate and payment above stay.</p>
                    <div class="d-flex flex-wrap ga-2">
                        <v-select v-model="follow" :items="accounts" item-title="name" item-value="financialAccountId" label="Linked account" density="comfortable" variant="outlined" hide-details class="flex-grow-1" />
                        <v-btn variant="outlined" height="48" :disabled="!follow || !!busy" :loading="busy === 'link'" @click="link">Follow it</v-btn>
                    </div>
                </div>
                <p v-if="error" class="text-error mt-4 mb-0" role="alert">{{ error }}</p>
            </v-card-text>
            <v-card-actions class="px-6 pb-5">
                <v-btn v-if="debt?.debtId" variant="text" color="error" :disabled="!!busy" :loading="busy === 'remove'" @click="sure || linked ? remove() : sure = true">{{ linked ? 'Leave out of the plan' : sure ? 'Yes, remove it' : 'Remove' }}</v-btn>
                <v-spacer />
                <v-btn variant="text" @click="$emit('close')">Cancel</v-btn>
                <v-btn color="primary" variant="flat" type="submit" form="debt-form" :disabled="!!busy" :loading="busy === 'save'">Save</v-btn>
            </v-card-actions>
        </v-card>
    </v-dialog>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useDebtStore } from '@/store/debt'
import { message } from '@/store/payday'
import type { Debt } from '@/services/debt.service'
import paydayService, { type PlanAccount } from '@/services/payday.service'
import { monthLabel } from '@/composables/budgetFormat'

const props = defineProps<{
    debt: Partial<Debt> | null
    /** Linked cards and loans a hand-entered debt could follow */
    accounts: PlanAccount[]
}>()
const emit = defineEmits<{ close: [], saved: [] }>()

const store = useDebtStore()
const draft = ref<Partial<Debt> | null>(null)
const startMonth = ref('')
/** Now, the next two years, and the one already chosen if it's outside that */
const startMonths = computed(() => {
    const now = new Date()
    const months = Array.from({ length: 24 }, (_, i) => {
        const d = new Date(now.getFullYear(), now.getMonth() + 1 + i, 1)
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
    })
    if (startMonth.value && !months.includes(startMonth.value)) months.push(startMonth.value)
    return [{ title: 'Now', value: '' }, ...months.sort().map(value => ({ title: monthLabel(value), value }))]
})
const promo = ref(false)
const follow = ref<number | null>(null)
/** A typed-in debt is gone for good, so removing it takes a second tap */
const sure = ref(false)
/** The button that's working; the others wait for it */
const busy = ref<'save' | 'remove' | 'link' | null>(null)
const error = ref<string | null>(null)
const linked = computed(() => props.debt?.source === 'Linked')

watch(() => props.debt, d => {
    draft.value = d ? { isActive: true, isDeferredInterest: false, ...d } : null
    startMonth.value = d?.startMonth?.slice(0, 7) ?? ''
    promo.value = d?.promoApr != null
    follow.value = null
    sure.value = false
    error.value = null
}, { immediate: true })

async function run (what: 'save' | 'remove' | 'link', action: () => Promise<string | null>) {
    if (busy.value) return
    busy.value = what
    error.value = await action()
    busy.value = null
    if (error.value) return
    emit('saved')
    emit('close')
}

const amount = (v: unknown) => Number(v) || 0

function save () {
    const d = draft.value!
    if (promo.value && !d.promoEndsOn) { error.value = 'Enter the last day of the lower rate.'; return }
    return run('save', () => store.save({
        ...d,
        balance: amount(d.balance),
        apr: amount(d.apr),
        minimumPayment: amount(d.minimumPayment),
        promoApr: promo.value ? amount(d.promoApr) : null,
        promoEndsOn: promo.value ? d.promoEndsOn : null,
        isDeferredInterest: promo.value && !!d.isDeferredInterest,
        isActive: true,
    }, {
        plannedPayment: amount(d.plannedPayment) || null,
        startMonth: startMonth.value ? `${startMonth.value}-01` : null,
        payoffBy: d.payoffBy || null,
        expectedMonthlyCharges: d.expectedMonthlyCharges ?? null,
    }))
}

const remove = () => run('remove', () => store.remove(props.debt!.debtId!))

const link = () => run('link', async () => {
    const response = await paydayService.linkDebt(props.debt!.debtId!, follow.value!)
    if (!response.success) return message(response.errorMessage, 'That account couldn’t be linked.')
    await store.fetch()
    return null
})
</script>

<style scoped>
.grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 14px;
    padding-top: 6px;
}

.wide {
    grid-column: 1 / -1;
}

h3 {
    font-size: 1rem;
    font-weight: 600;
}

.link-box {
    display: grid;
    gap: 8px;
    margin-top: 20px;
    padding: 14px;
    background: rgb(var(--v-theme-surface-raised));
}

.link-box p {
    margin: 0;
}

@media (max-width: 520px) {
    .grid {
        grid-template-columns: minmax(0, 1fr);
    }
}
</style>
