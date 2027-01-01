// Market briefings (docs/market-briefings-review.md): one email on market mornings about what's new in the stocks
// someone holds and watches, and a page for each. Elysian finds the events and writes every word; these pages only
// show them. A person sees only their own. The stop link's token is sent in a request body, never in an address.
import elysianClient from '@/api/elysianClient'

export const SECTIONS = [
  { value: 'filings', title: 'Filings', hint: 'Serious and notable 8-Ks' },
  { value: 'earnings', title: 'Earnings', hint: 'The result against the estimate, and the day before' },
  { value: 'moves', title: 'Price moves', hint: 'Big moves close to close, beside the sector fund’s, and 52-week highs and lows' },
  { value: 'insiders', title: 'Insider purchases', hint: 'Purchases on the open market, with the buyer’s role' },
  { value: 'insider-sales', title: 'Insider sales', hint: 'Large sales on the open market in stocks you hold, when the filing doesn’t mark them as pre-planned' },
  { value: 'dividends', title: 'Dividends and splits', hint: 'A change, a special one, ex-dividend tomorrow, and a split coming' },
  { value: 'economy', title: 'Economy', hint: 'CPI, PCE, jobs, GDP and the Fed, the day before and after' },
  { value: 'congress', title: 'Congress', hint: 'Newly disclosed trades in your stocks, as a count' },
  { value: 'lobbying', title: 'Lobbying votes', hint: 'In the week’s first briefing: a vote on a bill named in the lobbying report of a company you hold' },
  { value: 'limits', title: 'Portfolio limits', hint: 'One stock over your limit' },
  { value: 'headlines', title: 'Headlines', hint: 'On the page, beside the stock they’re about' },
  { value: 'signals', title: 'Scanner signals', hint: 'What your scanners found last night, and how earlier signals ended' },
  { value: 'reasons', title: 'Your reasons', hint: 'A check you set on a stock is met, or its day to look again has come. Your own words are never emailed' },
] as const

export type Section = typeof SECTIONS[number]['value']

export const DAYS = [
  { value: 'mon', title: 'Mon' },
  { value: 'tue', title: 'Tue' },
  { value: 'wed', title: 'Wed' },
  { value: 'thu', title: 'Thu' },
  { value: 'fri', title: 'Fri' },
] as const

/** The kinds of alert a person can choose (Phase 4), in the server's words */
export const ALERT_KINDS = [
  { value: 'filings', title: 'Serious filings' },
  { value: 'moves', title: 'Moves of 8% or more' },
  { value: 'insiders', title: 'Several insiders buying' },
] as const

export type PastBriefing = {
  /** For its page; null when it has none (a quiet day, or one never built) */
  id: string | null
  /** A topic's update (Phase 5) is 'topic'; its preview, shown once, 'topic-preview' */
  kind: 'digest' | 'preview' | 'alert' | 'topic' | 'topic-preview' | 'scan'
  /** A topic's update: "{the topic's id}:{when}" */
  period: string
  /** The New York date it's for, yyyy-mm-dd */
  date: string
  state: 'building' | 'ready' | 'sending' | 'sent' | 'on-page' | 'late' | 'unknown' | 'failed' | 'skipped'
  reason: string | null
  items: number
  deliveredAt: string | null
  builtAt: string | null
  /** Items marked Useful, and Not useful */
  useful: number
  notUseful: number
}

/** A section left out of the briefings for one stock, from a proposal confirmed in the drawer */
export type BriefingMute = {
  section: string
  symbol: string
  /** "ACME's price moves and 52-week highs and lows" */
  words: string
  createdAt: string
}

export type BriefingSettings = {
  /** The site is set up for briefings */
  available: boolean
  on: boolean
  emailOn: boolean
  days: string[]
  /** "07:30", New York time */
  sendAt: string
  timeZone: string
  sections: string[]
  /** 5 or 8 items in an email */
  length: number
  nothingNewLine: boolean
  showAmounts: boolean
  holdingMovePercent: number
  watchMovePercent: number
  insiderMinDollars: number
  insiderMinPercent: number
  stockLimitPercent: number
  /** The sign-in address, masked: "p•••@example.com" */
  address: string | null
  confirmed: boolean
  confirmedAt: string | null
  /** Confirmed for an address that isn't the sign-in address any more */
  addressChanged: boolean
  /** A code is waiting until then */
  codeExpiresAt: string | null
  /** The site can send email */
  canEmail: boolean
  nextDueAt: string | null
  checkedAt: string | null
  pausedReason: string | null
  past: PastBriefing[]
  /** Newest first */
  mutes: BriefingMute[]
  monthBriefings: number
  monthEmailed: number
  /** The assistant writes the digest's short text from code's facts, and code checks it before it goes */
  aiWriting: boolean
  /** This site has the assistant's writing turned on */
  writingAvailable: boolean
  /** Dollars a month the assistant's writing may cost for this person */
  monthlyLimit: number
  /** The limits this site allows, in dollars */
  limitChoices: number[]
  /** What the writing cost this month, from the 1st in New York */
  monthSpent: number
  /** The person's limit is reached: digests are written by code until limitResetsOn */
  limitReached: boolean
  /** The whole site's limit is reached */
  siteLimitReached: boolean
  /** The 1st of next month, yyyy-mm-dd */
  limitResetsOn: string
  /** This month's digests the assistant wrote, and those that went as code wrote them instead */
  monthWritten: number
  monthFallbacks: number
  /** Alerts by email about stocks the person holds; only once the address is confirmed */
  alertsOn: boolean
  /** filings, moves, insiders */
  alertKinds: string[]
  alertsPerDay: number
  /** "21:00" and "07:00", New York time */
  quietFrom: string
  quietTo: string
  quietFromChoices: string[]
  quietToChoices: string[]
  /** The night's scanner results by email, at 9 PM or once the scan is done (docs/scanner-email-plan.md). Missing from a host from before it. */
  scansOn?: boolean
  /** Scanners run for this site */
  scansAvailable?: boolean
  /** A scanner of the person's is turned on */
  anyScannerOn?: boolean
  /** Alerts emailed today, and this month; and this month's held back (past the day's most, or a stock already alerted) */
  alertsToday: number
  monthAlerts: number
  monthAlertsHeld: number
}

/** Only what changed is sent: a field left out is left as it is */
export type SettingsChange = Partial<Pick<BriefingSettings, 'on' | 'emailOn' | 'days' | 'sendAt' | 'sections' | 'length' | 'nothingNewLine'
  | 'showAmounts' | 'holdingMovePercent' | 'watchMovePercent' | 'insiderMinDollars' | 'insiderMinPercent' | 'stockLimitPercent'
  | 'aiWriting' | 'monthlyLimit' | 'alertsOn' | 'alertKinds' | 'alertsPerDay' | 'quietFrom' | 'quietTo' | 'scansOn'>>

export type BriefingLine = {
  key: string
  kind: string
  date: string
  text: string
  also: string | null
  source: string
  /** "Update" or "Corrected" */
  mark: string | null
}

export type BriefingItem = {
  number: number
  tier: number
  topic: 'stock' | 'portfolio' | 'economy' | 'congress'
  symbol: string | null
  name: string | null
  heading: string
  relation: string | null
  owned: boolean
  lines: BriefingLine[]
  /** A path on this site, or a full https address on sec.gov */
  links: { label: string, href: string }[]
  then: { price: number | null, priceDate: string | null, dayChangePercent: number | null, shares: number | null, worth: number | null, weightPercent: number | null } | null
  /** Untrusted text from a news source: shown in quotes, as text */
  headlines: { headline: string, site: string, at: string, url: string }[]
  tickers: { ticker: string, trades: number }[]
  /** The assistant's short version of the lines, checked against them; null when code wrote it */
  written: string | null
}

export type BriefingContent = {
  kind: string
  date: string
  coversFrom: string
  coversTo: string
  builtAt: string
  pricesFrom: string | null
  pricesLine: string | null
  notes: string[]
  items: BriefingItem[]
  emailCount: number
  lastWeek: string[]
  comingTitle: string
  coming: { date: string, text: string }[]
  notChecked: string[]
  sources: string[]
  congressCredit: boolean
  fredNotice: boolean
  nothingNewLine: string | null
  subject: string
  /** The assistant's one line for the top; null when code wrote the briefing */
  summary: string | null
  /** Who wrote the short text; null on a briefing from before the assistant wrote any */
  writtenBy: 'assistant' | 'code' | null
  /** Why code wrote it: off, limit, site-limit, checks, refused, time or error */
  writingNote: string | null
  /** An alert's "Why you got this" line */
  why?: string | null
  /** An alert held back: why it wasn't emailed */
  heldLine?: string | null
  /** A topic's update (Phase 5): its items, story and open threads. Null for a digest or an alert. */
  topic?: TopicRun | null
  /** A digest's topic updates, each carried once, linking to its own page */
  topicUpdates?: TopicCarry[]
  /** Last night's scanner signals and ones that closed (docs/market-daily-plan.md); null when there were none or the section is off */
  signals?: SignalsBlock | null
  /** The person's own checks that were met, and days to look again */
  reasons?: { items: { symbol: string, text: string }[] } | null
  /** A scanner briefing: what the night's scan found, as the email had it */
  scan?: ScanBriefing | null
}

/** Every word and figure is the server's. tone: 'wrong', 'now' or 'target'. */
export type ScanBriefing = {
  day: string
  /** "Monday, January 11, 2027, from today's closing prices" */
  when: string
  /** A night with nothing new and nothing closed */
  quiet: string | null
  lookTitle: string
  look: { lead: string, detail: string, noteSymbol: string | null }[]
  newTitle: string
  new: {
    signalId: number
    symbol: string
    name: string | null
    held: boolean
    about: string
    found: string
    /** From the lowest price to the highest */
    levels: { label: string, price: string, note: string, tone: string }[]
    /** How far the middle price is between the other two, in percent */
    at: number
    rows: { label: string, text: string }[]
  }[]
  moreNew: number
  openTitle: string
  open: { signalId: number, symbol: string, scanner: string, change: string, prices: string | null, stand: string, tone: string, detail: string }[]
  moreOpen: number
  closedTitle: string
  closed: { signalId: number, symbol: string, scanner: string, result: string, market: string | null, what: string }[]
  moreClosed: number
  market: string | null
  checked: string
}

export type SignalsBlock = {
  new: { signalId: number, symbol: string, text: string }[]
  moreNew: number
  closed: { signalId: number, symbol: string, text: string }[]
  moreClosed: number
  /** "Last night's scan hasn't finished" */
  note: string | null
}

/** The item numbers Useful and Not useful go by for the two blocks outside a briefing's items */
export const SIGNALS_ITEM = 191
export const REASONS_ITEM = 192

export type BriefingPage = {
  id: string
  kind: PastBriefing['kind']
  state: PastBriefing['state']
  reason: string | null
  deliveredAt: string | null
  emailed: boolean
  content: BriefingContent
  corrections: { itemNumber: number, correctedAt: string, was: string, now: string }[]
  now: { at: string | null, prices: { symbol: string, price: number, dayChangePercent: number | null, worth: number | null }[] } | null
  /** The person's marks, by item: true Useful, false Not useful */
  marks: BriefingMark[]
  /** Questions about the whole briefing; tapping one asks it */
  starters: string[]
  itemStarters: { item: number, questions: string[] }[]
  /** Kept conversations asked from this briefing, newest first (only with "Keep my history" on) */
  questions: { id: string, title: string, lastAt: string }[]
  /** An alert's page: the person's other alerts that day, oldest first */
  sameDay?: PastBriefing[]
}

export type BriefingMark = { item: number, useful: boolean }

export type StopCheck = { kind: string | null, stopped: boolean }

// ---- Topics (Phase 5): a question the person cares about, read from their words or added ready-made, checked by code

/** What a topic follows, reads, searches, and when it comes. Code checks every part of it before it's kept. */
export type TopicReading = {
  title: string
  question: string
  /** Symbols, or "@held" (every stock held) or "@all" (held and watched) */
  follows: string[]
  why: string
  /** saved, filings, headlines, web */
  sources: string[]
  /** Saved figures and events: TOPIC_FACTS */
  facts: string[]
  filingTerms: string[]
  searchTerms: string[]
  importantIf: string[]
  ignore: string[]
  every: 'week' | 'month'
  /** "mon" to "fri" */
  day: string
  ownEmail: boolean
}

export type TopicStock = { symbol: string, name: string, owned: boolean }

export type Topic = {
  id: number
  state: 'draft' | 'on' | 'paused'
  /** you, or empty: 8 runs in a row found nothing new */
  pausedReason: string | null
  /** What the person typed; "" for a ready-made topic */
  words: string
  readyMade: string | null
  reading: TopicReading
  /** The reading in plain words, a line each */
  plain: string[]
  /** What code left out of the reading, and why */
  leftOut: string[]
  stocks: TopicStock[]
  lastRunAt: string | null
  /** "Jan 15: 2 new" */
  lastRun: string | null
  lastRunId: string | null
  nextRunAt: string | null
  /** This month, New York time, its readings and previews included */
  monthCost: number
  emptyRuns: number
  /** "4 runs in a row found nothing new. Pause it?" */
  suggestion: string | null
  /** Stocks it follows that are no longer held or watched */
  stale: string[]
  /** Its last runs, newest first */
  runs: PastBriefing[]
}

export type ReadyTopic = { key: string, title: string, what: string, when: string, web: boolean, added: boolean }

export type BriefingTopics = {
  topics: Topic[]
  readyMade: ReadyTopic[]
  /** The assistant can read a topic in the person's words; when it can't, cantRead says why */
  canRead: boolean
  cantRead: string | null
  /** The site searches the web at all */
  webSearch: boolean
  /** What topics cost this month: part of the same monthly limit as the digest's writing */
  monthCost: number
  mostTopics: number
  mostWords: number
  /** Briefings are on, so a started topic runs */
  briefingsOn: boolean
  /** The address is confirmed, so a topic with its own email can be emailed */
  canEmail: boolean
}

/** Only what changed is sent. A list can only lose items; to add, the topic is read again from the person's words. */
export type TopicChange = { id: number } & Partial<Pick<TopicReading, 'title' | 'follows' | 'sources' | 'facts' | 'filingTerms' | 'searchTerms'
  | 'every' | 'day' | 'ownEmail'>>

/** One item of a topic's update. The text was checked against its facts or passage; the source, date and link are code's. */
export type TopicItem = {
  number: number
  /** new, changed, or same: an open thread that hasn't moved */
  mark: 'new' | 'changed' | 'same'
  kind: 'fact' | 'filing' | 'headline' | 'web' | 'thread'
  text: string
  /** Words copied from a filing, headline or web page: untrusted, shown in quotes as text */
  quote: string | null
  source: string
  url: string | null
  date: string
  symbol: string | null
}

export type TopicRun = {
  topicId: number
  title: string
  question: string
  why: string
  /** "Looked at: saved figures, filings for 2 companies and one web search (3 results, 2 used)." */
  lookedAt: string
  covers: string
  items: TopicItem[]
  story: string | null
  storySince: string | null
  threads: { date: string, text: string }[]
  preview: boolean
  forDigest: boolean
  webUsed: boolean
  pauseLine: string | null
  newCount: number
}

/** A topic's update as a digest carries it */
export type TopicCarry = { id: string, topicId: number, title: string, newCount: number, date: string, lines: string[], more: number, webUsed: boolean }

export const TOPIC_SOURCES: Record<string, string> = {
  saved: 'Saved figures',
  filings: 'Filings',
  headlines: 'Headlines',
  web: 'The web',
}

/** The saved figures and events a topic can read, in a few words */
export const TOPIC_FACTS: Record<string, string> = {
  fed: 'The Fed’s decisions',
  cpi: 'CPI',
  pce: 'PCE',
  jobs: 'The jobs report',
  gdp: 'GDP',
  treasury10: '10-year yield',
  treasury2: '2-year yield',
  claims: 'Jobless claims',
  mortgage: 'Mortgage rates',
  oil: 'Oil',
  gasoline: 'Gasoline',
  earnings: 'Earnings',
  insiders: 'Insider purchases',
  'insider-sales': 'Insider sales',
  dividends: 'Dividends and splits',
  congress: 'Congress trades',
  lobbying: 'Lobbying votes',
  filings: 'Serious 8-Ks',
  moves: 'Price moves',
}

export const TOPIC_EVERY = [
  { value: 'week', title: 'Every week' },
  { value: 'month', title: 'Once a month' },
] as const

export const TOPIC_MARKS: Record<string, string> = { new: 'New', changed: 'Changed', same: 'Still the same' }

/** The topic a run belongs to, from its period */
export const topicIdOf = (p: Pick<PastBriefing, 'period'>) => Number(p.period.split(':')[0]) || null

/** A web page's or a filing's address, only when it's https */
export const topicHref = (url: string | null) => url && url.startsWith('https://') ? url : null

export default {
  getSettings: () => elysianClient.getData('/api/GetBriefingSettings'),
  save: (change: SettingsChange) => elysianClient.postData('/api/SaveBriefingSettings', change),
  sendCode: () => elysianClient.postData('/api/SendBriefingCode', {}),
  confirm: (code: string) => elysianClient.postData('/api/ConfirmBriefingAddress', { code }),
  preview: () => elysianClient.postData('/api/BuildBriefingPreview', {}),
  get: (id: string) => elysianClient.getData(`/api/GetBriefing?id=${encodeURIComponent(id)}`),
  /** useful null takes the mark off. Returns the briefing's marks. */
  mark: (id: string, item: number, useful: boolean | null) => elysianClient.postData('/api/MarkBriefingItem', { id, item, useful }),
  /** Tells about that section for that stock again. Returns the settings. */
  unmute: (section: string, symbol: string) => elysianClient.postData('/api/UnmuteBriefing', { section, symbol }),
  checkStop: (token: string) => elysianClient.postData('/api/CheckBriefingStop', { token }),
  stop: (token: string) => elysianClient.postData('/api/StopBriefings', { token }),

  topics: () => elysianClient.getData('/api/GetBriefingTopics'),
  /** The assistant reads the words into a draft, checked by code. Up to 45 seconds. */
  readTopic: (words: string) => elysianClient.postData('/api/ReadBriefingTopic', { words }),
  addReadyTopic: (key: string) => elysianClient.postData('/api/AddReadyBriefingTopic', { key }),
  saveTopic: (change: TopicChange) => elysianClient.postData('/api/SaveBriefingTopic', change),
  startTopic: (id: number) => elysianClient.postData('/api/StartBriefingTopic', { id }),
  pauseTopic: (id: number, paused: boolean) => elysianClient.postData('/api/PauseBriefingTopic', { id, paused }),
  /** Returns the topics */
  deleteTopic: (id: number) => elysianClient.postData('/api/DeleteBriefingTopic', { id }),
  /** A run now, on the page only. A preview keeps nothing; a run counts. Up to 80 seconds. */
  runTopic: (id: number, preview: boolean) => elysianClient.postData('/api/RunBriefingTopic', { id, preview }),
}

export const briefingPath = (id: string, item?: number) => `/markets/briefings/${encodeURIComponent(id)}${item ? `#item-${item}` : ''}`

/** Only sec.gov addresses and the site's own paths are ever links */
export const safeHref = (href: string) => href.startsWith('/') && !href.startsWith('//') ? href : href.startsWith('https://www.sec.gov/') ? href : null

/** A headline's address, only when it's https */
export const headlineHref = (url: string) => url.startsWith('https://') ? url : null

/** "7:30 AM" from "07:30" */
export const timeLabel = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number)
  const hour = h % 12 === 0 ? 12 : h % 12
  return `${hour}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`
}

/** Every quarter hour from 5:00 AM to 9:00 PM, New York time, as the server allows */
export const SEND_TIMES = Array.from({ length: (21 - 5) * 4 + 1 }, (_, i) => {
  const minutes = 5 * 60 + i * 15
  const value = `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`
  return { value, title: timeLabel(value) }
})

/** A time in New York: "7:31 AM" */
export const newYorkTime = (iso: string) =>
  new Date(iso).toLocaleTimeString('en-US', { timeZone: 'America/New_York', hour: 'numeric', minute: '2-digit' })

/** A day in New York: "Tue, Jan 12" */
export const newYorkDay = (iso: string) =>
  new Date(iso).toLocaleDateString('en-US', { timeZone: 'America/New_York', weekday: 'short', month: 'short', day: 'numeric' })

/** A New York date (yyyy-mm-dd) as "Tue, Jan 12", with no time zone to shift it */
export const dayLabel = (date: string) => {
  const [y, m, d] = date.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('en-US', { timeZone: 'UTC', weekday: 'short', month: 'short', day: 'numeric' })
}

/** "4 useful, 1 not", or nothing when none are marked */
export const marksLine = (p: Pick<PastBriefing, 'useful' | 'notUseful'>) =>
  p.useful + p.notUseful === 0 ? null : `${p.useful} useful, ${p.notUseful} not`

/** What happened to a past briefing, in words. A topic's update says its title when it's known. */
export const pastLine = (p: PastBriefing, topicTitle?: string | null) => {
  const updates = `${p.items} ${p.items === 1 ? 'update' : 'updates'}`
  const at = p.deliveredAt ? newYorkTime(p.deliveredAt) : null
  if (p.kind === 'preview') return { what: `Seen on the page · ${updates}`, how: at ? `Built ${at}` : 'Built' }
  if (p.kind === 'alert') return alertLine(p, at)
  if (p.kind === 'scan') return scanLine(p, at)
  if (p.kind === 'topic' || p.kind === 'topic-preview') return topicLine(p, at, topicTitle)
  switch (p.state) {
    case 'sent': return { what: `Digest · ${updates}`, how: `Emailed ${at}` }
    case 'on-page': return { what: `Digest · ${updates}`, how: reasonLine(p.reason) ?? 'On this page' }
    case 'late': return { what: `Digest · ${updates}`, how: 'Not emailed: ready too late' }
    case 'unknown': return { what: `Digest · ${updates}`, how: 'The email may not have arrived' }
    case 'skipped': return { what: p.reason === 'nothing-new' ? 'Nothing new' : 'Not made', how: reasonLine(p.reason) ?? 'Not sent' }
    case 'failed': return { what: 'Couldn’t be made', how: 'Not sent' }
    default: return { what: 'Being made', how: at ? `Due ${at}` : '' }
  }
}

/** A topic's update: emailed in its own email, on the page (and in the digest, when it ran for one), or nothing new */
const topicLine = (p: PastBriefing, at: string | null, title?: string | null) => {
  const name = title ? `Topic: ${title}` : 'Topic update'
  const what = p.state === 'skipped' && p.reason === 'nothing-new' ? `${name} · nothing new` : `${name} · ${p.items} new`
  if (p.kind === 'topic-preview') return { what, how: 'Preview, on the page once' }
  switch (p.state) {
    case 'sent': return { what, how: `Emailed ${at}` }
    case 'unknown': return { what, how: 'The email may not have arrived' }
    case 'late': return { what, how: 'Not emailed: ready too late' }
    case 'skipped': return { what, how: p.reason === 'nothing-new' ? 'Nothing to tell' : reasonLine(p.reason) ?? 'Not made' }
    case 'failed': return { what: name, how: 'Couldn’t be made' }
    case 'building': return { what: name, how: 'Being made' }
    default: return { what, how: p.reason === 'page-only' ? 'On this page' : reasonLine(p.reason) ?? 'On this page' }
  }
}

/** A night's scanner results: emailed, or why not. What one that didn't go had to say comes in the next digest. */
const scanLine = (p: PastBriefing, at: string | null) => {
  const what = `Scanners · ${p.items === 0 ? 'no new signals' : p.items === 1 ? '1 new signal' : `${p.items} new signals`}`
  switch (p.state) {
    case 'sent': return { what, how: `Emailed ${at}` }
    case 'unknown': return { what, how: 'The email may not have arrived' }
    case 'late': return { what, how: 'Not emailed: the market had opened' }
    case 'failed': return { what: 'Scanners', how: 'Couldn’t be made' }
    case 'building': return { what: 'Scanners', how: 'Being made' }
    case 'skipped': return p.reason === 'nothing-new' ? { what: 'Scanners', how: 'No scanner was on' }
      : { what, how: p.reason === 'turned-off' ? 'Turned off before it was sent' : 'Not emailed' }
    default: return { what, how: 'Waiting to be sent' }
  }
}

/** An alert: emailed, held on the page, or why not */
const alertLine = (p: PastBriefing, at: string | null) => {
  const what = `Alert · ${p.items === 1 ? '1 stock' : `${p.items} stocks`}`
  switch (p.state) {
    case 'sent': return { what, how: `Emailed ${at}` }
    case 'unknown': return { what, how: 'The email may not have arrived' }
    case 'late': return { what, how: 'Not emailed: too late to be news' }
    case 'skipped': return { what, how: reasonLine(p.reason) ?? 'Not emailed' }
    default: return { what, how: 'Being sent' }
  }
}

const reasonLine = (reason: string | null) => {
  switch (reason) {
    case 'page-only': return 'On the page only'
    case 'not-confirmed': return 'On the page: address not confirmed'
    case 'address-changed': return 'On the page: your sign-in address changed'
    case 'no-sender': return 'On the page: this site can’t send email yet'
    case 'nothing-new': return 'Nothing to send'
    case 'turned-off': return 'Briefings were off'
    case 'no-access': return 'Your access changed'
    case 'alert-cap': return 'Held: the day’s alerts were sent'
    case 'same-stock': return 'Held: that stock already had an alert today'
    default: return null
  }
}
