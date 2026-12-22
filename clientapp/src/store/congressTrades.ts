// The Congress pages (Overview, Trades, Links, Votes & bills, Needs your choice): the sections they share, the trades
// table (filtered, a page at a time) and what waits for the person. Each part loads on its own, so a slow one doesn't
// hold up the rest, and each page asks only for the parts it shows. A choice reloads only what it changed.
import { defineStore } from 'pinia'
import type { LocationQuery } from 'vue-router'
import service, {
  type ClientChoice,
  type CongressReview,
  type CongressTradesPage,
  type TradeFilter,
  type TradeRows,
} from '@/services/congressTrades.service'

const failed = (what: string) => `${what} couldn’t be loaded. Try again in a moment.`

export type ReviewTab = 'who' | 'names' | 'bills' | 'decided'

export const REVIEW_TABS: ReviewTab[] = ['who', 'names', 'bills', 'decided']

export const DEFAULT_FILTER: TradeFilter = {
  chamber: null, type: null, search: '', days: 90, mine: false, linked: false, filing: null, page: 1, size: 10,
}

/** Overview, Links and Votes & bills read the same answer: moving between them within this long doesn't ask again */
const PAGE_FRESH_MS = 5 * 60 * 1000

/** Which list request is the newest: a slower, older answer never replaces a newer one (typing in the search) */
let listRequest = 0

/**
 * The trades table's filters as the address gives them (/markets/congress/trades?q=NVDA&days=30), so a link can open
 * it filtered and Back returns to what was shown. Only what differs from the defaults is written. "Show that filing"
 * isn't kept: it's a look at one filing, not a filter to come back to.
 */
export const filterToQuery = (f: TradeFilter): Record<string, string> => {
  const q: Record<string, string> = {}
  if (f.search.trim()) q.q = f.search.trim()
  if (f.chamber) q.chamber = f.chamber
  if (f.type) q.type = f.type === 'purchase' ? 'bought' : 'sold'
  if (f.days !== DEFAULT_FILTER.days) q.days = f.days == null ? 'all' : String(f.days)
  if (f.mine) q.mine = '1'
  if (f.linked) q.linked = '1'
  if (f.page > 1) q.page = String(f.page)
  if (f.size !== DEFAULT_FILTER.size) q.size = String(f.size)
  return q
}

/** The filters in an address. Anything unknown is left at its default, so a bad link shows the usual table. */
export const filterFromQuery = (query: LocationQuery): TradeFilter => {
  const one = (key: string) => {
    const v = query[key]
    const s = Array.isArray(v) ? v[0] : v
    return typeof s === 'string' ? s : null
  }
  const chamber = one('chamber')
  const type = one('type')
  const days = one('days')
  const page = Number(one('page'))
  const size = Number(one('size'))
  return {
    ...DEFAULT_FILTER,
    search: (one('q') ?? '').trim().slice(0, 100),
    chamber: chamber === 'house' || chamber === 'senate' ? chamber : null,
    type: type === 'bought' ? 'purchase' : type === 'sold' ? 'sale' : null,
    days: days === 'all' ? null : days === '30' ? 30 : days === '365' ? 365 : 90,
    mine: one('mine') === '1',
    linked: one('linked') === '1',
    page: Number.isInteger(page) && page > 1 && page <= 10_000 ? page : 1,
    size: size === 25 || size === 50 ? size : 10,
  }
}

/** The same filters, "Show that filing" included */
export const sameFilter = (a: TradeFilter, b: TradeFilter) =>
  JSON.stringify(filterToQuery(a)) === JSON.stringify(filterToQuery(b))
  && a.filing?.slug === b.filing?.slug && a.filing?.on === b.filing?.on

export const useCongressTradesStore = defineStore('congressTrades', {
  state: () => ({
    page: null as CongressTradesPage | null,
    /** When the page's sections were last read, in ms */
    pageAt: 0,
    pageError: null as string | null,
    list: null as TradeRows | null,
    listError: null as string | null,
    listLoading: false,
    filter: { ...DEFAULT_FILTER } as TradeFilter,
    /** The trade read out beside the table */
    selected: null as number | null,
    review: null as CongressReview | null,
    reviewError: null as string | null,
    /** The one choice being saved, so only its button spins */
    saving: null as string | null,
    saveError: null as string | null,
    /** The last choice saved, so it can be taken back */
    lastChoice: null as { text: string, undo: () => Promise<boolean> } | null,
  }),
  getters: {
    /** Filters other than the page and its size: "Clear all filters" shows when any is set */
    filtered: state => {
      const f = state.filter
      return f.chamber != null || f.type != null || !!f.search.trim() || f.days !== DEFAULT_FILTER.days || f.mine || f.linked || f.filing != null
    },
    selectedRow: state => state.list?.rows.find(r => r.trade.id === state.selected) ?? null,
    /** Names and companies waiting for a choice: the drawer's count. The review knows best once it's loaded. */
    waiting: (state): number => state.review
      ? state.review.members.length + state.review.clients.filter(c => c.status === 'suggested').length
      : state.page?.waiting ?? 0,
  },
  actions: {
    async loadPage () {
      const response = await service.getPage()
      if (!response.success || typeof response.data?.licensed !== 'boolean') {
        if (!this.page) this.pageError = failed('Congress trades')
        return
      }
      this.pageError = null
      this.page = response.data
      this.pageAt = Date.now()
    },

    /** The shared sections, unless they were read in the last few minutes */
    async ensurePage () {
      if (this.page && Date.now() - this.pageAt < PAGE_FRESH_MS) return
      await this.loadPage()
    },

    /** What waits for a choice, read once for the drawer's count; the review page reads it fresh */
    async ensureReview () {
      if (!this.review) await this.loadReview()
    },

    /** The filters an address asks for. The table reloads when they differ from what it shows, or when asked to. */
    applyFilter (filter: TradeFilter, reload = false) {
      if (!reload && this.list && sameFilter(filter, this.filter)) return Promise.resolve()
      this.filter = filter
      return this.loadList()
    },

    async loadList () {
      const request = ++listRequest
      this.listLoading = true
      const response = await service.list(this.filter)
      if (request !== listRequest) return
      this.listLoading = false
      if (!response.success || !Array.isArray(response.data?.rows) || typeof response.data?.total !== 'number') {
        this.listError = failed('The trades')
        return
      }
      this.listError = null
      const list: TradeRows = response.data
      this.list = list
      // The trade read out stays while it's on the page; otherwise the first row is
      if (!list.rows.some(r => r.trade.id === this.selected)) this.selected = list.rows[0]?.trade.id ?? null
    },

    /** A new filter starts again at page 1 */
    setFilter (filter: Partial<TradeFilter>) {
      this.filter = { ...this.filter, ...filter, page: 1 }
      return this.loadList()
    },

    goTo (page: number) {
      this.filter = { ...this.filter, page }
      return this.loadList()
    },

    clearFilters () {
      this.filter = { ...DEFAULT_FILTER, size: this.filter.size }
      return this.loadList()
    },

    async loadReview () {
      const response = await service.getReview()
      if (!response.success || !Array.isArray(response.data?.members)) {
        if (!this.review) this.reviewError = failed('What needs a choice')
        return
      }
      this.reviewError = null
      this.review = { ...response.data, decidedMembers: response.data.decidedMembers ?? [] }
    },

    /** Which member a name is, or null for "not a member of Congress" */
    chooseMember (slug: string, bioguide: string | null, text: string) {
      return this.save(`member:${slug}:${bioguide ?? 'none'}`, () => service.saveMemberMatch(slug, bioguide), text,
        () => service.saveMemberMatch(slug, null, true))
    },

    /** Take a member choice back: the name waits again */
    reopenMember (slug: string) {
      return this.save(`member:${slug}:reopen`, () => service.saveMemberMatch(slug, null, true))
    },

    decideClient (ticker: string, clientName: string, approve: boolean, text?: string) {
      return this.save(`client:${ticker}:${clientName}:${approve}`, () => service.saveClientMatch(ticker, clientName, approve), text,
        text ? () => service.saveClientMatch(ticker, clientName, approve, true) : undefined)
    },

    /** Several names at once, exactly those the person confirmed; taking it back reopens each */
    decideClients (choices: ClientChoice[], text: string) {
      return this.save('clients:bulk', () => service.saveClientMatches(choices), text,
        async () => (await Promise.all(choices.map(c => service.saveClientMatch(c.ticker, c.clientName, c.approve, true)))).every(r => r.success)
          ? { success: true }
          : { success: false })
    },

    async save (key: string, call: () => Promise<{ success: boolean }>, text?: string, undo?: () => Promise<{ success: boolean }>) {
      if (this.saving) return false
      this.saving = key
      this.saveError = null
      this.lastChoice = null
      const response = await call()
      if (!response.success) {
        this.saving = null
        this.saveError = 'That choice wasn’t saved. Try again in a moment.'
        return false
      }
      // The review and the waiting count change now; the trades' links change on the next hourly run
      await Promise.all([this.loadReview(), this.loadPage()])
      this.saving = null
      if (text && undo) {
        this.lastChoice = {
          text,
          undo: async () => {
            this.lastChoice = null
            return this.save(`${key}:undo`, undo)
          },
        }
      }
      return true
    },
  },
})
