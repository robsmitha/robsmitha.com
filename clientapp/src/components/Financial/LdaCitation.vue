<!-- The citation LDA.gov's API terms ask for wherever its data shows (https://lda.gov/api/tos/, "Citing Data"): the
     date the data were retrieved, and the Senate Office of Public Records' statement, word for word. Don't reword it. -->
<template>
    <p class="dim">
        Lobbying reports from <a href="https://lda.gov" target="_blank" rel="noopener noreferrer">LDA.gov</a>,
        {{ retrievedAt ? `retrieved ${retrieved}` : 'not retrieved yet' }}.
        Senate Office of Public Records cannot vouch for the data or analyses derived from these data after the data have been retrieved from LDA.gov.
    </p>
</template>

<script setup lang="ts">
import { computed } from 'vue'

const props = defineProps<{ retrievedAt: string | null }>()

const retrieved = computed(() => props.retrievedAt
  ? new Date(props.retrievedAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
  : '')
</script>
