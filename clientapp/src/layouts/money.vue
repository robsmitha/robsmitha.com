<!-- The money pages (docs/payday-plan.md): one drawer on the side, which becomes tabs across the top on a phone.
     Pages opt in with `meta: layout: money`. -->
<template>
  <DefaultBar />

  <v-navigation-drawer v-if="!mobile" permanent location="left" color="inverse" width="216" class="money-drawer">
    <nav aria-label="Money">
      <v-list nav class="px-2 pt-4">
        <v-list-item v-for="item in main" :key="item.to" :to="item.to" :prepend-icon="item.icon" :title="item.title" color="inverse-accent">
          <template v-if="item.to === '/transactions' && transactions.needsLook" #append>
            <span class="count" :aria-label="`${transactions.needsLook} need a look`">{{ transactions.needsLook }}</span>
          </template>
        </v-list-item>
      </v-list>
      <v-divider class="mx-4 my-2 drawer-divider" />
      <v-list nav class="px-2">
        <v-list-item v-for="item in more" :key="item.to" :to="item.to" :prepend-icon="item.icon" :title="item.title" color="inverse-accent" />
        <v-list-item v-if="assistant.available" prepend-icon="mdi-star-four-points-outline" title="Ask the assistant" @click="assistant.toggle(true)" />
      </v-list>
    </nav>
  </v-navigation-drawer>

  <v-main class="money-main">
    <nav v-if="mobile" aria-label="Money" class="money-tabs">
      <v-tabs :model-value="active" color="primary" show-arrows>
        <v-tab v-for="item in [...main, ...more]" :key="item.to" :value="item.to" :to="item.to">
          {{ item.title }}<span v-if="item.to === '/transactions' && transactions.needsLook" class="count ml-2">{{ transactions.needsLook }}</span>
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
import { useAssistantStore } from '@/store/assistant'
import { useTransactionsStore } from '@/store/transactions'

const { mobile } = useDisplay()
const route = useRoute()
const assistant = useAssistantStore()
const transactions = useTransactionsStore()

onMounted(() => transactions.fetchNeedsLook())

const main = [
  { title: 'Payday', icon: 'mdi-calendar-check-outline', to: '/payday' },
  { title: 'Budget', icon: 'mdi-wallet-outline', to: '/budget' },
  { title: 'Transactions', icon: 'mdi-swap-horizontal', to: '/transactions' },
  { title: 'Debt', icon: 'mdi-trending-down', to: '/debt' },
  { title: 'Months', icon: 'mdi-chart-bar', to: '/months' },
]
const more = [
  { title: 'Goals', icon: 'mdi-piggy-bank-outline', to: '/goals' },
  { title: 'Accounts', icon: 'mdi-bank-outline', to: '/accounts' },
  { title: 'Plan settings', icon: 'mdi-tune-variant', to: '/plan' },
]

const active = computed(() => [...main, ...more].find(i => route.path.startsWith(i.to))?.to)
</script>

<style scoped>
.money-drawer {
  border-right: 0 !important;
}

/* The menu scrolls on a short screen. The site's scrollbar has a grey track, which showed as a light strip down the
   navy drawer's edge, so the drawer gets its own: navy, with the handle shown only while the pointer is on the menu. */
.money-drawer :deep(.v-navigation-drawer__content) {
  scrollbar-width: thin;
  scrollbar-color: transparent rgb(var(--v-theme-inverse));
}

.money-drawer:hover :deep(.v-navigation-drawer__content) {
  scrollbar-color: rgba(var(--v-theme-inverse-ink), 0.25) rgb(var(--v-theme-inverse));
}

.money-drawer :deep(.v-navigation-drawer__content)::-webkit-scrollbar {
  width: 6px;
}

.money-drawer :deep(.v-navigation-drawer__content)::-webkit-scrollbar-track {
  background: rgb(var(--v-theme-inverse));
}

.money-drawer :deep(.v-navigation-drawer__content)::-webkit-scrollbar-thumb {
  border-radius: 3px;
  background: transparent;
}

.money-drawer:hover :deep(.v-navigation-drawer__content)::-webkit-scrollbar-thumb {
  background: rgba(var(--v-theme-inverse-ink), 0.25);
}

/* A short page still puts the footer at the bottom of the window, so no page color shows under it beside the
   full-height drawer */
.money-main {
  display: flex;
  flex-direction: column;
}

.drawer-divider {
  border-color: rgba(var(--v-theme-inverse-ink), 0.14) !important;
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

.money-tabs {
  border-bottom: 1px solid rgb(var(--v-theme-border));
  background: rgb(var(--v-theme-surface));
}
</style>
