// The plan pages (docs/agent-first-plan.md §2). One conversation is shared by Plan, the payoff planner and the budget
// builder, so a draft started on one is still there on another. Kept on the server only when the person has
// "Keep my history" on; otherwise it lives here and a refresh starts over, as the drawer does.
import { defineStore } from 'pinia'
import plannerService, {
  type AssistantDraft,
  type DraftResult,
  type DraftSummary,
  type PlannerNotice,
  type PlannerReply,
  type SavedViewSummary,
} from '@/services/planner.service'
import type { AssistantTurn, AssistantUsage } from '@/services/assistant.service'
import { useAssistantStore } from '@/store/assistant'
import { useBudgetStore } from '@/store/budget'
import { useDebtStore } from '@/store/debt'
import { useTransactionsStore } from '@/store/transactions'

export type PlannerMessage =
  | { id: number, role: 'user', text: string }
  | { id: number, role: 'assistant', reply: PlannerReply }
  | { id: number, role: 'notice', kind: 'limit' | 'error', text: string }

type State = {
  messages: PlannerMessage[]
  sending: boolean
  /** The open draft this conversation is building on; a follow-up changes it rather than starting another */
  draftId: string | null
  draft: AssistantDraft | null
  conversationId: string | null
  usage: AssistantUsage | null
  busy: string | null
  /** A line under the draft: it changed since, or a button didn't work */
  note: { kind: 'info' | 'error', text: string } | null
  snack: string | null
  notices: PlannerNotice[]
  drafts: DraftSummary[]
  views: SavedViewSummary[]
}

/** Earlier exchanges sent with each request: enough for "make it $800", small enough to stay cheap */
const HistoryExchanges = 6

let nextId = 1

/** Server messages come back as "KEY: message"; people only need the message */
const message = (text: string | undefined, fallback: string) => text?.replace(/^[A-Za-z_.]+: /, '') || fallback

export const usePlannerStore = defineStore('planner', {
  state: (): State => ({
    messages: [],
    sending: false,
    draftId: null,
    draft: null,
    conversationId: null,
    usage: null,
    busy: null,
    note: null,
    snack: null,
    notices: [],
    drafts: [],
    views: [],
  }),
  getters: {
    outOfQuestions: (state) => state.usage != null && state.usage.remainingToday <= 0,
    lastReply: (state): PlannerReply | null => {
      const last = [...state.messages].reverse().find(m => m.role === 'assistant')
      return last && last.role === 'assistant' ? last.reply : null
    },
  },
  actions: {
    newConversation () {
      if (this.sending || this.busy) return
      this.messages = []
      this.draftId = null
      this.draft = null
      this.conversationId = null
      this.note = null
    },

    history (): AssistantTurn[] {
      const turns: AssistantTurn[] = []
      for (let i = 0; i < this.messages.length - 1; i++) {
        const q = this.messages[i]
        const a = this.messages[i + 1]
        if (q.role === 'user' && a.role === 'assistant') turns.push({ role: 'user', text: q.text }, { role: 'assistant', text: a.reply.answer })
      }
      return turns.slice(-HistoryExchanges * 2)
    },

    async ask (text: string, page: string | null, pageMonth: string | null = null) {
      const request = text.trim()
      if (!request || this.sending) return
      const history = this.history()
      this.messages.push({ id: nextId++, role: 'user', text: request })
      this.sending = true
      const response = await plannerService.ask({
        request,
        history,
        page,
        pageMonth,
        // Only a draft that's still open can be added to
        draftId: this.draft?.status === 'proposed' ? this.draftId : null,
        conversationId: this.conversationId,
      })
      this.sending = false

      if (response.success && typeof response.data?.answer === 'string') {
        const reply = response.data as PlannerReply
        this.messages.push({ id: nextId++, role: 'assistant', reply })
        this.usage = reply.usage
        this.conversationId = reply.conversationId ?? this.conversationId
        if (reply.draft) {
          this.draft = reply.draft
          this.draftId = reply.draft.id
          this.note = null
        }
        // The drawer shows the same count of questions left
        useAssistantStore().usage = reply.usage
        return
      }
      const kind = response.statusCode === 429 ? 'limit' : 'error'
      this.messages.push({
        id: nextId++,
        role: 'notice',
        kind,
        text: response.statusCode === 429
          ? message(response.errorMessage, 'You’ve reached the limit for now.')
          : response.statusCode === 404
            ? 'The assistant is switched off right now. Try again later.'
            : response.statusCode === 400
              ? message(response.errorMessage, 'That couldn’t be sent.')
              : 'Something went wrong. Try again in a moment.',
      })
    },

    /** Opens a draft from the list or a link, to look at, apply or undo */
    async openDraft (draftId: string) {
      const response = await plannerService.getDraft(draftId)
      if (response.success && response.data?.id) {
        this.draft = response.data as AssistantDraft
        this.draftId = this.draft.id
        this.note = null
      }
    },

    async act (verb: 'apply' | 'discard' | 'undo', without: string[] = []) {
      const draft = this.draft
      if (!draft || this.busy) return
      this.busy = verb
      this.note = null
      const response = verb === 'apply'
        ? await plannerService.confirmDraft(draft.id, without)
        : verb === 'discard' ? await plannerService.cancelDraft(draft.id) : await plannerService.undoDraft(draft.id)
      this.busy = null

      if (response.success && response.data?.draft) {
        const result = response.data as DraftResult
        this.draft = result.draft
        if (result.outcome === 'stale') {
          this.note = { kind: 'info', text: result.message }
          return
        }
        this.snack = result.message
        if (result.outcome === 'done' || result.outcome === 'undone') await this.refreshPages(result.draft.refresh)
        this.fetchDrafts()
        return
      }
      this.note = {
        kind: 'error',
        text: response.statusCode === 403
          ? 'You can view this but not change it. Ask the account owner.'
          : message(response.errorMessage, 'That didn’t go through. Nothing was changed; try again in a moment.'),
      }
    },

    /** The person edited one change in the draft (an amount, a date) */
    async revise (actionId: string, patch: Record<string, unknown>): Promise<string | null> {
      const draft = this.draft
      if (!draft) return null
      this.busy = 'revise'
      const response = await plannerService.reviseDraft(draft.id, actionId, patch)
      this.busy = null
      if (response.success && response.data?.id) {
        this.draft = response.data as AssistantDraft
        return null
      }
      return message(response.errorMessage, 'That change couldn’t be made.')
    },

    /** Reloads whatever the old pages show that a draft touched, so they agree with it */
    async refreshPages (refresh: string[]) {
      const work: Promise<unknown>[] = []
      const debt = useDebtStore()
      const budget = useBudgetStore()
      const transactions = useTransactionsStore()
      if ((refresh.includes('debt') || refresh.includes('budget')) && debt.data) work.push(debt.fetch())
      if (refresh.includes('budget') && budget.data) work.push(budget.fetchMonth())
      if (refresh.includes('transactions') && transactions.result) work.push(transactions.search())
      if (refresh.includes('categories') && transactions.categories.length) work.push(transactions.fetchCategories())
      if (refresh.includes('rules') && transactions.rules.length) work.push(transactions.fetchRules())
      await Promise.all(work)
    },

    async fetchNotices () {
      const response = await plannerService.notices()
      if (response.success && Array.isArray(response.data)) this.notices = response.data
    },

    async dismissNotice (key: string) {
      this.notices = this.notices.filter(n => n.key !== key)
      await plannerService.dismissNotice(key)
    },

    async fetchDrafts () {
      const response = await plannerService.listDrafts()
      if (response.success && Array.isArray(response.data)) this.drafts = response.data
    },

    async fetchViews () {
      const response = await plannerService.listViews()
      if (response.success && Array.isArray(response.data)) this.views = response.data
    },

    /** Continues a kept conversation: its exchanges come back as they were shown */
    async openConversation (conversationId: string) {
      if (this.sending || this.busy) return
      const response = await plannerService.getConversation(conversationId)
      if (!response.success || !Array.isArray(response.data?.messages)) return
      this.newConversation()
      this.conversationId = conversationId
      for (const m of response.data.messages) {
        if (m.role === 'user') this.messages.push({ id: nextId++, role: 'user', text: m.text })
        else if (m.reply) this.messages.push({ id: nextId++, role: 'assistant', reply: { ...emptyReply, ...m.reply } })
      }
      const lastDraft = [...this.messages].reverse().find(m => m.role === 'assistant' && m.reply.draft)
      if (lastDraft && lastDraft.role === 'assistant' && lastDraft.reply.draft) await this.openDraft(lastDraft.reply.draft.id)
    },
  },
})

/** A drawer answer kept in history lacks the planner's fields; these fill them in */
const emptyReply: PlannerReply = {
  status: 'answered',
  answer: '',
  highlights: [],
  understood: [],
  questions: [],
  options: [],
  chart: null,
  links: [],
  followUps: [],
  steps: [],
  usage: { enabled: true, dailyLimit: 0, usedToday: 0, remainingToday: 0, resetsOn: '' },
  draft: null,
  conversationId: null,
  view: null,
}
