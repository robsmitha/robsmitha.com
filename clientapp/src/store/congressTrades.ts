// The Congress trades page: its sections, the full list (filtered, a page at a time) and what waits for the person.
// Each part loads on its own, so a slow one doesn't hold up the rest. A choice reloads only what it changed.
import { defineStore } from 'pinia'
import service, { type CongressReview, type CongressTradesPage, type TradeFilter, type TradeList } from '@/services/congressTrades.service'

const failed = (what: string) => `${what} couldn’t be loaded. Try again in a moment.`

export const useCongressTradesStore = defineStore('congressTrades', {
  state: () => ({
    page: null as CongressTradesPage | null,
    pageError: null as string | null,
    list: null as TradeList | null,
    listError: null as string | null,
    listLoading: false,
    filter: { chamber: null, type: null, page: 1 } as TradeFilter,
    review: null as CongressReview | null,
    reviewError: null as string | null,
    /** The one choice being saved, so only its button spins */
    saving: null as string | null,
    saveError: null as string | null,
  }),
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
      this.listLoading = true
      const response = await service.list(this.filter)
      this.listLoading = false
      if (!response.success || !Array.isArray(response.data?.groups)) {
        this.listError = failed('The trades')
        return
      }
      this.listError = null
      // A later page adds to what's shown; a new filter starts again
      this.list = this.filter.page > 1 && this.list
        ? { ...response.data, groups: [...this.list.groups, ...response.data.groups] }
        : response.data
    },

    setFilter (filter: Partial<TradeFilter>) {
      this.filter = { ...this.filter, ...filter, page: 1 }
      return this.loadList()
    },

    more () {
      this.filter = { ...this.filter, page: this.filter.page + 1 }
      return this.loadList()
    },

    async loadReview () {
      const response = await service.getReview()
      if (!response.success || !Array.isArray(response.data?.members)) {
        if (!this.review) this.reviewError = failed('What needs a choice')
        return
      }
      this.reviewError = null
      this.review = response.data
    },

    /** Which member a name is, or null for "not a member of Congress" */
    async chooseMember (slug: string, bioguide: string | null) {
      return this.save(`member:${slug}:${bioguide ?? 'none'}`, () => service.saveMemberMatch(slug, bioguide))
    },

    async decideClient (ticker: string, clientName: string, approve: boolean) {
      return this.save(`client:${ticker}:${clientName}:${approve}`, () => service.saveClientMatch(ticker, clientName, approve))
    },

    async save (key: string, call: () => Promise<{ success: boolean }>) {
      if (this.saving) return
      this.saving = key
      this.saveError = null
      const response = await call()
      if (!response.success) {
        this.saving = null
        this.saveError = 'That choice wasn’t saved. Try again in a moment.'
        return
      }
      // The review and the waiting count change now; the trades' links change on the next hourly run
      await Promise.all([this.loadReview(), this.loadPage()])
      this.saving = null
    },
  },
})
