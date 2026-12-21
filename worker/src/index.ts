import { createSiteWorker, forwardToElysian, serveAppShell } from '@robsmitha/site-edge'

// This Worker serves one tenant, and says so itself. The browser never chooses.
const TENANT = 'robsmitha'
const site = createSiteWorker({ tenant: TENANT })

type Env = Parameters<typeof site.fetch>[1]

// A plan request, or a question about markets, runs several model calls and may take up to 85 seconds on the
// backend (Elysian's Planner__TotalSeconds and Assistant__TotalSeconds), longer than the 60 seconds other calls
// get. docs/agent-first-plan.md §4, docs/markets-assistant-review.md (Phase 1). "See today's on the page" reads
// every section's sources in one request, and Elysian stops it at 85 seconds too (docs/market-briefings-review.md).
// Reading a topic from someone's words is one model call that Elysian stops at 45 seconds; running a topic now reads
// its sources, may search the web and writes, and Elysian stops it at 80 seconds (Phase 5). Drafting a scanner from
// someone's words is one model call that Elysian stops at 45 seconds (docs/market-scanners-plan.md, Part 2).
const SLOW_API = new Set(['/api/AskPlanner', '/api/AskAssistant', '/api/BuildBriefingPreview', '/api/ReadBriefingTopic', '/api/RunBriefingTopic',
  '/api/BuildScannerFromWords'])
const SLOW_API_TIMEOUT_MS = 95_000

// Files that exist are answered by static assets and never reach this code. What does: /api/*, and any path
// with no file behind it.
export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url)

    // One address for the site: www goes to the bare domain, as it always has
    if (url.hostname === 'www.robsmitha.com') {
      url.hostname = 'robsmitha.com'
      return Response.redirect(url.toString(), 301)
    }

    // The API, Plaid's webhook included (/api/PlaidWebhook): forwarded with the body and headers untouched,
    // because Plaid's signature is over the exact bytes it sent
    if (SLOW_API.has(url.pathname)) {
      return forwardToElysian(request, {
        origin: env.ELYSIAN_ORIGIN ?? '',
        credential: env.ELYSIAN_EDGE_CREDENTIAL ?? '',
        tenant: TENANT,
        timeoutMs: SLOW_API_TIMEOUT_MS,
      })
    }
    if (url.pathname.startsWith('/api/')) {
      return site.fetch(request, env)
    }

    // An app route (the dashboard, a bill, the sign-in callback): serve the app and let it route.
    // A missing file under /assets/ is a 404, never the app's page.
    return serveAppShell(request, env.ASSETS)
  },
}
