<!-- Markets › Watch list (docs/investments-plan.md): up to 20 stocks and funds followed without owning them, priced
     live. Declared in router/index.ts at /markets/watch, not under pages/, so pages/markets.vue doesn't become a
     parent route. -->
<template>
    <MoneyPage title="Watch list" :sub="sub" :error="store.error" :loading="!d && (store.loading || !store.error)">
        <template v-if="d">
            <v-alert v-if="d.providerDown" type="warning" variant="tonal" density="compact">
                Live prices can’t be reached right now, so some prices are older. Their times are shown beside them.
            </v-alert>
            <WatchList :rows="d.watch" />
        </template>
    </MoneyPage>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted } from 'vue'
import { useInvestmentsStore } from '@/store/investments'

const store = useInvestmentsStore()
const d = computed(() => store.data)

const sub = computed(() => d.value
    ? `${d.value.watch.length} of 20. Stocks and funds you follow without owning them; what you hold is on Investments.`
    : null)

let session = 0
onMounted(() => (session = store.start({ prices: true })))
onBeforeUnmount(() => store.stop(session))
</script>
