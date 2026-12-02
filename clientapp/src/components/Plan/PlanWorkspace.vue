<template>
    <div class="d-flex flex-column ga-6">
        <!-- Say it on the page (docs/agent-first-plan.md §2) -->
        <form class="intent d-flex align-end ga-3 pl-4 pr-2 py-2" @submit.prevent="send(text)">
            <span class="spark mb-1" aria-hidden="true"><v-icon size="18">mdi-star-four-points-outline</v-icon></span>
            <label :for="inputId" class="sr-only">{{ placeholder }}</label>
            <textarea
                :id="inputId" ref="input" v-model="text" rows="1" maxlength="2000" class="flex-grow-1 text-body-1"
                :placeholder="store.outOfQuestions ? 'Back after midnight' : placeholder" :disabled="store.outOfQuestions"
                @keydown.enter.exact.prevent="send(text)" @input="grow"
            />
            <v-btn type="submit" color="primary" variant="flat" class="text-none mb-1" :loading="store.sending"
                :disabled="!text.trim() || store.sending || store.outOfQuestions">{{ store.draft?.status === 'proposed' ? 'Update draft' : 'Plan it' }}</v-btn>
        </form>
        <p v-if="store.usage" class="font-mono text-caption text-subtle mt-n4 mb-0">
            {{ store.usage.remainingToday }} of {{ store.usage.dailyLimit }} requests left today<template v-if="store.draft?.status === 'proposed'"> · a request now changes the open draft</template>
        </p>

        <div v-if="!store.messages.length && examples.length" class="d-flex flex-column ga-2">
            <span class="label">Try</span>
            <div class="d-flex flex-wrap ga-2">
                <button v-for="e in examples" :key="e" type="button" class="example text-body-2" :disabled="store.sending || store.outOfQuestions" @click="send(e)">{{ e }}</button>
            </div>
        </div>

        <div class="layout" :class="{ 'layout--draft': !!store.draft }">
            <div v-if="store.messages.length || store.sending" class="d-flex flex-column ga-5 min-width-0" aria-live="polite">
                <div class="d-flex justify-end">
                    <v-btn size="small" variant="text" class="text-none" prepend-icon="mdi-square-edit-outline" :disabled="store.sending || !!store.busy" @click="store.newConversation()">Start over</v-btn>
                </div>
                <template v-for="(m, i) in store.messages" :key="m.id">
                    <div v-if="m.role === 'user'" class="question text-body-2">{{ m.text }}</div>
                    <PlannerReplyView v-else-if="m.role === 'assistant'" :reply="m.reply" :last="i === store.messages.length - 1"
                        :disabled="store.sending || store.outOfQuestions" @ask="send" />
                    <v-alert v-else :type="m.kind === 'limit' ? 'warning' : 'error'" variant="tonal" density="compact" class="text-body-2">{{ m.text }}</v-alert>
                </template>
                <div v-if="store.sending" role="status" class="working pa-4">
                    <div class="d-flex align-center ga-3 text-body-2 text-high-emphasis">
                        <span class="dots" aria-hidden="true"><span /><span /><span /></span>
                        Working it out: reading your accounts and trying the numbers
                    </div>
                    <p class="text-caption text-subtle mt-1 mb-0">A plan can take up to a minute</p>
                </div>
            </div>

            <div v-if="store.draft" class="draft-col min-width-0">
                <DraftPanel :draft="store.draft" :category-ids="categoryIds" />
            </div>
        </div>

        <v-snackbar :model-value="!!store.snack" location="top" :timeout="3500" rounded="lg" role="status" @update:model-value="(v: boolean) => { if (!v) store.snack = null }">
            <span class="d-flex align-center ga-2"><v-icon color="success" size="18">mdi-check-circle</v-icon>{{ store.snack }}</span>
        </v-snackbar>
    </div>
</template>

<script setup lang="ts">
import { nextTick, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { usePlannerStore } from '@/store/planner'
import { useAssistantStore } from '@/store/assistant'

const props = withDefaults(defineProps<{
    /** Tells the planner where it was asked from: "plan", "plan-debt", "plan-budget" */
    page: string
    pageMonth?: string | null
    placeholder?: string
    examples?: string[]
    categoryIds?: Record<string, number>
}>(), { pageMonth: null, placeholder: 'What do you want to plan?', examples: () => [], categoryIds: undefined })

const store = usePlannerStore()
const assistant = useAssistantStore()
const route = useRoute()
const router = useRouter()
const inputId = `plan-input-${props.page}`
const text = ref('')
const input = ref<HTMLTextAreaElement | null>(null)

onMounted(async () => {
    if (!assistant.usage) await assistant.fetchUsage()
    store.usage ??= assistant.usage
    // From the drawer's "Plan something bigger", or a notice: the request filled in, ready to send
    if (typeof route.query.q === 'string' && route.query.q.trim()) {
        text.value = route.query.q
        router.replace({ query: { ...route.query, q: undefined } })
        grow()
        input.value?.focus()
    }
    if (typeof route.query.draft === 'string') await store.openDraft(route.query.draft)
})

async function send (request: string) {
    const value = request.trim()
    if (!value || store.sending || store.outOfQuestions) return
    text.value = ''
    grow()
    await store.ask(value, props.page, props.pageMonth)
}

function grow () {
    nextTick(() => {
        const el = input.value
        if (!el) return
        el.style.height = 'auto'
        el.style.height = `${Math.min(el.scrollHeight, 220)}px`
    })
}

defineExpose({ send })
</script>

<style scoped>
.intent {
    border-radius: 14px;
    border: 1.5px solid rgba(var(--v-theme-primary), 0.55);
    background: rgba(var(--v-theme-primary), 0.05);
}

.intent:focus-within {
    border-color: rgb(var(--v-theme-primary));
}

.intent textarea {
    resize: none;
    border: 0;
    outline: none;
    background: transparent;
    color: rgb(var(--v-theme-on-surface));
    padding: 10px 0;
    line-height: 1.45;
    max-height: 220px;
}

.intent textarea::placeholder {
    color: rgb(var(--v-theme-subtle));
}

.spark {
    display: grid;
    place-items: center;
    width: 30px;
    height: 30px;
    flex: none;
    border-radius: 9px;
    color: rgb(var(--v-theme-on-primary));
    background: rgb(var(--v-theme-primary));
}

.label {
    font-family: var(--font-mono, monospace);
    font-size: 11px;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: rgb(var(--v-theme-subtle));
}

.example {
    text-align: left;
    padding: 8px 14px;
    border-radius: 999px;
    border: 1px solid rgb(var(--v-theme-border));
    background: rgb(var(--v-theme-surface-raised));
    color: rgb(var(--v-theme-on-surface));
    cursor: pointer;
}

.example:hover:not(:disabled),
.example:focus-visible {
    border-color: rgb(var(--v-theme-primary));
    outline: none;
}

.example:disabled {
    opacity: 0.5;
    cursor: default;
}

.layout {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 24px;
    align-items: start;
}

@media (min-width: 1280px) {
    .layout--draft {
        grid-template-columns: minmax(0, 5fr) minmax(0, 6fr);
    }

    .draft-col {
        position: sticky;
        top: 80px;
    }
}

.min-width-0 {
    min-width: 0;
}

.question {
    align-self: flex-end;
    max-width: 85%;
    padding: 10px 14px;
    border-radius: 14px 14px 4px 14px;
    line-height: 1.45;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
    color: rgb(var(--v-theme-on-surface-variant));
    background: rgb(var(--v-theme-surface-variant));
}

.working {
    border-radius: 12px;
    background: rgb(var(--v-theme-surface-raised));
}

.dots {
    display: inline-flex;
    gap: 4px;
}

.dots span {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: rgb(var(--v-theme-primary));
    animation: pulse 1.2s ease-in-out infinite;
}

.dots span:nth-child(2) {
    animation-delay: 0.2s;
}

.dots span:nth-child(3) {
    animation-delay: 0.4s;
}

@keyframes pulse {
    0%, 100% { opacity: 0.25; }
    50% { opacity: 1; }
}

@media (prefers-reduced-motion: reduce) {
    .dots span {
        animation: none;
        opacity: 0.7;
    }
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
