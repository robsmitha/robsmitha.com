import { createAuth } from '@robsmitha/elysian-ui/auth'

/**
 * Who is signed in. The same sign-in the platform's admin app uses (Microsoft Entra External ID), with the
 * token sent to the API on every call. The sign-in library is only downloaded by someone who has signed in.
 */
export const auth = createAuth({
  authority: import.meta.env.VITE_AUTH_AUTHORITY,
  clientId: import.meta.env.VITE_AUTH_CLIENT_ID,
  scope: import.meta.env.VITE_AUTH_SCOPE,
  hintKey: 'signed-in',
})

/** Where to send someone to sign in, coming back to the page they are on */
export const signInPath = (returnTo: string) => `/auth/sign-in?returnTo=${encodeURIComponent(returnTo)}`

/** The sign-in page, saying first that the session ran out. It waits for a click instead of leaving at once. */
export const sessionExpiredPath = (returnTo: string) => `/auth/sign-in?expired=1&returnTo=${encodeURIComponent(returnTo)}`

/**
 * True when this browser was signed in and the sign-in can no longer be renewed without signing in again. A
 * session lasts about a day; after that the API answers 401. The shared sign-in helper decides: any refusal
 * from the sign-in service ends the session, and only being offline doesn't (elysian-ui 0.3.0).
 */
export const sessionHasEnded = (): Promise<boolean> => auth.sessionEnded()

// The API client reports a 401 here and the app decides what to do about it (plugins/index.ts). Kept as a
// hook so the client needs neither the router nor the store.
let unauthorizedListener: (() => void) | undefined
export const onUnauthorized = (listener: () => void) => { unauthorizedListener = listener }
export const reportUnauthorized = () => unauthorizedListener?.()

/**
 * Pages only a signed-in person may open. The API protects the data whoever asks; this only decides whether
 * the app shows the page or sends the person to sign in first.
 */
export const PROTECTED_PATHS = ['/saved-bills', '/payday', '/dashboard', '/budget', '/debt', '/months', '/goals', '/accounts', '/transactions', '/users', '/products', '/plaid-oauth', '/plan', '/payoff', '/cards', '/views', '/investments', '/markets']

export const isProtected = (path: string) => PROTECTED_PATHS.some(p => path === p || path.startsWith(`${p}/`))
