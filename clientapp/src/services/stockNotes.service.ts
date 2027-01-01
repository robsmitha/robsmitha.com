// Why a person owns or watches a stock, the news read against it, and what to know before it reports
// (docs/market-daily-plan.md). Elysian runs the checks and works out every figure; the page only shows what comes back.
import elysianClient from '@/api/elysianClient'

export type CheckKind = 'price_below' | 'price_above' | 'revenue_growth_below' | 'gross_margin_below' | 'operating_margin_below' | 'warning_filing'

/** What each check asks for: a price, a percent, or nothing */
export const CHECKS: { value: CheckKind, title: string, unit: 'price' | 'percent' | null }[] = [
  { value: 'price_below', title: 'The price closes below', unit: 'price' },
  { value: 'price_above', title: 'The price closes above', unit: 'price' },
  { value: 'revenue_growth_below', title: 'Revenue growth on a year ago falls below', unit: 'percent' },
  { value: 'gross_margin_below', title: 'Gross margin falls below', unit: 'percent' },
  { value: 'operating_margin_below', title: 'Operating margin falls below', unit: 'percent' },
  { value: 'warning_filing', title: 'The company files a serious warning with the SEC', unit: null },
]

export type StockNoteCheck = {
  kind: CheckKind
  /** A price in today's shares, or a percent; null for a filing check */
  value: number | null
  words: string
  /** not_known when the data is missing: never read as fine */
  state: 'met' | 'not_met' | 'not_known'
  detail: string
  since: string | null
}

export type StockNote = {
  symbol: string
  owned: boolean
  watching: boolean
  /** Sent back with a save, so two tabs don't overwrite each other; 0 when nothing is written */
  version: number
  why: string
  changeMind: string
  reviewOn: string | null
  reviewDue: boolean
  checks: StockNoteCheck[]
  changedAt: string | null
  /** What it said before, newest first */
  earlier: { version: number, savedAt: string, why: string, changeMind: string, reviewOn: string | null, checks: string[] }[]
  mostChecks: number
}

export type StockNoteDraft = {
  symbol: string
  why: string
  changeMind: string
  reviewOn: string | null
  checks: { kind: CheckKind, value: number | null }[]
  version: number
}

export type ReasonReading = {
  /** False where scanners aren't on for the site */
  available: boolean
  /** False when reading is turned off for the whole site */
  hostOn: boolean
  /** The person's own switch, for all their notes */
  on: boolean
  explain: string
  warning: string
  hostNote: string | null
  lastNight: string | null
  /** Quotes are the item's own words: untrusted, shown as text */
  findings: { stance: 'supports' | 'contradicts', kind: string, quote: string, source: string, date: string, url: string | null, earlier: boolean }[]
}

export type Expected = { estimate: number | null, first: number | null, actual: number | null }

export type EarningsPreview = {
  symbol: string
  /** none: no report near; due: its day has come and no results are seen yet */
  stage: 'none' | 'before' | 'due' | 'after'
  reportOn: string | null
  when: 'before-open' | 'during' | 'after-close' | null
  /** The day first given for this report, when it has moved */
  movedFrom: string | null
  eps: Expected | null
  revenue: Expected | null
  estimatesFrom: string | null
  reactionPercent: number | null
  reactionOn: string | null
  quarters: { period: string, expected: number | null, actual: number | null, surprisePercent: number | null }[] | null
  /** How far the price moved on past results. What happened, never what will. */
  moves: {
    results: { reportedOn: string, when: string, tradedOn: string, movePercent: number }[]
    median: number | null
    smallest: number | null
    largest: number | null
    ordinaryDay: number | null
    timeNotKnown: number
    noPrice: number
    enough: number
  } | null
  business: { end: string, revenue: number | null, revenueGrowth: number | null, grossMargin: number | null, operatingMargin: number | null }[] | null
  signals: { signalId: number, line: string }[] | null
  /** Parts that couldn't be read this time */
  pending: ('quarters' | 'business')[] | null
  retryAfterSeconds: number | null
}

const of = (symbol: string) => `symbol=${encodeURIComponent(symbol)}`

export default {
  get: (symbol: string) => elysianClient.getData(`/api/GetStockNote?${of(symbol)}`),
  save: (draft: StockNoteDraft) => elysianClient.postData('/api/SaveStockNote', draft),
  /** Every version goes, with what was read against it. Returns the empty note. */
  remove: (symbol: string) => elysianClient.postData('/api/DeleteStockNote', { symbol }),
  getReading: (symbol: string) => elysianClient.getData(`/api/GetReasonReading?${of(symbol)}`),
  /** For all the person's notes. Returns what getReading does. */
  setReading: (symbol: string, on: boolean) => elysianClient.postData('/api/SaveReasonReading', { symbol, on }),
  getPreview: (symbol: string) => elysianClient.getData(`/api/GetEarningsPreview?${of(symbol)}`),
}
