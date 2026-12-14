// The assistant's kept conversations (docs/agent-first-plan.md §12)
import elysianClient from '@/api/elysianClient'
import type { AssistantReply } from '@/services/assistant.service'

export type ConversationSummary = { id: string, surface: 'drawer' | 'planner', title: string, startedAt: string, lastAt: string, exchanges: number }
export type KeptMessage = { role: 'user' | 'assistant', text: string, reply: AssistantReply | null, at: string }

export default {
  listHistory: () => elysianClient.getData('/api/ListAssistantHistory'),
  getConversation: (conversationId: string) => elysianClient.getData(`/api/GetAssistantConversation?conversationId=${encodeURIComponent(conversationId)}`),
  deleteConversation: (conversationId: string) => elysianClient.postData('/api/DeleteAssistantConversation', { conversationId }),
  setKeepHistory: (keep: boolean) => elysianClient.postData('/api/SetAssistantKeepHistory', { keep }),
}
