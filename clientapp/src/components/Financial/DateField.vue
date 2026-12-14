<!-- A date: a Vuetify field that opens Vuetify's date picker. The value is "yyyy-mm-dd" like the server's dates, never a
     Date, so it can't shift a day with the time zone. Anything v-text-field takes (label, density) passes through. -->
<template>
    <v-menu v-model="open" :close-on-content-click="false" location="bottom start">
        <template #activator="{ props: menu }">
            <v-text-field
                v-bind="{ ...menu, ...$attrs }" :model-value="shown" readonly variant="outlined" hide-details append-inner-icon="mdi-calendar-blank-outline" class="date-field"
                @keydown.enter.prevent="open = true" @keydown.space.prevent="open = true" @keydown.down.prevent="open = true" @click:clear.stop="emit('update:modelValue', null)"
            />
        </template>
        <v-date-picker :model-value="picked" color="primary" hide-header show-adjacent-months @update:model-value="pick" />
    </v-menu>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { shortDate } from '@/composables/budgetFormat'

defineOptions({ inheritAttrs: false })

const props = defineProps<{ modelValue?: string | null }>()
const emit = defineEmits<{ 'update:modelValue': [value: string | null] }>()

const open = ref(false)
const shown = computed(() => props.modelValue ? `${shortDate(props.modelValue)}, ${props.modelValue.slice(0, 4)}` : '')
const picked = computed(() => {
    if (!props.modelValue) return null
    const [y, m, d] = props.modelValue.split('-').map(Number)
    return new Date(y, m - 1, d)
})

function pick (value: unknown) {
    const d = value as Date
    emit('update:modelValue', `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`)
    open.value = false
}
</script>

<style scoped>
.date-field :deep(input) {
    cursor: pointer;
}
</style>
