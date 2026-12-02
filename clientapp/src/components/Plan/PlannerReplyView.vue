<template>
    <div class="d-flex flex-column ga-4">
        <!-- Text only: **bold** is the one formatting allowed, and nothing is rendered as HTML -->
        <p class="text-body-1 answer mb-0">
            <template v-for="(part, i) in parts" :key="i"><strong v-if="part.bold">{{ part.text }}</strong><template v-else>{{ part.text }}</template></template>
        </p>

        <div v-if="reply.understood.length" class="d-flex flex-column ga-2">
            <span class="label">What I understood</span>
            <ul class="understood">
                <li v-for="u in reply.understood" :key="u.label + u.value" class="text-body-2">
                    <span class="text-high-emphasis font-weight-medium">{{ u.label }}</span>
                    <v-icon size="14" class="text-subtle mx-1" aria-hidden="true">mdi-arrow-right</v-icon>
                    <span class="sr-only">means</span>
                    <span class="text-muted">{{ u.value }}</span>
                </li>
            </ul>
        </div>

        <div v-if="reply.highlights.length" class="highlights" :style="{ '--n': reply.highlights.length }">
            <div v-for="h in reply.highlights" :key="h.label" class="highlight px-3 py-2">
                <div class="font-mono text-caption text-subtle text-truncate">{{ h.label }}</div>
                <div class="font-mono text-subtitle-1 font-weight-bold text-high-emphasis text-truncate">{{ h.value }}</div>
            </div>
        </div>

        <div v-for="q in reply.questions" :key="q.question" class="question pa-4">
            <p class="text-body-2 text-high-emphasis mb-3">{{ q.question }}</p>
            <div class="d-flex flex-wrap ga-2">
                <v-btn v-for="o in q.options" :key="o" size="small" variant="outlined" rounded="pill" class="text-none" :disabled="!last || disabled"
                    @click="$emit('ask', `${q.question} ${o}`)">{{ o }}</v-btn>
            </div>
        </div>

        <!-- Options side by side: every number comes from the simulator -->
        <div v-if="reply.options.length" class="scroll">
            <table class="compare text-body-2">
                <thead class="font-mono text-caption text-subtle">
                    <tr>
                        <th scope="col"></th>
                        <th v-for="o in reply.options" :key="o.label" scope="col" class="text-right">{{ o.label }}</th>
                    </tr>
                </thead>
                <tbody>
                    <tr>
                        <th scope="row">Debt-free</th>
                        <td v-for="o in reply.options" :key="o.label" class="text-right font-mono text-high-emphasis">{{ o.debtFreeMonth ? monthLabel(o.debtFreeMonth) : 'Never' }}</td>
                    </tr>
                    <tr>
                        <th scope="row">Interest</th>
                        <td v-for="o in reply.options" :key="o.label" class="text-right font-mono text-high-emphasis" :class="{ best: o.totalInterest === leastInterest }">{{ money(o.totalInterest) }}</td>
                    </tr>
                    <tr>
                        <th scope="row">Most in a month</th>
                        <td v-for="o in reply.options" :key="o.label" class="text-right font-mono text-high-emphasis">{{ money(o.highestMonth) }}</td>
                    </tr>
                    <tr>
                        <th scope="row">Missed deadlines</th>
                        <td v-for="o in reply.options" :key="o.label" class="text-right">
                            <span v-if="!o.missed.length" class="text-success font-mono">None</span>
                            <span v-for="m in o.missed" v-else :key="m.name" class="d-block text-error font-mono text-caption">{{ m.name }}: {{ money(m.stillOwed) }} left</span>
                        </td>
                    </tr>
                    <tr>
                        <th scope="row"></th>
                        <td v-for="o in reply.options" :key="o.label" class="text-right">
                            <v-btn size="small" variant="tonal" color="primary" class="text-none" :disabled="!last || disabled" @click="$emit('ask', `Draft “${o.label}”.`)">Draft this one</v-btn>
                        </td>
                    </tr>
                </tbody>
            </table>
        </div>

        <AssistantChart v-if="reply.chart" :chart="reply.chart" />

        <div v-if="reply.view" class="view pa-4">
            <div class="d-flex flex-wrap align-center justify-space-between ga-2 mb-3">
                <h3 class="text-subtitle-1 font-weight-bold text-high-emphasis mb-0">{{ reply.view.title }}</h3>
                <v-btn size="small" variant="outlined" class="text-none" prepend-icon="mdi-content-save-outline" :loading="saving" :disabled="!!savedId" @click="saveView">
                    {{ savedId ? 'Saved' : 'Save view' }}
                </v-btn>
            </div>
            <ViewBlocks :view="reply.view" />
            <router-link v-if="savedId" :to="`/views/${savedId}`" class="text-body-2 text-primary d-inline-block mt-3">Open it in Views</router-link>
        </div>

        <details v-if="reply.steps.length" class="text-caption text-subtle how">
            <summary>How I worked this out</summary>
            <ul class="mt-1 mb-0">
                <li v-for="s in reply.steps" :key="s">{{ s }}</li>
            </ul>
        </details>

        <div v-if="reply.links.length" class="d-flex flex-wrap ga-4">
            <router-link v-for="l in reply.links" :key="l.to" :to="l.to" class="link text-body-2 font-weight-bold d-inline-flex align-center ga-1">
                {{ l.label }}<v-icon size="14">mdi-arrow-right</v-icon>
            </router-link>
        </div>

        <div v-if="last && reply.followUps.length" class="d-flex flex-wrap ga-2">
            <v-btn v-for="f in reply.followUps" :key="f" size="small" variant="outlined" rounded="pill" class="text-none"
                :disabled="disabled" @click="$emit('ask', f)">{{ f }}</v-btn>
        </div>
    </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import plannerService, { type PlannerReply } from '@/services/planner.service'
import { usePlannerStore } from '@/store/planner'
import { money, monthLabel } from '@/composables/budgetFormat'

const props = defineProps<{ reply: PlannerReply, last: boolean, disabled: boolean }>()
defineEmits<{ ask: [request: string] }>()
const store = usePlannerStore()

const parts = computed(() => props.reply.answer.split(/\*\*(.+?)\*\*/g).map((text, i) => ({ text, bold: i % 2 === 1 })).filter(p => p.text))
const leastInterest = computed(() => props.reply.options.length > 1 ? Math.min(...props.reply.options.map(o => o.totalInterest)) : null)

const saving = ref(false)
const savedId = ref<string | null>(null)

async function saveView () {
    if (!props.reply.view) return
    saving.value = true
    const response = await plannerService.saveView(null, props.reply.view.spec, false)
    saving.value = false
    if (response.success && response.data?.id) {
        savedId.value = response.data.id
        store.snack = 'View saved.'
        store.fetchViews()
    } else {
        store.snack = response.errorMessage?.replace(/^[A-Za-z_.]+: /, '') || 'The view couldn’t be saved.'
    }
}
</script>

<style scoped>
.answer {
    line-height: 1.55;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
}

.label {
    font-family: var(--font-mono, monospace);
    font-size: 11px;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: rgb(var(--v-theme-subtle));
}

.understood {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
}

.understood li {
    padding: 6px 10px;
    border-radius: 8px;
    border: 1px solid rgb(var(--v-theme-border));
    background: rgb(var(--v-theme-surface-raised));
}

.highlights {
    display: grid;
    grid-template-columns: repeat(var(--n), minmax(0, 1fr));
    gap: 8px;
}

@media (max-width: 600px) {
    .highlights {
        grid-template-columns: minmax(0, 1fr);
    }
}

.highlight {
    border-radius: 10px;
    background: rgb(var(--v-theme-surface-raised));
}

.question {
    border-radius: 12px;
    border: 1px solid rgba(var(--v-theme-info), 0.4);
    background: rgba(var(--v-theme-info), 0.06);
}

.scroll {
    overflow-x: auto;
}

.compare {
    width: 100%;
    min-width: 420px;
    border-collapse: collapse;
}

.compare th,
.compare td {
    padding: 8px 10px;
    border-top: 1px solid rgb(var(--v-theme-border));
    text-align: left;
    font-weight: 400;
}

.compare thead th {
    border-top: 0;
    text-transform: uppercase;
    letter-spacing: 0.04em;
}

.compare .text-right {
    text-align: right;
}

.compare .best {
    color: rgb(var(--v-theme-success)) !important;
    font-weight: 700;
}

.view {
    border-radius: 12px;
    border: 1px solid rgb(var(--v-theme-border));
}

.how summary {
    cursor: pointer;
}

.link {
    color: rgb(var(--v-theme-primary));
    text-decoration: none;
}

.link:hover {
    text-decoration: underline;
}

.sr-only {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip: rect(0 0 0 0);
    white-space: nowrap;
}
</style>
