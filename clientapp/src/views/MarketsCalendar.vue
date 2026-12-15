<!-- Markets › Economy & calendar (docs/investments-data-plan.md, Phase 6): the economy's figures from FRED, and one
     list of what's coming up, the economy's reports with the earnings reports of what is held and watched.
     Declared in router/index.ts at /markets/calendar, not under pages/, so pages/markets.vue doesn't become a parent
     route. -->
<template>
    <MoneyPage title="Economy & calendar" sub="The figures that move markets, and the dates to know about.">
        <section class="panel" aria-labelledby="economy">
            <div class="panel-head">
                <h2 id="economy">The economy</h2>
                <span class="dim">From FRED</span>
            </div>
            <EconomyPanel :economy="store.economy" :error="store.economyError" />
        </section>

        <section class="panel" aria-labelledby="coming">
            <div class="panel-head">
                <h2 id="coming">Coming up</h2>
                <span class="dim">Next 90 days</span>
            </div>
            <CalendarList :earnings="store.earnings" :economy="store.economy" :earnings-error="store.earningsError"
                :economy-error="store.economyError" />
        </section>
    </MoneyPage>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted } from 'vue'
import { useInvestmentsStore } from '@/store/investments'

const store = useInvestmentsStore()

let session = 0
onMounted(() => (session = store.start({ earnings: true, economy: true })))
onBeforeUnmount(() => store.stop(session))
</script>
