import elysianClient from '@/api/elysianClient'

/** How an account counts toward budgets */
export type BudgetRole = 'Spending' | 'IncomeOnly' | 'Savings' | 'Ignore'

/** healthy, syncing (never synced yet), login_required, pending_expiration, disconnected, error */
export type ConnectionStatus = 'healthy' | 'syncing' | 'login_required' | 'pending_expiration' | 'disconnected' | 'error'

export type ConnectionAccount = {
  financialAccountId: number
  name: string
  officialName: string | null
  mask: string | null
  type: string
  subtype: string | null
  currentBalance: number | null
  availableBalance: number | null
  creditLimit: number | null
  isoCurrencyCode: string | null
  budgetRole: BudgetRole
  /** What an investment account holds, largest first. Null unless the connection was linked for holdings */
  holdings: Holding[] | null
}

/** One position in an investment account, as the brokerage last reported it (not a live quote) */
export type Holding = {
  /** Null for cash and some funds and bonds: show the name */
  ticker: string | null
  name: string
  /** equity, etf, mutual fund, cash, fixed income, derivative, cryptocurrency, other */
  type: string | null
  isCash: boolean
  quantity: number
  price: number | null
  /** yyyy-mm-dd: the day the brokerage's price is from */
  priceAsOf: string | null
  value: number
  costBasis: number | null
  /** Value less cost basis, worked out on the server; null without a cost basis */
  gain: number | null
  isoCurrencyCode: string | null
}

export type Connection = {
  institutionAccessItemId: number
  institutionName: string
  institutionLogo: string | null
  institutionColor: string | null
  status: ConnectionStatus
  statusMessage: string | null
  lastSyncedAt: string | null
  consentExpiresAt: string | null
  newAccountsAvailable: boolean
  syncAvailableAt: string | null
  accounts: ConnectionAccount[]
}

export type SyncActivity = {
  startedAt: string
  institutionName: string
  trigger: 'Initial' | 'Webhook' | 'Manual' | 'Nightly' | 'Reconnect'
  added: number
  modified: number
  removed: number
  errorCode: string | null
}

export type ConnectionsResponse = { connections: Connection[], recentSyncs: SyncActivity[] }

/**
 * Plaid Link modes: link a new bank, link a brokerage for its holdings, sign in to one again, or choose which accounts
 * it shares. A brokerage is its own link: Plaid won't let a login with only brokerage accounts through a bank link.
 */
export type LinkMode = 'add' | 'investments' | 'reconnect' | 'accounts'

export type LinkedAccountInput = { name: string, mask: string | null, subtype: string | null }

export const connectionService = {
  getConnections: () => elysianClient.getData('/api/GetConnections'),

  createLinkToken (mode: LinkMode, institutionAccessItemId?: number) {
    const params = new URLSearchParams()
    if ((mode === 'reconnect' || mode === 'accounts') && institutionAccessItemId) params.set('institutionAccessItemId', String(institutionAccessItemId))
    if (mode === 'accounts' || mode === 'investments') params.set('mode', mode)
    const query = params.toString()
    return elysianClient.postData(`/api/CreateFinancialLinkToken${query ? `?${query}` : ''}`, {})
  },

  exchangePublicToken: (publicToken: string, institutionId: string | null, accounts: LinkedAccountInput[]) =>
    elysianClient.postData('/api/ExchangePlaidPublicToken', { publicToken, institutionId, accounts }),

  syncNow: (institutionAccessItemId: number) =>
    elysianClient.postData('/api/SyncConnection', { institutionAccessItemId }),

  completeReconnect: (institutionAccessItemId: number) =>
    elysianClient.postData('/api/CompleteReconnect', { institutionAccessItemId }),

  remove: (institutionAccessItemId: number, keepHistory: boolean) =>
    elysianClient.postData('/api/RemoveConnection', { institutionAccessItemId, keepHistory }),

  updateAccountRole: (financialAccountId: number, budgetRole: BudgetRole) =>
    elysianClient.postData('/api/UpdateAccountSettings', { financialAccountId, budgetRole }),
}

export default connectionService
