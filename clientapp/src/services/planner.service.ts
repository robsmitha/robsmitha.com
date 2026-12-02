// The plan pages (docs/agent-first-plan.md): the planner, its drafts, notices, views and kept history
import elysianClient from '@/api/elysianClient'
import { localToday } from '@/services/budget.service'
import type {
  AssistantAction,
  AssistantChart,
  AssistantHighlight,
  AssistantLink,
  AssistantReply,
  AssistantTurn,
  AssistantUsage,
} from '@/services/assistant.service'
import type { DebtPayment, PayoffModel, SimulatePlan } from '@/services/debt.service'

export type Understood = { label: string, value: string }
export type PlannerQuestion = { question: string, options: string[] }
export type PlannerOptionMiss = { name: string, payoffBy: string, stillOwed: number }
export type PlannerOption = {
  label: string
  debtFreeMonth: string | null
  months: number
  totalInterest: number
  highestMonth: number
  lowestMonth: number
  missed: PlannerOptionMiss[]
  warnings: string[]
}

/** A set of changes the planner proposed together. Nothing changes until the person applies it. */
export type AssistantDraft = {
  id: string
  status: 'proposed' | 'confirmed' | 'cancelled' | 'expired' | 'undone' | 'failed'
  title: string
  understood: Understood[]
  actions: AssistantAction[]
  /** The saved plan with the draft's debt changes laid over it, ready for SimulateDebtPlan */
  simulation: SimulatePlan | null
  createdAt: string
  expiresAt: string
  canApply: boolean
  canUndo: boolean
  undoUntil: string | null
  result: string | null
  refresh: string[]
  /** The budget targets the draft sets, by month and category */
  targets?: DraftTarget[] | null
}

export type DraftTarget = { year: number, month: number, categoryId: number, name: string, amount: number }

export type DraftResult = { outcome: 'done' | 'stale' | 'cancelled' | 'undone', message: string, draft: AssistantDraft }

export type DraftSummary = { id: string, status: string, title: string, changes: number, createdAt: string, expiresAt: string, canUndo: boolean, result: string | null }

// ---- views ----

export type ViewBlockType = 'total' | 'trend' | 'breakdown' | 'transactions' | 'payoff' | 'cards' | 'budget'

export type ViewBlockSpec = {
  type: ViewBlockType
  title?: string | null
  range?: string | null
  categoryIds?: number[] | null
  accountIds?: number[] | null
  merchant?: string | null
  groupBy?: string | null
  months?: number | null
  limit?: number | null
  sort?: string | null
}

export type ViewSpec = { title: string, blocks: ViewBlockSpec[] }
export type ViewNumber = { label: string, value: number, format: 'money' | 'count' }
export type ViewBlock = {
  type: ViewBlockType
  title: string
  subtitle: string | null
  numbers: ViewNumber[]
  chart: AssistantChart | null
  columns: string[] | null
  rows: string[][] | null
  link: AssistantLink | null
  error: string | null
}
export type ViewModel = { id: string | null, title: string, pinned: boolean, spec: ViewSpec, blocks: ViewBlock[], updatedAt: string | null }
export type SavedViewSummary = { id: string, title: string, pinned: boolean, blocks: number, updatedAt: string }

// ---- notices ----

export type PlannerNotice = {
  key: string
  kind: 'watch' | 'promo' | 'payment_due' | 'payment_missed' | 'card' | 'behind'
  tone: 'info' | 'warning'
  title: string
  text: string
  /** A request to hand the planner with one tap */
  ask: string | null
  link: AssistantLink | null
}

// ---- the reply ----

export type PlannerStatus = 'drafted' | 'answered' | 'needs_clarification' | 'no_data' | 'out_of_scope' | 'fallback' | 'unavailable'

export type PlannerReply = {
  status: PlannerStatus
  answer: string
  highlights: AssistantHighlight[]
  understood: Understood[]
  questions: PlannerQuestion[]
  options: PlannerOption[]
  chart: AssistantChart | null
  links: AssistantLink[]
  followUps: string[]
  steps: string[]
  usage: AssistantUsage
  draft: AssistantDraft | null
  conversationId: string | null
  view: ViewModel | null
}

export type PlannerAsk = {
  request: string
  history: AssistantTurn[]
  page: string | null
  pageMonth: string | null
  draftId: string | null
  conversationId: string | null
}

// ---- kept history ----

export type ConversationSummary = { id: string, surface: 'drawer' | 'planner', title: string, startedAt: string, lastAt: string, exchanges: number }
export type KeptMessage = { role: 'user' | 'assistant', text: string, reply: (AssistantReply & PlannerReply) | null, at: string }
export type Conversation = { id: string, surface: 'drawer' | 'planner', title: string, startedAt: string, lastAt: string, messages: KeptMessage[] }

const q = encodeURIComponent

export default {
  ask: (ask: PlannerAsk) => elysianClient.postData('/api/AskPlanner', { ...ask, today: localToday() }),

  getDraft: (draftId: string) => elysianClient.getData(`/api/GetAssistantDraft?draftId=${q(draftId)}&today=${localToday()}`),
  listDrafts: () => elysianClient.getData('/api/ListAssistantDrafts'),
  // Only the page's buttons call these; the planner itself can't
  confirmDraft: (draftId: string, without: string[]) => elysianClient.postData('/api/ConfirmAssistantDraft', { draftId, without, today: localToday() }),
  cancelDraft: (draftId: string) => elysianClient.postData('/api/CancelAssistantDraft', { draftId }),
  undoDraft: (draftId: string) => elysianClient.postData('/api/UndoAssistantDraft', { draftId }),
  reviseDraft: (draftId: string, actionId: string, patch: Record<string, unknown>) =>
    elysianClient.postData('/api/ReviseAssistantDraft', { draftId, actionId, patch, today: localToday() }),

  notices: () => elysianClient.getData(`/api/GetPlannerNotices?today=${localToday()}`),
  dismissNotice: (key: string) => elysianClient.postData('/api/DismissPlannerNotice', { key }),

  listViews: () => elysianClient.getData('/api/ListSavedViews'),
  getView: (viewId: string) => elysianClient.getData(`/api/GetSavedView?viewId=${q(viewId)}&today=${localToday()}`),
  renderView: (spec: ViewSpec) => elysianClient.postData(`/api/RenderView?today=${localToday()}`, spec),
  saveView: (id: string | null, spec: ViewSpec, pinned: boolean) => elysianClient.postData('/api/SaveView', { id, spec, pinned }),
  deleteView: (viewId: string) => elysianClient.postData('/api/DeleteSavedView', { viewId }),

  listHistory: () => elysianClient.getData('/api/ListAssistantHistory'),
  getConversation: (conversationId: string) => elysianClient.getData(`/api/GetAssistantConversation?conversationId=${q(conversationId)}`),
  deleteConversation: (conversationId: string) => elysianClient.postData('/api/DeleteAssistantConversation', { conversationId }),
  deleteHistory: () => elysianClient.postData('/api/DeleteAssistantHistory', {}),
  setKeepHistory: (keep: boolean) => elysianClient.postData('/api/SetAssistantKeepHistory', { keep }),
}

export type { DebtPayment, PayoffModel }
