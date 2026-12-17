// The budget assistant drawer. The conversation lives here, in memory, and a refresh starts over (docs/assistant-plan.md
// §0, A4) — unless the person switched "Keep my history" on, when each exchange is also kept on the server and an
// earlier conversation can be opened again (docs/agent-first-plan.md §12).
import { defineStore } from 'pinia'
import assistantService, {
  type AssistantAction,
  type AssistantActionResult,
  type AssistantReply,
  type AssistantTurn,
  type AssistantUsage,
} from '@/services/assistant.service'
import { useTransactionsStore } from '@/store/transactions'
import { useBudgetStore } from '@/store/budget'
import { useInvestmentsStore } from '@/store/investments'
import { useBriefingsStore } from '@/store/briefings'
import { useBriefingTopicsStore } from '@/store/briefingTopics'
import historyService, { type ConversationSummary } from '@/services/history.service'

export type AssistantMessage =
  | { id: number, role: 'user', text: string }
  | { id: number, role: 'assistant', reply: AssistantReply }
  /** Couldn't ask at all: over a limit, offline, or a server error */
  | { id: number, role: 'notice', kind: 'limit' | 'error', text: string }

/** A line under a proposal card: it changed since, it expired, or the button didn't work */
export type ActionNote = { kind: 'info' | 'error', text: string }

/** On a briefing's page, what's being asked about: one item (its number and heading), or the whole briefing (item null) */
export type BriefingFocus = { briefing: string, item: number | null, heading: string | null }

type State = {
  open: boolean
  messages: AssistantMessage[]
  sending: boolean
  usage: AssistantUsage | null
  /** Set once the usage check has answered; false when the person can't use the assistant or it's switched off */
  available: boolean
  /** The card whose Confirm, Cancel or Undo is running */
  busyActionId: string | null
  notes: Record<string, ActionNote>
  /** What a confirm or undo did, for the snackbar */
  snack: string | null
  /** The kept conversation this one continues, when history is on */
  conversationId: string | null
  /** Kept conversations, newest first, once they've been asked for */
  conversations: ConversationSummary[] | null
  /**
   * A question a page asked for, for the drawer: "Ask about this" puts it in the box and waits (send false); a starter
   * question is asked at once (send true). Either goes with the page it's on.
   */
  pending: { text: string, send: boolean } | null
  /** On a briefing's page, the item "Ask about this" was tapped on, or the whole briefing */
  briefingFocus: BriefingFocus | null
}

/** Earlier exchanges sent with each question: enough for "and last month?", small enough to stay cheap */
const HistoryExchanges = 6

let nextId = 1

/** Server messages come back as "KEY: message"; people only need the message */
const message = (text: string | undefined, fallback: string) => text?.replace(/^[A-Za-z_.]+: /, '') || fallback

export const useAssistantStore = defineStore('assistant', {
  state: (): State => ({
    open: false,
    messages: [],
    sending: false,
    usage: null,
    available: false,
    busyActionId: null,
    notes: {},
    snack: null,
    conversationId: null,
    conversations: null,
    pending: null,
    briefingFocus: null,
  }),
  getters: {
    remaining: (state) => state.usage?.remainingToday ?? null,
    outOfQuestions: (state) => state.usage != null && state.usage.remainingToday <= 0,
    keepsHistory: (state) => state.usage?.keepsHistory === true,
  },
  actions: {
    async fetchUsage () {
      const response = await assistantService.usage()
      if (response.success && typeof response.data?.enabled === 'boolean') {
        this.usage = response.data
        this.available = response.data.enabled
      } else {
        this.available = false
      }
    },

    toggle (open?: boolean) {
      this.open = open ?? !this.open
    },

    /** "Ask about this": opens the drawer with the question in the box, for the person to send or change */
    askAbout (question: string, focus?: BriefingFocus) {
      if (focus) this.briefingFocus = focus
      this.pending = { text: question, send: false }
      this.open = true
    },

    /** A starter question: opens the drawer and asks it now, as if typed there */
    askNow (question: string, focus?: BriefingFocus) {
      if (focus) this.briefingFocus = focus
      this.pending = { text: question, send: true }
      this.open = true
    },

    /** An earlier conversation, opened in the drawer from a page's link */
    async showConversation (conversationId: string) {
      this.open = true
      await this.openConversation(conversationId)
    },

    newConversation () {
      if (this.sending || this.busyActionId) return
      this.messages = []
      this.notes = {}
      this.conversationId = null
    },

    async fetchConversations () {
      const response = await historyService.listHistory()
      this.conversations = response.success && Array.isArray(response.data) ? response.data : []
    },

    /** An earlier conversation, as it was shown. Asking again continues it. Old proposal cards show how they ended. */
    async openConversation (conversationId: string) {
      if (this.sending || this.busyActionId) return
      const response = await historyService.getConversation(conversationId)
      if (!response.success || !Array.isArray(response.data?.messages)) return
      this.messages = []
      this.notes = {}
      this.conversationId = conversationId
      for (const m of response.data.messages as { role: string, text: string, reply: AssistantReply | null }[]) {
        if (m.role === 'user') this.messages.push({ id: nextId++, role: 'user', text: m.text })
        else if (m.reply) {
          // Old cards can't be confirmed from here: they've expired, been applied, or belong to a plan page
          const action = m.reply.action ? { ...m.reply.action, canConfirm: false, canUndo: false } : null
          this.messages.push({ id: nextId++, role: 'assistant', reply: { ...m.reply, action, followUps: m.reply.followUps ?? [], steps: m.reply.steps ?? [] } })
        }
      }
    },

    async deleteConversation (conversationId: string) {
      await historyService.deleteConversation(conversationId)
      this.conversations = (this.conversations ?? []).filter(c => c.id !== conversationId)
      if (this.conversationId === conversationId) this.conversationId = null
    },

    async setKeepHistory (keep: boolean) {
      const response = await historyService.setKeepHistory(keep)
      if (response.success && this.usage) this.usage = { ...this.usage, keepsHistory: keep }
    },

    /** Swaps in the card's new state wherever it's shown */
    replaceAction (action: AssistantAction) {
      for (const m of this.messages) {
        if (m.role === 'assistant' && m.reply.action?.id === action.id) m.reply.action = action
      }
    },

    /** Confirm, Cancel or Undo on a card. Only the person's tap gets here; the assistant can't call these. */
    async act (action: AssistantAction, verb: 'confirm' | 'cancel' | 'undo', includeRule: boolean | null = null) {
      if (this.busyActionId) return
      this.busyActionId = action.id
      delete this.notes[action.id]
      const response = verb === 'confirm'
        ? await assistantService.confirm(action.id, includeRule)
        : verb === 'cancel' ? await assistantService.cancel(action.id) : await assistantService.undo(action.id)
      this.busyActionId = null

      if (response.success && response.data?.action?.id) {
        const result = response.data as AssistantActionResult
        this.replaceAction(result.action)
        if (result.outcome === 'stale') {
          this.notes[action.id] = { kind: 'info', text: result.message }
        } else if (result.outcome === 'done' || result.outcome === 'undone') {
          this.snack = result.message
          await this.refreshPages(result.action.refresh)
        }
        return
      }
      const text = message(response.errorMessage, '')
      if (response.statusCode === 409) {
        // Expired, cancelled elsewhere, or the undo window passed: the card stops offering the button
        if (/expired|any more/i.test(text)) this.replaceAction({ ...action, status: 'expired' })
        this.notes[action.id] = { kind: 'error', text: text || 'That can’t be done now. Ask again to see it fresh.' }
      } else if (response.statusCode === 429) {
        this.notes[action.id] = { kind: 'error', text: text || 'That’s enough changes for today. You can still make them on the pages.' }
      } else if (response.statusCode === 403) {
        this.replaceAction({ ...action, canConfirm: false })
        this.notes[action.id] = { kind: 'error', text: 'You can view this but not change it. Ask the account owner.' }
      } else if (response.statusCode === 404) {
        this.notes[action.id] = { kind: 'error', text: 'That change wasn’t found. Ask again to see it fresh.' }
      } else {
        this.notes[action.id] = { kind: 'error', text: 'That didn’t go through. Nothing was changed; try again in a moment.' }
      }
    },

    /** Reloads whatever the open pages show that the change touched */
    async refreshPages (refresh: string[]) {
      const transactions = useTransactionsStore()
      const budget = useBudgetStore()
      const work: Promise<unknown>[] = []
      if (refresh.includes('transactions') && transactions.result) work.push(transactions.search())
      if (refresh.includes('categories') && transactions.categories.length) work.push(transactions.fetchCategories())
      if (refresh.includes('rules') && transactions.rules.length) work.push(transactions.fetchRules())
      if (refresh.includes('budget') && budget.data) work.push(budget.fetchMonth())
      const investments = useInvestmentsStore()
      if (refresh.includes('watch') && investments.data) work.push(investments.fetch())
      const briefings = useBriefingsStore()
      if (refresh.includes('briefings') && briefings.settings) work.push(briefings.load())
      // A topic confirmed in the drawer shows in the Topics panel
      const topics = useBriefingTopicsStore()
      if (refresh.includes('briefings') && topics.data) work.push(topics.load())
      await Promise.all(work)
    },

    /** Plain text of the last few exchanges, oldest first: each question and the answer it got */
    history (): AssistantTurn[] {
      const turns: AssistantTurn[] = []
      for (let i = 0; i < this.messages.length - 1; i++) {
        const q = this.messages[i]
        const a = this.messages[i + 1]
        if (q.role === 'user' && a.role === 'assistant') {
          turns.push({ role: 'user', text: q.text }, { role: 'assistant', text: a.reply.answer })
        }
      }
      return turns.slice(-HistoryExchanges * 2)
    },

    /** about: on a stock's or a member's page, which one; on a briefing's page, its id and the item asked about */
    async ask (question: string, page: string | null, pageMonth: string | null,
      about: { symbol?: string | null, bioguide?: string | null, briefing?: string | null, item?: number | null } = {}) {
      const text = question.trim()
      if (!text || this.sending) return
      const history = this.history()
      this.messages.push({ id: nextId++, role: 'user', text })
      this.sending = true
      const response = await assistantService.ask({
        question: text, history, page, pageMonth, conversationId: this.conversationId,
        symbol: about.symbol ?? null, bioguide: about.bioguide ?? null, briefing: about.briefing ?? null, item: about.briefing ? about.item ?? null : null,
      })
      this.sending = false

      if (response.success && typeof response.data?.answer === 'string') {
        const reply = response.data as AssistantReply
        this.messages.push({ id: nextId++, role: 'assistant', reply })
        this.usage = reply.usage
        this.conversationId = reply.conversationId ?? this.conversationId
        if (this.conversations && reply.conversationId) this.conversations = null
        return
      }
      if (response.statusCode === 429) {
        this.messages.push({ id: nextId++, role: 'notice', kind: 'limit', text: message(response.errorMessage, 'You’ve reached the limit for now.') })
        await this.fetchUsage()
        return
      }
      // Switched off (Assistant__Enabled): say so, and check again so the button reflects it
      if (response.statusCode === 404) {
        this.messages.push({ id: nextId++, role: 'notice', kind: 'error', text: 'The assistant is switched off right now. Try again later.' })
        await this.fetchUsage()
        return
      }
      this.messages.push({
        id: nextId++,
        role: 'notice',
        kind: 'error',
        text: response.statusCode === 400
          ? message(response.errorMessage, 'That question couldn’t be sent.')
          : 'Something went wrong asking that. Try again in a moment.',
      })
    },
  },
})
