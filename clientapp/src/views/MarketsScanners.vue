<!-- Markets › Scanners (docs/market-scanners-plan.md): what last night's scan found in the stocks you hold and
     watch, by how much attention each signal needs, and the scanners themselves with how each has done. Rules find
     the signals and code writes every line here; nothing on this page calls a data provider or the assistant.
     Declared in router/index.ts at /markets/scanners, not under pages/, so it gets the markets layout once. -->
<template>
    <MoneyPage title="Scanners" :error="error" :loading="!page && !error">
        <template #sub>
            Rules checked against your stocks after each market close, and what became of every match.
        </template>

        <template v-if="page && !page.available">
            <div class="panel">
                <p>Market scanners aren’t on for this site.</p>
            </div>
        </template>

        <template v-else-if="page">
            <p class="notice" role="note">{{ page.notice }}</p>

            <section class="panel" aria-labelledby="night">
                <div class="panel-head">
                    <h2 id="night">{{ page.night ? `The close of ${dayLabel(page.night.day)}` : 'Last night' }}</h2>
                    <span class="dim">{{ page.summaryBy }}</span>
                </div>
                <p v-for="(s, i) in page.summary" :key="i">{{ s }}</p>
                <details v-if="page.summaryFacts?.length">
                    <summary class="text-body-2">The facts it was written from</summary>
                    <ul class="plain mt-2">
                        <li v-for="(s, i) in page.summaryFacts" :key="i" class="text-body-2 text-muted">{{ s }}</li>
                    </ul>
                </details>
                <p v-if="page.night?.late" class="dim">This night was scanned late, after the next market open. Signals from it are marked “Found late” and kept out of the rates.</p>
                <details v-if="skipped.length">
                    <summary class="text-body-2">{{ count(page.night!.skipped, 'check', 'checks') }} couldn’t be made</summary>
                    <ul class="plain mt-2">
                        <li v-for="[why, n] in skipped" :key="why" class="text-body-2 text-muted">{{ n }}: {{ why }}</li>
                    </ul>
                </details>
            </section>

            <section v-if="page.week && page.week.lines.length" class="panel" aria-labelledby="week">
                <div class="panel-head">
                    <h2 id="week">The week to {{ dayLabel(page.week.day) }}</h2>
                    <span class="dim">{{ page.week.by }}</span>
                </div>
                <p v-for="(s, i) in page.week.lines" :key="i">{{ s }}</p>
                <details v-if="page.week.facts.length">
                    <summary class="text-body-2">The facts it was written from</summary>
                    <ul class="plain mt-2">
                        <li v-for="(s, i) in page.week.facts" :key="i" class="text-body-2 text-muted">{{ s }}</li>
                    </ul>
                </details>
            </section>

            <section v-if="page.regime && page.regime.lines.length" class="panel" aria-labelledby="market">
                <div class="panel-head">
                    <h2 id="market">The market that day</h2>
                </div>
                <ul class="plain">
                    <li v-for="(l, i) in page.regime.lines" :key="i">{{ l }}</li>
                </ul>
                <div v-if="page.regime.sectors.length">
                    <p class="dim mb-1">Sector funds over 20 trading days, strongest first</p>
                    <ul class="sectors">
                        <li v-for="s in page.regime.sectors" :key="s.symbol">
                            <span class="text-high-emphasis">{{ s.name }}</span>
                            <span :class="moveClass(s.changePercent)" class="num">{{ signedPercent(s.changePercent) }}</span>
                        </li>
                    </ul>
                </div>
            </section>

            <!-- One list a group, and one kind of row for every signal, whatever became of it -->
            <section v-for="g in groups" :key="g.id" class="panel" :aria-labelledby="g.id">
                <div class="panel-head">
                    <h2 :id="g.id">{{ g.title }}</h2>
                    <span class="dim">{{ g.hint }}</span>
                </div>
                <ul v-if="g.signals.length" class="plain">
                    <SignalRow v-for="s in g.signals" :key="s.signalId" :signal="s" />
                </ul>
                <p v-else class="dim">{{ g.none }}</p>
            </section>

            <section class="panel" aria-labelledby="scanners">
                <div class="panel-head">
                    <h2 id="scanners">Your scanners</h2>
                    <span class="d-flex flex-wrap ga-2">
                        <v-btn variant="text" size="small" prepend-icon="mdi-tune" :to="scanSettingsPath">Lists</v-btn>
                        <v-btn variant="tonal" size="small" prepend-icon="mdi-plus" :to="newScannerPath">New scanner</v-btn>
                    </span>
                </div>
                <p class="dim">Each checks the stocks you hold and watch, unless you chose other lists for it.</p>
                <v-alert v-if="saveError" type="warning" variant="tonal" density="compact" role="alert">{{ saveError }}</v-alert>
                <div v-for="s in page.scanners" :key="s.key" class="scanner">
                    <div class="scanner-head">
                        <div>
                            <h3><router-link :to="scannerPath(s.key)" class="sym-link">{{ s.name }}</router-link> <span class="tag ml-1">{{ s.direction === 'up' ? 'Up' : 'Down' }}</span><span v-if="s.custom" class="tag ml-1">Yours</span></h3>
                            <p class="dim">{{ s.why }}</p>
                        </div>
                        <v-switch :model-value="s.on" :loading="saving === s.key" :disabled="saving !== null" color="primary" density="compact" hide-details inset
                            :aria-label="`${s.name}: ${s.on ? 'on' : 'off'}`" @update:model-value="turn(s, !!$event)" />
                    </div>
                    <p v-if="s.caution" class="say">{{ s.caution }}</p>
                    <p class="record">
                        {{ recordLine(s.record) }}
                        <span v-if="s.record.caution && s.record.closed" class="tag ml-1">{{ s.record.caution }}</span>
                    </p>
                    <p v-if="recordRest(s.record).length" class="dim">{{ recordRest(s.record).join(' · ') }}</p>
                    <p class="text-body-2"><router-link :to="scannerPath(s.key)">Every signal it has fired</router-link></p>
                    <details>
                        <summary class="text-body-2">The rule</summary>
                        <ul class="rule mt-2">
                            <li v-for="(r, i) in s.rules" :key="i">{{ r }}</li>
                        </ul>
                        <dl class="levels mt-2">
                            <div><dt>Trigger</dt><dd>{{ s.trigger }}</dd></div>
                            <div><dt>Invalidation</dt><dd>{{ s.invalidation }}</dd></div>
                            <div><dt>Target</dt><dd>{{ s.target }}</dd></div>
                            <div><dt>Time</dt><dd>{{ s.horizonBars }} trading days from the entry</dd></div>
                        </dl>
                    </details>
                </div>
                <p v-if="page.anyOn" class="dim">A scanner turned on now is first checked after the next market close.</p>
            </section>

            <p class="notice" role="note">{{ page.notice }}</p>
        </template>
    </MoneyPage>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { moveClass, signedPercent } from '@/composables/budgetFormat'
import service, {
    count, dayLabel, isOverview, isScannerList, newScannerPath, recordLine, recordRest, type ScanOverview, type Scanner, scannerPath, scanSettingsPath,
} from '@/services/scanners.service'
import { messageOf } from '@/store/briefings'

const page = ref<ScanOverview | null>(null)
const error = ref<string | null>(null)
const saving = ref<string | null>(null)
const saveError = ref<string | null>(null)

async function load () {
    const response = await service.overview()
    if (!response.success || !isOverview(response.data)) {
        if (!page.value) error.value = messageOf(response, 'Your scanners couldn’t be loaded. Try again in a moment.')
        return
    }
    error.value = null
    page.value = response.data
}

/** The switch shows the change once the server has made it, and the page is read again so its words match */
async function turn (scanner: Scanner, on: boolean) {
    saving.value = scanner.key
    saveError.value = null
    const response = await service.setState(scanner.key, on)
    if (!response.success || !isScannerList(response.data)) {
        saveError.value = messageOf(response, `${scanner.name} wasn’t turned ${on ? 'on' : 'off'}. Try again in a moment.`)
    } else if (page.value) {
        page.value = { ...page.value, scanners: response.data.scanners }
        await load()
    }
    saving.value = null
}

const skipped = computed(() => Object.entries(page.value?.night?.skippedWhy ?? {}).sort((a, b) => b[1] - a[1]))

const groups = computed(() => {
    const p = page.value
    if (!p || !p.night) return []
    return [
        { id: 'look', title: 'Needs a look', hint: 'New on a stock you hold, entered, or closed that day', signals: p.needsALook, none: 'Nothing needs a look.' },
        { id: 'new', title: 'New', hint: 'Fired on that close', signals: p.new, none: 'Nothing new.' },
        { id: 'open', title: 'Open', hint: 'Entered and still inside their time', signals: p.open, none: 'None open.' },
        { id: 'closed', title: 'Closed this week', hint: 'Every outcome, in one list', signals: p.closed, none: 'None closed this week.' },
    ]
})

onMounted(load)
</script>

<style scoped>
.notice {
    max-width: none;
    padding: 10px 14px;
    font-size: 0.9375rem;
    font-weight: 600;
    background: rgb(var(--v-theme-surface-raised));
    box-shadow: inset 3px 0 rgb(var(--v-theme-rule));
}

.sectors {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(210px, 1fr));
    gap: 2px 24px;
    padding: 0;
    list-style: none;
}

.sectors li {
    display: flex;
    justify-content: space-between;
    gap: 12px;
    font-size: 0.9375rem;
}

.scanner {
    display: grid;
    gap: 6px;
    padding: 14px 0;
}

.scanner + .scanner {
    border-top: 1px solid rgb(var(--v-theme-border));
}

.scanner-head {
    display: flex;
    gap: 16px;
    align-items: start;
    justify-content: space-between;
}

.scanner h3 {
    font-size: 1rem;
    font-weight: 700;
}

.record {
    font-variant-numeric: tabular-nums;
}

.rule {
    padding-left: 20px;
    font-size: 0.9375rem;
}

.levels {
    display: grid;
    gap: 4px;
    font-size: 0.9375rem;
}

.levels div {
    display: grid;
    grid-template-columns: 110px minmax(0, 1fr);
    gap: 12px;
}

.levels dt {
    color: rgb(var(--v-theme-muted));
}
</style>
