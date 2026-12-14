// The Debt page, and the debts in Plan settings
import { defineStore } from 'pinia'
import debtService, { type Debt, type DebtPlan, type PayoffSettings } from '@/services/debt.service'
import { message } from '@/store/payday'

let ticket = 0

export const useDebtStore = defineStore('debt', {
  state: () => ({
    data: null as DebtPlan | null,
    /** A payment being tried out, not saved */
    attempt: null as { debtId: number, payment: number } | null,
    loading: false,
    error: null as string | null,
  }),
  getters: {
    /** The debts being paid down, in the plan's order */
    planned: (state): Debt[] => (state.data?.payday?.debtIds ?? []).map(id => state.data!.debts.find(d => d.debtId === id)).filter((d): d is Debt => !!d),
  },
  actions: {
    async fetch () {
      // Typing a payment can ask twice; only the latest answer counts
      const mine = ++ticket
      this.loading = true
      const response = await debtService.getPlan(this.attempt)
      if (mine !== ticket) return
      this.loading = false
      if (!response.success || !Array.isArray(response.data?.debts)) {
        this.error = 'Your debts couldn’t be loaded. Try again in a moment.'
        return
      }
      this.error = null
      this.data = response.data
    },

    async tryPayment (attempt: { debtId: number, payment: number } | null) {
      this.attempt = attempt
      await this.fetch()
    },

    /** Saves what's known about a debt, then how it's paid; returns an error message or null */
    async save (debt: Partial<Debt>, settings: Omit<PayoffSettings, 'debtId'>): Promise<string | null> {
      const saved = await debtService.saveDebt(debt)
      if (!saved.success) return message(saved.errorMessage, 'That debt couldn’t be saved.')
      return this.saveSettings({ ...settings, debtId: debt.debtId || saved.data.debtId })
    },

    async saveSettings (settings: PayoffSettings): Promise<string | null> {
      const response = await debtService.savePayoffSettings(settings)
      this.attempt = null
      await this.fetch()
      return response.success ? null : message(response.errorMessage, 'The payment couldn’t be saved.')
    },

    async remove (debtId: number): Promise<string | null> {
      const response = await debtService.removeDebt(debtId)
      await this.fetch()
      return response.success ? null : 'That debt couldn’t be removed.'
    },
  },
})
