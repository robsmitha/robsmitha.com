<!-- What's coming up in Markets: the economy's reports (FRED) and the earnings reports of what is held and watched
     (Finnhub), in one list by date. With `limit`, only the soonest, for the Investments page; without it, a search
     and pages of 10, both in the page (SearchList). The dates are the server's; this only puts them in order. -->
<template>
    <div class="calendar">
        <v-skeleton-loader v-if="!ready" type="list-item-two-line, list-item-two-line, list-item-two-line" />
        <template v-else>
            <!-- On its own page, a search and pages of 10; the months group what's on the page -->
            <SearchList :items="rows" :text="searchText" :searchable="!limit" label="Search the calendar" :noun="['date', 'dates']">
                <template #default="{ items }">
                    <div v-if="items.length" class="calendar">
                        <template v-for="group in groupsOf(items)" :key="group.month">
                            <p v-if="!limit" class="month font-mono text-caption text-uppercase text-medium-emphasis mb-0">{{ group.label }}</p>
                            <ul class="plain">
                                <li v-for="r in group.rows" :key="r.id" class="ln">
                                    <div>
                                        <span class="text-high-emphasis">
                                            <span class="day">{{ dayDate(r.date) }}</span>
                                            <template v-if="r.symbol">
                                                <router-link :to="stockPath(r.symbol)" class="sym-link font-weight-bold">{{ r.symbol }}</router-link> reports
                                            </template>
                                            <template v-else>{{ r.name }}</template>
                                        </span>
                                        <small v-if="r.note">{{ r.note }}</small>
                                    </div>
                                    <span class="tag text-medium-emphasis">{{ r.tag }}</span>
                                </li>
                            </ul>
                        </template>
                    </div>
                </template>
            </SearchList>
            <p v-if="!rows.length && !pending" class="dim mb-0">Nothing dated in the next 90 days.</p>

            <template v-if="!limit">
                <p v-if="undatedReports.length" class="dim mb-0">
                    Next date not posted yet: {{ undatedReports.join(', ') }}.
                    <template v-if="fedUndated">
                        <a href="https://www.federalreserve.gov/monetarypolicy/fomccalendars.htm" target="_blank" rel="noopener">The Fed’s calendar</a>.
                    </template>
                </p>
                <p v-if="earnings?.noDate.length" class="dim mb-0">No earnings date in the next 90 days: {{ earnings.noDate.join(', ') }}.</p>
            </template>
            <p v-if="earnings?.pending" class="dim mb-0">Some earnings dates are still coming from Finnhub.</p>
            <p v-if="earningsError" class="dim mb-0">{{ earningsError }}</p>
            <p v-if="economyError || economy?.providerDown" class="dim mb-0">The economy’s report dates couldn’t be loaded. Try again later.</p>
        </template>
    </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { dayDate, money, monthLabel } from '@/composables/budgetFormat'
import { stockPath, type Earnings, type Economy, type UpcomingEarnings } from '@/services/investments.service'

const props = defineProps<{
    earnings: Earnings | null
    economy: Economy | null
    earningsError?: string | null
    economyError?: string | null
    /** Only the soonest few, not grouped by month */
    limit?: number
}>()

type Row = { id: string, date: string, name: string, symbol: string | null, note: string | null, tag: string }

/** Shown once both have answered, or failed, so the list doesn't reorder under someone reading it */
const ready = computed(() => (props.earnings || props.earningsError) && (props.economy || props.economyError))
const pending = computed(() => !!props.earnings?.pending)

const rows = computed<Row[]>(() => {
    const reports: Row[] = (props.economy?.providerDown ? [] : props.economy?.coming ?? [])
        .filter(r => r.date)
        .map(r => ({
            id: `report-${r.key}`,
            date: r.date!,
            name: r.name,
            symbol: null,
            note: r.key === 'fed' ? '2:00 PM ET' : '8:30 AM ET',
            tag: 'Economy',
        }))
    const reporting: Row[] = (props.earnings?.upcoming ?? []).map(e => ({
        id: `earnings-${e.symbol}`,
        date: e.date,
        name: e.name,
        symbol: e.symbol,
        note: [hourText(e.hour), e.epsExpected == null ? null : `${money(e.epsExpected)} a share expected`].filter(Boolean).join(' · ') || e.name,
        tag: e.owned ? 'You hold it' : 'Watching',
    }))
    // Dates are yyyy-mm-dd, so they sort as text; on the same day the economy's reports come first
    const all = [...reports, ...reporting].sort((a, b) => a.date.localeCompare(b.date) || (a.symbol ? 1 : 0) - (b.symbol ? 1 : 0))
    return props.limit ? all.slice(0, props.limit) : all
})

/** The rows on a page under their months, in the order they came */
function groupsOf (page: Row[]) {
    const list: { month: string, label: string, rows: Row[] }[] = []
    for (const r of page) {
        const month = r.date.slice(0, 7)
        const last = list[list.length - 1]
        if (last?.month === month) last.rows.push(r)
        else list.push({ month, label: monthLabel(month), rows: [r] })
    }
    return list
}

/** What a date can be found by: the report or company, its symbol, the note, the tag, and the day and month as shown.
    An earnings row's name is the company's, so "nvidia" finds NVDA. */
const searchText = (r: Row) => [r.name, r.symbol ?? '', r.note ?? '', r.tag, r.symbol ? 'earnings reports' : 'economy',
    dayDate(r.date), monthLabel(r.date.slice(0, 7))].join(' ')

const undated = computed(() => props.economy?.providerDown ? [] : (props.economy?.coming ?? []).filter(r => !r.date))
const undatedReports = computed(() => undated.value.map(r => r.name))
const fedUndated = computed(() => undated.value.some(r => r.key === 'fed'))

function hourText (hour: UpcomingEarnings['hour']) {
    return hour === 'before-open' ? 'Before the open' : hour === 'after-close' ? 'After the close' : null
}
</script>

<style scoped>
.calendar {
    display: grid;
    gap: 10px;
}

.month {
    letter-spacing: 0.08em;
    padding-top: 6px;
}

.day {
    display: inline-block;
    min-width: 7.5em;
    font-weight: 600;
}
</style>
