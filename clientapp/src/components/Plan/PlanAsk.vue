<!-- A change in plain words, inside one step of Build a plan (docs/paycheck-plan.md D4): "make Dec 17 $2,000".
     It goes to the planner, which works out a draft; the page lays the draft over the plan being edited. Nothing is
     saved until Plan complete. The answer is text: **bold** is the only formatting, never HTML. -->
<template>
    <div class="ask d-flex flex-column ga-2">
        <form class="box d-flex align-end ga-2 pa-2" @submit.prevent="send(text)">
            <v-icon size="18" class="ml-2 mb-2 text-subtle" aria-hidden="true">mdi-star-four-points-outline</v-icon>
            <textarea
                ref="input"
                v-model="text"
                rows="1"
                maxlength="1000"
                class="field text-body-2 flex-grow-1"
                :placeholder="placeholder"
                :aria-label="placeholder"
                :disabled="sending"
                @keydown.enter.exact.prevent="send(text)"
            />
            <v-btn type="submit" color="primary" variant="flat" size="small" class="text-none" :loading="sending" :disabled="!text.trim()">Change it</v-btn>
        </form>

        <div v-if="!reply && !error && examples.length" class="d-flex flex-wrap ga-2">
            <v-chip v-for="e in examples" :key="e" size="small" variant="outlined" class="text-none" :disabled="sending" @click="send(e)">{{ e }}</v-chip>
        </div>

        <v-alert v-if="error" type="warning" variant="tonal" density="compact">{{ error }}</v-alert>

        <div v-if="reply" class="reply pa-4 d-flex flex-column ga-3" aria-live="polite">
            <p class="text-body-2 text-high-emphasis mb-0">
                <template v-for="(part, i) in parts" :key="i"><strong v-if="part.bold">{{ part.text }}</strong><template v-else>{{ part.text }}</template></template>
            </p>
            <p v-if="outcome" class="text-body-2 text-success mb-0 d-flex align-center ga-1"><v-icon size="16">mdi-check</v-icon>{{ outcome }}</p>
            <div v-for="q in reply.questions" :key="q.question" class="d-flex flex-column ga-2">
                <span class="text-body-2 font-weight-medium">{{ q.question }}</span>
                <div class="d-flex flex-wrap ga-2">
                    <v-chip v-for="o in q.options" :key="o" size="small" color="primary" variant="outlined" class="text-none" :disabled="sending" @click="send(o)">{{ o }}</v-chip>
                </div>
            </div>
            <!-- Changes that can't wait for Plan complete (a new debt, a card's job): applied on their own -->
            <div v-if="separate.length" class="d-flex flex-column ga-2">
                <span class="text-body-2">These are saved on their own, straight away, when you apply them:</span>
                <ul class="text-body-2 pl-5 mb-0"><li v-for="s in separate" :key="s">{{ s }}</li></ul>
                <div class="d-flex ga-2">
                    <v-btn size="small" color="primary" variant="tonal" class="text-none" :loading="applying" @click="applySeparately">Apply them now</v-btn>
                    <v-btn size="small" variant="text" class="text-none" :disabled="applying" @click="discard">Leave them</v-btn>
                </div>
            </div>
        </div>
    </div>
</template>

<script lang="ts" setup>
import { computed, nextTick, ref } from 'vue'
import plannerService, { type AssistantDraft, type PlannerReply } from '@/services/planner.service'
import type { AssistantTurn } from '@/services/assistant.service'
import { canMerge, MERGEABLE } from '@/composables/planMerge'

const props = defineProps<{
    /** Tells the planner which step this is: "plan-debt" (step 1) or "plan-budget" (step 2), names it already knows */
    page: string
    placeholder: string
    examples: string[]
    /** Lays the draft over the plan being edited; returns what changed, in a few words */
    merge: (draft: AssistantDraft) => string
}>()
const emit = defineEmits<{ (e: 'applied'): void }>()

const text = ref('')
const input = ref<HTMLTextAreaElement | null>(null)
const sending = ref(false)
const applying = ref(false)
const reply = ref<PlannerReply | null>(null)
const error = ref<string | null>(null)
const outcome = ref<string | null>(null)
const separate = ref<string[]>([])
const pending = ref<AssistantDraft | null>(null)
const merged = ref<string[]>([])
const history = ref<AssistantTurn[]>([])
// A question the planner asked is answered in the same draft
const openDraftId = ref<string | null>(null)

const parts = computed(() => (reply.value?.answer ?? '').split(/\*\*(.+?)\*\*/g).map((t, i) => ({ text: t, bold: i % 2 === 1 })).filter(p => p.text))

async function send (value: string) {
    const request = value.trim()
    if (!request || sending.value) return
    sending.value = true
    error.value = null
    outcome.value = null
    separate.value = []
    const response = await plannerService.ask({ request, history: history.value.slice(-6), page: props.page, pageMonth: null, draftId: openDraftId.value, conversationId: null })
    sending.value = false
    if (!response.success || typeof response.data?.answer !== 'string') {
        error.value = response.statusCode === 429
            ? (response.errorMessage || 'You’ve reached the limit for now.')
            : response.statusCode === 404 ? 'The assistant is switched off right now. Change the numbers by hand instead.' : 'That couldn’t be worked out. Try again, or change the numbers by hand.'
        return
    }
    text.value = ''
    nextTick(() => { if (input.value) input.value.style.height = 'auto' })
    const r = response.data as PlannerReply
    reply.value = r
    history.value.push({ role: 'user', text: request }, { role: 'assistant', text: r.answer })
    openDraftId.value = r.status === 'needs_clarification' && r.draft ? r.draft.id : null
    if (r.status !== 'drafted' || !r.draft) return

    const draft = r.draft
    // A draft that adds a debt is applied whole: the plan being edited only holds debts that exist
    const addsDebt = (draft.simulation?.debts ?? []).some(d => d.debtId <= 0)
    if (!addsDebt) outcome.value = props.merge(draft) || null
    if (canMerge(draft)) {
        // Everything is in the plan being edited now; the draft itself isn't needed
        await plannerService.cancelDraft(draft.id)
        return
    }
    pending.value = draft
    merged.value = addsDebt ? [] : draft.actions.filter(a => MERGEABLE.has(a.kind)).map(a => a.id)
    separate.value = draft.actions.filter(a => !merged.value.includes(a.id)).map(a => a.title)
}

async function applySeparately () {
    const draft = pending.value
    if (!draft) return
    applying.value = true
    // What was laid over the plan being edited waits for Plan complete
    const response = await plannerService.confirmDraft(draft.id, merged.value)
    applying.value = false
    if (!response.success || response.data?.outcome !== 'done') {
        error.value = response.data?.message ?? 'Those couldn’t be applied. Nothing was changed.'
        return
    }
    separate.value = []
    pending.value = null
    outcome.value = response.data.message
    emit('applied')
}

async function discard () {
    if (pending.value) await plannerService.cancelDraft(pending.value.id)
    pending.value = null
    separate.value = []
}

defineExpose({ send })
</script>

<style scoped>
.box {
    border: 1.5px solid rgba(var(--v-theme-primary), 0.55);
    background: rgba(var(--v-theme-primary), 0.04);
}

.box:focus-within {
    border-color: rgb(var(--v-theme-primary));
}

.field {
    resize: none;
    border: 0;
    outline: none;
    background: transparent;
    color: inherit;
    padding: 6px 4px;
    min-height: 32px;
    max-height: 160px;
}

.reply {
    border-left: 3px solid rgb(var(--v-theme-primary));
    background: rgb(var(--v-theme-surface-raised));
}
</style>
