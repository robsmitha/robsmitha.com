// Debts: each has its own monthly payment, and what's left on payday goes to one of them (docs/payday-plan.md)
import elysianClient from '@/api/elysianClient'
import { localToday } from '@/services/budget.service'
import type { CardJob } from '@/services/cards.service'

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
  /** A linked debt starts with guesses; it isn't in the plan until someone has entered its rate and payment */
  detailsConfirmed: boolean
  isActive: boolean
  paidOffMonth: string | null
  // The four below are saved with savePayoffSettings, all together
  startMonth: string | null
  payoffBy: string | null
  plannedPayment: number | null
  expectedMonthlyCharges: number | null
  cardJob: CardJob | null
  /** "credit" or "loan" for a linked one */
  accountType: string | null
}

export type DebtMonth = {
  month: string
  start: number
  interest: number
  paid: number
  end: number
  debts: { debtId: number, start: number, interest: number, payment: number, end: number }[]
}

export type DebtDeadline = {
  debtId: number
  payoffBy: string
  missed: boolean
  stillOwed: number
  /** The smallest whole-dollar monthly payment that meets it; null when none can */
  needed: number | null
}

export type DebtPlan = {
  /** Every debt, including cards that are paid in full. The ones being paid down are in payday.debtIds. */
  debts: Debt[]
  /** Owed on the ones being paid down */
  totalBalance: number
  selected: { paidOff: Record<string, string | null>, schedule: DebtMonth[], warnings: string[] }
  payday: {
    debtIds: number[]
    /** The debt that gets what's left on payday; null when none charges interest */
    extraDebtId: number | null
    extraThisMonth: number
    regularThisMonth: number
    interestThisYear: number
    deadlines: DebtDeadline[]
    /** Each debt at the start of past months, and today */
    balances: { date: string, debtId: number, balance: number }[]
  } | null
}

export type PayoffSettings = Pick<Debt, 'debtId' | 'startMonth' | 'payoffBy' | 'plannedPayment' | 'expectedMonthlyCharges'>

export const debtService = {
  /** With a try, the plan as it would be at that monthly payment. Nothing is saved. */
  getPlan: (attempt?: { debtId: number, payment: number } | null) =>
    elysianClient.getData(`/api/GetDebtPlan?today=${localToday()}${attempt ? `&tryDebtId=${attempt.debtId}&tryPayment=${attempt.payment}` : ''}`),
  saveDebt: (debt: Partial<Debt>) => elysianClient.postData('/api/SaveDebt', debt),
  removeDebt: (debtId: number) => elysianClient.postData('/api/RemoveDebt', { debtId }),
  savePayoffSettings: (settings: PayoffSettings) => elysianClient.postData(`/api/SaveDebtPayoffSettings?today=${localToday()}`, settings),
}

export default debtService
