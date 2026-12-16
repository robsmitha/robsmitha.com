<!-- What a trade is tied to in its member's record (docs/congress-trades-plan.md, "Rules for linking"), in three
     looks that never resemble each other: the links found, "Nothing found" (every check was made), and "Not checked"
     with why. Facts and dates only: the words come from the server. -->
<template>
    <div class="related">
        <ul v-if="related.state === 'links'" class="plain d-flex flex-column ga-2">
            <li v-for="(l, i) in related.links" :key="i" class="d-flex ga-2">
                <v-icon :icon="l.kind === 'lobbying' ? 'mdi-file-document-outline' : 'mdi-account-group-outline'" size="16" class="mt-1 text-primary" />
                <div>
                    <span class="text-body-2 text-high-emphasis">{{ l.basis }}</span>
                    <small v-if="l.billTitle">
                        <a v-if="billLink(l.billUrl)" :href="l.billUrl!" target="_blank" rel="noopener noreferrer">{{ l.bill }}</a>
                        <template v-else>{{ l.bill }}</template>: {{ l.billTitle }}
                    </small>
                    <small v-if="l.vote">
                        Voted {{ l.vote.cast ?? '—' }} on
                        <a v-if="voteLink(l.vote.url)" :href="l.vote.url!" target="_blank" rel="noopener noreferrer">{{ voteLabel(l.vote) }}</a>
                        <template v-else>{{ voteLabel(l.vote) }}</template>,
                        {{ fullDate(l.vote.date) }}<template v-if="l.daysFromVote != null">; traded {{ distance(l.daysFromVote) }}</template>
                    </small>
                    <small v-if="l.note">{{ l.note }}</small>
                    <small v-if="reportLink(l.reportUrl)"><a :href="l.reportUrl!" target="_blank" rel="noopener noreferrer">The lobbying report</a></small>
                </div>
            </li>
        </ul>
        <span v-else-if="related.state === 'none'" class="state state--none text-body-2">
            <v-icon icon="mdi-check" size="14" />Nothing found
        </span>
        <span v-else class="state state--unchecked text-body-2">
            <v-icon icon="mdi-help-circle-outline" size="14" />Not checked<template v-if="related.reason">: {{ related.reason }}</template>
        </span>
    </div>
</template>

<script setup lang="ts">
import { billLink, fullDate, type Related, reportLink, voteLabel, voteLink } from '@/services/congressTrades.service'

defineProps<{ related: Related }>()

const distance = (days: number) =>
  days === 0 ? 'the same day' : `${Math.abs(days)} ${Math.abs(days) === 1 ? 'day' : 'days'} ${days > 0 ? 'after' : 'before'} the vote`
</script>

<style scoped>
.related small {
    display: block;
    color: rgb(var(--v-theme-subtle));
    font-size: 0.8125rem;
}

.state {
    display: inline-flex;
    gap: 4px;
    align-items: center;
    padding: 1px 8px;
    border-radius: 4px;
}

/* Checked: a quiet solid outline */
.state--none {
    color: rgb(var(--v-theme-subtle));
    border: 1px solid rgb(var(--v-theme-border));
}

/* Not checked: dashed and in italics, so it never reads as "nothing found" */
.state--unchecked {
    font-style: italic;
    color: rgb(var(--v-theme-subtle));
    border: 1px dashed rgb(var(--v-theme-border));
}
</style>
