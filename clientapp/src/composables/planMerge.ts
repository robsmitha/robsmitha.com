// Laying a planner draft over the plan someone is editing on Build a plan (docs/paycheck-plan.md §4).
// The planner works from what's saved, so its draft says what it changed against that; the same changes are made
// to the working copy, leaving the person's other unsaved edits alone. Nothing here saves anything.
import type { AssistantDraft } from '@/services/planner.service'
import type { DebtPayment } from '@/services/debt.service'
import type { PaycheckPlanInput, PlanBill } from '@/services/paycheckPlan.service'

/** The kinds a working copy can hold. Anything else (a card job, a rule, a new debt) has to be applied as its own draft. */
export const MERGEABLE = new Set<string>(['Debt', 'DebtPayment', 'DebtPlan', 'Targets', 'Target'])

export type MergeOutcome = {
  /** How many things in the working copy changed */
  changed: number
  /** Changes that can't wait for Plan complete, by title */
  separate: string[]
}

export function canMerge (draft: AssistantDraft) {
  const newDebt = (draft.simulation?.debts ?? []).some(d => d.debtId <= 0)
  return !newDebt && draft.actions.every(a => MERGEABLE.has(a.kind) && a.status !== 'cancelled')
}

const same = (a: DebtPayment, b: DebtPayment) =>
  a.debtId === b.debtId && a.date === b.date && a.amount === b.amount && (a.amountHigh ?? null) === (b.amountHigh ?? null)

/**
 * Applies a draft's debt, payment, plan and target changes to the working copy. <paramref name="saved"/> is the plan as
 * saved, which is what the draft was worked out against.
 */
export function mergeDraft (work: PaycheckPlanInput, saved: PaycheckPlanInput, draft: AssistantDraft, thisMonth: string): MergeOutcome {
  let changed = 0
  const separate = draft.actions.filter(a => !MERGEABLE.has(a.kind)).map(a => a.title)
  const sim = draft.simulation

  // Debts: the draft holds every field of each debt it touched
  for (const d of sim?.debts ?? []) {
    if (d.debtId <= 0) { separate.push(`Add ${d.name ?? 'a debt'}`); continue }
    const settings = work.debts?.find(s => s.debtId === d.debtId)
    if (!settings) continue
    settings.startMonth = d.startMonth ?? null
    settings.payoffBy = d.payoffBy ?? null
    settings.plannedPayment = d.plannedPayment ? d.plannedPayment : null
    settings.expectedMonthlyCharges = d.expectedMonthlyCharges ? d.expectedMonthlyCharges : null
    changed++
  }

  // Payments: the draft's list is the saved list with its changes made, so make the same changes here
  if (sim?.payments && work.payments) {
    const before = saved.payments ?? []
    const after = sim.payments
    for (const was of before) {
      const now = after.find(p => p.debtPlanPaymentId === was.debtPlanPaymentId)
      if (now && same(now, was)) continue
      const i = work.payments.findIndex(p => p.debtPlanPaymentId === was.debtPlanPaymentId)
      if (i < 0) continue
      if (now) work.payments.splice(i, 1, { ...now })
      else work.payments.splice(i, 1)
      changed++
    }
    for (const added of after.filter(p => !p.debtPlanPaymentId && p.debtId > 0)) {
      // One payment per debt per payday: a new one replaces an unsaved one on the same day
      const i = work.payments.findIndex(p => p.debtId === added.debtId && p.date === added.date)
      if (i >= 0) work.payments.splice(i, 1, { ...work.payments[i], ...added, debtPlanPaymentId: work.payments[i].debtPlanPaymentId })
      else work.payments.push({ ...added })
      changed++
    }
  }

  if (sim?.monthlyAmount != null && sim.monthlyAmount !== work.monthlyAmount) {
    work.monthlyAmount = sim.monthlyAmount
    changed++
  }

  // Targets: this month's (or the first month's) become the bill list
  const targets = draft.targets ?? []
  const months = [...new Set(targets.map(t => `${t.year}-${String(t.month).padStart(2, '0')}`))].sort()
  const month = months.includes(thisMonth) ? thisMonth : months[0]
  if (month && work.bills) {
    for (const t of targets.filter(t => `${t.year}-${String(t.month).padStart(2, '0')}` === month)) {
      const bill: PlanBill | undefined = work.bills.find(b => b.categoryId === t.categoryId)
      if (t.amount <= 0) {
        if (bill) { work.bills.splice(work.bills.indexOf(bill), 1); changed++ }
      } else if (bill) {
        if (bill.amount !== t.amount) { bill.amount = t.amount; changed++ }
      } else {
        work.bills.push({ categoryId: t.categoryId, name: t.name, amount: t.amount })
        changed++
      }
    }
  }

  return { changed, separate }
}
