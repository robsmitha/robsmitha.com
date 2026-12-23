<template>
    <div v-if="rateLimited" class="rate-limit pa-4 mb-4" role="alert">
        <span class="d-block font-weight-bold mb-1">Too many requests. Please try again shortly.</span>
        <template v-if="!auth.signedIn">
            <span class="text-body-2 text-muted">
                Sign in with
                <a href="/auth/sign-in">Microsoft</a> and authorize robsmitha.com to access a higher rate limit.
            </span>
        </template>
        <template v-else-if="!auth.hasValidAccessToken">
            <span class="text-body-2 text-muted">Authorize robsmitha.com on GitHub to access a higher rate limit.</span>
            <v-btn size="small" color="primary" variant="flat" class="ml-2" prepend-icon="mdi-github" @click="emit('authorize', search)">
                Authorize
            </v-btn>
        </template>
    </div>

    <!-- Swiss search bar: one heavy outline holding the icon, the query and the accent Search button. -->
    <form
        v-if="!props.rateLimited"
        v-bind="$attrs"
        class="search-bar"
        :class="{ 'search-bar--compact': compact }"
        role="search"
        @submit.prevent="emit('search', search)"
    >
        <v-text-field
            ref="input"
            v-model="search"
            variant="plain"
            hide-details
            clearable
            persistent-clear
            prepend-inner-icon="mdi-magnify"
            class="search-input font-mono"
            :aria-label="label"
            :placeholder="label"
            :readonly="loading"
            autocomplete="off"
            spellcheck="false"
        />
        <v-btn
            type="submit"
            color="primary"
            variant="flat"
            :size="compact ? 'default' : 'x-large'"
            class="search-button"
            :loading="loading"
        >
            Search
        </v-btn>
    </form>

    <p v-if="showDetails && !props.rateLimited" class="search-help text-body-2 text-subtle mt-3 mb-0">
        Supports GitHub's
        <a target="_blank" href="https://docs.github.com/rest/search/search#constructing-a-search-query">query syntax</a>
        and
        <a target="_blank" href="https://docs.github.com/search-github/searching-on-github/searching-code">code qualifiers</a>
        like <code>language:</code> and <code>extension:</code>.
    </p>
</template>

<script setup lang="ts">
import { watch, computed, ref } from 'vue'
import { useAuthStore } from "@/store/auth"

defineOptions({ inheritAttrs: false })

// Typed so flags like `compact` written without a value count as true
const props = defineProps<{
    rateLimited?: boolean
    loading?: boolean
    term?: string
    // Kept for older callers; the Swiss bar looks the same everywhere.
    dark?: boolean
    label?: string
    showDetails?: boolean
    compact?: boolean
}>()
const emit = defineEmits(['input', 'search', 'authorize', 'clear'])

const auth = useAuthStore()

const input = ref<{ focus: () => void } | null>(null)

const search = computed({
  get() {
    return props.term ?? ''
  },
  // Clearing a Vuetify field gives null
  set(newValue: string | null) {
    emit('input', newValue ?? '')
  }
})

watch(search, newSearch => {
    if(!newSearch || newSearch.length === 0){
        emit('clear')
    }
})

// Lets the page put the cursor back in the box, e.g. after adding a qualifier to the query.
defineExpose({ focus: () => input.value?.focus() })
</script>

<style scoped>
.search-bar {
    display: flex;
    align-items: stretch;
    border: 2px solid rgb(var(--v-theme-rule));
    background: rgb(var(--v-theme-surface));
}

.search-bar:focus-within {
    outline: 2px solid rgb(var(--v-theme-primary));
    outline-offset: 2px;
}

.search-input {
    --bar: 64px;
    flex: 1 1 auto;
    min-width: 0;
    padding: 0 1rem 0 1.25rem;
}

/* One line, centered in the bar, with no space kept for a floating label */
.search-input :deep(.v-field) {
    align-items: center;
    font-size: 1.0625rem;
}

.search-input :deep(.v-field__input) {
    min-height: var(--bar);
    padding: 0 0 0 0.75rem;
}

.search-input :deep(:is(.v-field__prepend-inner, .v-field__clearable)) {
    align-items: center;
    height: var(--bar);
    padding-top: 0;
}

.search-button {
    height: auto !important;
    min-height: 100%;
    padding: 0 2rem !important;
    font-weight: 600;
    letter-spacing: 0;
}

.search-bar--compact {
    border-width: 1px;
}

.search-bar--compact .search-input {
    --bar: 44px;
    padding: 0 0.5rem 0 0.875rem;
}

.search-bar--compact .search-input :deep(.v-field) {
    font-size: 0.9375rem;
}

.search-bar--compact .search-button {
    padding: 0 1.25rem !important;
}

.search-help a {
    color: inherit;
    text-decoration: underline;
}

.search-help code {
    font-family: var(--font-mono);
    padding: 0 4px;
    background: rgb(var(--v-theme-surface-raised));
}

.rate-limit {
    border: 1px solid rgb(var(--v-theme-rule));
    border-left: 4px solid rgb(var(--v-theme-error));
    background: rgb(var(--v-theme-surface));
}

.rate-limit a {
    color: inherit;
    text-decoration: underline;
}

@media (max-width: 600px) {
    .search-bar:not(.search-bar--compact) .search-input {
        --bar: 52px;
    }

    .search-button {
        padding: 0 1.25rem !important;
    }
}
</style>
