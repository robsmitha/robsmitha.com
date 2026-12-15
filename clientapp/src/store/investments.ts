// The Investments page: worth now and today's moves, refreshed while the market is open and the page is in view
import { defineStore } from 'pinia'
import investmentsService, { type Investments } from '@/services/investments.service'

/** Never ask more often than this, whatever the server says */
const SHORTEST = 15

export const useInvestmentsStore = defineStore('investments', {
  state: () => ({
    data: null as Investments | null,
    loading: false,
    error: null as string | null,
    /** When the next refresh is due, for "Waiting on Finnhub's limit" */
    timer: null as ReturnType<typeof setTimeout> | null,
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

    /** Ask again for pending prices, or for fresh ones each minute while the market is open */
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

    /** The page opened: load, and keep up to date while it's in view */
    start () {
      this.watching = true
      document.addEventListener('visibilitychange', this.onVisibility)
      return this.fetch()
    },

    stop () {
      this.watching = false
      this.stopTimer()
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
  },
})
