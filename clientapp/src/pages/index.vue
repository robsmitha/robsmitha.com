<route lang="yaml">
meta:
  layout: landing
</route>

<template>
  <HelloWorld
    title="Code fast. Dad faster"
    badge="Senior Software Engineer at JustFOIA"
    subtitle="Full-stack engineer building fast, accessible web applications for the public sector, from C# and SQL Server on the back end to Vue in the browser."
    :actions="actions"
    :stats="stats"
  />

  <TechStrip />

  <v-container class="landing">
    <section id="about" class="landing-section">
      <SectionHeading index="01" title="About" />
      <About />
    </section>

    <section id="experience" class="landing-section">
      <SectionHeading index="02" title="Experience" />
      <Experience />
    </section>

    <CtaPanel
      eyebrow="Live on this site"
      title="Don't just read about it. Try it."
      text="Search the code in my GitHub repos, turn JSON into C# and TypeScript DTOs, or follow Congress as it happens. Every feature runs right here."
    >
      <v-btn color="inverse-ink" variant="flat" size="x-large" @click="goTo('#projects', { offset: -64 })">
        See what I've built
      </v-btn>
      <v-btn color="inverse-ink" variant="outlined" size="x-large" to="/code">
        Search my code
      </v-btn>
    </CtaPanel>

    <section id="projects" class="landing-section">
      <SectionHeading index="03" title="Projects" />

      <div class="subhead">
        <h3 class="text-primary">Built on this site</h3>
        <p class="text-subtle text-body-2">Working features you can try right here.</p>
      </div>
      <Features />

      <div class="subhead mt-16">
        <h3 class="text-primary">Open source</h3>
        <p class="text-subtle text-body-2">Recently updated repos on GitHub.</p>
      </div>
      <Repos />
    </section>

    <CtaPanel
      class="mb-16"
      eyebrow="Get in touch"
      title="Let's talk shop."
      text="Whether it's a role, a project, or a question about something on this site, the best way to reach me is on LinkedIn."
    >
      <v-btn color="inverse-ink" variant="flat" size="x-large" prepend-icon="mdi-linkedin" href="https://www.linkedin.com/in/robsmitha/" target="_blank">
        Connect on LinkedIn
      </v-btn>
      <v-btn color="inverse-ink" variant="outlined" size="x-large" :href="resumeUrl" target="_blank">
        View resume
      </v-btn>
    </CtaPanel>
  </v-container>
</template>

<script lang="ts" setup>
import { useGoTo } from 'vuetify'

const goTo = useGoTo()

const resumeUrl = 'https://smitha-cdn.s3.us-east-2.amazonaws.com/Content/files/Rob+Smitha+Resume.pdf'

// The first action is the primary (filled) button.
const actions = [
  { text: 'See my work', icon: 'mdi-arrow-down', to: '/#projects' },
  { text: 'GitHub', icon: 'mdi-github', href: 'https://github.com/robsmitha' },
]

// Whole years from a date until today, counting a year only once its anniversary has passed.
function yearsSince (year: number, monthIndex = 0, day = 1) {
  const today = new Date()
  const years = today.getFullYear() - year
  const anniversaryPassed = today.getMonth() > monthIndex || (today.getMonth() === monthIndex && today.getDate() >= day)
  return anniversaryPassed ? years : years - 1
}

// A few figures shown under the hero. Experience counts from Jan 1, 2016; JustFOIA from Jun 1, 2020; married Sep 1, 2021.
const stats = [
  { value: String(yearsSince(2016)), label: 'years of experience', icon: 'mdi-code-tags', color: 'primary' },
  { value: String(yearsSince(2020, 5, 1)), label: 'years at JustFOIA', icon: 'mdi-briefcase-outline', color: 'success' },
  { value: String(yearsSince(2021, 8, 1)), label: 'years married', icon: 'mdi-heart-outline', color: 'error' },
  { value: '2018', label: 'graduated from FSU', icon: 'mdi-school-outline', color: 'warning' },
]
</script>

<style scoped>
.landing {
  max-width: 1280px;
  padding-left: 2rem;
  padding-right: 2rem;
}

.landing-section {
  padding: 4rem 0;
  scroll-margin-top: 64px;
}

.subhead {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 0.5rem 1rem;
  margin-bottom: 1.5rem;
}

.subhead h3 {
  margin: 0;
  font-size: 0.9375rem;
  font-weight: 700;
}

.subhead p {
  margin: 0;
}

@media (max-width: 600px) {
  .landing {
    padding-left: 1rem;
    padding-right: 1rem;
  }
}
</style>
