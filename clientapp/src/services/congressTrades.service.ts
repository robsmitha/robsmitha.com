// Congress trades (docs/congress-trades-plan.md): members' stock trades from Bargo, and what ties them to the public
// record. Elysian works everything out; the page only shows it. Every call needs a signed-in owner: the trade data
// is one person's licence. Nothing here is cached by the browser.
import elysianClient from '@/api/elysianClient'
import { shortDate } from '@/composables/budgetFormat'

export type Chamber = 'house' | 'senate'

export type TradeMember = {
  slug: string
  name: string
  /** Set once the name is matched to a member of Congress */
  bioguide: string | null
  /** The chamber when they traded */
  chamber: Chamber
  state: string
  district: number | null
  party: string | null
}

export type VoteRef = {
  chamber: Chamber
  congress: number
  session: number
  number: number
  date: string
  question: string
  result: string | null
  /** "Yes", "No", "Present" or "Not voting"; null when it isn't about one member */
  cast: string | null
  url: string | null
}

export type TradeLink = {
  kind: 'lobbying' | 'committee'
  /** The facts behind it, in words */
  basis: string
  bill: string | null
  billTitle: string | null
  billUrl: string | null
  billsInReport: number | null
  reportUrl: string | null
  committee: string | null
  vote: VoteRef | null
  /** Days from the vote to the trade when within 30; negative when the trade came first */
  daysFromVote: number | null
  note: string | null
}

/** Never alike: links found, everything checked and nothing found, or not checked (with why) */
export type Related = {
  state: 'links' | 'none' | 'notChecked'
  reason: string | null
  links: TradeLink[]
}

export type Trade = {
  id: number
  ticker: string
  asset: string
  type: string
  /** As reported: a range, never one number */
  amountRange: string
  transactionDate: string
  disclosureDate: string
  daysToDisclose: number
  /** The same trade listed this many times in one filing */
  count: number
  held: boolean
  watching: boolean
  related: Related
}

export type TradeGroup = { member: TradeMember, disclosureDate: string, trades: Trade[] }

export type TradeList = { groups: TradeGroup[], more: boolean, page: number }

export type AsOf = {
  trades: string | null
  members: string | null
  houseVotes: string | null
  senateVotes: string | null
  committees: string | null
  lobbying: string | null
}

export type MostTraded = { ticker: string, asset: string, members: number, trades: number, purchases: number, sales: number, held: boolean, watching: boolean }

export type MemberCast = { bioguide: string, name: string, chamber: Chamber, state: string, district: number | null, party: string | null, cast: string }

export type StockBill = {
  bill: string
  title: string
  url: string | null
  status: string | null
  votes: { vote: VoteRef, yes: number, no: number, members: MemberCast[] }[]
}

export type LatestVote = { vote: VoteRef, bill: string | null, billTitle: string | null, billUrl: string | null, yes: number, no: number }

export type TradeLinkRow = { member: TradeMember, trade: Trade, link: TradeLink }

export type CongressTradesPage = {
  /** False when this site isn't covered by the trade data licence */
  licensed: boolean
  asOf: AsOf
  owned: TradeGroup[]
  hasStocks: boolean
  mostTraded: MostTraded[]
  onTime: { disclosed: number, onTime: number, late: number, limitDays: number }
  links: TradeLinkRow[]
  stockTradingBills: StockBill[]
  latestVotes: LatestVote[]
  /** Names and companies waiting for the person to choose */
  waiting: number
  coverage: { industry: string, committees: string[] }[]
}

export type CongressMember = {
  bioguide: string
  name: string
  current: boolean
  terms: { chamber: Chamber, state: string, district: number | null, party: string | null, start: string, end: string }[]
  trades: Trade[]
  links: TradeLinkRow[]
  votes: VoteRef[]
  committees: { thomasId: string, name: string, parent: string | null, title: string | null, since: string, until: string | null, url: string | null }[]
  timeline: { date: string, trades: Trade[], votes: VoteRef[] }[]
  asOf: AsOf
}

export type CongressReview = {
  members: { slug: string, name: string, chamber: Chamber, state: string, district: number | null, trades: number, candidates: TradeMember[] }[]
  clients: { ticker: string, company: string, clientName: string, records: number, status: 'suggested' | 'approved' | 'rejected' }[]
  billChecks: { client: string, period: string, billWritten: string, titleWritten: string | null, actualTitle: string | null, check: string }[]
}

export type TradeFilter = { chamber: Chamber | null, type: 'purchase' | 'sale' | null, page: number }

const query = (f: TradeFilter) => {
  const q = new URLSearchParams({ page: String(f.page) })
  if (f.chamber) q.set('chamber', f.chamber)
  if (f.type) q.set('type', f.type)
  return q.toString()
}

export default {
  getPage: () => elysianClient.getData('/api/GetCongressTrades'),
  list: (f: TradeFilter) => elysianClient.getData(`/api/ListCongressTrades?${query(f)}`),
  getMember: (bioguide: string) => elysianClient.getData(`/api/GetCongressMember?bioguide=${encodeURIComponent(bioguide)}`),
  getReview: () => elysianClient.getData('/api/GetCongressTradesReview'),
  saveMemberMatch: (slug: string, bioguide: string | null) => elysianClient.postData('/api/SaveCongressMemberMatch', { slug, bioguide }),
  saveClientMatch: (ticker: string, clientName: string, approve: boolean) =>
    elysianClient.postData('/api/SaveLobbyingClientMatch', { ticker, clientName, approve }),
}

export const memberPath = (bioguide: string) => `/markets/congress/members/${encodeURIComponent(bioguide)}`

/** "House, ZZ-1" / "Senate, ZZ" */
export const seat = (m: { chamber: Chamber, state: string, district: number | null }) =>
  m.chamber === 'senate' ? `Senate, ${m.state}` : `House, ${m.state}${m.district == null ? '' : m.district === 0 ? ' at large' : `-${m.district}`}`

/** "purchase" → "Bought"; "sale (partial)" → "Sold part" */
export const tradeType = (type: string) => {
  const t = type.toLowerCase()
  if (t.startsWith('purchase') || t.startsWith('buy')) return 'Bought'
  if (t.includes('partial')) return 'Sold part'
  if (t.startsWith('sale') || t.startsWith('sell')) return 'Sold'
  if (t.startsWith('exchange')) return 'Exchanged'
  return type.charAt(0).toUpperCase() + type.slice(1)
}

/** House votes link to the Clerk and Senate votes to senate.gov; nothing else is ever linked */
export const voteLink = (url: string | null | undefined) =>
  !!url && (url.startsWith('https://clerk.house.gov/') || url.startsWith('https://www.senate.gov/'))

export const billLink = (url: string | null | undefined) => !!url && url.startsWith('https://www.congress.gov/bill/')

export const reportLink = (url: string | null | undefined) => !!url && url.startsWith('https://lda.gov/')

export const voteLabel = (v: VoteRef) => `${v.chamber === 'senate' ? 'Senate' : 'House'} roll call ${v.number}`

/** "2026-10-08" → "Oct 8, 2026": trades and votes can be a year apart */
export const fullDate = (iso: string) => `${shortDate(iso)}, ${iso.slice(0, 4)}`
