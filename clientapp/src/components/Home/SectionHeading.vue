<template>
    <!-- A section title. The index is still accepted so existing pages don't need changing, but it isn't shown. -->
    <div class="section-heading mb-8">
        <h2 class="section-title font-display">{{ title }}</h2>
    </div>
</template>

<script setup lang="ts">
defineProps({
    index: { type: String, required: true },
    title: { type: String, required: true }
})
</script>

<style scoped>
.section-heading {
    display: flex;
    align-items: baseline;
}

.section-title {
    margin: 0;
    font-size: clamp(1.75rem, 1.5vw + 1.25rem, 2.25rem);
    line-height: 1.1;
    font-weight: 800;
    color: rgb(var(--v-theme-on-background));
}
</style>
