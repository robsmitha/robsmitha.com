/**
 * plugins/vuetify.ts
 *
 * Framework documentation: https://vuetifyjs.com`
 */

// Styles
import '@mdi/font/css/materialdesignicons.css'
import 'vuetify/styles'

// Composables
import { createVuetify, type ThemeDefinition } from 'vuetify'
import { THEMES, initialThemeName } from './theme'

// The site has one light and one dark theme with the same color keys, so every component that uses theme colors
// (`color="primary"`, `bg-surface`, `text-muted`, `rgb(var(--v-theme-border))`) works in both. Components never
// hard-code colors; change the look here. The light/dark choice lives in store/theme.ts.
//
// The look is "Calm fintech": white cards with soft borders on a cool grey page, a navy side drawer, rounded corners
// (src/styles/settings.scss), Plus Jakarta Sans, and one indigo accent. Dark is its own set from the same family:
// near-black navy page, slightly lighter cards, a brighter indigo. Text colors clear 4.5:1 on background, surface and
// surface-raised in both themes.
//
// Keys:
// - Semantic keys for new code: background (the page), surface (cards), surface-raised (grey bands inside cards),
//   border (card edges and hairlines), rule (the stronger line: outlined buttons, chart baselines), muted (secondary
//   text), subtle (captions, axis labels), primary, success / warning / error / info, chart-1..3 (chart series,
//   checked for colorblind-safe separation and 3:1 against surface in both themes), inverse / inverse-ink /
//   inverse-muted / inverse-accent (the navy blocks: the money drawer, call-to-action panels), hero-ink (text and
//   controls in the PageHero header: the page's ink in both themes). Main text uses Vuetify's own
//   `text-high-emphasis` (on-background).
// - Vuetify makes only a bare class (`.on-surface`) for keys that start with "on-", never `text-on-*` or `bg-on-*`,
//   so new text colors get plain names like `muted`.
// - Older keys named after literal colors (navy, slate, ...) are kept so existing pages keep working. They map to the
//   semantic keys: navy = background, light-navy = surface, lightest-navy = border, slate = subtle,
//   light-slate = muted, lightest-slate = text-high-emphasis. Prefer the semantic names in new code.
const portfolioDark: ThemeDefinition = {
  dark: true,
  colors: {
    background: '#0C111D',
    surface: '#161B26',
    'surface-bright': '#1F242F',
    'surface-light': '#1F242F',
    'surface-variant': '#333741',
    'surface-raised': '#1F242F',
    border: '#2A303C',
    rule: '#3D4350',
    muted: '#CECFD2',
    subtle: '#94969C',
    primary: '#8B93F8',
    secondary: '#94969C',
    accent: '#8B93F8',
    error: '#F97066',
    info: '#53B1FD',
    success: '#47CD89',
    warning: '#FDB022',
    'chart-1': '#3F8FDB',
    'chart-2': '#CC7340',
    'chart-3': '#A86BC4',
    inverse: '#1F242F',
    'inverse-ink': '#F5F5F6',
    'inverse-muted': '#94969C',
    'inverse-accent': '#A5B4FC',
    // Text and controls in the PageHero header, which sits on the page background
    'hero-ink': '#F5F5F6',

    'on-background': '#F5F5F6',
    'on-surface': '#F5F5F6',
    'on-primary': '#0C111D',
    'on-secondary': '#0C111D',
    // Tooltips use surface-variant
    'on-surface-variant': '#F5F5F6',

    navy: '#0C111D',
    'light-navy': '#161B26',
    'lightest-navy': '#2A303C',
    slate: '#94969C',
    'light-slate': '#CECFD2',
    'lightest-slate': '#F5F5F6',
    green: '#47CD89',
    violet: '#B692F6',
    amber: '#FDB022',
    orange: '#F38744',
  },
  variables: {
    'border-color': '#2A303C',
    'border-opacity': 1,
    'high-emphasis-opacity': 1,
    'medium-emphasis-opacity': 0.85,
    'disabled-opacity': 0.4,
  },
}

// Same keys, light values. Accents are darker than the dark theme's so text and marks keep 4.5:1 on white and on
// the grey page.
const portfolioLight: ThemeDefinition = {
  dark: false,
  colors: {
    background: '#F4F6FA',
    surface: '#FFFFFF',
    'surface-bright': '#FFFFFF',
    'surface-light': '#F2F4F7',
    // Tooltips stay dark in both themes
    'surface-variant': '#1F242F',
    'surface-raised': '#F9FAFB',
    border: '#EAECF0',
    rule: '#D0D5DD',
    muted: '#475467',
    subtle: '#5D6679',
    primary: '#4F46E5',
    secondary: '#475467',
    accent: '#4F46E5',
    error: '#B42318',
    info: '#175CD3',
    success: '#067647',
    warning: '#B54708',
    'chart-1': '#2F6FB8',
    'chart-2': '#B0663F',
    'chart-3': '#8C4A9E',
    inverse: '#101828',
    'inverse-ink': '#FFFFFF',
    'inverse-muted': '#98A2B3',
    'inverse-accent': '#A5B4FC',
    // Text and controls in the PageHero header, which sits on the page background
    'hero-ink': '#101828',

    'on-background': '#101828',
    'on-surface': '#101828',
    'on-primary': '#FFFFFF',
    'on-secondary': '#FFFFFF',
    'on-surface-variant': '#F5F5F6',

    navy: '#F4F6FA',
    'light-navy': '#FFFFFF',
    'lightest-navy': '#EAECF0',
    slate: '#5D6679',
    'light-slate': '#475467',
    'lightest-slate': '#101828',
    green: '#067647',
    violet: '#6941C6',
    amber: '#B54708',
    orange: '#C4320A',
  },
  variables: {
    'border-color': '#EAECF0',
    'border-opacity': 1,
    'high-emphasis-opacity': 1,
    'medium-emphasis-opacity': 0.85,
    'disabled-opacity': 0.4,
  },
}

// https://vuetifyjs.com/en/introduction/why-vuetify/#feature-guides
export default createVuetify({
  theme: {
    // Read before the first paint so the page never flashes the wrong theme
    defaultTheme: initialThemeName(),
    themes: { [THEMES.dark]: portfolioDark, [THEMES.light]: portfolioLight },
  },
  // Corners come from $border-radius-root in src/styles/settings.scss: 8px on buttons and fields, 16px on cards.
  // Buttons are flat and keep their label's case.
  defaults: {
    VBtn: {
      class: 'text-none',
      elevation: 0,
    },
    VCard: {
      flat: true,
      rounded: 'lg',
    },
  },
})
