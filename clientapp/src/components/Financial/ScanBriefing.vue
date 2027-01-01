<!-- A scanner briefing's page (docs/scanner-email-plan.md): the same words as the email, in the same order, as the server
     wrote them that night. Nothing here is worked out in the page. Orange marks the price where a signal counts as wrong
     and the accent its target, each beside the word that says so. -->
<template>
    <p v-if="scan.quiet" class="say">{{ scan.quiet }}</p>

    <section v-if="scan.look.length" class="panel" aria-labelledby="scan-look">
        <div class="panel-head"><h2 id="scan-look">{{ scan.lookTitle }}</h2></div>
        <ol class="d-flex flex-column ga-2 looks">
            <li v-for="(l, i) in scan.look" :key="i">
                <strong>{{ l.lead }}</strong> {{ l.detail }}
                <template v-if="l.noteSymbol">Compare it with <router-link :to="stockPath(l.noteSymbol)">why you own it</router-link>.</template>
            </li>
        </ol>
    </section>

    <section v-if="scan.new.length" id="item-191" class="d-flex flex-column ga-4" aria-labelledby="scan-new">
        <div class="d-flex flex-wrap align-center justify-space-between ga-2">
            <div>
                <h2 id="scan-new">{{ scan.newTitle }}</h2>
                <p v-if="scan.new.length > 1" class="dim">Stocks you hold come first. The order isn’t a ranking.</p>
            </div>
            <slot name="marks" />
        </div>
        <article v-for="s in scan.new" :key="s.signalId" class="panel" :aria-labelledby="`signal-${s.signalId}`">
            <div>
                <h3 :id="`signal-${s.signalId}`" class="d-flex flex-wrap align-center ga-2">
                    <router-link :to="stockPath(s.symbol)" class="sym-link">{{ s.name ? `${s.name} (${s.symbol})` : s.symbol }}</router-link>
                    <span v-if="s.held" class="tag">You hold it</span>
                </h3>
                <p class="dim">{{ s.about }}</p>
            </div>
            <p>{{ s.found }}</p>
            <div class="levels">
                <div class="d-flex justify-space-between ga-2">
                    <div v-for="(l, i) in s.levels" :key="l.label" :class="['level', ['text-left', 'text-center', 'text-right'][i]]">
                        <small :class="toneClass(l.tone)" class="font-weight-bold">{{ l.label }}</small>
                        <span class="price">{{ l.price }}</span>
                        <small class="text-muted">{{ l.note }}</small>
                    </div>
                </div>
                <div class="bar" aria-hidden="true">
                    <span :class="barClass(s.levels[0]?.tone)" :style="{ width: `${s.at}%` }" />
                    <span :class="barClass(s.levels[2]?.tone)" class="flex-grow-1" />
                </div>
            </div>
            <dl class="rows">
                <div v-for="r in s.rows" :key="r.label">
                    <dt>{{ r.label }}</dt>
                    <dd>{{ r.text }}</dd>
                </div>
            </dl>
            <router-link :to="signalPath(s.signalId)" class="align-self-start">See the chart and details</router-link>
        </article>
        <p v-if="scan.moreNew" class="dim">And {{ scan.moreNew }} more on <router-link to="/markets/scanners">your scanners’ page</router-link>.</p>
    </section>

    <section v-if="scan.open.length" class="panel" aria-labelledby="scan-open">
        <div class="panel-head">
            <h2 id="scan-open">{{ scan.openTitle }}</h2>
            <span v-if="scan.open.length > 1" class="dim">Closest to ending first</span>
        </div>
        <div class="scroll">
            <table class="plain">
                <thead><tr><th>Stock</th><th>Since it started</th><th>Where it stands</th></tr></thead>
                <tbody>
                    <tr v-for="s in scan.open" :key="s.signalId">
                        <td><router-link :to="signalPath(s.signalId)" class="font-weight-bold">{{ s.symbol }}</router-link><small>{{ s.scanner }}</small></td>
                        <td>{{ s.change }}<small v-if="s.prices">{{ s.prices }}</small></td>
                        <td><strong :class="toneClass(s.tone)">{{ s.stand }}</strong><small>{{ s.detail }}</small></td>
                    </tr>
                </tbody>
            </table>
        </div>
        <p v-if="scan.moreOpen" class="dim">And {{ scan.moreOpen }} more on your scanners’ page.</p>
    </section>

    <section v-if="scan.closed.length" class="panel" aria-labelledby="scan-closed">
        <div class="panel-head"><h2 id="scan-closed">{{ scan.closedTitle }}</h2></div>
        <div class="scroll">
            <table class="plain">
                <thead><tr><th>Stock</th><th>Result</th><th>What happened</th></tr></thead>
                <tbody>
                    <tr v-for="s in scan.closed" :key="s.signalId">
                        <td><router-link :to="signalPath(s.signalId)" class="font-weight-bold">{{ s.symbol }}</router-link><small>{{ s.scanner }}</small></td>
                        <td>{{ s.result }}<small v-if="s.market">{{ s.market }}</small></td>
                        <td>{{ s.what }}</td>
                    </tr>
                </tbody>
            </table>
        </div>
        <p v-if="scan.moreClosed" class="dim">And {{ scan.moreClosed }} more on your scanners’ page.</p>
    </section>

    <p v-if="scan.market"><strong>The market:</strong> {{ scan.market }}</p>
    <p class="dim">{{ scan.checked }}</p>
</template>

<script setup lang="ts">
import type { ScanBriefing } from '@/services/briefings.service'
import { stockPath } from '@/services/investments.service'
import { signalPath } from '@/services/scanners.service'

defineProps<{ scan: ScanBriefing }>()

const toneClass = (tone: string) => tone === 'wrong' ? 'text-warning' : tone === 'target' ? 'text-primary' : ''
const barClass = (tone?: string) => tone === 'wrong' ? 'bg-warning' : 'bg-primary'
</script>

<style scoped>
.looks {
    padding-left: 1.4rem;
}

.levels {
    display: grid;
    gap: 10px;
    padding: 14px;
    border-radius: 12px;
    background: rgb(var(--v-theme-surface-raised));
}

.level {
    display: grid;
    flex: 1;
    min-width: 0;
}

.price {
    font-size: 1.2rem;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
}

.bar {
    display: flex;
    gap: 3px;
    height: 8px;
    border-radius: 4px;
    overflow: hidden;
}

.rows {
    display: grid;
    gap: 6px;
    margin: 0;
}

.rows > div {
    display: flex;
    gap: 12px;
}

.rows dt {
    flex: none;
    width: 96px;
    font-size: 0.875rem;
    line-height: 1.6;
    color: rgb(var(--v-theme-subtle));
}

.rows dd {
    margin: 0;
    min-width: 0;
}

/* Words more than figures, so they read from the left and wrap on a phone */
.scroll .plain th,
.scroll .plain td {
    text-align: left;
    vertical-align: top;
    white-space: normal;
}

td small {
    display: block;
    color: rgb(var(--v-theme-subtle));
}
</style>
