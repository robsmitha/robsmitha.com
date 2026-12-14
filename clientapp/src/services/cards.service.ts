// A credit card's job: paid in full every payday, or being paid down
import elysianClient from '@/api/elysianClient'

export type CardJob = 'PayInFull' | 'PayingDown'

export default {
  setJob: (financialAccountId: number, job: CardJob | null) => elysianClient.postData('/api/SetCardJob', { financialAccountId, job }),
}
