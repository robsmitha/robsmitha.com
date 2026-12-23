<template>
  <!-- The home page hero: headline and buttons on the left, key figures as cards on the right, and a network of the
       logos of the tools Rob builds with behind both (SynapseNetwork). Pointer moves anywhere in the hero reach the network. -->
  <section class="hero" @pointermove="network?.move($event)" @pointerleave="network?.leave()">
    <SynapseNetwork ref="network" />
    <div class="hero-wash" aria-hidden="true"></div>

    <v-container class="hero-inner">
      <div class="hero-copy">
        <span v-if="props.badge" class="hero-badge"><span class="hero-badge-dot" aria-hidden="true"></span>{{ props.badge }}</span>

        <h1 class="hero-title font-display">
          {{ headline.first }}<br>{{ headline.lead }}<span class="text-primary">{{ headline.last }}</span>
        </h1>

        <p class="hero-bio">{{ props.subtitle }}</p>

        <div class="hero-actions">
          <v-btn
            v-for="(b, i) in props.actions"
            :key="b.text"
            :variant="i === 0 ? 'flat' : 'outlined'"
            :color="i === 0 ? 'primary' : undefined"
            size="x-large"
            class="hero-cta"
            :class="{ 'hero-cta--plain': i > 0 }"
            :to="b.to"
            :active="false"
            :href="b.href"
            :target="b.href?.startsWith('http') ? '_blank' : undefined"
            :append-icon="b.icon"
          >
            {{ b.text }}
          </v-btn>
        </div>
      </div>

      <ul v-if="props.stats.length" class="hero-stats" aria-label="At a glance">
        <li v-for="s in props.stats" :key="s.label" class="hero-stat">
          <span class="hero-stat-icon" :style="{ '--tone': `var(--v-theme-${s.color ?? 'primary'})` }" aria-hidden="true">
            <v-icon size="20">{{ s.icon ?? 'mdi-star-outline' }}</v-icon>
          </span>
          <span class="hero-stat-value font-display">{{ s.value }}</span>
          <span class="hero-stat-label">{{ s.label }}</span>
        </li>
      </ul>
    </v-container>
  </section>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import SynapseNetwork from './Home/SynapseNetwork.vue'

type HeroAction = {
  text: string,
  to?: string,
  href?: string,
  icon?: string
}

type HeroStat = {
  value: string,
  label: string,
  // An mdi icon, and the theme color of its tile
  icon?: string,
  color?: string
}

const props = defineProps({
  // Two sentences, like "Code fast. Dad faster". Each goes on its own line; the last word is in the accent color and
  // gets a period.
  title: { type: String, required: true },
  subtitle: { type: String, required: true },
  // A small pill above the headline
  badge: { type: String, default: '' },
  // The first action is the primary (filled) button
  actions: { type: Array<HeroAction>, default: () => [] },
  stats: { type: Array<HeroStat>, default: () => [] }
})

const network = ref<InstanceType<typeof SynapseNetwork>>()

const headline = computed(() => {
  const [first, ...rest] = props.title.split(/(?<=\.)\s+/)
  const second = rest.join(' ').replace(/\.$/, '')
  const cut = second.lastIndexOf(' ') + 1
  return { first, lead: second.slice(0, cut), last: `${second.slice(cut)}.` }
})
</script>

<style scoped>
.hero {
  position: relative;
  overflow: hidden;
  background: rgb(var(--v-theme-background));
  border-bottom: 1px solid rgb(var(--v-theme-border));
}

/* A soft patch of page color behind the headline, so the network never competes with the text */
.hero-wash {
  position: absolute;
  inset: 0;
  pointer-events: none;
  background: radial-gradient(ellipse 46% 52% at 30% 52%, rgba(var(--v-theme-background), 0.92), rgba(var(--v-theme-background), 0));
}

/* The top and bottom padding leave bands for the network's two rows of logos */
.hero-inner {
  position: relative;
  max-width: 1200px;
  padding: 6.5rem 2rem 7rem;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 2.5rem;
}

.hero-copy {
  flex: 3 1 520px;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 1.375rem;
}

.hero-badge {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.375rem 0.875rem;
  border-radius: 999px;
  font-size: 0.875rem;
  font-weight: 600;
  color: rgb(var(--v-theme-muted));
  background: rgb(var(--v-theme-surface));
  border: 1px solid rgb(var(--v-theme-border));
}

.hero-badge-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: rgb(var(--v-theme-success));
}

.hero-title {
  margin: 0;
  font-size: clamp(3rem, 6vw, 4.25rem);
  line-height: 1.02;
  letter-spacing: -0.04em;
  font-weight: 800;
  color: rgb(var(--v-theme-on-background));
}

.hero-bio {
  max-width: 36rem;
  margin: 0;
  font-size: 1.1875rem;
  line-height: 1.6;
  color: rgb(var(--v-theme-muted));
}

.hero-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem;
}

.hero-cta {
  font-weight: 600;
  letter-spacing: 0;
  border-radius: 12px;
}

.hero-cta--plain {
  background: rgb(var(--v-theme-surface));
}

.hero-stats {
  flex: 2 1 380px;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.875rem;
  margin: 0;
  padding: 0;
  list-style: none;
}

/* Slightly see-through, so the network shows faintly behind the figures */
.hero-stat {
  display: flex;
  flex-direction: column;
  padding: 1.5rem;
  border-radius: 20px;
  background: rgba(var(--v-theme-surface), 0.86);
  border: 1px solid rgb(var(--v-theme-border));
  backdrop-filter: blur(6px);
  -webkit-backdrop-filter: blur(6px);
}

.v-theme--portfolioLight .hero-stat {
  box-shadow: 0 1px 2px rgba(var(--v-theme-inverse), 0.05);
}

.hero-stat-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  margin-bottom: 0.75rem;
  border-radius: 12px;
  color: rgb(var(--tone));
  background: rgba(var(--tone), 0.12);
}

.hero-stat-value {
  font-size: 2.5rem;
  font-weight: 800;
  line-height: 1;
  color: rgb(var(--v-theme-on-background));
}

.hero-stat-label {
  margin-top: 0.25rem;
  font-size: 0.875rem;
  color: rgb(var(--v-theme-muted));
}

@media (max-width: 600px) {
  .hero-inner {
    padding: 6rem 1rem 6.5rem;
  }

  .hero-stats {
    flex-basis: 100%;
  }

  .hero-stat {
    padding: 1.125rem;
  }

  .hero-stat-value {
    font-size: 2rem;
  }
}
</style>
