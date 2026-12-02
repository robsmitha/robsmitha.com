// Cards (docs/agent-first-plan.md §3): each credit card's month, and its job
import elysianClient from '@/api/elysianClient'
import { localToday } from '@/services/budget.service'

export type CardJob = 'PayInFull' | 'PayingDown'

export type CardUse = { name: string, amount: number, count: number }

export type CardFlowLine = {
  financialAccountId: number
  name: string
  detail: string | null
  job: CardJob | null
  balance: number
  startBalance: number
  charges: number
  chargeCount: number
  interest: number
  payments: number
  transferredIn: number
  /** Positive: more is owed than at the start of the month */
  change: number
  /** "charges_on_paying_down", "carried_a_balance" */
  flags: string[]
  topCategories: CardUse[]
  topMerchants: CardUse[]
}

export type CardFlowTotals = {
  month: string
  charges: number
  interest: number
  payments: number
  transferredIn: number
  /** Paid from outside the cards */
  paid: number
  /** What actually came off the debt; negative when it grew */
  paydown: number
  change: number
}

export type CardFlow = {
  month: string
  isPartial: boolean
  cards: CardFlowLine[]
  totals: CardFlowTotals
  history: CardFlowTotals[]
  asOf: string | null
}

export default {
  /** month is "2026-12", or null for this month */
  flow: (month: string | null, history = 5) =>
    elysianClient.getData(`/api/GetCardFlow?${month ? `month=${month}&` : ''}history=${history}&today=${localToday()}`),
  setJob: (financialAccountId: number, job: CardJob | null) => elysianClient.postData('/api/SetCardJob', { financialAccountId, job }),
}
