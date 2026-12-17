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
  kind: 'digest' | 'preview' | 'alert'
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
  /** Alerts emailed today, and this month; and this month's held back (past the day's most, or a stock already alerted) */
  alertsToday: number
  monthAlerts: number
  monthAlertsHeld: number
}

/** Only what changed is sent: a field left out is left as it is */
export type SettingsChange = Partial<Pick<BriefingSettings, 'on' | 'emailOn' | 'days' | 'sendAt' | 'sections' | 'length' | 'nothingNewLine'
  | 'showAmounts' | 'holdingMovePercent' | 'watchMovePercent' | 'insiderMinDollars' | 'insiderMinPercent' | 'stockLimitPercent'
  | 'aiWriting' | 'monthlyLimit' | 'alertsOn' | 'alertKinds' | 'alertsPerDay' | 'quietFrom' | 'quietTo'>>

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
}

export type BriefingPage = {
  id: string
  kind: 'digest' | 'preview' | 'alert'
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

/** What happened to a past briefing, in words */
export const pastLine = (p: PastBriefing) => {
  const updates = `${p.items} ${p.items === 1 ? 'update' : 'updates'}`
  const at = p.deliveredAt ? newYorkTime(p.deliveredAt) : null
  if (p.kind === 'preview') return { what: `Seen on the page · ${updates}`, how: at ? `Built ${at}` : 'Built' }
  if (p.kind === 'alert') return alertLine(p, at)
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
