// One stock's or fund's page: refreshed each minute while the market is open and the page is in view, and asked
// again for parts that waited on Finnhub's limit, or every 2 minutes while its two years of closes are loading
import { defineStore } from 'pinia'
import investmentsService, { type Stock } from '@/services/investments.service'
import { message } from '@/store/payday'

const SHORTEST = 15

/** While the closes are loading, ask again this often, even with the market closed */
const WHILE_LOADING = 120

const loadingHistory = (d: Stock | null) => d?.history?.state === 'loading'

export const useInvestmentStockStore = defineStore('investmentStock', {
  state: () => ({
    symbol: null as string | null,
    data: null as Stock | null,
    loading: false,
    error: null as string | null,
    /** Finnhub doesn't have it */
    notFound: false,
    busy: false,
    watchError: null as string | null,
    timer: null as ReturnType<typeof setTimeout> | null,
    open: false,
    asked: 0,
  }),
  actions: {
    start (symbol: string) {
      this.open = true
      this.symbol = symbol.toUpperCase()
      this.data = null
      this.error = null
      this.notFound = false
      this.watchError = null
      document.addEventListener('visibilitychange', this.onVisibility)
      return this.fetch()
    },

    stop () {
      this.open = false
      this.stopTimer()
      document.removeEventListener('visibilitychange', this.onVisibility)
    },

    stopTimer () {
      if (this.timer) clearTimeout(this.timer)
      this.timer = null
    },

    async fetch () {
      if (!this.symbol) return
      const mine = ++this.asked
      this.loading = true
      const response = await investmentsService.getStock(this.symbol)
      if (mine !== this.asked) return
      this.loading = false
      if (response.statusCode === 404) {
        this.notFound = true
        this.error = null
        return
      }
      if (!response.success || !response.data?.symbol) {
        this.error = this.data
          ? 'The price couldn’t be refreshed. This is from the last time it could.'
          : message(response.errorMessage, `${this.symbol} couldn’t be loaded. Try again in a moment.`)
      } else {
        this.error = null
        this.data = response.data
      }
      this.schedule()
    },

    schedule () {
      this.stopTimer()
      if (!this.open || document.visibilityState !== 'visible') return
      const d = this.data
      let wait = d?.pending.length && d.retryAfterSeconds != null ? d.retryAfterSeconds : d?.refreshAfterSeconds ?? null
      if (loadingHistory(d)) wait = Math.min(wait ?? WHILE_LOADING, WHILE_LOADING)
      if (wait == null) return
      this.timer = setTimeout(() => this.fetch(), Math.max(SHORTEST, wait) * 1000)
    },

    onVisibility () {
      if (document.visibilityState !== 'visible') this.stopTimer()
      else if (this.data?.refreshAfterSeconds != null || this.data?.pending.length || loadingHistory(this.data)) this.fetch()
    },

    async toggleWatch () {
      const d = this.data
      if (!d || this.busy) return
      this.busy = true
      const response = d.watching ? await investmentsService.removeWatch(d.symbol) : await investmentsService.addWatch(d.symbol)
      this.busy = false
      if (!response.success) {
        this.watchError = message(response.errorMessage, d.watching
          ? `${d.symbol} couldn’t be taken off your watch list. Try again in a moment.`
          : `${d.symbol} couldn’t be added to your watch list. Try again in a moment.`)
        return
      }
      this.watchError = null
      if (this.data) this.data.watching = !d.watching
      // Watching it queues its two years of closes: ask again so the page says they're loading
      if (!d.watching && d.history?.state === 'not-tracked') void this.fetch()
    },
  },
})
