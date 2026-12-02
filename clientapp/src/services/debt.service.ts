// Debt payoff plan (docs/budget-plan.md Phase 4)
import elysianClient from '@/api/elysianClient'
import { localToday } from '@/services/budget.service'

export type DebtStrategy = 'Avalanche' | 'Snowball' | 'Custom'

export type Debt = {
  debtId: number
  name: string
  detail: string | null
  financialAccountId: number | null
  source: 'Linked' | 'Manual'
  balance: number
  balanceAsOf: string | null
  isStale: boolean
  apr: number
  minimumPayment: number
  dueDay: number | null
  promoApr: number | null
  promoEndsOn: string | null
  isDeferredInterest: boolean
  detailsConfirmed: boolean
  isActive: boolean
  paidOffMonth: string | null
  // Set on the payoff planner (docs/agent-first-plan.md §3). The Debt page shows a note when any are set.
  startMonth: string | null
  payoffBy: string | null
  plannedPayment: number | null
  expectedMonthlyCharges: number | null
}

/** A one-off payment on a date, on top of the monthly amount. amountHigh is set for a range ("$2,500–3,000"). */
export type DebtPayment = {
  debtPlanPaymentId: number
  debtId: number
  date: string
  amount: number
  amountHigh: number | null
  note: string | null
}

export type DeadlineMiss = { debtId: number, payoffBy: string, stillOwed: number }

export type PayoffSummary = {
  strategy: DebtStrategy
  monthlyAmount: number
  months: number
  debtFreeMonth: string | null
  totalInterest: number
  neverPaysOff: boolean
}

export type DebtMonth = {
  month: string
  start: number
  interest: number
  paid: number
  end: number
  debts: { debtId: number, start: number, interest: number, payment: number, end: number }[]
}

export type PayoffModel = {
  summary: PayoffSummary
  paidOff: Record<string, string | null>
  schedule: DebtMonth[]
  warnings: string[]
  missed: DeadlineMiss[] | null
}

export type PlanVsActual = {
  month: string
  planned: number
  actual: number | null
  paymentsFound: number
  status: 'Baseline' | 'OnTrack' | 'Ahead' | 'Behind'
  difference: number
  paymentShortfall: number | null
  /** What actually came off the debt: payments less new charges and interest (new pages only, C5) */
  newCharges: number
  interest: number
  netPaydown: number
  plannedPaydown: number
  netShortfall: number | null
}

export type DebtPlan = {
  debts: Debt[]
  plan: { monthlyAmount: number, strategy: DebtStrategy, customOrder: number[], startDate: string } | null
  monthlyAmount: number
  totalBalance: number
  totalMinimums: number
  strategies: PayoffSummary[]
  selected: PayoffModel
  whatIf: PayoffSummary | null
  history: PlanVsActual[]
  payments: DebtPayment[] | null
  /** The plan uses something only the payoff planner can show */
  hasPlannerSettings: boolean
}

/** One debt in a what-if: a saved one (debtId above 0) with changes, or a new one (0 or below) with a name and balance */
export type SimulateDebt = {
  debtId: number
  name?: string | null
  balance?: number | null
  apr?: number | null
  minimumPayment?: number | null
  promoApr?: number | null
  promoEndsOn?: string | null
  isDeferredInterest?: boolean | null
  startMonth?: string | null
  payoffBy?: string | null
  /** 0 clears a saved planned payment */
  plannedPayment?: number | null
  expectedMonthlyCharges?: number | null
  exclude?: boolean
}

export type SimulatePlan = {
  monthlyAmount?: number | null
  strategy?: DebtStrategy | null
  customOrder?: number[] | null
  debts: SimulateDebt[]
  /** null uses the saved dated payments */
  payments?: DebtPayment[] | null
  useHighEnd?: boolean
  solve?: { debtId: number, bufferMonths?: number }[]
}

export type SimulatedDebt = {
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
  paidOffMonth: string | null
}

export type SimulateResult = {
  monthlyAmount: number
  strategy: DebtStrategy
  debts: SimulatedDebt[]
  payments: DebtPayment[]
  payoff: PayoffModel
  solved: { debtId: number, payment: number, first: string, last: string, payments: number }[]
  unsolved: number[]
}

export type PayoffSettings = { debtId: number, startMonth: string | null, payoffBy: string | null, plannedPayment: number | null, expectedMonthlyCharges: number | null }

export const debtService = {
  getPlan: (extra = 0) => elysianClient.getData(`/api/GetDebtPlan?extra=${extra}&today=${localToday()}`),
  saveDebt: (debt: Partial<Debt>) => elysianClient.postData('/api/SaveDebt', debt),
  removeDebt: (debtId: number) => elysianClient.postData('/api/RemoveDebt', { debtId }),
  savePlan: (monthlyAmount: number, strategy: DebtStrategy, customOrder: number[] | null) =>
    elysianClient.postData(`/api/SaveDebtPlan?today=${localToday()}`, { monthlyAmount, strategy, customOrder }),
  savePayoffSettings: (settings: PayoffSettings) => elysianClient.postData(`/api/SaveDebtPayoffSettings?today=${localToday()}`, settings),
  savePayment: (payment: Partial<DebtPayment>) => elysianClient.postData(`/api/SaveDebtPayment?today=${localToday()}`, payment),
  removePayment: (debtPlanPaymentId: number) => elysianClient.postData(`/api/RemoveDebtPayment?today=${localToday()}`, { debtPlanPaymentId }),
  /** A what-if: pure math, nothing saved */
  simulate: (plan: SimulatePlan) => elysianClient.postData(`/api/SimulateDebtPlan?today=${localToday()}`, plan),
}

export default debtService
