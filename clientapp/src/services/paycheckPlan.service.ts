// Build a plan and the Payoff plan page (docs/paycheck-plan.md): the plan paycheck by paycheck, previewed and saved
import elysianClient from '@/api/elysianClient'
import { localToday } from '@/services/budget.service'
import type { PayFrequency } from '@/services/budget.service'
import type { DebtPayment, PayoffSettings, DebtStrategy } from '@/services/debt.service'
import type { DraftResult } from '@/services/planner.service'

export type PaycheckPay = { incomeStreamId: number | null, name: string, frequency: PayFrequency, nextPayday: string, takeHome: number }
export type PlanBill = { categoryId: number, name: string, amount: number }
export type BillSuggestion = PlanBill & { detail: string }
export type PlanCategory = { categoryId: number, name: string, group: 'Fixed' | 'Flexible' | 'NonMonthly' }

/** The plan as Build a plan edits it. Anything null is what's saved. */
export type PaycheckPlanInput = {
  pay: PaycheckPay | null
  monthlyAmount: number | null
  /** Each debt's payoff settings, replaced together: null clears one */
  debts: PayoffSettings[] | null
  /** Every dated payment from today on */
  payments: DebtPayment[] | null
  bills: PlanBill[] | null
}

export type PaycheckDebtLine = { debtId: number, payment: number, charges: number, owedAfter: number }

/** One paycheck. Phase: payoff (payments on set days), steady (monthly payments), free (debt-free). */
export type PaycheckRow = {
  date: string
  takeHome: number
  extra: boolean
  phase: 'payoff' | 'steady' | 'free'
  toDebt: number
  bills: number
  left: number
  lines: PaycheckDebtLine[]
  notes: string[]
}

export type PaycheckMilestone = { after: string, kind: 'cleared' | 'halfway' | 'debtfree' | 'promo', debtId: number | null, title: string, text: string, warning: boolean }

export type PaycheckDebt = {
  debtId: number
  name: string
  balance: number
  apr: number
  minimumPayment: number
  promoApr: number | null
  promoEndsOn: string | null
  startMonth: string | null
  payoffBy: string | null
  plannedPayment: number | null
  expectedMonthlyCharges: number | null
  clearedOn: string | null
  paidOffMonth: string | null
  leastOnTime: number | null
  stillOwedAtDeadline: number | null
}

export type PaycheckPreview = {
  pay: PaycheckPay | null
  monthlyAmount: number
  strategy: DebtStrategy
  debts: PaycheckDebt[]
  payments: DebtPayment[]
  bills: PlanBill[]
  monthlyBills: number
  rows: PaycheckRow[]
  milestones: PaycheckMilestone[]
  steady: PaycheckRow | null
  free: PaycheckRow | null
  lastPayment: string | null
  totalInterest: number
  neverPaysOff: boolean
  warnings: string[]
}

export type PaycheckPlan = {
  saved: PaycheckPlanInput
  preview: PaycheckPreview
  suggestions: BillSuggestion[]
  categories: PlanCategory[]
  payIsGuess: boolean
  hasPlan: boolean
}

export type SaveResult = DraftResult | { outcome: 'unchanged', message: string, draft: DraftResult['draft'] }

export default {
  get: () => elysianClient.getData(`/api/GetPaycheckPlan?today=${localToday()}`),
  preview: (plan: PaycheckPlanInput) => elysianClient.postData(`/api/PreviewPaycheckPlan?today=${localToday()}`, plan),
  // Only the page's Plan complete button calls this
  save: (plan: PaycheckPlanInput) => elysianClient.postData(`/api/SavePaycheckPlan?today=${localToday()}`, plan),
}
