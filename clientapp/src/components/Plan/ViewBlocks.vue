<template>
    <!-- A view's blocks (docs/agent-first-plan.md §8). Every number was filled in by the server. -->
    <div class="blocks">
        <section v-for="(b, i) in view.blocks" :key="i" class="block pa-4" :class="{ 'block--wide': wide(b) }">
            <header class="mb-2">
                <h4 class="text-subtitle-2 font-weight-bold text-high-emphasis mb-0">{{ b.title }}</h4>
                <p v-if="b.subtitle" class="text-caption text-subtle mb-0">{{ b.subtitle }}</p>
            </header>

            <v-alert v-if="b.error" type="warning" variant="tonal" density="compact" class="text-body-2">{{ b.error }}</v-alert>
            <template v-else>
                <dl v-if="b.numbers.length" class="numbers mb-2">
                    <div v-for="n in b.numbers" :key="n.label">
                        <dt class="font-mono text-caption text-subtle">{{ n.label }}</dt>
                        <dd class="font-mono text-h6 font-weight-bold text-high-emphasis" :class="{ 'text-error': n.label === 'Came off the debt' && n.value < 0 }">
                            {{ n.format === 'money' ? money(n.value) : n.value }}
                        </dd>
                    </div>
                </dl>
                <AssistantChart v-if="b.chart && b.chart.values.length > 1" :chart="b.chart" />
                <div v-if="b.rows && b.rows.length" class="scroll">
                    <table class="rows text-body-2">
                        <thead v-if="b.columns" class="font-mono text-caption text-subtle">
                            <tr><th v-for="(c, j) in b.columns" :key="j" scope="col" :class="{ 'text-right': j > 0 && numeric(b, j) }">{{ c }}</th></tr>
                        </thead>
                        <tbody>
                            <tr v-for="(r, k) in b.rows" :key="k">
                                <td v-for="(cell, j) in r" :key="j" :class="{ 'text-right font-mono': j > 0 && numeric(b, j), 'text-high-emphasis': j === 0 }">{{ cell }}</td>
                            </tr>
                        </tbody>
                    </table>
                </div>
                <p v-else-if="b.rows" class="text-body-2 text-subtle mb-0">Nothing here yet.</p>
                <router-link v-if="b.link" :to="b.link.to" class="text-body-2 text-primary d-inline-block mt-2">{{ b.link.label }}</router-link>
            </template>
        </section>
    </div>
</template>

<script setup lang="ts">
import type { ViewBlock, ViewModel } from '@/services/planner.service'
import { money } from '@/composables/budgetFormat'

defineProps<{ view: ViewModel }>()

const wide = (b: ViewBlock) => b.type === 'transactions' || b.type === 'cards' || (b.rows?.length ?? 0) > 0
/** Money and share columns line up on the right */
const numeric = (b: ViewBlock, j: number) => (b.rows ?? []).every(r => /^[−-]?\$|%$|^\d/.test(r[j] ?? '') || r[j] === '')
</script>

<style scoped>
.blocks {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
    gap: 12px;
}

.block {
    min-width: 0;
    border-radius: 12px;
    border: 1px solid rgb(var(--v-theme-border));
    background: rgb(var(--v-theme-surface));
}

.block--wide {
    grid-column: 1 / -1;
}

.numbers {
    display: flex;
    flex-wrap: wrap;
    gap: 8px 28px;
    margin: 0;
}

.numbers dd {
    margin: 0;
}

.scroll {
    overflow-x: auto;
}

.rows {
    width: 100%;
    border-collapse: collapse;
}

.rows th {
    font-weight: 500;
    text-align: left;
    padding: 6px 10px 6px 0;
    text-transform: uppercase;
    letter-spacing: 0.04em;
}

.rows td {
    padding: 8px 10px 8px 0;
    border-top: 1px solid rgb(var(--v-theme-border));
}

.rows .text-right {
    text-align: right;
}
</style>
