// Investments: live prices for what the linked brokerages hold (docs/investments-plan.md). Elysian does the math
// and talks to the market data provider; the page only shows what comes back.
import elysianClient from '@/api/elysianClient'

/** live: from the market data provider; last-known: the last one saved; bank: the brokerage's own, from its last sync */
export type PriceSource = 'live' | 'last-known' | 'bank'
export type HoldingKind = 'stock' | 'fund' | 'mutual-fund' | 'cash' | 'other'

export type MarketState = {
  isOpen: boolean
  session: string | null
  holiday: string | null
  /** The New York trading day "today" means, yyyy-mm-dd */
  sessionDate: string
  /** False when the provider couldn't be asked and this is a guess from the clock */
  known: boolean
}

export type HoldingAccount = { name: string, mask: string | null, shares: number, worth: number }

export type HoldingRow = {
  symbol: string | null
  name: string
  kind: HoldingKind
  shares: number
  price: number | null
  priceSource: PriceSource
  priceAsOf: string | null
  /** For a bank price: the day the bank priced it */
  bankPriceAsOf: string | null
  /** Why a holding isn't priced live */
  note: string | null
  dayChange: number | null
  dayChangePercent: number | null
  worth: number
  costBasis: number | null
  gain: number | null
  gainPercent: number | null
  weightPercent: number
  accounts: HoldingAccount[]
}

export type InvestmentTotals = {
  worth: number
  count: number
  dayChange: number | null
  dayChangePercent: number | null
  /** Holdings that moved today but have no live price, so aren't in dayChange */
  dayLeavesOut: string[]
  spyChangePercent: number | null
  /** dayChangePercent minus the S&P 500's, in percentage points */
  versusSpyPoints: number | null
  gain: number | null
  gainPercent: number | null
  /** Holdings left out of gain because what was paid isn't known */
  gainLeavesOut: string[]
  leftOutForeign: { name: string, value: number, currency: string }[]
}

export type Investments = {
  market: MarketState
  pricesAsOf: string | null
  sharesAsOf: { institution: string, syncedAt: string }[]
  totals: InvestmentTotals
  holdings: HoldingRow[]
  other: HoldingRow[]
  /** Parts still being fetched: "quotes" */
  pending: string[]
  retryAfterSeconds: number | null
  /** How often to refresh while the page is open; null while the market is closed */
  refreshAfterSeconds: number | null
  providerDown: boolean
}

const investmentsService = {
  get: () => elysianClient.getData('/api/GetInvestments'),
}

export default investmentsService
