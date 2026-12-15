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

/** Where the price (and the average cost, when it fits) sits in the 52-week range, 0 at the low to 100 at the high */
export type Range52 = { low: number, high: number, at: number, costAt: number | null }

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
  range52: Range52 | null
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
  /** Stocks and funds being watched, in the order they were added */
  watch: WatchRow[]
  /** At most five, most important first */
  alerts: Alert[]
  /** Parts still being fetched */
  pending: ('quotes' | 'ranges' | 'earnings')[]
  retryAfterSeconds: number | null
  /** How often to refresh while the page is open; null while the market is closed */
  refreshAfterSeconds: number | null
  providerDown: boolean
}

export type WatchRow = {
  symbol: string
  name: string
  kind: 'stock' | 'fund'
  price: number | null
  priceSource: PriceSource
  priceAsOf: string | null
  dayChangePercent: number | null
  /** Change over 52 weeks, to the last close */
  yearChangePercent: number | null
  range52: Range52 | null
  /** Also held, so it is in Holdings too */
  owned: boolean
  note: string | null
}

export type AlertKind = 'new-low' | 'new-high' | 'reported' | 'near-high' | 'big-move'

export type Alert = {
  symbol: string
  kind: AlertKind
  owned: boolean
  price: number | null
  /** new-low, new-high, big-move: today's change. near-high: how far below the 52-week high */
  percent: number | null
  epsActual: number | null
  epsExpected: number | null
  reportedOn: string | null
}

export type UpcomingEarnings = {
  symbol: string
  name: string
  owned: boolean
  date: string
  hour: 'before-open' | 'after-close' | null
  epsExpected: number | null
}

export type Earnings = {
  upcoming: UpcomingEarnings[]
  /** Stocks with no report date in the next 90 days */
  noDate: string[]
  pending: boolean
  retryAfterSeconds: number | null
}

export type SymbolResult = { symbol: string, name: string, kind: 'stock' | 'fund', owned: boolean, watching: boolean }

export type SymbolSearch = { results: SymbolResult[], retryAfterSeconds: number | null, providerDown: boolean }

export type NewsChoice = 'all' | 'holdings' | 'watch'

export type NewsItem = {
  id: number
  /** Plain text from Finnhub: shown as text, never as HTML */
  headline: string
  source: string
  at: string
  /** http or https only; the server drops anything else */
  url: string
  symbols: string[]
  /** One of the hidden phrases is in its headline */
  hidden: boolean
}

export type NewsFilter = { phrases: string[], usingDefaults: boolean, showHidden: boolean }

export type News = {
  /** Newest first, the hidden ones included */
  items: NewsItem[]
  filter: NewsFilter
  hiddenCount: number
  pending: boolean
  retryAfterSeconds: number | null
  providerDown: boolean
}

export type StockPart = 'quote' | 'returns' | 'profile' | 'eps' | 'ratings' | 'insiders' | 'earnings'
export type InsiderKind = 'purchase' | 'sale' | 'award' | 'options-used' | 'tax-withheld' | 'gift' | 'other'
export type Rating = { period: string, buy: number, hold: number, sell: number }

export type Stock = {
  symbol: string
  name: string
  exchange: string | null
  industry: string | null
  kind: 'stock' | 'fund'
  market: MarketState
  quote: { price: number, change: number | null, changePercent: number | null, low: number | null, high: number | null, at: string, source: PriceSource } | null
  spyChangePercent: number | null
  position: {
    shares: number, worth: number, weightPercent: number, dayChange: number | null, costBasis: number | null,
    gain: number | null, gainPercent: number | null, averageCost: number | null, priceSource: PriceSource, note: string | null,
    accounts: HoldingAccount[]
  } | null
  watching: boolean
  /** To the last close, beside the S&P 500's */
  returns: { label: string, own: number | null, spy: number | null }[]
  range52: Range52 | null
  /** Split-adjusted, oldest first */
  closes: { date: string, close: number }[]
  gaps: { from: string, to: string }[]
  splits: { date: string, factor: number }[]
  /** Newest quarter first; null for a fund */
  eps: { period: string, expected: number | null, actual: number | null, surprisePercent: number | null }[] | null
  nextReport: { date: string, hour: UpcomingEarnings['hour'], epsExpected: number | null } | null
  ratings: { now: Rating, before: Rating | null } | null
  keyNumbers: { label: string, value: number | null, unit: 'dollars' | 'percent' | 'ratio' }[] | null
  insiders: { name: string, kind: InsiderKind, shares: number, price: number | null, date: string }[] | null
  insiderNet90Days: number | null
  pending: StockPart[]
  retryAfterSeconds: number | null
  refreshAfterSeconds: number | null
  providerDown: boolean
}

const investmentsService = {
  get: () => elysianClient.getData('/api/GetInvestments'),
  getEarnings: () => elysianClient.getData('/api/GetInvestmentEarnings'),
  search: (q: string) => elysianClient.getData(`/api/SearchInvestmentSymbols?q=${encodeURIComponent(q)}`),
  addWatch: (symbol: string) => elysianClient.postData('/api/AddWatchListItem', { symbol }),
  removeWatch: (symbol: string) => elysianClient.postData('/api/RemoveWatchListItem', { symbol }),
  getNews: (q: { filter?: NewsChoice, symbol?: string }) =>
    elysianClient.getData(`/api/GetInvestmentNews?${q.symbol ? `symbol=${encodeURIComponent(q.symbol)}` : `filter=${q.filter ?? 'all'}`}`),
  /** Null phrases means the suggested ones */
  saveNewsFilter: (phrases: string[] | null, showHidden: boolean) => elysianClient.postData('/api/SaveInvestmentNewsFilter', { phrases, showHidden }),
  getStock: (symbol: string) => elysianClient.getData(`/api/GetInvestmentStock?symbol=${encodeURIComponent(symbol)}`),
}

export default investmentsService
