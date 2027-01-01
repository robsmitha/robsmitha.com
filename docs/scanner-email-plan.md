# The scanner email

Status: built, not released (planned as Elysian 0.0.172).

## What it is

An email with the night's scanner results, so there's no need to sign in and look. It is its own briefing, kind `scan`,
with its own switch on `/markets/briefings` ("Scanner results"), its own stop link and its own page. It's off until it's
turned on, and needs a confirmed address and briefings on.

## When it goes

All times are New York's, on market days. The scan usually finishes about 8:45 PM.

| The scan finishes | The email goes |
|---|---|
| By 9 PM | 9 PM |
| 9 PM to 11 PM | As soon as it's done |
| Later | 7 AM |
| After the next 9:30 AM open | Not at all: the digest brings it |

Nothing is built before the scan has finished (`ScanRun.FinishedAt`), so it's never half done. One row per person and
trading day, so it goes once. A night with nothing new still sends a short email that says so and lists what is open. With
no scanner on and no signal open, nothing is sent.

## What it says, in order

1. Worth a look before the open: up to three, stocks you hold first, then open signals near the price where they count as
   wrong, then signals that need a price to start.
2. New signals: what was found, the three prices (wrong, now, target), when it starts, what's against it, what's coming, and
   the scanner's past record. At most six; the rest are counted.
3. Still open, closest to ending first. 4. Closed since the last one. 5. The market, and what was checked.

Code writes every word from saved facts; no model is called. Facts, never what to do. A record under the scanners' own
minimum says it's too few to tell.

## With the morning digest

Both use the same record of what a person has been told (`BriefingSent`), so a signal is told once. While the email is on and
its night's email is still to come, the digest leaves signals out. If the email couldn't be sent, or may not have arrived,
the digest carries them.

## Where it lives (Elysian)

`BriefingScans` (timing and words), `BriefingScanEmail` (the email), `GetScanBriefingFactsQuery` (the person's own live
signals), `BriefingBuilder.BuildScanAsync`, and the sweep in `SendDueBriefingsCommand`. One new column,
`BriefingSettings.ScansOn`. No new host function: the sweep that runs every five minutes does it.

Site: `ScanBriefing.vue`, `MarketsBriefing.vue`, `MarketsBriefings.vue`, `BriefingStop.vue`.

## Release order

Elysian 0.0.172, then `elysian-platform/scripts/elysian-0.0.172-migrations.sql` (the owner), the host's version, the site.
