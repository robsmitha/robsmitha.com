<!-- Markets: investments, news and the economy, apart from the budget (layouts/money.vue). One menu on the side,
     which becomes tabs across the top on a phone. Pages opt in with `meta: layout: markets`, and each
     one in the menu is in `pages` or, for Congress's own pages, in `congress`: a section of the menu with its own
     heading, and on a phone one "Congress" tab with a second row for its pages. -->
<template>
  <DefaultBar />

  <v-navigation-drawer v-if="!mobile" permanent location="left" color="inverse" width="216" class="markets-drawer">
    <nav aria-label="Markets">
      <p class="drawer-label text-caption px-6 pt-5 mb-0">Markets</p>
      <v-list nav class="px-2 pt-1">
        <v-list-item v-for="item in pages" :key="item.to" :to="item.to" :active="active === item.to" :prepend-icon="item.icon"
          :title="item.title" color="inverse-accent" />
      </v-list>
      <v-divider class="mx-4 my-2 drawer-divider" />
      <p id="congress-label" class="drawer-label text-caption px-6 pt-2 mb-0">Congress</p>
      <v-list nav class="px-2 pt-1" aria-labelledby="congress-label">
        <v-list-item v-for="item in congress" :key="item.to" :to="item.to" :active="active === item.to" :prepend-icon="item.icon"
          :title="item.title" color="inverse-accent">
          <template v-if="item.to === REVIEW && trades.waiting" #append>
            <span class="count" :aria-label="`${trades.waiting} waiting`">{{ trades.waiting }}</span>
          </template>
        </v-list-item>
      </v-list>
    </nav>
  </v-navigation-drawer>

  <v-main class="markets-main">
    <nav v-if="mobile" aria-label="Markets" class="markets-tabs">
      <v-tabs :model-value="onCongress ? CONGRESS : active" color="primary" show-arrows>
        <v-tab v-for="item in phoneTabs" :key="item.to" :value="item.to" :to="item.to">{{ item.short }}</v-tab>
      </v-tabs>
    </nav>
    <nav v-if="mobile && onCongress" aria-label="Congress" class="markets-tabs">
      <v-tabs :model-value="active" color="primary" density="compact" show-arrows>
        <v-tab v-for="item in congress" :key="item.to" :value="item.to" :to="item.to" class="text-none">
          {{ item.short }}<span v-if="item.to === REVIEW && trades.waiting" class="count ml-2">{{ trades.waiting }}</span>
        </v-tab>
      </v-tabs>
    </nav>
    <router-view />

    <!-- Inside v-main, which is padded for the drawer, so the drawer doesn't cover the footer's left edge -->
    <DefaultFooter class="mt-auto" />
  </v-main>

  <AssistantDrawer />
</template>

<script lang="ts" setup>
import { computed, onMounted } from 'vue'
import { useRoute } from 'vue-router'
import { useDisplay } from 'vuetify'
import DefaultBar from './default/AppBar.vue'
import DefaultFooter from './default/Footer.vue'
import AssistantDrawer from '@/components/Assistant/AssistantDrawer.vue'
import { useCongressTradesStore } from '@/store/congressTrades'

const { mobile } = useDisplay()
const route = useRoute()
const trades = useCongressTradesStore()

const CONGRESS = '/markets/congress'
const REVIEW = '/markets/congress/review'

const pages = [
  { title: 'Investments', short: 'Investments', icon: 'mdi-chart-line', to: '/markets' },
  { title: 'Watch list', short: 'Watch list', icon: 'mdi-eye-outline', to: '/markets/watch' },
  { title: 'Scanners', short: 'Scanners', icon: 'mdi-radar', to: '/markets/scanners' },
  { title: 'News & filings', short: 'News', icon: 'mdi-newspaper-variant-outline', to: '/markets/news' },
  { title: 'Economy & calendar', short: 'Calendar', icon: 'mdi-calendar-month-outline', to: '/markets/calendar' },
  { title: 'Briefings', short: 'Briefings', icon: 'mdi-email-newsletter', to: '/markets/briefings' },
]

const congress = [
  { title: 'Overview', short: 'Overview', icon: 'mdi-bank-outline', to: CONGRESS },
  { title: 'Trades', short: 'Trades', icon: 'mdi-swap-horizontal', to: '/markets/congress/trades' },
  { title: 'Links', short: 'Links', icon: 'mdi-link-variant', to: '/markets/congress/links' },
  { title: 'Votes & bills', short: 'Votes', icon: 'mdi-vote-outline', to: '/markets/congress/votes' },
  // The page is "Needs your choice"; the menu says less, so the count beside it fits
  { title: 'Choices', short: 'Choices', icon: 'mdi-help-circle-outline', to: REVIEW },
]

/** On a phone: Markets' pages, with Congress as one tab between the calendar and briefings */
const phoneTabs = [...pages.slice(0, 5), { title: 'Congress', short: 'Congress', icon: '', to: CONGRESS }, ...pages.slice(5)]

const path = computed(() => route.path.replace(/\/+$/, ''))
const onCongress = computed(() => path.value === CONGRESS || path.value.startsWith(`${CONGRESS}/`))

/**
 * The menu item for this page. /markets and /markets/congress start other paths, so they're matched exactly; a
 * stock's page sits under Investments, and a member's page under Congress's Overview.
 */
const active = computed(() => {
  const p = path.value
  const congressPage = congress.find(c => c.to !== CONGRESS && (p === c.to || p.startsWith(`${c.to}/`)))
  if (congressPage) return congressPage.to
  if (onCongress.value) return CONGRESS
  return pages.find(m => m.to !== '/markets' && (p === m.to || p.startsWith(`${m.to}/`)))?.to ?? '/markets'
})

// The count beside "Needs your choice", read once; a choice made on the page keeps it current
onMounted(() => trades.ensureReview())
</script>

<style scoped>
.markets-drawer {
  border-right: 0 !important;
}

/* The menu scrolls on a short screen. The site's scrollbar has a grey track, which showed as a light strip down the
   navy drawer's edge, so the drawer gets its own: navy, with the handle shown only while the pointer is on the menu. */
.markets-drawer :deep(.v-navigation-drawer__content) {
  scrollbar-width: thin;
  scrollbar-color: transparent rgb(var(--v-theme-inverse));
}

.markets-drawer:hover :deep(.v-navigation-drawer__content) {
  scrollbar-color: rgba(var(--v-theme-inverse-ink), 0.25) rgb(var(--v-theme-inverse));
}

.markets-drawer :deep(.v-navigation-drawer__content)::-webkit-scrollbar {
  width: 6px;
}

.markets-drawer :deep(.v-navigation-drawer__content)::-webkit-scrollbar-track {
  background: rgb(var(--v-theme-inverse));
}

.markets-drawer :deep(.v-navigation-drawer__content)::-webkit-scrollbar-thumb {
  border-radius: 3px;
  background: transparent;
}

.markets-drawer:hover :deep(.v-navigation-drawer__content)::-webkit-scrollbar-thumb {
  background: rgba(var(--v-theme-inverse-ink), 0.25);
}

/* A short page still puts the footer at the bottom of the window, so no page color shows under it beside the
   full-height drawer */
.markets-main {
  display: flex;
  flex-direction: column;
}

.drawer-divider {
  border-color: rgba(var(--v-theme-inverse-ink), 0.14) !important;
}

.drawer-label {
  font-weight: 700;
  color: rgb(var(--v-theme-inverse-muted));
}

.count {
  min-width: 20px;
  padding: 0 6px;
  border-radius: 999px;
  font-size: 0.75rem;
  font-weight: 600;
  line-height: 20px;
  text-align: center;
  color: rgb(var(--v-theme-on-primary));
  background: rgb(var(--v-theme-primary));
}

.markets-tabs {
  border-bottom: 1px solid rgb(var(--v-theme-border));
  background: rgb(var(--v-theme-surface));
}
</style>
