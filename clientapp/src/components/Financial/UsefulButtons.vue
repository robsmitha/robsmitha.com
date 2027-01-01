<!-- Useful and Not useful, saved as soon as one is tapped; tapping the one that's on takes the mark off -->
<template>
    <div class="d-flex align-center" role="group" :aria-label="label">
        <v-btn
            v-for="choice in [true, false]" :key="String(choice)" size="small" variant="text" class="text-none"
            :color="value === choice ? 'primary' : undefined"
            :prepend-icon="value === choice ? (choice ? 'mdi-thumb-up' : 'mdi-thumb-down') : (choice ? 'mdi-thumb-up-outline' : 'mdi-thumb-down-outline')"
            :aria-pressed="value === choice" :loading="saving === choice" :disabled="busy && saving !== choice" @click="$emit('mark', choice)"
        >{{ choice ? 'Useful' : 'Not useful' }}</v-btn>
    </div>
</template>

<script setup lang="ts">
defineProps<{
    label: string
    value: boolean | undefined
    /** The choice being saved here, if any */
    saving: boolean | null
    /** Any mark on the page is being saved */
    busy: boolean
}>()
defineEmits<{ mark: [useful: boolean] }>()
</script>
