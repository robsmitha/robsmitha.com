// The Briefings settings page: the person's settings, their address, and their past briefings. Each setting saves by
// itself as it changes and shows its new value at once; a failed save puts the old value back and says why. Saves go
// one at a time, in order, so the page ends where the person left it.
import { defineStore } from 'pinia'
import service, { type BriefingSettings, type PastBriefing, type SettingsChange } from '@/services/briefings.service'

type Response = { success: boolean, data?: any, errors?: Map<string, string[]> }

/** The server's own words for what went wrong (a code that isn't right, too many codes), or the fallback */
export const messageOf = (response: Response, fallback: string) => {
  for (const [key, values] of response.errors ?? []) {
    if (['RETRY_AT', 'ERROR', 'NOT_FOUND', 'FORBIDDEN'].includes(key)) continue
    if (values?.[0]) return values[0]
  }
  return fallback
}

const isSettings = (data: any): data is BriefingSettings => typeof data?.available === 'boolean' && Array.isArray(data?.past)

/**
 * A host from before Phase 2 sends no marks or mutes, one from before Phase 3 nothing about the assistant's writing,
 * and one from before Phase 4 nothing about alerts: the page shows without them
 */
const complete = (s: BriefingSettings): BriefingSettings => ({
  ...s,
  mutes: s.mutes ?? [],
  past: s.past.map(p => ({ ...p, useful: p.useful ?? 0, notUseful: p.notUseful ?? 0 })),
  writingAvailable: s.writingAvailable ?? false,
  aiWriting: s.aiWriting ?? false,
  monthlyLimit: s.monthlyLimit ?? 0,
  limitChoices: s.limitChoices ?? [],
  monthSpent: s.monthSpent ?? 0,
  limitReached: s.limitReached ?? false,
  siteLimitReached: s.siteLimitReached ?? false,
  limitResetsOn: s.limitResetsOn ?? '',
  monthWritten: s.monthWritten ?? 0,
  monthFallbacks: s.monthFallbacks ?? 0,
  alertsOn: s.alertsOn ?? false,
  alertKinds: s.alertKinds ?? [],
  alertsPerDay: s.alertsPerDay ?? 3,
  quietFrom: s.quietFrom ?? '21:00',
  quietTo: s.quietTo ?? '07:00',
  quietFromChoices: s.quietFromChoices ?? [],
  quietToChoices: s.quietToChoices ?? [],
  alertsToday: s.alertsToday ?? 0,
  monthAlerts: s.monthAlerts ?? 0,
  monthAlertsHeld: s.monthAlertsHeld ?? 0,
})

// Saves wait for the one before, so the last answer has every change in it
let queue: Promise<unknown> = Promise.resolve()

export const useBriefingsStore = defineStore('briefings', {
  state: () => ({
    settings: null as BriefingSettings | null,
    error: null as string | null,
    /** The settings being saved, so only their boxes spin */
    saving: [] as string[],
    pending: 0,
    saveError: null as string | null,
    sendingCode: false,
    confirming: false,
    codeError: null as string | null,
    previewing: false,
    previewError: null as string | null,
    /** The left-out section being told about again ("section:SYMBOL"), so only its button spins */
    unmuting: null as string | null,
    muteError: null as string | null,
  }),
  actions: {
    async load () {
      const response = await service.getSettings()
      if (!response.success || !isSettings(response.data)) {
        if (!this.settings) this.error = messageOf(response, 'Your briefing settings couldn’t be loaded. Try again in a moment.')
        return
      }
      this.error = null
      this.settings = complete(response.data)
    },

    /** Shows the change at once, then saves only what changed */
    save (key: string, change: SettingsChange) {
      const current = this.settings
      if (!current) return Promise.resolve(false)
      const before: Record<string, unknown> = {}
      for (const field of Object.keys(change)) before[field] = current[field as keyof BriefingSettings]
      this.settings = { ...current, ...change }
      this.saving = [...this.saving, key]
      this.saveError = null
      this.pending++

      const run = async () => {
        const response = await service.save(change)
        this.pending--
        const at = this.saving.indexOf(key)
        if (at >= 0) this.saving = [...this.saving.slice(0, at), ...this.saving.slice(at + 1)]
        if (!response.success || !isSettings(response.data)) {
          // The old value comes back, unless the person has changed it again since
          const back: Record<string, unknown> = {}
          for (const [field, value] of Object.entries(change)) {
            if (this.settings && JSON.stringify(this.settings[field as keyof BriefingSettings]) === JSON.stringify(value)) back[field] = before[field]
          }
          if (this.settings) this.settings = { ...this.settings, ...back }
          this.saveError = messageOf(response, 'That wasn’t saved. Try again in a moment.')
          return false
        }
        // The last save's answer has every change in it
        if (this.pending === 0) this.settings = complete(response.data)
        return true
      }
      const done = queue.then(run, run)
      queue = done
      return done
    },

    async sendCode () {
      if (this.sendingCode || this.confirming) return
      this.sendingCode = true
      this.codeError = null
      const response = await service.sendCode()
      this.sendingCode = false
      if (!response.success || !isSettings(response.data)) {
        this.codeError = messageOf(response, 'The code wasn’t sent. Try again in a moment.')
        return
      }
      this.settings = complete(response.data)
    },

    async confirm (code: string) {
      if (this.sendingCode || this.confirming) return false
      this.confirming = true
      this.codeError = null
      const response = await service.confirm(code)
      this.confirming = false
      if (!response.success || !isSettings(response.data)) {
        this.codeError = messageOf(response, 'That code wasn’t checked. Try again in a moment.')
        return false
      }
      this.settings = complete(response.data)
      return true
    },

    /** Tells about a section for a stock again, after it was left out from the drawer */
    async unmute (section: string, symbol: string) {
      if (this.unmuting) return
      this.unmuting = `${section}:${symbol}`
      this.muteError = null
      const response = await service.unmute(section, symbol)
      this.unmuting = null
      if (!response.success || !isSettings(response.data)) {
        this.muteError = messageOf(response, 'That wasn’t changed. Try again in a moment.')
        return
      }
      this.settings = complete(response.data)
    },

    /** Today's briefing built now, on its page only; it's added to the list */
    async preview (): Promise<PastBriefing | null> {
      if (this.previewing) return null
      this.previewing = true
      this.previewError = null
      const response = await service.preview()
      this.previewing = false
      if (!response.success || typeof response.data?.kind !== 'string') {
        this.previewError = messageOf(response, 'Today’s briefing couldn’t be made. Try again in a moment.')
        return null
      }
      const made = { ...response.data, useful: response.data.useful ?? 0, notUseful: response.data.notUseful ?? 0 } as PastBriefing
      if (this.settings) this.settings = { ...this.settings, past: [made, ...this.settings.past] }
      return made
    },
  },
})
