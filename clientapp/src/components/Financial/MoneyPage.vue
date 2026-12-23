<!-- The frame every money page sits in: title, one line under it, and buttons on the right. The classes the pages
     share (panels, figures, lines, notes) are here too, so the pages look like one app. -->
<template>
    <div class="money">
        <ConnectionBanner v-if="banner" />
        <v-container class="money-body">
            <header class="money-head">
                <div>
                    <div class="d-flex align-center ga-1">
                        <slot name="before" />
                        <h1 class="font-display">{{ title }}</h1>
                        <slot name="after" />
                    </div>
                    <p v-if="sub || $slots.sub" class="dim"><slot name="sub">{{ sub }}</slot></p>
                </div>
                <div v-if="$slots.actions" class="d-flex flex-wrap align-center ga-2"><slot name="actions" /></div>
            </header>
            <v-alert v-if="error" type="warning" variant="tonal" density="compact" role="alert">{{ error }}</v-alert>
            <v-skeleton-loader v-if="loading" type="article, table" />
            <slot v-else />
        </v-container>
    </div>
</template>

<script setup lang="ts">
defineProps<{
    title: string
    sub?: string | null
    error?: string | null
    /** The first load; later ones keep what's on the page */
    loading?: boolean
    /** Warn when a bank has stopped sending charges */
    banner?: boolean
}>()
</script>

<style>
.money-body {
    display: grid;
    gap: 28px;
    max-width: 1180px !important;
    padding: clamp(20px, 3vw, 36px) clamp(16px, 3vw, 36px) 64px !important;
    color: rgb(var(--v-theme-on-surface));
    line-height: 1.5;
}

.money-body > *,
.money .cols > *,
.money .col > * {
    min-width: 0;
}

.money-head {
    display: flex;
    flex-wrap: wrap;
    gap: 12px 24px;
    align-items: end;
    justify-content: space-between;
}

.money h1 {
    font-size: clamp(1.6rem, 2.6vw, 2.1rem);
    font-weight: 700;
    line-height: 1.12;
    letter-spacing: -0.02em;
}

.money h2 {
    font-size: 1.125rem;
    font-weight: 600;
    line-height: 1.3;
}

.money p {
    margin: 0;
    max-width: 68ch;
}

.money ul {
    list-style: none;
    margin: 0;
    padding: 0;
}

.money .dim {
    font-size: 0.875rem;
    color: rgb(var(--v-theme-subtle));
}

.money .num {
    font-variant-numeric: tabular-nums;
}

.money a:not(.v-btn) {
    color: inherit;
    text-underline-offset: 3px;
}

/* Two columns: the thing to do, and what it depends on */
.money .cols,
.money .col {
    display: grid;
    gap: 32px 40px;
    align-content: start;
    align-items: start;
}

@media (min-width: 1280px) {
    .money .cols {
        grid-template-columns: minmax(0, 1.65fr) minmax(0, 1fr);
    }
}

/* A card: white on the grey page in light mode, a step lighter than the page in dark mode */
.money .panel {
    display: grid;
    gap: 10px;
    padding: 18px 22px 20px;
    background: rgb(var(--v-theme-surface));
    border: 1px solid rgb(var(--v-theme-border));
    border-radius: 16px;
}

.v-theme--portfolioLight .money .panel,
.v-theme--portfolioLight .money .figs > div {
    box-shadow: 0 1px 2px rgba(var(--v-theme-inverse), 0.05);
}

@media (max-width: 599px) {
    .money .panel {
        padding: 14px 16px 16px;
    }
}

.money .panel > * {
    min-width: 0;
}

.money .panel-head {
    display: flex;
    flex-wrap: wrap;
    gap: 4px 16px;
    align-items: baseline;
    justify-content: space-between;
}

/* Headline figures */
.money .figs {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(170px, 1fr));
    gap: 14px;
    margin: 0;
}

/* On their own, each figure is a small card. Inside a panel they sit plain, since the panel is the card. */
.money .figs > div {
    padding: 16px 18px;
    background: rgb(var(--v-theme-surface));
    border: 1px solid rgb(var(--v-theme-border));
    border-radius: 16px;
}

.money .panel .figs {
    gap: 18px 24px;
}

.money .panel .figs > div {
    padding: 0;
    background: none;
    border: 0;
    box-shadow: none;
}

.money .figs dt {
    font-size: 0.875rem;
    color: rgb(var(--v-theme-subtle));
}

.money .figs dd {
    margin: 0;
    font-family: var(--font-display);
    font-size: clamp(1.4rem, 2.1vw, 1.8rem);
    font-weight: 600;
    line-height: 1.2;
    font-variant-numeric: tabular-nums;
}

.money .figs small {
    display: block;
    font-size: 0.875rem;
    color: rgb(var(--v-theme-subtle));
}

/* A label and an amount */
.money .ln {
    display: flex;
    gap: 16px;
    align-items: baseline;
    justify-content: space-between;
    padding: 10px 0;
    border-top: 1px solid rgb(var(--v-theme-border));
}

.money .panel > .ln:first-of-type {
    border-top: 0;
}

.money .ln > :last-child:not(:first-child, .grow) {
    flex: none;
    font-variant-numeric: tabular-nums;
}

.money .ln small {
    display: block;
    font-size: 0.875rem;
    color: rgb(var(--v-theme-subtle));
}

/* What the numbers mean, in a sentence */
.money .say {
    max-width: none;
    padding: 12px 16px;
    border-radius: 12px;
    background: rgb(var(--v-theme-surface));
    border: 1px solid rgb(var(--v-theme-border));
    box-shadow: inset 3px 0 rgb(var(--v-theme-subtle));
}

.money .panel .say {
    background: rgb(var(--v-theme-surface-raised));
    border-color: transparent;
}

.money .say--good {
    box-shadow: inset 3px 0 rgb(var(--v-theme-success));
}

.money .say--bad {
    box-shadow: inset 3px 0 rgb(var(--v-theme-error));
}

/* A symbol that opens its stock page */
.money a.sym-link {
    color: inherit;
    text-decoration: none;
}

.money a.sym-link:hover {
    text-decoration: underline;
}

.money .tag {
    display: inline-block;
    padding: 0 9px;
    border: 1px solid currentColor;
    border-radius: 999px;
    font-size: 0.8125rem;
    font-weight: 600;
    white-space: nowrap;
}

/* Tables scroll on their own when a phone is too narrow, never the page */
.money .scroll {
    overflow-x: auto;
}

.money table.plain {
    width: 100%;
    border-collapse: collapse;
    font-variant-numeric: tabular-nums;
}

.money table.plain th {
    padding: 6px 0 6px 16px;
    font-size: 0.875rem;
    font-weight: 500;
    text-align: right;
    white-space: nowrap;
    color: rgb(var(--v-theme-subtle));
}

.money table.plain td {
    padding: 10px 0 10px 16px;
    text-align: right;
    white-space: nowrap;
    border-top: 1px solid rgb(var(--v-theme-border));
}

.money table.plain :is(th, td):first-child {
    padding-left: 0;
    text-align: left;
}

.money .link {
    color: rgb(var(--v-theme-primary)) !important;
    text-decoration: underline;
    text-underline-offset: 3px;
}

/* A button that reads as a link: <v-btn variant="text" :ripple="false" class="link"> */
.money .link.v-btn {
    min-width: 0;
    height: auto;
    padding: 0;
    font-size: inherit;
    font-weight: inherit;
    letter-spacing: normal;
    vertical-align: baseline;
}

.money .link.v-btn > .v-btn__overlay {
    display: none;
}

/* Vuetify shades the current page at the theme's border opacity, which is 1 here, so the number vanished
   into a solid square. The current page gets the light tint a chosen toggle has instead. */
.money .v-pagination__item--is-active .v-btn {
    color: rgb(var(--v-theme-primary));
    font-weight: 600;
}

.money .v-pagination__item--is-active .v-btn__overlay {
    opacity: var(--v-activated-opacity);
}

.money :is(a, button, summary):focus-visible {
    outline: 2px solid rgb(var(--v-theme-primary));
    outline-offset: 2px;
}

.money summary {
    cursor: pointer;
}
</style>
