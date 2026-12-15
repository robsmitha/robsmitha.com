<!-- Markets: investments, news and the economy, apart from the budget (layouts/money.vue). One menu on the side,
     which becomes tabs across the top on a phone. Pages opt in with `meta: layout: markets`. Later dashboards
     (Congress trades) go in `soon` until they're built, then in `pages`. -->
<template>
  <DefaultBar />

  <v-navigation-drawer v-if="!mobile" permanent location="left" color="surface" width="216" class="markets-drawer">
    <nav aria-label="Markets">
      <p class="drawer-label font-mono text-caption text-uppercase text-medium-emphasis px-6 pt-5 mb-0">Markets</p>
      <v-list nav class="px-2 pt-1">
        <v-list-item v-for="item in pages" :key="item.to" :to="item.to" :active="active === item.to" :prepend-icon="item.icon"
          :title="item.title" color="primary" />
      </v-list>
      <v-divider class="mx-4 my-2" />
      <v-list nav class="px-2">
        <v-list-item v-for="item in soon" :key="item.title" :prepend-icon="item.icon" :title="item.title" disabled>
          <template #append><span class="soon font-mono">Soon</span></template>
        </v-list-item>
      </v-list>
    </nav>
  </v-navigation-drawer>

  <v-main>
    <nav v-if="mobile" aria-label="Markets" class="markets-tabs">
      <v-tabs :model-value="active" color="primary" show-arrows>
        <v-tab v-for="item in pages" :key="item.to" :value="item.to" :to="item.to">{{ item.short }}</v-tab>
      </v-tabs>
    </nav>
    <router-view />

    <!-- Inside v-main, which is padded for the drawer, so the drawer doesn't cover the footer's left edge -->
    <DefaultFooter />
  </v-main>

  <AssistantDrawer />
</template>

<script lang="ts" setup>
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { useDisplay } from 'vuetify'
import DefaultBar from './default/AppBar.vue'
import DefaultFooter from './default/Footer.vue'
import AssistantDrawer from '@/components/Assistant/AssistantDrawer.vue'

const { mobile } = useDisplay()
const route = useRoute()

const pages = [
  { title: 'Investments', short: 'Investments', icon: 'mdi-chart-line', to: '/markets' },
  { title: 'Watch list', short: 'Watch list', icon: 'mdi-eye-outline', to: '/markets/watch' },
  { title: 'News & filings', short: 'News', icon: 'mdi-newspaper-variant-outline', to: '/markets/news' },
  { title: 'Economy & calendar', short: 'Calendar', icon: 'mdi-calendar-month-outline', to: '/markets/calendar' },
]
const soon = [
  { title: 'Congress trades', icon: 'mdi-bank-outline' },
]

/** /markets is the start of every Markets path, so it's matched exactly; a stock's page sits under Investments */
const active = computed(() => {
  const path = route.path.replace(/\/+$/, '')
  return pages.find(p => p.to !== '/markets' && (path === p.to || path.startsWith(`${p.to}/`)))?.to ?? '/markets'
})
</script>

<style scoped>
.markets-drawer {
  border-right: 1px solid rgb(var(--v-theme-border)) !important;
}

.drawer-label {
  letter-spacing: 0.08em;
}

.soon {
  padding: 0 6px;
  font-size: 0.625rem;
  letter-spacing: 0.08em;
  line-height: 18px;
  text-transform: uppercase;
  border: 1px solid rgb(var(--v-theme-border));
}

.markets-tabs {
  border-bottom: 1px solid rgb(var(--v-theme-border));
  background: rgb(var(--v-theme-surface));
}
</style>
