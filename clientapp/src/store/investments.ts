// The Investments page: worth now and today's moves, refreshed while the market is open and the page is in view;
// earnings dates and the economy beside them; and the watch list
import { defineStore } from 'pinia'
import investmentsService, { type Earnings, type Economy, type Investments, type SymbolSearch } from '@/services/investments.service'
import { message } from '@/store/payday'

/** Never ask more often than this, whatever the server says */
const SHORTEST = 15

export const useInvestmentsStore = defineStore('investments', {
  state: () => ({
    data: null as Investments | null,
    loading: false,
    error: null as string | null,
    earnings: null as Earnings | null,
    earningsError: null as string | null,
    /** The economy panel: from FRED, on its own request so a slow FRED never holds up prices */
    economy: null as Economy | null,
    economyLoading: false,
    economyError: null as string | null,
    economyTimer: null as ReturnType<typeof setTimeout> | null,
    /** The symbol being added or removed */
    busy: null as string | null,
    watchError: null as string | null,
    timer: null as ReturnType<typeof setTimeout> | null,
    earningsTimer: null as ReturnType<typeof setTimeout> | null,
    /** Set while the page is open; a refresh after it's left does nothing */
    watching: false,
  }),
  actions: {
    async fetch () {
      if (this.loading) return
      this.loading = true
      const response = await investmentsService.get()
      this.loading = false
      if (!response.success || !Array.isArray(response.data?.holdings)) {
        // Keep the numbers already on the page: a refresh that fails shouldn't blank them
        this.error = this.data
          ? 'Prices couldn’t be refreshed. These are from the last time they could.'
          : 'Investments couldn’t be loaded. Try again in a moment.'
      } else {
        this.error = null
        this.data = response.data
      }
      this.schedule()
    },

    /** Earnings dates change once a day: asked for when the page opens, after a watch list change, and while pending */
    async fetchEarnings () {
      if (this.earningsTimer) clearTimeout(this.earningsTimer)
      this.earningsTimer = null
      const response = await investmentsService.getEarnings()
      if (!response.success || !Array.isArray(response.data?.upcoming)) {
        this.earningsError = 'Earnings dates couldn’t be loaded.'
        return
      }
      this.earningsError = null
      this.earnings = response.data
      if (this.watching && this.earnings?.pending) {
        this.earningsTimer = setTimeout(() => this.fetchEarnings(), Math.max(SHORTEST, this.earnings.retryAfterSeconds ?? 60) * 1000)
      }
    },

    /** The economy's figures change at most once a day: asked for when the page opens, and again only when the server says to */
    async fetchEconomy () {
      if (this.economyTimer) clearTimeout(this.economyTimer)
      this.economyTimer = null
      if (this.economyLoading) return
      this.economyLoading = true
      const response = await investmentsService.getEconomy()
      this.economyLoading = false
      if (!response.success || !Array.isArray(response.data?.coming)) {
        if (!this.economy) this.economyError = 'The economy’s figures couldn’t be loaded. Try again in a moment.'
        return
      }
      this.economyError = null
      this.economy = response.data
      const retry = this.economy?.retryAfterSeconds
      if (this.watching && retry != null) {
        this.economyTimer = setTimeout(() => this.fetchEconomy(), Math.max(SHORTEST, retry) * 1000)
      }
    },

    /** Ask again for pending parts, or for fresh prices each minute while the market is open */
    schedule () {
      this.stopTimer()
      if (!this.watching || document.visibilityState !== 'visible') return
      const d = this.data
      const wait = d?.pending.length && d.retryAfterSeconds != null
        ? d.retryAfterSeconds
        : d?.refreshAfterSeconds ?? (this.error && !d ? 60 : null)
      if (wait == null) return
      this.timer = setTimeout(() => this.fetch(), Math.max(SHORTEST, wait) * 1000)
    },

    stopTimer () {
      if (this.timer) clearTimeout(this.timer)
      this.timer = null
    },

    /** The page opened: prices, earnings and the economy at once, none waiting for another */
    start () {
      this.watching = true
      document.addEventListener('visibilitychange', this.onVisibility)
      return Promise.all([this.fetch(), this.fetchEarnings(), this.fetchEconomy()])
    },

    stop () {
      this.watching = false
      this.stopTimer()
      if (this.earningsTimer) clearTimeout(this.earningsTimer)
      this.earningsTimer = null
      if (this.economyTimer) clearTimeout(this.economyTimer)
      this.economyTimer = null
      document.removeEventListener('visibilitychange', this.onVisibility)
    },

    onVisibility () {
      if (document.visibilityState !== 'visible') {
        this.stopTimer()
        return
      }
      // Back in view: refresh now if the prices could have moved, otherwise just pick the schedule up again
      if (this.data?.refreshAfterSeconds != null || this.data?.pending.length) this.fetch()
      else this.schedule()
    },

    /** Matches for the watch list box; null when the search couldn't be made, with the reason in watchError */
    async search (q: string): Promise<SymbolSearch | null> {
      const response = await investmentsService.search(q)
      if (!response.success || !Array.isArray(response.data?.results)) {
        this.watchError = message(response.errorMessage, 'Search isn’t working right now. Try again in a moment.')
        return null
      }
      const result = response.data as SymbolSearch
      this.watchError = result.retryAfterSeconds != null
        ? `Finnhub’s limit is reached for the moment. Try again in ${result.retryAfterSeconds} seconds.`
        : result.providerDown ? 'Finnhub isn’t answering right now. Try again in a minute.' : null
      return result
    },

    async addWatch (symbol: string) {
      if (this.busy) return false
      this.busy = symbol
      const response = await investmentsService.addWatch(symbol)
      this.busy = null
      if (!response.success || !response.data?.symbol) {
        this.watchError = message(response.errorMessage, `${symbol} couldn’t be added. Try again in a moment.`)
        return false
      }
      this.watchError = null
      // Show it now; then the alerts and earnings dates that may include it, together
      if (this.data) this.data.watch = [...this.data.watch, response.data]
      void Promise.all([this.fetch(), this.fetchEarnings()])
      return true
    },

    async removeWatch (symbol: string) {
      if (this.busy) return
      this.busy = symbol
      const response = await investmentsService.removeWatch(symbol)
      this.busy = null
      if (!response.success) {
        this.watchError = message(response.errorMessage, `${symbol} couldn’t be removed. Try again in a moment.`)
        return
      }
      this.watchError = null
      if (this.data) {
        this.data.watch = this.data.watch.filter(w => w.symbol !== symbol)
        this.data.alerts = this.data.alerts.filter(a => a.owned || a.symbol !== symbol)
      }
      if (this.earnings) this.earnings.upcoming = this.earnings.upcoming.filter(u => u.owned || u.symbol !== symbol)
    },
  },
})
