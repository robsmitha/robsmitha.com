// The payday page: what to pay today, and what's been marked done
import { defineStore } from 'pinia'
import paydayService, { type Payday, type PaydayStep } from '@/services/payday.service'

export const message = (text: string | undefined, fallback: string) => text?.replace(/^[A-Za-z_.]+: /, '') || fallback

/** A step's identity on its payday */
export const stepKey = (s: PaydayStep) => `${s.kind}-${s.refId}`

export const usePaydayStore = defineStore('payday', {
  state: () => ({
    data: null as Payday | null,
    loading: false,
    error: null as string | null,
    /** The step being saved */
    busy: null as string | null,
  }),
  actions: {
    async fetch () {
      this.loading = true
      const response = await paydayService.get()
      this.loading = false
      if (!response.success || !Array.isArray(response.data?.cards)) {
        this.error = 'Payday couldn’t be loaded. Try again in a moment.'
        return
      }
      this.error = null
      this.data = response.data
    },

    async setStep (payday: string, step: PaydayStep, done: boolean) {
      if (this.busy) return
      this.busy = stepKey(step)
      const response = await paydayService.setStep(payday, step, done)
      if (response.success && Array.isArray(response.data?.cards)) {
        this.error = null
        this.data = response.data
      } else {
        // Usually the amount moved because a charge posted. Show the new one, and say why the tap didn't count.
        const text = message(response.errorMessage, 'That couldn’t be saved. Try again in a moment.')
        await this.fetch()
        this.error = text
      }
      this.busy = null
    },
  },
})
