// Headlines for the Investments page (all, holdings or the watch list) or one stock's page, and the phrases that
// hide the ones selling a stock. The server marks what's hidden; showing them needs no new request.
import { defineStore } from 'pinia'
import investmentsService, { type News, type NewsChoice } from '@/services/investments.service'
import { message } from '@/store/payday'

const SHORTEST = 15

export const useInvestmentNewsStore = defineStore('investmentNews', {
  state: () => ({
    data: null as News | null,
    loading: false,
    error: null as string | null,
    choice: 'all' as NewsChoice,
    symbol: null as string | null,
    /** Which part of the filter is being saved */
    saving: null as 'phrases' | 'showHidden' | null,
    saveError: null as string | null,
    timer: null as ReturnType<typeof setTimeout> | null,
    open: false,
    /** Only the newest request's answer is shown, when the filter changes quickly */
    asked: 0,
  }),
  actions: {
    start (symbol: string | null) {
      this.open = true
      this.symbol = symbol
      this.data = null
      return this.load()
    },

    stop () {
      this.open = false
      this.clearTimer()
    },

    clearTimer () {
      if (this.timer) clearTimeout(this.timer)
      this.timer = null
    },

    choose (choice: NewsChoice) {
      if (choice === this.choice) return
      this.choice = choice
      return this.load()
    },

    async load () {
      this.clearTimer()
      const mine = ++this.asked
      this.loading = true
      const response = await investmentsService.getNews(this.symbol ? { symbol: this.symbol } : { filter: this.choice })
      if (mine !== this.asked) return
      this.loading = false
      if (!response.success || !Array.isArray(response.data?.items)) {
        this.error = 'Headlines couldn’t be loaded. Try again in a moment.'
        return
      }
      this.error = null
      this.data = response.data
      // Some symbols' headlines waited on Finnhub's limit: ask again when there's room
      if (this.open && this.data?.pending) {
        this.timer = setTimeout(() => this.load(), Math.max(SHORTEST, this.data.retryAfterSeconds ?? 60) * 1000)
      }
    },

    /** Null phrases brings the suggested ones back. The headlines are asked for again to mark the hidden ones. */
    async savePhrases (phrases: string[] | null) {
      if (!this.data || this.saving) return
      const before = this.data.filter
      this.data.filter = { ...before, phrases: phrases ?? before.phrases, usingDefaults: phrases == null }
      this.saving = 'phrases'
      const response = await investmentsService.saveNewsFilter(phrases, before.showHidden)
      this.saving = null
      if (!response.success || !response.data) {
        if (this.data) this.data.filter = before
        this.saveError = message(response.errorMessage, 'The phrases couldn’t be saved. Try again in a moment.')
        return
      }
      this.saveError = null
      if (this.data) this.data.filter = response.data
      await this.load()
    },

    async saveShowHidden (showHidden: boolean) {
      if (!this.data || this.saving) return
      const before = this.data.filter
      this.data.filter = { ...before, showHidden }
      this.saving = 'showHidden'
      const response = await investmentsService.saveNewsFilter(before.usingDefaults ? null : before.phrases, showHidden)
      this.saving = null
      if (!response.success || !response.data) {
        if (this.data) this.data.filter = before
        this.saveError = message(response.errorMessage, 'That couldn’t be saved. Try again in a moment.')
        return
      }
      this.saveError = null
      if (this.data) this.data.filter = response.data
    },
  },
})
