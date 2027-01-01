<!-- Markets › Briefings (docs/market-briefings-review.md): one email on market mornings about what's new in the stocks
     the person holds and watches, written by code or the assistant, with a page for each; and alerts, an email within the
     hour about something big in a stock they hold; the night's scanner results, by email at 9 PM
     (docs/scanner-email-plan.md); and topics (Phase 5, BriefingTopics), questions they follow. The
     settings, the address it goes to, and the past briefings, alerts and topic updates. Each setting saves by itself.
     Declared in router/index.ts at /markets/briefings, not under pages/, so it gets the markets layout once. -->
<template>
    <MoneyPage title="Briefings" :error="store.error" :loading="!s && !store.error">
        <template #sub>
            One email on market mornings about what’s new in the stocks you hold and watch, with a page for each. Facts, not advice.
        </template>
        <template v-if="s?.available" #actions>
            <v-btn color="primary" variant="flat" class="text-none" :loading="store.previewing" @click="seeToday">See today’s on the page</v-btn>
        </template>

        <template v-if="s && !s.available">
            <div class="panel">
                <p>Market briefings aren’t on for this site.</p>
            </div>
        </template>

        <template v-else-if="s">
            <v-alert v-if="store.previewError" type="warning" variant="tonal" density="compact" role="alert">{{ store.previewError }}</v-alert>
            <v-alert v-if="store.saveError" type="warning" variant="tonal" density="compact" role="alert" closable @click:close="store.saveError = null">
                {{ store.saveError }}
            </v-alert>

            <div class="cols">
                <div class="col">
                    <section class="panel" aria-labelledby="status">
                        <div class="panel-head">
                            <h2 id="status">{{ s.pausedReason ? 'Briefings are paused' : s.on ? 'Briefings are on' : 'Briefings are off' }}</h2>
                            <v-switch :model-value="switchedOn" density="compact" hide-details inset color="primary" :loading="busy('on')"
                                :label="switchedOn ? 'On' : 'Off'" class="flex-grow-0"
                                @update:model-value="(v: boolean | null) => store.save('on', { on: !!v })" />
                        </div>
                        <p v-if="s.pausedReason">They stopped because your access to Markets changed. Turning them on starts them again.</p>
                        <p v-else-if="s.on && s.nextDueAt">
                            Next: {{ newYorkDay(s.nextDueAt) }}, {{ newYorkTime(s.nextDueAt) }} New York time, {{ emailing ? 'by email and on this page' : 'on this page' }}.
                        </p>
                        <p v-else-if="s.on">No days are chosen, so none are coming.</p>
                        <p v-else>Turn them on to get one on market mornings, at {{ timeLabel(s.sendAt) }} New York time unless you choose another.</p>

                        <div class="address">
                            <p v-if="!s.canEmail" class="dim">This site can’t send email yet, so briefings stay on this page.</p>
                            <p v-else-if="!s.address" class="dim">Your account has no email address, so briefings stay on this page.</p>
                            <template v-else>
                                <p v-if="s.confirmed" class="dim">
                                    Sent only to your sign-in address, {{ s.address }}<template v-if="s.confirmedAt">, confirmed {{ newYorkDay(s.confirmedAt) }}</template>.
                                    No other address can be added.
                                </p>
                                <p v-else-if="s.addressChanged">
                                    Your sign-in address changed, so email stopped. Confirm {{ s.address }} to start it again.
                                </p>
                                <p v-else class="dim">
                                    To have them emailed, confirm your sign-in address, {{ s.address }}. No other address can be added.
                                </p>

                                <template v-if="!s.confirmed">
                                    <template v-if="s.codeExpiresAt">
                                        <p class="text-body-2">We sent a 6-digit code to {{ s.address }}. It works for 15 minutes.</p>
                                        <form class="d-flex flex-wrap align-start ga-2" @submit.prevent="confirmCode">
                                            <v-text-field v-model="code" label="Code" inputmode="numeric" autocomplete="one-time-code" maxlength="6"
                                                density="compact" variant="outlined" hide-details class="code" :disabled="store.sendingCode" />
                                            <v-btn type="submit" color="primary" variant="flat" class="text-none" :loading="store.confirming"
                                                :disabled="!/^[0-9]{6}$/.test(code) || store.sendingCode">Confirm</v-btn>
                                        </form>
                                        <v-btn variant="text" :ripple="false" class="link align-self-start" :loading="store.sendingCode" :disabled="store.confirming"
                                            @click="store.sendCode()">Send a new code</v-btn>
                                    </template>
                                    <v-btn v-else variant="outlined" class="text-none align-self-start" :loading="store.sendingCode" @click="store.sendCode()">
                                        Send a code
                                    </v-btn>
                                    <p v-if="store.codeError" class="text-body-2 text-error" role="alert">{{ store.codeError }}</p>
                                </template>
                            </template>
                        </div>
                    </section>

                    <BriefingTopics />

                    <section class="panel" aria-labelledby="past">
                        <div class="panel-head">
                            <h2 id="past">Past briefings</h2>
                            <span class="dim">Newest first · kept 400 days</span>
                        </div>
                        <v-btn-toggle v-if="hasAlerts || hasTopics || hasScans" v-model="pastKind" density="compact" variant="outlined" divided mandatory color="primary"
                            aria-label="Which to show" class="align-self-start">
                            <v-btn value="all" class="text-none">All</v-btn>
                            <v-btn value="digest" class="text-none">Digests</v-btn>
                            <v-btn v-if="hasAlerts" value="alert" class="text-none">Alerts</v-btn>
                            <v-btn v-if="hasTopics" value="topic" class="text-none">Topics</v-btn>
                            <v-btn v-if="hasScans" value="scan" class="text-none">Scanners</v-btn>
                        </v-btn-toggle>
                        <div v-if="shownPast.length" class="scroll">
                            <table class="plain">
                                <thead>
                                    <tr><th>Day</th><th>Briefing</th><th>What happened</th></tr>
                                </thead>
                                <tbody>
                                    <tr v-for="p in shownPast" :key="`${p.kind}:${p.period}`">
                                        <td class="text-no-wrap">{{ dayLabel(p.date) }}</td>
                                        <td>
                                            <router-link v-if="p.id" :to="briefingPath(p.id)">{{ pastLine(p, topicTitle(p)).what }}</router-link>
                                            <span v-else>{{ pastLine(p, topicTitle(p)).what }}</span>
                                        </td>
                                        <td class="text-muted">{{ pastLine(p, topicTitle(p)).how }}<template v-if="marksLine(p)"> · {{ marksLine(p) }}</template></td>
                                    </tr>
                                </tbody>
                            </table>
                        </div>
                        <p v-else-if="pastKind === 'alert'" class="dim">No alerts yet.</p>
                        <p v-else-if="pastKind === 'topic'" class="dim">No topic updates yet.</p>
                        <p v-else class="dim">None yet. Turn briefings on, or see today’s on the page.</p>
                    </section>
                </div>

                <div class="col">
                    <section class="panel" aria-labelledby="digest">
                        <div class="panel-head">
                            <h2 id="digest">My digest</h2>
                        </div>

                        <div class="ln">
                            <div>
                                <span>Email it</span>
                                <small v-if="!s.emailOn">Off: still made every market morning and kept here, just not emailed.</small>
                                <small v-else-if="!s.confirmed">On, once your address is confirmed.</small>
                                <small v-else>Emailed at its time, and kept here.</small>
                            </div>
                            <v-switch :model-value="s.emailOn" density="compact" hide-details inset color="primary" :loading="busy('emailOn')"
                                :disabled="!s.emailOn && !(s.confirmed && s.canEmail)" aria-label="Email it" class="flex-grow-0"
                                @update:model-value="(v: boolean | null) => store.save('emailOn', { emailOn: !!v })" />
                        </div>

                        <div class="field">
                            <span id="days-label">Days</span>
                            <v-chip-group :model-value="s.days" multiple filter selected-class="text-primary" aria-labelledby="days-label"
                                @update:model-value="setDays">
                                <v-chip v-for="d in DAYS" :key="d.value" :value="d.value" variant="outlined">{{ d.title }}</v-chip>
                            </v-chip-group>
                            <v-progress-linear v-if="busy('days')" indeterminate color="primary" height="2" />
                            <small>No email on market holidays. The next one covers them.</small>
                        </div>

                        <div class="field">
                            <v-select :model-value="s.sendAt" :items="SEND_TIMES" label="Time" density="compact" variant="outlined" hide-details class="time"
                                :loading="busy('sendAt')" @update:model-value="(v: string) => store.save('sendAt', { sendAt: v })" />
                            <small>New York time. Ready half an hour before.</small>
                            <small v-if="duringTheDay">During market hours price moves wait for the close, so they come the next day.</small>
                        </div>

                        <div class="field">
                            <span id="length-label">Length</span>
                            <v-btn-toggle :model-value="s.length" density="compact" variant="outlined" divided mandatory color="primary" aria-labelledby="length-label"
                                @update:model-value="(v: number) => store.save('length', { length: v })">
                                <v-btn :value="5" class="text-none" :loading="busy('length') !== false && s.length === 5">Short: up to 5</v-btn>
                                <v-btn :value="8" class="text-none" :loading="busy('length') !== false && s.length === 8">Normal: up to 8</v-btn>
                            </v-btn-toggle>
                            <small>The rest are on the page.</small>
                        </div>

                        <div class="field">
                            <span id="sections-label">Sections</span>
                            <v-chip-group :model-value="s.sections" multiple filter column selected-class="text-primary" aria-labelledby="sections-label"
                                @update:model-value="setSections">
                                <v-chip v-for="x in SECTIONS" :key="x.value" :value="x.value" variant="outlined" :title="x.hint">{{ x.title }}</v-chip>
                            </v-chip-group>
                            <v-progress-linear v-if="busy('sections')" indeterminate color="primary" height="2" />
                            <small v-if="s.scansOn && s.sections.includes('signals')">Scanner signals come in their own email. They’re here only if that email couldn’t be sent.</small>
                        </div>

                        <div class="ln">
                            <div>
                                <span>Nothing new</span>
                                <small>{{ s.nothingNewLine ? 'On: one line on a quiet morning.' : 'Off: on a quiet morning nothing is sent.' }}</small>
                            </div>
                            <v-switch :model-value="s.nothingNewLine" density="compact" hide-details inset color="primary" :loading="busy('nothingNewLine')"
                                aria-label="A line on a quiet morning" class="flex-grow-0"
                                @update:model-value="(v: boolean | null) => store.save('nothingNewLine', { nothingNewLine: !!v })" />
                        </div>

                        <div class="ln">
                            <div>
                                <span>Amounts in the email</span>
                                <small>{{ s.showAmounts ? 'On: your dollar amounts and share counts too.' : 'Off: emails show percentages.' }} The page always has them.</small>
                            </div>
                            <v-switch :model-value="s.showAmounts" density="compact" hide-details inset color="primary" :loading="busy('showAmounts')"
                                aria-label="Amounts in the email" class="flex-grow-0"
                                @update:model-value="(v: boolean | null) => store.save('showAmounts', { showAmounts: !!v })" />
                        </div>

                        <div v-if="s.writingAvailable" class="ln">
                            <div>
                                <span>Written by the assistant</span>
                                <small v-if="s.aiWriting">
                                    On: the assistant writes a short version of each item from the facts code found. Code checks every number and date in it,
                                    and sends its own version if anything doesn’t match.
                                </small>
                                <small v-else>Off: code writes every word.</small>
                            </div>
                            <v-switch :model-value="s.aiWriting" density="compact" hide-details inset color="primary" :loading="busy('aiWriting')"
                                aria-label="Written by the assistant" class="flex-grow-0"
                                @update:model-value="(v: boolean | null) => store.save('aiWriting', { aiWriting: !!v })" />
                        </div>

                        <div class="field">
                            <span>Big move, close to close</span>
                            <div class="d-flex flex-wrap ga-3">
                                <v-text-field type="number" inputmode="decimal" suffix="%" label="Holdings" density="compact" variant="outlined" hide-details class="amount"
                                    :model-value="s.holdingMovePercent" :loading="busy('holdingMovePercent')"
                                    @change="setNumber($event, 'holdingMovePercent', 1, 25, 'A big move is 1% to 25%.')" />
                                <v-text-field type="number" inputmode="decimal" suffix="%" label="Watch list" density="compact" variant="outlined" hide-details class="amount"
                                    :model-value="s.watchMovePercent" :loading="busy('watchMovePercent')"
                                    @change="setNumber($event, 'watchMovePercent', 1, 25, 'A big move is 1% to 25%.')" />
                            </div>
                        </div>

                        <div class="field">
                            <span>Insider purchase</span>
                            <div class="d-flex flex-wrap align-center ga-3">
                                <v-text-field type="number" inputmode="decimal" prefix="$" label="At least" density="compact" variant="outlined" hide-details class="amount wide"
                                    :model-value="s.insiderMinDollars" :loading="busy('insiderMinDollars')"
                                    @change="setNumber($event, 'insiderMinDollars', 0, 100_000_000, 'Pick an amount up to $100,000,000.')" />
                                <span class="text-body-2">or</span>
                                <v-text-field type="number" inputmode="decimal" suffix="%" label="More than they held" density="compact" variant="outlined" hide-details
                                    class="amount wide" :model-value="s.insiderMinPercent" :loading="busy('insiderMinPercent')"
                                    @change="setNumber($event, 'insiderMinPercent', 0, 1000, 'Pick 0% to 1,000%.')" />
                            </div>
                        </div>

                        <div class="field">
                            <span>Portfolio limit</span>
                            <v-text-field type="number" inputmode="decimal" suffix="%" label="One stock over" density="compact" variant="outlined" hide-details
                                class="amount wide" :model-value="s.stockLimitPercent" :loading="busy('stockLimitPercent')"
                                @change="setNumber($event, 'stockLimitPercent', 5, 100, 'Pick 5% to 100%.')" />
                            <small>Said once, again after 5 more points, and when it’s back under.</small>
                        </div>
                    </section>

                    <!-- The night's scanner results, by email: written by code once the scan is done -->
                    <section v-if="s.scansAvailable" id="scanner-email" class="panel" aria-labelledby="scans-title">
                        <div class="panel-head">
                            <h2 id="scans-title">Scanner results</h2>
                            <v-switch :model-value="!!s.scansOn" density="compact" hide-details inset color="primary" :loading="busy('scansOn')"
                                :disabled="!s.scansOn && !canAlert" :label="s.scansOn ? 'On' : 'Off'" class="flex-grow-0"
                                @update:model-value="(v: boolean | null) => store.save('scansOn', { scansOn: !!v })" />
                        </div>
                        <p v-if="!s.scansOn && !canAlert" class="dim">These only come by email. Confirm your address to turn them on.</p>
                        <p v-else-if="s.scansOn && !canAlert">On, but nothing is sent until your address is confirmed again.</p>
                        <p v-else-if="s.scansOn && !switchedOn">On, but briefings are off, so nothing is sent. Turn briefings on at the top of this page.</p>
                        <p v-else class="dim">
                            {{ s.scansOn ? 'An' : 'Off. Turned on, an' }} email at 9 PM New York time on market days: new signals, how your open ones stand, and what closed.
                        </p>
                        <p v-if="s.scansOn && !s.anyScannerOn">
                            None of your scanners is on, so there’s nothing new to find. <router-link to="/markets/scanners">Turn one on</router-link>.
                        </p>
                        <p class="dim">If the scan finishes late, the email does too: until 11 PM, then at 7 AM. It’s never sent half done.</p>
                    </section>

                    <!-- Alerts (Phase 4): email only, about stocks the person holds, found and written by code -->
                    <section v-if="alertsAvailable" id="alerts" class="panel" aria-labelledby="alerts-title">
                        <div class="panel-head">
                            <h2 id="alerts-title">Alerts</h2>
                            <v-switch :model-value="s.alertsOn" density="compact" hide-details inset color="primary" :loading="busy('alertsOn')"
                                :disabled="!s.alertsOn && !canAlert" :label="s.alertsOn ? 'On' : 'Off'" class="flex-grow-0"
                                @update:model-value="(v: boolean | null) => store.save('alertsOn', { alertsOn: !!v })" />
                        </div>
                        <p v-if="!canAlert && !s.alertsOn" class="dim">Alerts only come by email. Confirm your address to turn them on.</p>
                        <p v-else-if="s.alertsOn && !canAlert" class="dim">On, but nothing is sent until your address is confirmed again.</p>
                        <p v-else-if="s.alertsOn" class="dim">
                            An email within the hour when something big happens in a stock you hold. Today: {{ s.alertsToday }} of {{ s.alertsPerDay }}.
                        </p>
                        <p v-else class="dim">Off: anything big waits for your digest.</p>

                        <div class="field">
                            <span id="alert-kinds-label">What sends one</span>
                            <v-chip-group :model-value="s.alertKinds" multiple filter column selected-class="text-primary" aria-labelledby="alert-kinds-label"
                                @update:model-value="setAlertKinds">
                                <v-chip v-for="k in ALERT_KINDS" :key="k.value" :value="k.value" variant="outlined">{{ k.title }}</v-chip>
                            </v-chip-group>
                            <v-progress-linear v-if="busy('alertKinds')" indeterminate color="primary" height="2" />
                            <small>
                                Only stocks you hold. A serious filing is an 8-K like a bankruptcy, results that can’t be relied on, or a delisting notice. A move is
                                from the last close, while the market is open, and more than three times SPY’s. One a stock a day.
                            </small>
                        </div>

                        <div class="field">
                            <v-select :model-value="s.alertsPerDay" :items="PER_DAY" label="Most a day" density="compact" variant="outlined" hide-details class="time"
                                :loading="busy('alertsPerDay')" @update:model-value="(v: number) => store.save('alertsPerDay', { alertsPerDay: v })" />
                            <small>Past that, they’re kept on this page, and your next digest says how many.</small>
                        </div>

                        <div class="field">
                            <span>Quiet hours</span>
                            <div class="d-flex flex-wrap ga-3">
                                <v-select :model-value="s.quietFrom" :items="quietFromItems" label="From" density="compact" variant="outlined" hide-details class="quiet"
                                    :loading="busy('quietFrom')" @update:model-value="(v: string) => store.save('quietFrom', { quietFrom: v })" />
                                <v-select :model-value="s.quietTo" :items="quietToItems" label="To" density="compact" variant="outlined" hide-details class="quiet"
                                    :loading="busy('quietTo')" @update:model-value="(v: string) => store.save('quietTo', { quietTo: v })" />
                            </div>
                            <small>New York time. Nothing is sent then. What happens waits for your digest, or the first check after, if no digest is emailed that day.</small>
                        </div>
                    </section>

                    <!-- Sections left out for one stock: proposed in the drawer, confirmed by the person, and put back here -->
                    <section class="panel" aria-labelledby="left-out">
                        <div class="panel-head">
                            <h2 id="left-out">Left out</h2>
                        </div>
                        <template v-if="s.mutes.length">
                            <div v-for="m in s.mutes" :key="`${m.section}:${m.symbol}`" class="ln">
                                <div>
                                    <span>{{ capital(m.words) }}</span>
                                    <small>Since {{ newYorkDay(m.createdAt) }}. A correction to something you were told still comes.</small>
                                </div>
                                <v-btn variant="text" :ripple="false" class="link text-none flex-shrink-0"
                                    :loading="store.unmuting === `${m.section}:${m.symbol}`" :disabled="!!store.unmuting"
                                    @click="store.unmute(m.section, m.symbol)">Tell me again</v-btn>
                            </div>
                        </template>
                        <p v-else class="dim">
                            Nothing is left out. To stop hearing about one kind of news for a stock, ask the assistant from a briefing, and confirm it.
                        </p>
                        <p v-if="store.muteError" class="text-body-2 text-error" role="alert">{{ store.muteError }}</p>
                    </section>

                    <section class="panel" aria-labelledby="month">
                        <div class="panel-head">
                            <h2 id="month">This month</h2>
                        </div>
                        <dl class="figs">
                            <div>
                                <dt>Briefings</dt>
                                <dd class="text-high-emphasis">{{ s.monthBriefings }}</dd>
                            </div>
                            <div>
                                <dt>Emailed</dt>
                                <dd class="text-high-emphasis">{{ s.monthEmailed }}</dd>
                            </div>
                            <div v-if="alertsAvailable && (s.alertsOn || s.monthAlerts || s.monthAlertsHeld)">
                                <dt>Alerts</dt>
                                <dd class="text-high-emphasis">{{ s.monthAlerts }}</dd>
                                <small v-if="s.monthAlertsHeld">{{ s.monthAlertsHeld }} held back</small>
                            </div>
                            <div v-if="s.writingAvailable">
                                <dt>Written by the assistant</dt>
                                <dd class="text-high-emphasis">{{ s.monthWritten }}</dd>
                                <small v-if="s.monthFallbacks">{{ s.monthFallbacks }} by code instead</small>
                            </div>
                        </dl>

                        <div v-if="s.writingAvailable" class="field">
                            <span>The assistant’s writing and topics: {{ money(s.monthSpent) }} of your {{ target(s.monthlyLimit) }} limit</span>
                            <v-progress-linear :model-value="spentPercent" :color="s.limitReached || s.siteLimitReached ? 'warning' : 'primary'" height="6" rounded
                                :aria-label="`${money(s.monthSpent)} of your ${target(s.monthlyLimit)} monthly limit`" />
                            <small v-if="s.siteLimitReached">
                                This site’s monthly limit is reached, so digests and topics are written by code, and topics don’t search the web, until {{ resets }}.
                            </small>
                            <small v-else-if="s.limitReached">
                                Your limit is reached, so digests and topics are written by code, and topics don’t search the web, until {{ resets }}. A higher
                                limit starts it again.
                            </small>
                            <small v-else>
                                At your limit, digests and topics are written by code until the 1st, topics stop searching the web, and the next email says so once.
                            </small>
                            <v-select :model-value="s.monthlyLimit" :items="limitItems" label="Monthly limit" density="compact" variant="outlined" hide-details
                                class="time mt-1" :loading="busy('monthlyLimit')" @update:model-value="(v: number) => store.save('monthlyLimit', { monthlyLimit: v })" />
                        </div>
                    </section>
                </div>
            </div>
        </template>
    </MoneyPage>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
    ALERT_KINDS, DAYS, SECTIONS, SEND_TIMES, type PastBriefing, type SettingsChange, briefingPath, dayLabel, marksLine, newYorkDay, newYorkTime, pastLine,
    timeLabel, topicIdOf,
} from '@/services/briefings.service'
import { money, monthName, target } from '@/composables/budgetFormat'
import { useBriefingsStore } from '@/store/briefings'
import { useBriefingTopicsStore } from '@/store/briefingTopics'

const store = useBriefingsStore()
const topics = useBriefingTopicsStore()
const router = useRouter()
const route = useRoute()
const s = computed(() => store.settings)
const code = ref('')

/** The color of a box's moving line, or false when it's saved */
const busy = (key: string) => store.saving.includes(key) && 'primary'

const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)

/** A pause shows as off; turning them on clears it */
const switchedOn = computed(() => !!s.value?.on && (!s.value.pausedReason || store.saving.includes('on')))

const emailing = computed(() => !!s.value && s.value.emailOn && s.value.confirmed && s.value.canEmail)

/** A host from before alerts sends no quiet-hour choices */
const alertsAvailable = computed(() => !!s.value?.quietFromChoices.length)

/** Alerts are only emails, so the address has to be confirmed */
const canAlert = computed(() => !!s.value && s.value.confirmed && s.value.canEmail)

const PER_DAY = [1, 2, 3, 4, 5]
const quietFromItems = computed(() => (s.value?.quietFromChoices ?? []).map(v => ({ value: v, title: timeLabel(v) })))
const quietToItems = computed(() => (s.value?.quietToChoices ?? []).map(v => ({ value: v, title: timeLabel(v) })))

/** The past list shows all, digests (with previews), alerts, topic updates, or scanner results */
const pastKind = ref<'all' | 'digest' | 'alert' | 'topic' | 'scan'>('all')
const hasAlerts = computed(() => !!s.value?.past.some(p => p.kind === 'alert'))
const hasTopics = computed(() => !!s.value?.past.some(p => p.kind === 'topic'))
const hasScans = computed(() => !!s.value?.past.some(p => p.kind === 'scan'))
const kindGroup = (p: PastBriefing) => p.kind === 'alert' || p.kind === 'scan' ? p.kind : p.kind === 'topic' || p.kind === 'topic-preview' ? 'topic' : 'digest'
const shownPast = computed(() => (s.value?.past ?? []).filter(p => pastKind.value === 'all' || kindGroup(p) === pastKind.value))

/** A topic update's title, while the topic is still there */
const topicTitle = (p: PastBriefing) => {
    if (p.kind !== 'topic' && p.kind !== 'topic-preview') return null
    const id = topicIdOf(p)
    return topics.data?.topics.find(x => x.id === id)?.reading.title ?? null
}

/** Between the open and the close, the day's moves aren't final */
const duringTheDay = computed(() => !!s.value && s.value.sendAt >= '09:30' && s.value.sendAt < '16:00')

/** How much of the month's limit the assistant's writing has used, for the bar */
const spentPercent = computed(() => !s.value || s.value.monthlyLimit <= 0 ? 0 : Math.min(100, s.value.monthSpent / s.value.monthlyLimit * 100))

/** The limits the site allows, and the person's own if the site's is now lower */
const limitItems = computed(() => {
    if (!s.value) return []
    const values = [...new Set([...s.value.limitChoices, s.value.monthlyLimit])].filter(v => v > 0).sort((a, b) => a - b)
    return values.map(v => ({ value: v, title: target(v) }))
})

/** "February 1": when the limit starts again */
const resets = computed(() => {
    const [, m, d] = (s.value?.limitResetsOn ?? '').split('-').map(Number)
    return m ? `${monthName(m)} ${d}` : 'the 1st'
})

function setDays (days: string[]) {
    if (!days.length) {
        store.saveError = 'Pick at least one day, or turn briefings off.'
        return
    }
    store.save('days', { days })
}

function setAlertKinds (kinds: string[]) {
    if (!kinds.length) {
        store.saveError = 'Pick at least one kind of alert, or turn alerts off.'
        return
    }
    store.save('alertKinds', { alertKinds: kinds })
}

function setSections (sections: string[]) {
    if (!sections.length) {
        store.saveError = 'Pick at least one section.'
        return
    }
    store.save('sections', { sections })
}

type NumberField = 'holdingMovePercent' | 'watchMovePercent' | 'insiderMinDollars' | 'insiderMinPercent' | 'stockLimitPercent'

/** A box saves when it's left; a value out of range is put back, with why */
function setNumber (e: Event, field: NumberField, min: number, max: number, problem: string) {
    const input = e.target as HTMLInputElement
    const value = input.value === '' ? NaN : Number(input.value)
    const old = s.value![field]
    if (Number.isNaN(value) || value < min || value > max) {
        input.value = String(old)
        store.saveError = problem
        return
    }
    if (value === old) return
    store.save(field, { [field]: value } as SettingsChange)
}

async function confirmCode () {
    if (await store.confirm(code.value)) code.value = ''
}

async function seeToday () {
    const made = await store.preview()
    if (made?.id) router.push(briefingPath(made.id))
}

onMounted(async () => {
    await store.load()
    // The settings link in an alert or a scanner email: the panel is there only once the settings are in
    if (route.hash === '#alerts' || route.hash === '#scanner-email') {
        await nextTick()
        document.getElementById(route.hash.slice(1))?.scrollIntoView({ behavior: 'smooth' })
    }
})
</script>

<style scoped>
.address {
    display: grid;
    gap: 8px;
    justify-items: start;
}

.field {
    display: grid;
    gap: 6px;
    padding: 10px 0;
    border-top: 1px solid rgb(var(--v-theme-border));
}

.field small {
    font-size: 0.875rem;
    color: rgb(var(--v-theme-subtle));
}

.code {
    max-width: 140px;
}

.time {
    max-width: 200px;
}

.quiet {
    max-width: 150px;
}

#alerts,
#scanner-email {
    scroll-margin-top: 72px;
}

.amount {
    max-width: 130px;
    font-variant-numeric: tabular-nums;
}

.amount.wide {
    max-width: 190px;
}
</style>
