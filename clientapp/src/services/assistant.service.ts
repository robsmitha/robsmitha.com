// The budget assistant drawer (docs/assistant-plan.md)
import elysianClient from '@/api/elysianClient'
import { localToday } from '@/services/budget.service'

export type AssistantStatus = 'answered' | 'needs_clarification' | 'no_data' | 'out_of_scope' | 'fallback' | 'unavailable'

/** provider and asOf: where a market figure came from and when (finnhub, massive, sec, fred, bank); set by the server */
/** briefing: the date (yyyy-mm-dd) of the briefing the figure is from, as it said it; null for a figure from now */
export type AssistantHighlight = { label: string, value: string, provider?: string | null, asOf?: string | null, briefing?: string | null }
/** An outside page an answer used: a filing on sec.gov, a page on an allowed site, or a headline's own link */
export type AssistantSource = { label: string, url: string, site?: string | null }
/**
 * Words quoted from a web page or a company's filing, checked word for word against the passage the server gave the model.
 * site is the page's site, or the filing ("ACME's 10-Q"); site, title, link and date are the server's
 */
export type AssistantQuote = { text: string, site: string, title: string, url: string, date?: string | null }
/** A page a web search returned, listed under the answer ("From the web") */
export type AssistantWebPage = { title: string, url: string, site: string, date?: string | null }
/** A notice a data provider's terms ask for, shown beside the answer that used its data */
export type AssistantCredit = { kind: string, text: string, url?: string | null }
export type AssistantLink = { label: string, to: string }

/** Chart data comes from a tool result on the server, never from the model */
export type AssistantChart = {
  kind: 'bar' | 'line'
  title: string
  labels: string[]
  values: number[]
  lastIsPartial: boolean
  average: number | null
  /** On a markets chart: the first line's name, and a second line (SPY) on the same dates */
  series?: string | null
  secondSeries?: string | null
  secondValues?: (number | null)[] | null
}

export type AssistantUsage = {
  enabled: boolean
  dailyLimit: number
  usedToday: number
  remainingToday: number
  resetsOn: string
  /** "Keep my history" is on (docs/agent-first-plan.md §12) */
  keepsHistory?: boolean
}

/** A transaction a proposal would change */
export type AssistantActionRow = { date: string, merchant: string, amount: number, from: string, to: string }

export type AssistantActionStatus = 'proposed' | 'confirmed' | 'cancelled' | 'expired' | 'undone' | 'failed'

/**
 * A change the assistant proposed (docs/assistant-actions-plan.md §5). Everything on it comes from the server; nothing
 * changes until the person taps Confirm.
 */
export type AssistantAction = {
  id: string
  kind: 'Recategorize' | 'SetTreatment' | 'Rule' | 'Target' | 'Category' | 'Debt' | 'DebtPayment' | 'DebtPlan' | 'CardJob' | 'Targets' | 'Watch'
    | 'Mute' | 'Topic'
  status: AssistantActionStatus
  title: string
  subtitle: string | null
  rows: AssistantActionRow[]
  moreRows: number
  /** note: why, in a few words, under a line on a plan page */
  changes: { label: string, before: string, after: string, note?: string | null }[]
  facts: AssistantHighlight[]
  warnings: string[]
  ruleOffer: { label: string, ticked: boolean } | null
  confirmLabel: string
  destructive: boolean
  canUndo: boolean
  canConfirm: boolean
  expiresAt: string
  undoUntil: string | null
  result: string | null
  link: AssistantLink | null
  /** Pages whose data changed: transactions, budget, categories, rules */
  refresh: string[]
}

/** done, stale (changed since it was proposed: confirm the fresh one), cancelled or undone */
export type AssistantActionResult = { outcome: 'done' | 'stale' | 'cancelled' | 'undone', message: string, action: AssistantAction }

export type AssistantReply = {
  status: AssistantStatus
  answer: string
  highlights: AssistantHighlight[]
  chart: AssistantChart | null
  links: AssistantLink[]
  followUps: string[]
  steps: string[]
  usage: AssistantUsage
  action: AssistantAction | null
  /** The kept conversation this went to; null when history is off */
  conversationId?: string | null
  sources?: AssistantSource[] | null
  credits?: AssistantCredit[] | null
  /** Quotes from web pages and filings, under the answer with where they're from and their date */
  quotes?: AssistantQuote[] | null
  /** Every page the web search returned for this answer; null when the web wasn't searched */
  web?: AssistantWebPage[] | null
}

export type AssistantTurn = { role: 'user' | 'assistant', text: string }

export type AssistantAsk = {
  question: string
  history: AssistantTurn[]
  page: string | null
  pageMonth: string | null
  conversationId?: string | null
  /** On a stock's page, its symbol; on a member's page, their Bioguide id */
  symbol?: string | null
  bioguide?: string | null
  /** On a briefing's page, its id, and the item asked about. Only ids: the server reads the briefing itself. */
  briefing?: string | null
  item?: number | null
}

export default {
  ask: (ask: AssistantAsk) => elysianClient.postData('/api/AskAssistant', { ...ask, today: localToday() }),
  usage: () => elysianClient.getData(`/api/GetAssistantUsage?today=${localToday()}`),
  // Only the card's buttons call these; the assistant itself can't
  confirm: (actionId: string, includeRule: boolean | null) => elysianClient.postData('/api/ConfirmAssistantAction', { actionId, includeRule }),
  cancel: (actionId: string) => elysianClient.postData('/api/CancelAssistantAction', { actionId }),
  undo: (actionId: string) => elysianClient.postData('/api/UndoAssistantAction', { actionId }),
}
