// Payday, plan settings and the month-by-month bottom line (docs/payday-plan.md)
import elysianClient from '@/api/elysianClient'
import { localToday, type CategoryGroup } from '@/services/budget.service'
import type { CardJob } from '@/services/cards.service'

export type PaydayStepKind = 'Bills' | 'Card' | 'Debt' | 'Goals' | 'ExtraDebt' | 'Savings'

export type PaydayStep = {
  kind: PaydayStepKind
  /** The card's account id or the debt's id; 0 for the other steps */
  refId: number
  name: string
  amount: number
  /** How much of the full amount this paycheck couldn't cover */
  short: number
  /** Cards: the part left over from before the last payday */
  carried: number
  done: boolean
  doneAt: string | null
  /** Not marked done, but a payment this size is already on the account */
  looksPaid: boolean
  /** Marked done days ago, and no matching payment has shown up */
  notSeen: boolean
}

export type PaydayPlan = {
  payday: string
  previousPayday: string
  nextPayday: string
  nth: number
  /** An extra paycheck: the month's bills and debt payments are covered by the others */
  isExtra: boolean
  takeHome: number
  received: boolean
  steps: PaydayStep[]
  allDone: boolean
  /** Left over but kept in checking, so it stays above the cushion */
  heldBack: number
  checkingLow: number | null
  billsBeforeNext: number
}

export type PaydayCard = {
  financialAccountId: number
  name: string
  balance: number
  chargedSince: number
  carried: number
  pending: number
  balanceAsOf: string | null
  isStale: boolean
}

export type PaydayChecking = {
  financialAccountId: number
  name: string
  balance: number | null
  balanceAsOf: string | null
  isStale: boolean
  cushion: number
  /** The least it should hold before the next paycheck: the balance, less the next three, plus toCome */
  low: number | null
  /** Checked off, or pending at the bank, and not out of the balance yet */
  onTheWay: number
  /** Payday steps that aren't checked off */
  toPay: number
  /** Bills due before the next payday that haven't been charged */
  billsDue: number
  /** This payday's deposit, when it hasn't arrived */
  toCome: number
}

export type PaydaySetup = { code: 'NoPaycheck' | 'NoChecking' | 'CardJob' | 'DebtDetails' | 'NoTargets' | 'CategoryAccount', message: string, refId: number | null }

export type Payday = {
  today: string
  current: PaydayPlan | null
  next: PaydayPlan | null
  cards: PaydayCard[]
  checking: PaydayChecking | null
  /** The debt that gets what's left; null means savings */
  extraTo: string | null
  setup: PaydaySetup[]
}

export type PlanAccount = { financialAccountId: number, name: string, type: string, subtype: string | null, cardJob: CardJob | null, balance: number | null }

export type PlanCategory = {
  categoryId: number
  name: string
  icon: string | null
  group: CategoryGroup
  target: number
  paidFromAccountId: number | null
  dueDay: number | null
  monthlyLimit: number | null
}

export type PaydaySettings = {
  startDate: string
  cushion: number
  /** Chosen by hand; null when it's picked from the deposits */
  checkingAccountId: number | null
  checkingInUseId: number | null
  pauseGoals: boolean
  accounts: PlanAccount[]
  categories: PlanCategory[]
  billsPerPayday: number
  setup: PaydaySetup[]
}

export type MoneyMonth = {
  year: number
  month: number
  income: number
  spending: number
  debtPaid: number
  saved: number
  leftOver: number
  spendingPercent: number | null
  isPartial: boolean
}

export type CategoryPlan = { categoryId: number, paidFromAccountId: number | null, dueDay: number | null, monthlyLimit: number | null }

const today = () => `today=${localToday()}`

export const paydayService = {
  get: () => elysianClient.getData(`/api/GetPayday?${today()}`),
  setStep: (payday: string, step: PaydayStep, done: boolean) =>
    elysianClient.postData(`/api/SetPaydayStep?${today()}`, { payday, kind: step.kind, refId: step.refId, amount: step.amount, done }),
  getSettings: (year: number, month: number) => elysianClient.getData(`/api/GetPaydaySettings?year=${year}&month=${month}&${today()}`),
  saveSettings: (settings: Pick<PaydaySettings, 'cushion' | 'checkingAccountId' | 'pauseGoals'>) =>
    elysianClient.postData(`/api/SavePaydaySettings?${today()}`, settings),
  saveCategory: (plan: CategoryPlan) => elysianClient.postData('/api/SaveCategoryPlan', plan),
  linkDebt: (debtId: number, financialAccountId: number) => elysianClient.postData('/api/LinkDebt', { debtId, financialAccountId }),
  getMonths: (months = 12) => elysianClient.getData(`/api/GetMoneyMonths?months=${months}&${today()}`),
}

export default paydayService
