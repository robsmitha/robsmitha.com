<template>
    <!-- The site's live features as cards: an icon tile, the library behind it, the title and a sentence. -->
    <div class="features">
        <router-link v-for="f in enabledFeatures" :key="f.title" :to="f.to" class="feature" :style="{ '--tone': `var(--v-theme-${f.accent})` }">
            <span class="feature-icon" aria-hidden="true"><v-icon size="22">{{ f.icon }}</v-icon></span>
            <span class="feature-lib text-caption text-subtle">{{ f.subtitle }}</span>
            <span class="feature-title font-display">{{ f.title }} <span class="feature-arrow" aria-hidden="true">&rarr;</span></span>
            <span class="text-muted">{{ f.text }}</span>
        </router-link>
    </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'

const features = [
    {
        title: 'Congress Activity',
        subtitle: 'CapitolSharp.Congress',
        text: 'A live feed of the latest bills, actions, and activity from the US Congress.',
        to: '/congress',
        icon: 'mdi-rss',
        accent: 'primary',
        enabled: true
    },
    {
        title: 'Generate Code',
        subtitle: 'NJsonSchema.CodeGeneration',
        text: 'Paste JSON and get fully structured C# and TypeScript DTOs back.',
        to: '/generate-code',
        icon: 'mdi-rocket-launch-outline',
        accent: 'info',
        enabled: true
    },
    {
        title: 'US Bill Tracker',
        subtitle: 'CapitolSharp.Congress',
        text: 'A pageable dataset of US bills for navigation and research.',
        to: '/bills',
        icon: 'mdi-radar',
        accent: 'amber',
        enabled: false
    },
    {
        title: 'Search Code',
        subtitle: 'GitHub REST API',
        text: 'Search the code in my GitHub repos with keywords and a flexible query syntax.',
        to: '/code',
        icon: 'mdi-magnify',
        accent: 'violet',
        enabled: true
    }
    // TODO: Budget Features
]

const enabledFeatures = computed(() => features.filter(f => f.enabled))
</script>

<style scoped>
.features {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
    gap: 1.25rem;
}

.feature {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
    padding: 1.5rem;
    border-radius: 20px;
    background: rgb(var(--v-theme-surface));
    border: 1px solid rgb(var(--v-theme-border));
    color: rgb(var(--v-theme-on-surface));
    text-decoration: none;
    transition: border-color 0.15s ease, transform 0.15s ease;
}

.v-theme--portfolioLight .feature {
    box-shadow: 0 1px 2px rgba(var(--v-theme-inverse), 0.05);
}

.feature:hover,
.feature:focus-visible {
    border-color: rgb(var(--v-theme-primary));
    transform: translateY(-2px);
    outline: none;
}

.feature-icon {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 44px;
    height: 44px;
    margin-bottom: 0.5rem;
    border-radius: 12px;
    color: rgb(var(--tone));
    background: rgba(var(--tone), 0.12);
}

.feature-lib {
    font-weight: 600;
}

.feature-title {
    font-size: 1.375rem;
    font-weight: 700;
    line-height: 1.2;
}

.feature-arrow {
    display: inline-block;
    color: rgb(var(--v-theme-primary));
    transition: transform 0.15s ease;
}

.feature:hover .feature-arrow {
    transform: translateX(4px);
}

@media (prefers-reduced-motion: reduce) {
    .feature,
    .feature-arrow {
        transition: none;
    }

    .feature:hover,
    .feature:focus-visible,
    .feature:hover .feature-arrow {
        transform: none;
    }
}
</style>
