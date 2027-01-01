// Market scanners (docs/market-scanners-plan.md): each night Elysian checks the stocks someone holds and watches
// against the scanners they turned on, writes down what matched with its levels, and then follows each signal to
// its outcome. Rules find the signals and code works out every number and writes every line; these pages only show
// them. Facts, not advice: a hit, a miss and one that ran out of time are shown the same way. A person sees only
// their own.
import elysianClient from '@/api/elysianClient'

/** How a scanner's signals have turned out. The rate is over `closed` only; the rest are counted beside it. */
export type ScanRecord = {
  signals: number
  open: number
  /** Entered and exited: reached the target, invalidated, or ran out of time */
  closed: number
  hits: number
  invalidated: number
  expired: number
  neverTriggered: number
  noData: number
  foundLate: number
  hitPercent: number | null
  /** The range the true rate plausibly lies in, in percent */
  rangeLow: number | null
  rangeHigh: number | null
  /** "too few to say" under 10 closed, "early" under 30 */
  caution: string | null
  averageR: number | null
}

export type Scanner = {
  key: string
  scannerId: number | null
  number: number
  name: string
  direction: 'up' | 'down'
  why: string
  /** Set for a scanner that is popular but not well supported by research */
  caution: string | null
  on: boolean
  version: number | null
  /** The rule as sentences, built by code from the rule itself */
  rules: string[]
  trigger: string
  invalidation: string
  target: string
  horizonBars: number
  record: ScanRecord
  /** One the person made: its rule can be changed, which makes a new version, and it can be archived */
  custom: boolean
  archived: boolean
  /** A custom scanner's rule, for the form that changes it */
  ruleJson: string | null
  /** Its rule already asks the weekly trend to agree, so there is no weekly copy to make of it */
  weeklyAgrees: boolean
}

export type SignalLine = {
  signalId: number
  symbol: string
  scannerId: number
  scanner: string
  direction: 'up' | 'down'
  /** yyyy-mm-dd */
  firedOn: string
  foundLate: boolean
  /** The person held the stock when it fired */
  held: boolean
  close: number
  triggerKind: string
  trigger: number | null
  invalidation: number
  target: number
  horizonBars: number
  daysLeft: number | null
  state: 'waiting' | 'open' | 'unsettled' | 'closed'
  outcome: 'never_triggered' | 'hit_target' | 'invalidated' | 'expired' | 'no_data' | null
  entryDate: string | null
  entryPrice: number | null
  exitDate: string | null
  exitPrice: number | null
  resultPercent: number | null
  resultR: number | null
  lastClose: number | null
  note: string | null
  /** The signal in one line, built by code */
  line: string
  /** Found by replaying the rule over saved bars, after the fact: never a live signal */
  backtest: boolean
  /** The person marked it "I traded this" */
  traded: boolean
  /** How many facts on record the night it fired pointed against it */
  disagrees?: number
  /** Where it stands, in the server's words: the part of the line that says so, on its own */
  stateLine?: string
  /** How many headlines or filing passages the assistant labelled as pointing against it. Shown beside it; no part of it. */
  readAgainst?: number
}

/** One fact that was on record about a signal's stock the night it fired. The server decided which way it points and wrote the line. */
export type ContextRow = {
  kind: string
  stance: 'supports' | 'contradicts' | 'neutral'
  line: string
  source: string
  /** The fact's own date, yyyy-mm-dd: filed, reported, disclosed or due */
  date: string | null
  /** Something still to come before the signal's time runs out */
  inWindow: boolean
  url: string | null
  /** 'rule' for a fact code found; 'model' for an item the assistant labelled */
  by?: 'rule' | 'model'
  /** For an item the assistant labelled: the item's own words, found in its text by code */
  quote?: string | null
  /** The night it was found, yyyy-mm-dd */
  foundOn?: string | null
}

export type Regime = {
  spyClose: number | null
  spySma200: number | null
  spySma50: number | null
  advancers: number | null
  decliners: number | null
  lines: string[]
  sectors: { symbol: string, name: string, changePercent: number }[]
}

export type ScanNight = {
  day: string
  late: boolean
  scanners: number
  stocks: number
  checked: number
  skipped: number
  newSignals: number
  closed: number
  stillOpen: number
  /** Why pairs of stock and scanner couldn't be judged, as counts by reason */
  skippedWhy: Record<string, number>
  finishedAt: string | null
}

export type ScanOverview = {
  /** False when scanners aren't on for this site */
  available: boolean
  anyOn: boolean
  night: ScanNight | null
  regime: Regime | null
  summary: string[]
  /** Who wrote the summary */
  summaryBy: string
  needsALook: SignalLine[]
  new: SignalLine[]
  open: SignalLine[]
  closed: SignalLine[]
  scanners: Scanner[]
  notice: string
  /** Code's own summary, when the one shown is the assistant's */
  summaryFacts?: string[] | null
  /** The newest weekly review, for a week after it is made */
  week?: WeekReview | null
}

/** The week's record in sentences. facts is code's version, when the one shown is the assistant's. */
export type WeekReview = { day: string, lines: string[], by: string, facts: string[] }

export type ScannerList = { available: boolean, scanners: Scanner[], notice: string }

/** The same levels and time started on every day of the backtest's history, whether or not the rule matched */
export type AnyDay = {
  days: number
  closed: number
  hits: number
  invalidated: number
  expired: number
  neverTriggered: number
  hitPercent: number | null
  explain: string
}

/** A replay of the scanner's rule over saved bars: its own figures, never mixed with the live ones */
export type Backtest = {
  state: 'none' | 'queued' | 'running' | 'done' | 'failed'
  /** Why this scanner can't be backtested, when it can't */
  cantRun: string | null
  says: string | null
  queuedAt: string | null
  /** When the figures here were made; null until a run has finished */
  finishedAt: string | null
  fromDay: string | null
  throughDay: string | null
  stocks: number
  stockDays: number
  record: ScanRecord
  anyDay: AnyDay | null
  skippedWhy: Record<string, number>
  /** Why a backtest says less than it looks: always shown with it */
  biases: string[]
  readAs: string
  /** The matches by what could be known about the company that day; null when none was looked up */
  byFact?: FactSplit[] | null
}

/** Signals with one kind of fact against them the night they fired, and without */
export type FactSplit = {
  kind: string
  against: ScanRecord
  without: ScanRecord
  /** Live only: whether there is enough to say the fact tells signals apart */
  verdict?: string
  /** Backtest only: matches where the fact couldn't be looked up, in neither */
  notRead?: number
}

/** One scanner, every live signal it has fired, newest first, and its backtest */
export type ScannerPage = {
  scanner: Scanner
  signals: SignalLine[]
  backtest: Backtest
  backtestSignals: SignalLine[]
  /** The live record split by the person's "I traded this" marks; null until they have made one here */
  byTrade: { traded: ScanRecord, passedOn: ScanRecord, explain: string } | null
  /** The live record split by what was on record the night each fired; null until a fact has pointed for or against one */
  byContext?: { contradicted: ScanRecord, supported: ScanRecord, neither: ScanRecord, explain: string } | null
  /** The live record of signals the assistant read the night they fired, by whether it labelled anything against them; null until one was read */
  byReading?: { contradicted: ScanRecord, notContradicted: ScanRecord, explain: string } | null
  /** The live record split by short interest and by company quality; null until one of them was read for a signal */
  byFact?: FactSplit[] | null
  /** When a fact may become a filter, shown with either split */
  byFactExplain?: string | null
  notice: string
}

export type ChartBar = { date: string, open: number, high: number, low: number, close: number, volume: number }

export type SignalOutcome = {
  state: SignalLine['state']
  outcome: SignalLine['outcome']
  entryDate: string | null
  entryPrice: number | null
  enteredAtOpen: boolean
  exitDate: string | null
  exitPrice: number | null
  barsHeld: number
  resultPercent: number | null
  resultR: number | null
  highSince: number | null
  lowSince: number | null
  horizonClose: number | null
  /** SPY's change over the same days */
  spyChangePercent: number | null
  dividendPerShare: number | null
  resultWithDividendPercent: number | null
  note: string | null
  lastDay: string
  complete: boolean
}

export type SignalPage = {
  signal: SignalLine
  /** The ready-made scanner it came from; null for one with no page of its own */
  scannerKey: string | null
  version: number
  firedLine: string
  conditions: { name: string, explain: string, values: Record<string, number> }[]
  levels: { label: string, price: number | null, method: string }[]
  rewardToRisk: number
  expected: { percent: number, dollars: number, method: string, targetIs: number } | null
  regime: Regime | null
  thisStock: ScanRecord
  allStocks: ScanRecord
  outcome: SignalOutcome
  /** Daily bars in the prices of the firing day, so the levels line up with them */
  bars: ChartBar[]
  barsNote: string | null
  recordHash: string
  /** Set for a signal a backtest found: it was never live */
  backtestNote: string | null
  /** The person's "I traded this", when they made one */
  mark: { tradedOn: string | null, note: string | null, markedAt: string } | null
  /** False for a backtest's match */
  canMark: boolean
  markNote: string
  notice: string
  /** What was on record the night it fired, facts against it first */
  context?: ContextRow[] | null
  /** What was due between the firing day and the end of its time, soonest first */
  inWindow?: ContextRow[] | null
  /** One line from the invalidation level and the first thing due */
  wouldChange?: string | null
  contextNote?: string | null
  /** Facts for someone weighing an option on the stock; none for a backtest's match */
  options?: OptionsFacts | null
  /** Headlines and filing passages the assistant labelled for or against it, against first */
  read?: ContextRow[] | null
  /** How many items were read the night it fired and how they were labelled */
  readSummary?: string | null
  /** What a label is and isn't; null when nothing was read */
  readNote?: string | null
}

/** One fact with where its figures come from. Never a contract, a strategy or a size. */
export interface OptionsFact {
  kind: string
  title: string
  line: string
  source: string
}

export interface OptionsFacts {
  about: string
  facts: OptionsFact[]
  /** The heading over the fixed text: how a stock can reach its target and an option still lose */
  waysTitle: string
  ways: { name: string; line: string }[]
  /** That every result on the page is the stock's, not an option's */
  recordNote: string
}

export default {
  overview: () => elysianClient.getData('/api/GetScanOverview'),
  /** Returns the scanners */
  setState: (key: string, on: boolean) => elysianClient.postData('/api/SetScannerState', { key, on }),
  scanner: (key: string) => elysianClient.getData(`/api/GetScanner?key=${encodeURIComponent(key)}`),
  signal: (id: number) => elysianClient.getData(`/api/GetSignal?id=${id}`),
  /** Queues a replay of the scanner's rule over saved bars. Returns the scanner's page. */
  runBacktest: (key: string) => elysianClient.postData('/api/RunBacktest', { key }),
  /** What the "new scanner" form offers */
  form: () => elysianClient.getData('/api/GetScannerForm'),
  /** Reads a rule and replays it over the last 60 days of the person's stocks. Saves nothing. */
  tryRule: (ruleJson: string) => elysianClient.postData('/api/TryScanner', { ruleJson }),
  /** Saves a rule as a new scanner of the person's own (no key) or as the next version of one. Returns its page. */
  save: (key: string | null, ruleJson: string) => elysianClient.postData('/api/SaveScanner', { key, ruleJson }),
  /** Archives one of the person's own scanners. Returns the scanners. */
  archive: (key: string) => elysianClient.postData('/api/ArchiveScanner', { key }),
  /** "I traded this" put on, changed or (traded: false) taken off. Returns the signal's page. */
  mark: (signalId: number, traded: boolean, tradedOn: string | null, note: string | null) =>
    elysianClient.postData('/api/MarkSignal', { signalId, traded, tradedOn, note }),
  /** Makes a copy of the scanner that also asks the weekly trend to agree, as one of the person's own. Returns the copy's page. */
  copyWithWeekly: (key: string) => elysianClient.postData('/api/CopyScannerWithWeekly', { key }),
  /** The settings page. Each of the calls below returns it again as it then stands. */
  settings: () => elysianClient.getData('/api/GetScanSettings'),
  saveScannerLists: (key: string, lists: string[]) => elysianClient.postData('/api/SaveScannerLists', { key, lists }),
  /** Makes a list (no id) or renames one */
  saveList: (listId: number | null, name: string) => elysianClient.postData('/api/SaveScanList', { listId, name }),
  deleteList: (listId: number) => elysianClient.postData('/api/DeleteScanList', { listId }),
  addListSymbol: (listId: number, symbol: string) => elysianClient.postData('/api/AddScanListSymbol', { listId, symbol }),
  removeListSymbol: (listId: number, symbol: string) => elysianClient.postData('/api/RemoveScanListSymbol', { listId, symbol }),
  /** Turns the assistant's overnight reading on or off for the person. Returns the settings page. */
  saveReading: (on: boolean) => elysianClient.postData('/api/SaveScanReading', { on }),
  /** Drafts a rule from the person's own words: one call to the model, which can take most of a minute. Saves nothing. */
  build: (words: string) => elysianClient.postData('/api/BuildScannerFromWords', { words }),
}

/** A stock or fund on a list, with how many daily bars are saved for it */
export type ListSymbol = { symbol: string, name: string, kind: string, bars: number }

/** A list a scanner can run over. listId is set for one of the person's own, whose symbols are listed. */
export type ScanListRow = { key: string, listId: number | null, name: string, explain: string, count: number, symbols: ListSymbol[] }

/** A scanner and the keys of the lists it runs over */
export type ScannerLists = { key: string, number: number, name: string, direction: 'up' | 'down', on: boolean, custom: boolean, lists: string[] }

export type ScanSettings = {
  available: boolean
  scanners: ScannerLists[]
  lists: ScanListRow[]
  /** How many different stocks and funds the person holds, watches and lists, against maxSymbols */
  symbols: number
  maxSymbols: number
  maxLists: number
  maxListSymbols: number
  maxListName: number
  /** Those with fewer saved bars than the longest look-back needs */
  shortHistory: ListSymbol[]
  historyNote: string
  notice: string
  /** The scanners' AI: the person's switch and the month's money, which briefings share */
  ai?: ScanAi | null
}

export type ScanAi = {
  /** False when reading is turned off for the whole site */
  hostOn: boolean
  reading: boolean
  /** Dollars spent on AI this month, briefings included, as the server worked them out */
  spent: number
  /** Dollars held back for batches still out */
  held: number
  limit: number
  explain: string
  hostNote: string | null
  /** What came of the newest night's reading, in a sentence */
  lastNight: string | null
}

export const isScanSettings = (data: any): data is ScanSettings =>
  typeof data?.available === 'boolean' && Array.isArray(data?.scanners) && Array.isArray(data?.lists) && typeof data?.maxSymbols === 'number'

export const scanSettingsPath = '/markets/scanners/settings'

/** What the form offers, from the lists the server's rule reader checks against */
export type ScannerForm = {
  indicators: { key: string, label: string, takesN: boolean, nDefault: number | null, nMin: number, nMax: number }[]
  operators: { key: string, label: string }[]
  maxConditions: number
  maxName: number
  maxHorizon: number
  notice: string
  /** Whether the assistant can draft a rule from words here; absent where it isn't offered */
  build?: { available: boolean, leftToday: number, maxWords: number, explain: string } | null
}

/** A rule drafted from words and read back by the server. ruleJson is null when there is no draft; cant says why. */
export type BuiltRule = {
  ruleJson: string | null
  rules: string[]
  trigger: string | null
  invalidation: string | null
  target: string | null
  horizonBars: number | null
  /** What the server's reader wants changed before it can be saved */
  errors: string[]
  /** Parts of what was asked for that the rule doesn't cover */
  leftOut: string[]
  cant: string | null
  says: string
  leftToday: number
  notice: string
}

export const isBuiltRule = (data: any): data is BuiltRule =>
  Array.isArray(data?.rules) && Array.isArray(data?.errors) && Array.isArray(data?.leftOut) && typeof data?.says === 'string'

/** A rule read and replayed over the last 60 days. errors says what to change when it couldn't be read. */
export type TriedRule = {
  errors: string[]
  rules: string[]
  trigger: string | null
  invalidation: string | null
  target: string | null
  horizonBars: number | null
  /** Why it can be saved but not tried, when that is so */
  cantTry: string | null
  fromDay: string | null
  throughDay: string | null
  stocks: number
  stockDays: number
  matches: SignalLine[]
  record: ScanRecord | null
  skippedWhy: Record<string, number>
  says: string
  notice: string
}

export const isScannerForm = (data: any): data is ScannerForm => Array.isArray(data?.indicators) && Array.isArray(data?.operators)

export const isTriedRule = (data: any): data is TriedRule => Array.isArray(data?.errors) && Array.isArray(data?.rules) && Array.isArray(data?.matches)

export const newScannerPath = '/markets/scanners/new'

export const editScannerPath = (key: string) => `/markets/scanners/${encodeURIComponent(key)}/edit`

export const signalPath = (id: number) => `/markets/scanners/signals/${id}`

export const scannerPath = (key: string) => `/markets/scanners/${encodeURIComponent(key)}`

export const isScannerPage = (data: any): data is ScannerPage =>
  typeof data?.scanner?.key === 'string' && Array.isArray(data?.signals) && typeof data?.backtest?.state === 'string'

export const isOverview = (data: any): data is ScanOverview =>
  typeof data?.available === 'boolean' && Array.isArray(data?.scanners) && Array.isArray(data?.summary)

export const isScannerList = (data: any): data is ScannerList => typeof data?.available === 'boolean' && Array.isArray(data?.scanners)

export const isSignalPage = (data: any): data is SignalPage => typeof data?.signal?.signalId === 'number' && Array.isArray(data?.bars)

/** What became of a signal, in two or three words. The same set for a hit, a miss and one that ran out of time. */
export const stateLabel = (s: Pick<SignalLine, 'state' | 'outcome'>) => {
  if (s.state === 'waiting') return 'Waiting'
  if (s.state === 'open') return 'Open'
  if (s.state === 'unsettled') return 'Not settled'
  switch (s.outcome) {
    case 'hit_target': return 'Reached target'
    case 'invalidated': return 'Invalidated'
    case 'expired': return 'Ran out of time'
    case 'never_triggered': return 'Never triggered'
    case 'no_data': return 'No data'
    default: return 'Closed'
  }
}

/** "4 of 12 reached the target (33%, plausibly 14% to 61%)", or why there is no rate yet */
export const recordLine = (r: ScanRecord) => {
  if (!r.signals) return 'No signals yet.'
  if (!r.closed) return `${count(r.signals, 'signal', 'signals')}, none closed yet.`
  const range = r.rangeLow != null && r.rangeHigh != null ? `, plausibly ${r.rangeLow}% to ${r.rangeHigh}%` : ''
  return `${r.hits} of ${r.closed} closed reached the target (${r.hitPercent ?? 0}%${range}).`
}

/** Everything the rate leaves out, each with its count, so nothing is hidden by it */
export const recordRest = (r: ScanRecord) => [
  r.invalidated ? `${r.invalidated} invalidated` : null,
  r.expired ? `${r.expired} ran out of time` : null,
  r.open ? `${r.open} still open` : null,
  r.neverTriggered ? `${r.neverTriggered} never triggered` : null,
  r.noData ? `${r.noData} with no data` : null,
  r.foundLate ? `${r.foundLate} found late (not in the rate)` : null,
].filter((x): x is string => !!x)

export const count = (n: number, one: string, many: string) => n === 1 ? `1 ${one}` : `${n} ${many}`

/** A price to the cent: levels are compared with bars, so they aren't rounded to the dollar */
export const price = (value: number | null | undefined) =>
  value == null ? '—' : `$${value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

/** A result in units of risk: +1.5R, −1R */
export const inR = (value: number | null | undefined) => {
  if (value == null) return '—'
  const text = `${Math.abs(value).toFixed(2).replace(/\.?0+$/, '')}R`
  return value > 0 ? `+${text}` : value < 0 ? `−${text}` : text
}

/** A yyyy-mm-dd date as "Dec 14", or "Dec 14, 2026" when the year isn't this one */
export const dayLabel = (date: string) => {
  const [y, m, d] = date.split('-').map(Number)
  const sameYear = y === new Date().getFullYear()
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('en-US',
    { timeZone: 'UTC', month: 'short', day: 'numeric', ...(sameYear ? {} : { year: 'numeric' }) })
}

/** An indicator's value as the rule saw it: prices and averages to the cent, counts whole */
export const valueLabel = (name: string, value: number) =>
  /volume|obv|buyers/i.test(name) ? Math.round(value).toLocaleString('en-US')
    : Math.abs(value) >= 1000 ? value.toLocaleString('en-US', { maximumFractionDigits: 0 })
      : value.toFixed(2)
