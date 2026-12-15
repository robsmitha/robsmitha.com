// The News page's list of filings: every held and watched stock's 8-Ks from the SEC. Asked for when the page opens,
// and again only while some companies are still waiting on the SEC's limit.
import { defineStore } from 'pinia'
import investmentsService, { type FilingFeed } from '@/services/investments.service'

const SHORTEST = 15

export const useInvestmentFilingsStore = defineStore('investmentFilings', {
  state: () => ({
    data: null as FilingFeed | null,
    loading: false,
    error: null as string | null,
    timer: null as ReturnType<typeof setTimeout> | null,
    open: false,
  }),
  actions: {
    start () {
      this.open = true
      return this.load()
    },

    stop () {
      this.open = false
      if (this.timer) clearTimeout(this.timer)
      this.timer = null
    },

    async load () {
      if (this.timer) clearTimeout(this.timer)
      this.timer = null
      if (this.loading) return
      this.loading = true
      const response = await investmentsService.getFilings()
      this.loading = false
      if (!response.success || !Array.isArray(response.data?.items)) {
        // Keep a list already on the page: a second ask that fails shouldn't blank it
        if (!this.data) this.error = 'Filings couldn’t be loaded. Try again in a moment.'
        return
      }
      this.error = null
      this.data = response.data
      if (this.open && this.data?.pending) {
        this.timer = setTimeout(() => this.load(), Math.max(SHORTEST, this.data.retryAfterSeconds ?? 60) * 1000)
      }
    },
  },
})
