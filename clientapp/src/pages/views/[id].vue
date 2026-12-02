<template>
    <v-breadcrumbs :items="breadcrumbs" class="px-4 pt-4 font-mono text-caption"></v-breadcrumbs>

    <PageHero eyebrow="> finance / views" tone="teal" art="arcs" compact>
        <h1 class="hero-title font-weight-bold mb-2">{{ view?.title ?? 'View' }}</h1>
        <p class="text-body-2 hero-label mb-0">Today’s numbers, worked out each time you open it. Only the layout is saved.</p>
        <div v-if="view" class="d-flex flex-wrap ga-2 mt-5">
            <v-btn color="hero-ink" variant="outlined" rounded="pill" size="small" class="text-none" :prepend-icon="view.pinned ? 'mdi-pin-off-outline' : 'mdi-pin-outline'" :loading="busy" @click="togglePin">
                {{ view.pinned ? 'Unpin' : 'Pin' }}
            </v-btn>
            <v-btn color="hero-ink" variant="outlined" rounded="pill" size="small" class="text-none" prepend-icon="mdi-refresh" :loading="loading" @click="load">Refresh</v-btn>
        </div>
    </PageHero>

    <v-container class="body py-6">
        <v-alert v-if="error" type="warning" variant="tonal" density="compact" class="mb-4">{{ error }}</v-alert>
        <v-skeleton-loader v-if="!view && loading" type="card, card" />
        <ViewBlocks v-else-if="view" :view="view" />
    </v-container>
</template>

<script lang="ts" setup>
import { onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import plannerService, { type ViewModel } from '@/services/planner.service'
import { usePlannerStore } from '@/store/planner'

const route = useRoute()
const planner = usePlannerStore()
const view = ref<ViewModel | null>(null)
const loading = ref(false)
const busy = ref(false)
const error = ref<string | null>(null)

const breadcrumbs = [
    { title: 'HOME', disabled: false, to: '/' },
    { title: 'VIEWS', disabled: false, to: '/views' },
    { title: 'VIEW', disabled: true },
]

const id = () => String((route.params as Record<string, string | string[]>).id ?? '')

async function load () {
    loading.value = true
    const response = await plannerService.getView(id())
    loading.value = false
    if (!response.success || !Array.isArray(response.data?.blocks)) {
        error.value = response.statusCode === 404 ? 'That view wasn’t found.' : 'The view couldn’t be loaded. Try again in a moment.'
        return
    }
    error.value = null
    view.value = response.data
}
onMounted(load)
watch(() => route.fullPath, () => { if (route.path.startsWith('/views/')) load() })

async function togglePin () {
    if (!view.value?.id) return
    busy.value = true
    const response = await plannerService.saveView(view.value.id, view.value.spec, !view.value.pinned)
    busy.value = false
    if (response.success) {
        view.value = { ...view.value, pinned: !view.value.pinned }
        planner.fetchViews()
    }
}
</script>

<style scoped>
.body {
    max-width: 1280px;
}

.hero-title {
    font-size: clamp(1.6rem, 1.5vw + 1rem, 2.2rem);
    line-height: 1.1;
}

.hero-label {
    opacity: 0.72;
}
</style>
