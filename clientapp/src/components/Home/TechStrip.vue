<template>
    <section class="tech-strip" aria-labelledby="tech-label">
        <v-container class="landing-width">
            <p id="tech-label" class="tech-label">Tools I build with every day</p>
            <div class="marquee">
                <ul class="marquee-track">
                    <!-- The list is rendered twice so the scroll can loop seamlessly. -->
                    <li v-for="(t, i) in [...tech, ...tech]" :key="`${t.name}-${i}`" :aria-hidden="i >= tech.length">
                        <span class="logo"><img :src="iconUrl(t.icon)" alt="" width="28" height="28" loading="lazy" /></span>
                        <span class="name">{{ t.name }}</span>
                    </li>
                </ul>
            </div>
        </v-container>
    </section>
</template>

<script setup lang="ts">
const tech = [
    { name: 'C#', icon: 'csharp/csharp-original' },
    { name: '.NET', icon: 'dotnetcore/dotnetcore-original' },
    { name: 'SQL Server', icon: 'microsoftsqlserver/microsoftsqlserver-original' },
    { name: 'TypeScript', icon: 'typescript/typescript-original' },
    { name: 'JavaScript', icon: 'javascript/javascript-original' },
    { name: 'Vue', icon: 'vuejs/vuejs-original' },
    { name: 'Vuetify', icon: 'vuetify/vuetify-original' },
    { name: 'React', icon: 'react/react-original' },
    { name: 'Vite', icon: 'vitejs/vitejs-original' },
    { name: 'Azure', icon: 'azure/azure-original' },
    { name: 'Azure DevOps', icon: 'azuredevops/azuredevops-original' },
    { name: 'GitHub Actions', icon: 'githubactions/githubactions-original' },
    { name: 'Docker', icon: 'docker/docker-original' },
    { name: 'HTML', icon: 'html5/html5-original' },
    { name: 'CSS', icon: 'css3/css3-original' },
    { name: 'Android', icon: 'android/android-original' },
]

const iconUrl = (path: string) => `https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/${path}.svg`
</script>

<style scoped>
.landing-width {
    max-width: 1200px;
    padding: 2.5rem 2rem 0;
}

.tech-label {
    margin: 0 0 0.875rem;
    text-align: center;
    font-size: 0.875rem;
    font-weight: 600;
    color: rgb(var(--v-theme-subtle));
}

.marquee {
    overflow: hidden;
    border-radius: 20px;
    background: rgb(var(--v-theme-surface));
    border: 1px solid rgb(var(--v-theme-border));
}

.v-theme--portfolioLight .marquee {
    box-shadow: 0 1px 2px rgba(var(--v-theme-inverse), 0.05);
}

.marquee-track {
    display: flex;
    gap: 0.875rem;
    width: max-content;
    list-style: none;
    padding: 1.125rem 0;
    margin: 0;
    animation: marquee 50s linear infinite;
}

.marquee:hover .marquee-track {
    animation-play-state: paused;
}

.marquee-track li {
    display: flex;
    align-items: center;
    gap: 0.625rem;
    padding: 0.375rem 1rem 0.375rem 0.375rem;
    border-radius: 12px;
    background: rgb(var(--v-theme-surface-raised));
    white-space: nowrap;
}

/* Logos sit on a white tile in both themes, since some of them are dark and would vanish on a dark card */
.logo {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 40px;
    height: 40px;
    border-radius: 10px;
    background: rgb(var(--v-theme-surface-bright));
}

.v-theme--portfolioDark .logo {
    background: rgb(var(--v-theme-on-surface));
}

.logo img {
    width: 28px;
    height: 28px;
}

.name {
    font-size: 0.9375rem;
    font-weight: 600;
    color: rgb(var(--v-theme-muted));
}

@keyframes marquee {
    to { transform: translateX(calc(-50% - 0.4375rem)); }
}

@media (max-width: 600px) {
    .landing-width {
        padding: 2rem 1rem 0;
    }
}

@media (prefers-reduced-motion: reduce) {
    .marquee-track {
        animation: none;
        flex-wrap: wrap;
        width: auto;
        justify-content: center;
    }

    .marquee-track li[aria-hidden="true"] {
        display: none;
    }
}
</style>
