<!-- The debts being paid down (docs/payday-plan.md): what's owed, when each one is gone, whether a 0% rate's end is met,
     and a payment to try out. Every number is the server's schedule. -->
<route lang="yaml">
meta:
  layout: money
</route>

<template>
    <MoneyPage title="Debt" :sub="sub" :error="error ?? store.error" :loading="!d && store.loading">
        <template #actions><v-btn variant="outlined" to="/plan#debts">Rates and payments</v-btn></template>

        <template v-if="d">
            <p v-if="!debts.length" class="say">No debts are being paid down. Add one, or say a card is being paid down, in <router-link class="link" to="/plan#debts">Plan settings</router-link>.</p>
            <template v-else>
                <dl class="figs">
                    <div v-for="x in debts" :key="x.debtId">
                        <dt>{{ x.name }}, {{ rate(x) }}</dt>
                        <dd>{{ x.balance > 0 ? dollars(x.balance) : 'Paid off' }}</dd>
                        <small>{{ x.balance <= 0 ? 'Nothing left to pay' : x.paidOffMonth ? `Gone by ${monthOf(x.paidOffMonth)}` : 'Not paid off at this payment' }}</small>
                    </div>
                    <div v-if="debts.some(x => x.source === 'Linked')"><dt>Interest this year</dt><dd>{{ dollars(d.payday!.interestThisYear) }}</dd><small>Charged on linked accounts</small></div>
                </dl>

                <p v-for="s in verdicts" :key="s.debtId" class="say" :class="s.bad ? 'say--bad' : 'say--good'" role="status">{{ s.text }}</p>
                <p v-for="w in warnings" :key="w" class="say say--bad">{{ w }}</p>

                <section class="panel" aria-labelledby="ahead">
                    <div class="panel-head">
                        <h2 id="ahead">Balances, so far and ahead</h2>
                        <label v-if="tried" class="try">
                            <span class="dim">{{ tried.name }} each month{{ startsLater ? `, from ${monthOf(tried.startMonth!)}` : '' }}</span>
                            <v-text-field
                                v-model.number="typed" type="number" min="0" step="5" prefix="$" density="compact" variant="outlined" hide-details
                                :loading="store.loading" @change="tryIt" @keyup.enter="tryIt"
                            />
                        </label>
                    </div>
                    <div v-if="store.attempt" class="say d-flex flex-wrap align-center justify-space-between ga-3">
                        <span>You’re trying {{ exact(store.attempt.payment) }} a month for {{ tried!.name }}. Nothing is saved yet.</span>
                        <span class="d-flex ga-2">
                            <v-btn size="small" variant="text" :disabled="busy" @click="undo">Go back to {{ exact(saved) }}</v-btn>
                            <v-btn size="small" color="primary" :loading="busy" @click="keep">Keep it</v-btn>
                        </span>
                    </div>
                    <DebtChart :plan="d" :debts="debts" />
                    <p class="dim">Solid is what happened. Dashed is the plan{{ extra ? `: the regular payments, plus what’s left each payday to ${extra.name}` : '' }}.</p>
                </section>

                <div class="cols">
                    <section class="panel" aria-labelledby="months">
                        <h2 id="months">Each month from here</h2>
                        <div class="scroll">
                            <table class="plain ahead">
                                <thead><tr><th scope="col">End of</th><th v-for="x in debts" :key="x.debtId" scope="col">{{ x.name }}</th></tr></thead>
                                <tbody>
                                    <tr v-for="r in rows" :key="r.month">
                                        <td>{{ monthOf(r.month) }}</td>
                                        <td v-for="x in debts" :key="x.debtId">{{ owed(r, x.debtId) }}</td>
                                    </tr>
                                </tbody>
                            </table>
                        </div>
                        <p v-if="d.selected.schedule.length > Few"><v-btn variant="text" :ripple="false" class="link" @click="all = !all">{{ all ? 'Show fewer' : `Show all ${d.selected.schedule.length} months` }}</v-btn></p>
                    </section>
                    <section class="panel" aria-labelledby="know">
                        <h2 id="know">Good to know</h2>
                        <p>{{ extra ? `What’s left each payday goes to ${extra.name}, because it charges the most interest. About ${dollars(d.payday!.extraThisMonth)} is still to come this month.` : 'Nothing here charges interest now, so what’s left each payday goes to savings.' }}</p>
                        <p>Interest is part of what these payments cover, so it isn’t counted again as spending.</p>
                        <p v-for="x in byHand" :key="x.debtId" class="dim">
                            {{ x.name }}’s balance was typed in{{ x.balanceAsOf ? ` and last changed ${shortDate(x.balanceAsOf)}` : '' }}. It goes down when you check off its payments. Interest isn’t added to it, so update it from the statement, or link the bank.
                        </p>
                    </section>
                </div>
            </template>
        </template>
    </MoneyPage>
</template>

<script lang="ts" setup>
import { computed, onMounted, ref, watch } from 'vue'
import { useDebtStore } from '@/store/debt'
import type { Debt, DebtMonth } from '@/services/debt.service'
import { localToday } from '@/services/budget.service'
import { dollars, monthOf, shortDate, target as exact } from '@/composables/budgetFormat'

const store = useDebtStore()
const error = ref<string | null>(null)

onMounted(() => store.tryPayment(null))

const d = computed(() => store.data)
const debts = computed(() => store.planned)
const byHand = computed(() => debts.value.filter(x => x.source === 'Manual' && x.balance > 0))
const extra = computed(() => debts.value.find(x => x.debtId === d.value?.payday?.extraDebtId) ?? null)
const sub = computed(() => debts.value.length ? `${dollars(d.value!.totalBalance)} to go. Cards you pay off every payday aren’t here.` : null)

const onPromo = (x: Debt) => x.promoApr !== null && !!x.promoEndsOn && x.promoEndsOn >= localToday()
const rate = (x: Debt) => onPromo(x) ? `${x.promoApr}% until ${monthOf(x.promoEndsOn!)}` : `${x.apr}%`

/** One sentence for each deadline: met or not, and the payment that meets it */
/** The verdict already says when a 0% rate runs out too soon, so the simulator's line about the same debt is left out */
const warnings = computed(() => {
    const told = verdicts.value.filter(v => v.bad).map(v => debts.value.find(x => x.debtId === v.debtId)?.name)
    return (d.value?.selected.warnings ?? []).filter(w => !told.some(n => n && w.startsWith(`${n} would still owe`)))
})

const verdicts = computed(() => (d.value?.payday?.deadlines ?? []).flatMap(dl => {
    const x = debts.value.find(y => y.debtId === dl.debtId)
    if (!x || x.balance <= 0) return []
    const when = onPromo(x) && !x.payoffBy ? `${x.promoApr}% ends in ${monthOf(x.promoEndsOn!)}` : `the end of ${monthOf(dl.payoffBy)}`
    const text = dl.missed
        ? `At this payment, ${x.name} won’t be paid off when ${when}: ${dollars(dl.stillOwed)} would be left.${dl.needed ? ` You’d need ${dollars(dl.needed)} a month.` : ''}`
        : `${x.name} is paid off before ${when}.${dl.needed ? ` The smallest payment that still works is ${dollars(dl.needed)} a month.` : ''}`
    return [{ debtId: x.debtId, bad: dl.missed, text: text.replace(/(when|before) the end/, (_, w) => w === 'when' ? 'by the end' : 'before the end') }]
}))

// ---- trying a payment ----

/** The debt with a deadline, or the biggest: it's the one whose payment is worth trying */
const tried = computed(() => {
    const open = debts.value.filter(x => x.balance > 0)
    const id = d.value?.payday?.deadlines[0]?.debtId
    return open.find(x => x.debtId === id) ?? [...open].sort((a, b) => b.balance - a.balance)[0] ?? null
})
const saved = computed(() => tried.value?.plannedPayment ?? tried.value?.minimumPayment ?? 0)
const startsLater = computed(() => !!tried.value?.startMonth && tried.value.startMonth > localToday())
const typed = ref<number | null>(null)
const busy = ref(false)
watch([saved, () => store.attempt], () => { typed.value = store.attempt?.payment ?? saved.value }, { immediate: true })

function tryIt () {
    const payment = Number(typed.value)
    if (!tried.value || !(payment > 0)) { typed.value = saved.value; return }
    if (payment === (store.attempt?.payment ?? saved.value)) return
    store.tryPayment(payment === saved.value ? null : { debtId: tried.value.debtId, payment })
}

const undo = () => store.tryPayment(null)

async function keep () {
    const x = tried.value!
    busy.value = true
    error.value = await store.saveSettings({
        debtId: x.debtId, plannedPayment: store.attempt!.payment, startMonth: x.startMonth, payoffBy: x.payoffBy, expectedMonthlyCharges: x.expectedMonthlyCharges,
    })
    busy.value = false
}

// ---- the table ----

const Few = 8
const all = ref(false)
const rows = computed(() => all.value ? d.value!.selected.schedule : d.value!.selected.schedule.slice(0, Few))
const owed = (r: DebtMonth, id: number) => {
    const end = r.debts.find(l => l.debtId === id)?.end ?? 0
    return end > 0 ? dollars(end) : 'Paid off'
}
</script>

<style scoped>
.try {
    display: flex;
    gap: 10px;
    align-items: center;
}

.try .v-text-field {
    width: 130px;
}

/* A long card name wraps instead of widening its column */
.ahead thead th {
    vertical-align: bottom;
    line-height: 1.3;
}

.ahead thead th:not(:first-child) {
    min-width: 90px;
    max-width: 170px;
    white-space: normal;
    overflow-wrap: break-word;
}
</style>
