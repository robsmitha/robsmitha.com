<!-- The money pages (docs/paycheck-plan.md §5): Budget, Transactions and Payoff plan one click apart in a drawer
     on the side, which becomes tabs across the top on a phone. Pages opt in with `meta: layout: money`. -->
<template>
  <DefaultBar />

  <v-navigation-drawer v-if="!mobile" permanent location="left" color="surface" width="232" class="money-drawer">
    <nav aria-label="Money">
      <p class="label font-mono text-caption text-uppercase px-4 pt-5 pb-1 mb-0">Money</p>
      <v-list density="comfortable" nav class="px-2">
        <v-list-item
          v-for="item in main"
          :key="item.to"
          :to="item.to"
          :prepend-icon="item.icon"
          :title="item.title"
          :subtitle="item.subtitle"
          color="primary"
        />
      </v-list>
      <v-divider class="mx-4 my-2" />
      <v-list density="compact" nav class="px-2">
        <v-list-item v-for="item in more" :key="item.to" :to="item.to" :prepend-icon="item.icon" :title="item.title" color="primary" />
      </v-list>
    </nav>
    <template #append>
      <div class="pa-3">
        <v-btn block variant="outlined" color="primary" class="text-none" prepend-icon="mdi-map-marker-path" to="/plan">Build a new plan</v-btn>
      </div>
    </template>
  </v-navigation-drawer>

  <v-main>
    <nav v-if="mobile" aria-label="Money" class="money-tabs">
      <v-tabs :model-value="active" density="compact" color="primary" show-arrows>
        <v-tab v-for="item in [...main, ...more]" :key="item.to" :value="item.to" :to="item.to" class="text-none">{{ item.title }}</v-tab>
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

const main = [
  { title: 'Budget', subtitle: 'This month, by category', icon: 'mdi-wallet-outline', to: '/budget' },
  { title: 'Transactions', subtitle: 'Categories and rules', icon: 'mdi-swap-horizontal', to: '/transactions' },
  { title: 'Payoff plan', subtitle: 'Paycheck by paycheck', icon: 'mdi-flag-checkered', to: '/payoff' },
]
const more = [
  { title: 'Dashboard', icon: 'mdi-view-dashboard-outline', to: '/dashboard' },
  { title: 'Goals', icon: 'mdi-piggy-bank-outline', to: '/goals' },
  { title: 'Accounts', icon: 'mdi-bank-outline', to: '/accounts' },
]

const active = computed(() => [...main, ...more].find(i => route.path.startsWith(i.to))?.to)
</script>

<style scoped>
.money-drawer {
  border-right: 1px solid rgb(var(--v-theme-border)) !important;
}

.label {
  color: rgb(var(--v-theme-subtle));
  letter-spacing: 0.08em;
}

.money-tabs {
  border-bottom: 1px solid rgb(var(--v-theme-border));
  background: rgb(var(--v-theme-surface));
}
</style>
