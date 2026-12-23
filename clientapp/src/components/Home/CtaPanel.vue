<template>
    <!-- A navy block (the inverse theme color) with a big headline. Buttons go in the default slot; inverse-ink
         flat and outlined buttons read well on it. -->
    <section class="cta-panel">
        <p v-if="eyebrow" class="cta-eyebrow mb-3">{{ eyebrow }}</p>
        <h2 class="cta-title font-display mb-6">{{ titleParts.text }}<span class="cta-dot">{{ titleParts.end }}</span></h2>
        <div class="cta-row">
            <p class="cta-text">{{ text }}</p>
            <div class="cta-actions">
                <slot />
            </div>
        </div>
    </section>
</template>

<script setup lang="ts">
import { computed } from 'vue'

const props = defineProps({
    title: { type: String, required: true },
    text: { type: String, required: true },
    eyebrow: { type: String, default: '' },
    // Kept so existing pages don't need changing; the Swiss panel has a single look.
    tone: { type: String as () => 'teal' | 'plum', default: 'plum' },
    art: { type: String as () => 'ribbon' | 'arcs' | 'capitol' | 'editor', default: 'arcs' }
})

// The title's closing punctuation is drawn in the accent color, Swiss style.
const titleParts = computed(() => {
    const match = props.title.match(/^(.*?)([.!?])$/s)
    return match ? { text: match[1], end: match[2] } : { text: props.title, end: '' }
})
</script>

<style scoped>
.cta-panel {
    padding: 3.5rem 3rem 3rem;
    border-radius: 24px;
    background: rgb(var(--v-theme-inverse));
    color: rgb(var(--v-theme-inverse-ink));
}

.cta-eyebrow {
    font-size: 0.9375rem;
    font-weight: 700;
    color: rgb(var(--v-theme-inverse-accent));
}

.cta-title {
    margin: 0;
    font-size: clamp(2.25rem, 3vw + 1rem, 3.75rem);
    line-height: 1;
    letter-spacing: -0.035em;
    font-weight: 800;
    text-wrap: balance;
}

.cta-dot {
    color: rgb(var(--v-theme-inverse-accent));
}

.cta-row {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-end;
    justify-content: space-between;
    gap: 2rem;
}

.cta-text {
    margin: 0;
    max-width: 36rem;
    font-size: 1.125rem;
    line-height: 1.6;
    color: rgb(var(--v-theme-inverse-muted));
}

/* The theme gives outlined buttons a soft grey edge, which is too dark on navy */
.cta-actions :deep(.v-btn--variant-outlined) {
    border-color: rgba(var(--v-theme-inverse-ink), 0.4);
}

.cta-actions {
    display: flex;
    flex-wrap: wrap;
    gap: 0.75rem;
}

@media (max-width: 600px) {
    .cta-panel {
        padding: 2.5rem 1.25rem 2rem;
        border-radius: 20px;
    }
}
</style>
