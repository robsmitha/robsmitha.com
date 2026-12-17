// The Congress trades page: its sections, the trades table (filtered, a page at a time) and what waits for the person.
// Each part loads on its own, so a slow one doesn't hold up the rest. A choice reloads only what it changed.
import { defineStore } from 'pinia'
import service, {
  type ClientChoice,
  type CongressReview,
  type CongressTradesPage,
  type TradeFilter,
  type TradeRows,
} from '@/services/congressTrades.service'

const failed = (what: string) => `${what} couldn’t be loaded. Try again in a moment.`

export type ReviewTab = 'who' | 'names' | 'bills' | 'decided'

/** "Hide for now" is remembered on this device */
const HIDE_KEY = 'congress-review-hidden'
const storedHidden = () => {
  try {
    return localStorage.getItem(HIDE_KEY) === '1'
  } catch {
    return false
  }
}

export const DEFAULT_FILTER: TradeFilter = {
  chamber: null, type: null, search: '', days: 90, mine: false, linked: false, filing: null, page: 1, size: 10,
}

/** Which list request is the newest: a slower, older answer never replaces a newer one (typing in the search) */
let listRequest = 0

export const useCongressTradesStore = defineStore('congressTrades', {
  state: () => ({
    page: null as CongressTradesPage | null,
    pageError: null as string | null,
    list: null as TradeRows | null,
    listError: null as string | null,
    listLoading: false,
    filter: { ...DEFAULT_FILTER } as TradeFilter,
    /** The trade read out beside the table */
    selected: null as number | null,
    review: null as CongressReview | null,
    reviewHidden: storedHidden(),
    /** A tab the trades table asked to open ("Choose it in Needs your choice") */
    reviewTab: null as ReviewTab | null,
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
  },
  actions: {
    load () {
      return Promise.all([this.loadPage(), this.loadList(), this.loadReview()])
    },

    async loadPage () {
      const response = await service.getPage()
      if (!response.success || typeof response.data?.licensed !== 'boolean') {
        if (!this.page) this.pageError = failed('Congress trades')
        return
      }
      this.pageError = null
      this.page = response.data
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

    hideReview (hidden: boolean) {
      this.reviewHidden = hidden
      try {
        if (hidden) localStorage.setItem(HIDE_KEY, '1')
        else localStorage.removeItem(HIDE_KEY)
      } catch {
        // Private browsing: hidden for this visit only
      }
    },

    openReview (tab: ReviewTab) {
      this.hideReview(false)
      this.reviewTab = tab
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
