/**
 * router/index.ts
 *
 * Automatic routes for `./src/pages/*.vue`
 */

// Composables
import { createRouter, createWebHistory } from 'vue-router/auto'
import { setupLayouts } from 'virtual:generated-layouts'
import bill from '@/pages/bill.vue'
import repo from '@/pages/repo.vue'
import search from '@/pages/search.vue'

import { RouteLocationNormalized } from 'vue-router';
import { auth, isProtected, sessionExpiredPath, sessionHasEnded, signInPath } from '@/services/auth'
import { stockPath } from '@/services/investments.service'
import pinia from '@/store'
import { useAuthStore } from '@/store/auth'
const routes = [
  {
    path: '/bill/:congress/:billType/:billNumber',
    name: 'bill',
    component: bill,
    props: true
  },
  {
    path: '/repo/:name',
    name: 'repo',
    component: repo,
    props: true
  },
  // Markets' other pages and a stock's page: declared here, not under pages/markets/, so they aren't children of
  // /markets and get the markets layout once. Stocks have a path of their own, so a symbol can't be a page's name.
  {
    path: '/markets/watch',
    name: 'markets-watch',
    component: () => import('@/views/MarketsWatch.vue'),
    meta: { layout: 'markets' },
  },
  {
    path: '/markets/news',
    name: 'markets-news',
    component: () => import('@/views/MarketsNews.vue'),
    meta: { layout: 'markets' },
  },
  {
    path: '/markets/calendar',
    name: 'markets-calendar',
    component: () => import('@/views/MarketsCalendar.vue'),
    meta: { layout: 'markets' },
  },
  // Congress (docs/congress-trades-plan.md, "Split into pages"): the overview, and a page each for the trades, the links,
  // the votes and bills, and the choices that wait
  {
    path: '/markets/congress',
    name: 'markets-congress',
    component: () => import('@/views/MarketsCongress.vue'),
    meta: { layout: 'markets' },
  },
  {
    path: '/markets/congress/trades',
    name: 'markets-congress-trades',
    component: () => import('@/views/MarketsCongressTrades.vue'),
    meta: { layout: 'markets' },
  },
  {
    path: '/markets/congress/links',
    name: 'markets-congress-links',
    component: () => import('@/views/MarketsCongressLinks.vue'),
    meta: { layout: 'markets' },
  },
  {
    path: '/markets/congress/votes',
    name: 'markets-congress-votes',
    component: () => import('@/views/MarketsCongressVotes.vue'),
    meta: { layout: 'markets' },
  },
  {
    path: '/markets/congress/review',
    name: 'markets-congress-review',
    component: () => import('@/views/MarketsCongressReview.vue'),
    meta: { layout: 'markets' },
  },
  {
    path: '/markets/congress/members/:bioguideId',
    name: 'congress-member',
    component: () => import('@/views/CongressMember.vue'),
    props: true,
    meta: { layout: 'markets' },
  },
  // Market briefings (docs/market-briefings-review.md): the settings, and each briefing's page
  {
    path: '/markets/briefings',
    name: 'markets-briefings',
    component: () => import('@/views/MarketsBriefings.vue'),
    meta: { layout: 'markets' },
  },
  {
    path: '/markets/briefings/:id',
    name: 'market-briefing',
    component: () => import('@/views/MarketsBriefing.vue'),
    props: true,
    meta: { layout: 'markets' },
  },
  // Market scanners (docs/market-scanners-plan.md): the night's signals, and one signal's page
  {
    path: '/markets/scanners',
    name: 'markets-scanners',
    component: () => import('@/views/MarketsScanners.vue'),
    meta: { layout: 'markets' },
  },
  {
    path: '/markets/scanners/new',
    name: 'market-scanner-new',
    component: () => import('@/views/MarketsScannerForm.vue'),
    meta: { layout: 'markets' },
  },
  {
    path: '/markets/scanners/settings',
    name: 'market-scan-settings',
    component: () => import('@/views/MarketsScanSettings.vue'),
    meta: { layout: 'markets' },
  },
  {
    path: '/markets/scanners/:scannerKey/edit',
    name: 'market-scanner-edit',
    component: () => import('@/views/MarketsScannerForm.vue'),
    props: true,
    meta: { layout: 'markets' },
  },
  {
    path: '/markets/scanners/:scannerKey',
    name: 'market-scanner',
    component: () => import('@/views/MarketsScanner.vue'),
    props: true,
    meta: { layout: 'markets' },
  },
  {
    path: '/markets/scanners/signals/:signalId',
    name: 'market-signal',
    component: () => import('@/views/MarketsSignal.vue'),
    props: true,
    meta: { layout: 'markets' },
  },
  // A briefing email's stop link: signed out, so it isn't under /markets
  {
    path: '/briefings/stop',
    name: 'briefings-stop',
    component: () => import('@/views/BriefingStop.vue'),
  },
  {
    path: '/markets/stocks/:symbol',
    name: 'investment-stock',
    component: () => import('@/views/InvestmentStock.vue'),
    props: true,
    meta: { layout: 'markets' },
  },
  // Investments moved out of the money pages into Markets
  { path: '/investments', redirect: '/markets' },
  { path: '/investments/:symbol', redirect: (to: { params: Record<string, string | string[]> }) => stockPath(String(to.params.symbol)) },
  // Pages that were replaced. Payday took over from the dashboard, and Debt from the payoff plan (docs/payday-plan.md)
  { path: '/dashboard', redirect: '/payday' },
  { path: '/spending', redirect: '/payday' },
  { path: '/views/:id?', redirect: '/payday' },
  { path: '/budget/:budgetId/:rest(.*)*', redirect: '/budget' },
  { path: '/payoff', redirect: '/debt' },
  { path: '/cards', redirect: '/debt' },
  { path: '/plan/debt', redirect: '/plan' },
  { path: '/plan/budget', redirect: '/plan' },
  {
    path: '/search/:serialNumber?',
    name: 'search',
    component: search,
    props: true
  }
];
const router = createRouter({
  history: createWebHistory(process.env.BASE_URL),
  extendRoutes: (autoRoutes) => {
    const allRoutes = [...autoRoutes, ...routes]
    return setupLayouts(allRoutes);
  },
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  scrollBehavior(to: RouteLocationNormalized, from: RouteLocationNormalized, savedPosition: null | { left: number, top: number }) {
    // Back/forward returns to where the reader was.
    if (savedPosition) {
      return savedPosition
    }
    // A briefing scrolls to its item once it has loaded, and the stop link's fragment is a token, not a place
    if (to.name === 'market-briefing' || to.name === 'briefings-stop') {
      return { top: 0 }
    }
    // Links like /#projects scroll to that section, clearing the fixed 64px app bar.
    if (to.hash) {
      return { el: to.hash, top: 64, behavior: 'smooth' }
    }
    return { top: 0 }
  },
})

// A page for signed-in people sends anyone else to sign in, and brings them back afterwards. This replaces
// the Static Web App's allowedRoles; the API's own rules are what protect the data.
//
// Someone whose session has run out is told so on the sign-in page, instead of being shown a page whose
// every call would fail.
router.beforeEach(async to => {
  if (!isProtected(to.path)) {
    return true
  }
  if (!(await auth.currentUser())) {
    return signInPath(to.fullPath)
  }
  if (useAuthStore(pinia).sessionExpired || await sessionHasEnded()) {
    return sessionExpiredPath(to.fullPath)
  }
  return true
})

export default router
