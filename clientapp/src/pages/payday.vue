<!-- What to do on payday (docs/payday-plan.md): where this paycheck goes, one step at a time, and between paydays,
     how the next one looks so far. Every amount is the server's. -->
<route lang="yaml">
meta:
  layout: money
</route>

<template>
    <MoneyPage :title="title" :sub="sub" :error="store.error" :loading="!d && store.loading" banner>
        <template v-if="cur" #actions>
            <p class="dim">{{ cur.steps.filter(s => s.done).length }} of {{ cur.steps.length }} done</p>
        </template>

        <template v-if="d">
            <section v-if="d.setup.length" class="panel" aria-labelledby="setup">
                <h2 id="setup">{{ main ? 'Finish setting up, so these numbers are right' : 'Set up your plan' }}</h2>
                <ul>
                    <li v-for="s in d.setup" :key="s.code + s.refId" class="ln">
                        <span>{{ s.message }}</span>
                        <router-link class="link" :to="s.code === 'NoChecking' ? '/accounts' : '/plan'">{{ s.code === 'NoChecking' ? 'Accounts' : 'Plan settings' }}</router-link>
                    </li>
                </ul>
            </section>

            <div v-if="main" class="cols">
                <div class="col">
                    <section aria-label="Where this paycheck goes" class="col pay">
                        <PaydaySteps :plan="main" :cards="d.cards" :live="!!cur" />
                        <p v-if="cur?.allDone" class="say say--good" role="status"><strong>All done.</strong> The next payday is {{ longDate(cur.nextPayday) }}.</p>
                        <p v-else-if="cur" class="dim">
                            <template v-if="d.cards.some(c => c.pending > 0)">Charges that are still pending wait for {{ longDate(cur.nextPayday) }}. </template>
                            Checking off a step saves its amount, so a late charge can’t change what you already paid.
                        </p>
                        <p v-else class="dim">The cards grow as you spend, and the extra shrinks. This is how it would look if you stopped today.</p>
                        <p v-if="main.heldBack > 0" class="say">{{ exact(main.heldBack) }} of what’s left stays in checking, so it doesn’t drop below your {{ exact(d.checking?.cushion ?? 0) }} cushion.</p>
                    </section>

                    <section v-if="cur?.allDone && d.next" class="panel" aria-labelledby="next">
                        <div class="panel-head"><h2 id="next">Next payday, {{ weekday(d.next.payday) }}</h2><span class="dim">So far</span></div>
                        <PaydaySteps :plan="d.next" :cards="d.cards" />
                    </section>
                </div>

                <aside class="col">
                    <section v-if="d.cards.length" class="panel" aria-labelledby="cards">
                        <h2 id="cards">Spending cards</h2>
                        <div v-for="c in d.cards" :key="c.financialAccountId" class="ln">
                            <span><strong>{{ c.name }}</strong><small :class="{ 'text-error': cardNote(c).bad }">{{ cardNote(c).text }}</small></span>
                            <span>{{ exact(c.balance) }}</span>
                        </div>
                        <p v-if="late.length" class="say say--bad">
                            {{ late.map(c => c.name).join(' and ') }} {{ late.length === 1 ? 'wasn’t' : 'weren’t' }} paid in full last payday. The rest is added to
                            {{ longDate(d.next!.payday) }}. Pay it sooner if a statement is due first.
                        </p>
                    </section>

                    <section v-if="d.checking" class="panel" aria-labelledby="checking">
                        <h2 id="checking">{{ d.checking.name }}</h2>
                        <div class="ln"><span>Now<small v-if="d.checking.isStale" class="text-warning">{{ d.checking.balanceAsOf ? `Last updated ${shortDate(d.checking.balanceAsOf.slice(0, 10))}` : 'Not updated yet' }}</small></span><span>{{ d.checking.balance === null ? 'Not known' : exact(d.checking.balance) }}</span></div>
                        <template v-if="d.checking.low !== null">
                            <div v-for="p in parts" :key="p.name" class="ln"><span>{{ p.name }}</span><span>{{ p.amount }}</span></div>
                            <div class="ln"><strong>Lowest before {{ shortDate(d.next!.payday) }}</strong><strong>{{ exact(d.checking.low) }}</strong></div>
                        </template>
                        <div class="ln"><span>Your cushion</span><span>{{ exact(d.checking.cushion) }}</span></div>
                        <p v-if="d.checking.low !== null" class="say" :class="short > 0 ? 'say--bad' : 'say--good'">
                            {{ short > 0 ? `That’s ${exact(short)} below your cushion.` : 'Stays at or above your cushion.' }}
                        </p>
                    </section>

                    <section v-if="alerts.length" class="panel" aria-labelledby="look">
                        <h2 id="look">Worth a look</h2>
                        <ul>
                            <li v-for="a in alerts" :key="a.kind + a.categoryId" class="ln">
                                <span><v-icon size="18" class="mr-1" :color="a.severity === 'error' ? 'error' : 'warning'">mdi-alert-outline</v-icon>{{ a.message }}</span>
                            </li>
                        </ul>
                        <p><router-link class="link" to="/budget">See the budget</router-link></p>
                    </section>
                </aside>
            </div>
        </template>
    </MoneyPage>
</template>

<script lang="ts" setup>
import { computed, onMounted } from 'vue'
import { usePaydayStore } from '@/store/payday'
import { useBudgetStore } from '@/store/budget'
import type { PaydayCard, PaydayPlan } from '@/services/payday.service'
import { daysBetween, longDate, monthName, shortDate, target as exact, weekday } from '@/composables/budgetFormat'

const store = usePaydayStore()
const budget = useBudgetStore()

onMounted(() => {
    const now = new Date()
    store.fetch()
    budget.go(now.getFullYear(), now.getMonth() + 1)
})

const d = computed(() => store.data)
/** The payday to act on, when there is one */
const cur = computed(() => d.value?.current ?? null)
const main = computed<PaydayPlan | null>(() => cur.value ?? d.value?.next ?? null)

const title = computed(() => !main.value ? 'Payday' : cur.value ? `Payday, ${weekday(main.value.payday)}` : `Next payday, ${weekday(main.value.payday)}`)

const ordinals = ['first', 'second', 'third', 'fourth', 'fifth']
const sub = computed(() => {
    const p = main.value
    if (!p) return 'Where each paycheck goes, one step at a time'
    const extra = p.isExtra ? ` It’s ${monthName(Number(p.payday.slice(5, 7)))}’s ${ordinals[p.nth - 1] ?? 'extra'} paycheck, so there are no bills or debt payments to cover.` : ''
    if (!cur.value) {
        const days = daysBetween(d.value!.today, p.payday)
        return `${days === 1 ? 'Tomorrow' : `In ${days} days`}. Here’s how it looks so far.${extra}`
    }
    return p.received
        ? `${exact(p.takeHome)} came in.${extra || ' Here’s where it goes.'}`
        : `Your deposit hasn’t shown up yet, so this uses your usual ${exact(p.takeHome)}.${extra}`
})

/** How far below the cushion checking will go */
const short = computed(() => {
    const c = d.value?.checking
    return c && c.low !== null ? Math.max(0, c.cushion - c.low) : 0
})

/** How the balance gets to its lowest, so the number can be followed */
const parts = computed(() => {
    const c = d.value!.checking!
    return [
        { name: 'Paycheck still to come', sign: '+', value: c.toCome },
        { name: 'Already paid, not out yet', sign: '−', value: c.onTheWay },
        { name: 'Still to pay this payday', sign: '−', value: c.toPay },
        { name: `Bills due before ${shortDate(d.value!.next!.payday)}`, sign: '−', value: c.billsDue }
    ].filter(p => p.value > 0).map(p => ({ name: p.name, amount: p.sign + exact(p.value) }))
})

const toPay = (c: PaydayCard) => cur.value?.steps.some(s => s.kind === 'Card' && s.refId === c.financialAccountId && !s.done && s.amount > 0)
const late = computed(() => cur.value ? [] : (d.value?.cards ?? []).filter(c => c.carried > 0))

function cardNote (c: PaydayCard) {
    const waiting = c.pending > 0 ? `. ${exact(c.pending)} more is pending` : ''
    if (toPay(c)) return { text: `Pay it to get back to $0${waiting}`, bad: false }
    if (c.carried > 0) return { text: `${exact(c.carried)} carried over from last payday${waiting}`, bad: true }
    return { text: (c.chargedSince > 0 ? 'At $0 last payday. New charges only' : 'At $0') + waiting, bad: false }
}

/** Budget problems; what needs a category has its own place on Transactions */
const alerts = computed(() => (budget.data?.isCurrent ? budget.data.alerts : []).filter(a => a.severity !== 'info').slice(0, 4))
</script>

<style scoped>
.pay {
    gap: 16px;
}
</style>
