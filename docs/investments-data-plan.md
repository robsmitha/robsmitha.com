# Investments: more data

Status (2026-12-15):
- **Phases 5 and 6 shipped as Elysian 0.0.135.** `/api/health` reports it, the app settings resolve, and `main` is
  merged in all three repos: Elysian 20770a5, elysian-platform 270faf7 and robsmitha.com d17a72b.
- **Phase 7 shipped as Elysian 0.0.136.**
- **Phases 8 to 10** are still plans.

See "Progress" and the Phase 7 section.

This plan follows [investments-plan.md](investments-plan.md),
whose four phases have all shipped: health reports Elysian 0.0.134, and `main` in all three repos has
`feature/investments-stock` merged (Elysian 9e79fc4, elysian-platform 0dd72d1, robsmitha.com 428295e). So
shipping phases 3 and 4 is not a step here. That plan stays the record of what was built; this one picks up
after it.

Step one of Phases 5 and 6 ran on 2026-12-15, with both keys in Key Vault; the results are under each phase. Two
checks are still open, and neither changes the design:
- Massive's grouped call for the same day, run after 8:30 PM ET on a weekday.
- Finnhub's first saved closes against Massive's bars, after the Dec 15 close job.

## Progress

**Built on 2026-12-15, Phases 5 and 6, as one release (Elysian 0.0.135).** Each repo had the work on
`feature/market-history`:
- **Elysian:** the code, the tests and the `AddMarketHistory` migration.
- **elysian-platform:** `scripts/elysian-0.0.135-migrations.sql`, the version bump, `QueueMarketHistory`,
  `GetEconomy`, the Bicep settings and the telemetry warning in `Program.cs`.
- **robsmitha.com:** the stock page's price history and dividends, and the economy panel.

What was checked, and how:
- **Elysian:** `dotnet test` passed all 2,930 tests. The new ones are MarketHistoryTests (22), MassiveClientTests
  (9), FredClientTests (9) and EconomyTests (10), plus additions to the limiter, close-job, stock-page, catalog
  and job tests. All of them run offline against fake Massive and FRED clients.
- **The SQL:** the 0.0.135 script ran twice on a LocalDB copy brought up to `AddWatchList`, and both runs
  succeeded. Rows written the old way got `Provider` 'finnhub' and `Source` 'inferred'.
- **The host:** it built against a local Debug pack (`0.0.135-local.1`), and its 153 tests passed. The local
  package was deleted afterward. A Release pack fails locally because it needs ImageSharp's licence, which only
  CI has. The built host contains `GetEconomy` and `QueueMarketHistory`.
- **The site:** `yarn build` passed, `yarn lint:theme` passed, and ESLint was clean on the files touched. The
  page's types match the backend's models field for field. The pages were looked at in light and dark at 375 px,
  using a temporary fixture that has since been removed.
- **Not checked:** anything against real Massive or FRED through the host, and the signed-in pages on the live
  site. Both wait for the release.

How the build differs from the plan below:
- **A fifth history state, `unavailable`.** A symbol whose backfill failed 5 times shows it, and the job tries it
  again after 30 days. `not-on-massive` is kept for a symbol Massive says it doesn't have.
- **A split is saved only once its date has passed.** Massive lists splits announced for the future, and a
  future split would have divided the closes before it happened.
- **The backfill asks up to today** but keeps only bars up to the newest day that's out. A same-day bar from
  before the close is never saved.
- **Splits and dividends are checked for 7 days back each day, and 90 days back on Saturdays.** The longer
  Saturday check picks up a record Massive added late.
- **The job's timer is `0 4-59/10 * * * *`**, every 10 minutes from 4 past the hour, so it doesn't land on the
  same minutes as the five-minute sweeps.
- **No warming of the economy in the evening close job.** The series are fresh for only 6 hours, so whatever
  the evening run saved would have expired by morning. The first visit of the day pays for it instead: 6 series
  and 2 or 3 report-date calls, all at once, in about a second.
- **The report dates are two windows, not one.** One window covers 35 days back with
  `include_release_dates_with_no_data=false`, which gives "out Dec 10" and needs 2 pages. The other covers 90
  days ahead with `true`. Each window pages up to 3 times. They are saved as every date of the four releases,
  and the panel works out "last out" and "next" from them at 8:30 AM ET.
- **Freshness ends when a report comes out.** A series stays fresh for the earlier of 6 hours and 8:35 AM ET on
  its report's day, and the calendar for the earlier of 24 hours and the next report. The new number and its
  "out" date therefore change together.
- **`FomcCalendar`** lists the decision days for 2026 and 2027, plus Jan 26, 2028, copied from the Fed's
  calendar page (updated Dec 9, 2026). When the list runs out, "Fed decision" shows with no date.

**Shipped on 2026-12-15.** The order was: Elysian tagged v0.0.135, the owner ran the SQL, the app settings were
set with `az` (the two keys show as Resolved), the host deployed, and then the site. What's left for Phases 5
and 6 is the KQL check after a few nights, to confirm the job finished its backfill and that nothing logged a key
or a URL.

| Phase | Adds | Source | Size |
|---|---|---|---|
| 5 | Two years of daily closes, real splits, dividends | Massive (formerly Polygon.io), free plan | Large: all three repos, one migration |
| 6 | The economy: four numbers and the reports coming up | FRED (St. Louis Fed) | Medium: no SQL |
| 7 | Company filings (8-K) in "Worth a look" and on each stock page | SEC EDGAR | Medium: built, not shipped |
| 8 | Your trades and dividends received | Plaid `/investments/transactions/get` | Large (outline) |
| 9 | Did my picks beat the index? | Phases 5 and 8 | Medium (outline) |
| 10 | Maybe later: what your funds hold, Congress trades | Alpha Vantage; Congress disclosures | Outline, mostly "not yet" |

## Answered

The owner answered these on 2026-12-15. Nothing else needs an answer before Phase 5 starts. The checks in each
phase's step one can still change details.

1. **Only the owner signs in and opens `/investments`.** Massive's market data terms say the license "does not
   permit you to share Information with anyone else", and Finnhub's free key is for personal use too. The
   `investments` module is on the `robsmitha` tenant only, and only the owner uses it, so no owner-only check is
   added. If anyone else is ever given `budget.read` there, or another tenant gets `investments`, an owner-only
   check comes first (see Phase 5's risks).
2. **FRED's key may go in the query string, under the exception in Phase 6.** FRED's version 2 API takes the key in
   a header, but it has one endpoint (all of a release's series at once) and no release calendar, so it can't serve
   this panel. Version 1 takes the key only as `api_key=` in the URL. The exception covers FRED only:
   - A handler adds the key at the last moment.
   - The key is never logged.
   - A query in Application Insights checks for it after the deploy.

   Phase 6's step one still tests whether version 1 accepts the header. If it does, the exception isn't used.
3. **Dividends ship in Phase 5.**
   - They're saved from the same calls as splits.
   - The stock page shows one line: "Pays $0.26 a quarter. Last went ex-dividend Nov 10."
   - Charting them or adding them to returns waits for Phase 9.
4. **Fed meeting dates are a list kept by hand.**
   - FRED has no calendar of Fed meetings, and the Fed publishes them a year ahead on federalreserve.gov, with no
     API.
   - A short list goes in Elysian (`FomcCalendar.cs`), updated once a year when the Fed posts the next year.
   - When the list runs out, the panel says "Next Fed meeting: not listed yet" and links the Fed's calendar.

## Where this differs from what was asked

- **Massive's grouped daily bars come at 8:15 PM ET, not after midnight.** Massive's knowledge base says "a trading
  day's bars can be requested from 8:15 PM Eastern Time that day" on the free plan
  ([article](https://massive.com/knowledge-base/article/on-the-free-basic-plan-when-can-i-pull-the-previous-trading-days-data)).
  It is still a new job, separate from `market-closes`, as asked. The job tries every 10 minutes from 8:30 PM ET
  and treats a 403 as "not yet", so it is right under either rule. Step one checks which rule the key gets.
- **Massive's splits and dividends endpoints moved.** `/v3/reference/splits` and `/v3/reference/dividends` were
  deprecated on 2026-02-18 in favor of `/stocks/v1/splits` and `/stocks/v1/dividends`
  ([blog](https://www.massive.com/blog/new-splits-and-dividends-endpoints)). The plan uses the new ones.
- **Massive's base URL is `https://api.massive.com`.** `api.polygon.io` still works, but Massive says it will be
  phased out ([blog](https://massive.com/blog/polygon-is-now-massive)).
- **One job does all of Massive's work.** A single tenant job, `market-history`, runs every 10 minutes. Each run
  backfills symbols that are waiting, fetches the newest grouped day once it's out, and checks splits and dividends
  once a day. A run with nothing to do makes no calls. Two jobs would only add a second timer that needs the same
  limiter.

## What exists today (read from the code, 2026-12-15)

The code wins where it and the old plan differ. What Phase 5 builds on:

- **`SaveMarketClosesCommand`** (tenant job `market-closes`, timer `0 30 20-23 * * 1-5` UTC, so 3:30 to 6:30 PM EST
  or 4:30 to 7:30 PM EDT):
  - It saves Finnhub's quote price as today's close (`Source = quote`), for `HoldingLots.TenantSymbolsAsync`. That
    covers holdings that can be priced live, every watch list, and SPY.
  - `UsePreviousClose` reads today's `pc`, Finnhub's previous close:
    - It corrects yesterday's saved close when they are within 2%.
    - It fills one missed weekday (`Source = previous-close`).
    - When saved ÷ `pc` is within 1.5% of a common ratio, it records an inferred `MarketSplit` and corrects nothing.
  - It then warms metrics and earnings, and deletes `MarketDataCache` rows not fetched for 90 days.
- **Closes are raw.** A quote is the price that day, and `pc` on a normal day is that day's official close. Only on
  a split day is `pc` adjusted, which is how a split is noticed; that `pc` is never saved. So every saved
  `MarketClose` is in the shares of its own day. This is what makes raw prices from Massive fit without converting
  anything.
- **The stock page** (`GetInvestmentStockQuery`):
  - It reads one year of closes and splits (`IMarketData.GetClosesAsync`).
  - `InvestmentStock.Closes` divides each close by the product of every split factor dated after it, and lists gaps
    of more than one weekday.
  - The page says "Closes we’ve saved", "Adjusted for splits" and "Price history is a paid Finnhub feature, so this
    line grows by one close a day".
- **`MarketApiLimiter`** is Finnhub's alone: 55 a minute, 25 a second, and a job ceiling of 35. It counts in
  `MarketApiCall` under the app lock `market-api-calls`. `BlockAsync` fills the window after a 429.
- **Keys:**
  - `FinnhubTokenHandler` puts the key in a header and refuses a request with `token=` in its URL.
  - The HttpClient is registered with `.RemoveAllLoggers()`, so the factory's request log never writes a URL.
  - `FinnhubSettings` comes through `IOptions`, from Key Vault reference `finnhub-api-key` in `infra/main.bicep`.
- **Application Insights.** The Function App's worker doesn't reference the Application Insights worker SDK
  (`functions/ElysianFunctions.csproj` has none). So the worker sends no dependency telemetry of its own, and its
  outgoing URLs reach Application Insights only through `ILogger` lines. This matters for FRED (Phase 6).
- **Plaid** (for Phase 8):
  - A brokerage is linked with `products: ["investments"]` (`PlaidService.CreateLinkTokenAsync`).
  - Only `investments/holdings/get` is called.
  - The webhook handles `HOLDINGS / DEFAULT_UPDATE` and nothing for investment transactions.
- **Alerts** (`AlertKinds`): new-low, new-high, reported, near-high, big-move, at most 5, ranked as in the old plan.

## For every provider

These hold for Massive, FRED, and everything in the outlines.

- **Its own interface and client in Elysian.** Each is a typed `HttpClient` with its own handler, settings class
  bound with `IOptions`, timeout and `.RemoveAllLoggers()`. Each client logs its own line, naming the endpoint and
  the status but never the URL.
- **Its own limit.** `MarketApiLimiter` becomes per provider (Phase 5). Each provider has its own count, ceiling
  and app lock, so Massive's 5 a minute never waits on Finnhub's 55, and a 429 from one blocks only that one.
- **Its own cache.** Saved answers go in `MarketDataCache` under endpoint names that start with the provider
  (`fred-series`). History goes in its own tables.
- **Its key** is a Key Vault secret, referenced in `infra/main.bicep` and read through `IOptions`. It is never
  printed, never pasted, and never in a URL, with Phase 6's one exception (answer 2).
- **The existing rules still hold:**
  - Shared market tables hold nothing personal, and `MarketDataCatalogTests` covers every new one.
  - No symbol or key is ever written to a log: counts only.
  - Every request sits under `Features/Investments`, so the `investments` module gates it.
  - Each panel works when its provider is down: it shows the last saved answer with its date, or says the
    provider isn't answering, and the rest of the page loads.
- **Terms are read before building,** and the links are in "Terms relied on" at the end. A required credit line
  is shown on the page.
- **Checking the key is the first step of every phase.** You run the commands given and paste the results.
  The commands read the key from Key Vault into a variable and never print it.

---

## Phase 5: two years of price history (Massive)

### What it does

- **Two years at once.** The stock page's chart goes back two years for every holding, watch list stock and SPY,
  instead of starting on Dec 15, 2026, the first evening the close job ran (it deployed late on Dec 14, after that evening's runs).
- **Splits are facts, not guesses.** They come from Massive's split records, so a split shows on the right day
  even if the close job was down.
- **A missed evening mends itself.** Massive's grouped day fills any close Finnhub missed, however long the gap.
- **Finnhub keeps its job.** It still gives live quotes, and the evening close job keeps saving today's close
  around 4:30 PM ET, so the chart has today the same night.

### Step one: check the key (nothing ships)

1. **You:** make a free Massive account and copy the key. Put it in Key Vault as `massive-api-key`. This prompts
   for the key without showing it, and `-o none` stops `az` from printing the secret back:

   ```powershell
   $s = Read-Host 'Massive API key' -AsSecureString
   $k = [Runtime.InteropServices.Marshal]::PtrToStringAuto([Runtime.InteropServices.Marshal]::SecureStringToBSTR($s))
   az keyvault secret set --vault-name kv-elysian-rkm72g5ewkfc6 --name massive-api-key --value $k -o none
   Remove-Variable k, s
   az keyvault secret show --vault-name kv-elysian-rkm72g5ewkfc6 --name massive-api-key --query "attributes.updated" -o tsv
   ```

   The last line prints only when the secret was saved, not its value. Phase 6's `fred-api-key` is set the same way.
2. **You:** run the check below in PowerShell. Two runs give the most:
   - one after 8:30 PM ET on a weekday, so the grouped call for that same day is tested;
   - one the next morning.

   Change `$mine` to your own symbols if you like. Each run writes `massive-check-<time>.json` to Downloads, with
   any occurrence of the key replaced by `[key]`. Paste the path or the contents.

```powershell
# Massive free plan check. Reads the key from Key Vault into a variable and never prints it. About 4 minutes.
$kv   = 'kv-elysian-rkm72g5ewkfc6'
$key  = az keyvault secret show --vault-name $kv --name massive-api-key --query value -o tsv
$mine = @('AAPL', 'MSFT', 'VTI', 'SPY', 'BRK.B', 'VFIAX')
$today = (Get-Date).ToString('yyyy-MM-dd')
$from2 = (Get-Date).AddYears(-2).AddDays(1).ToString('yyyy-MM-dd')
$tooOld = (Get-Date).AddYears(-2).AddDays(-20).ToString('yyyy-MM-dd')
$out = [ordered]@{ ranAt = (Get-Date).ToString('o'); calls = @() }

# Variables before "?" in a URL are written $($name): PowerShell allows "?" in a variable name, so "$today?x" is one name.
# -Raw hands the text to $Keep unparsed: Windows PowerShell's ConvertFrom-Json can't read a grouped day (several MB).
function Invoke-Massive([string]$Name, [string]$Url, [scriptblock]$Keep, [switch]$Raw) {
    $started = Get-Date
    $row = [ordered]@{ name = $Name; path = ([Uri]$Url).PathAndQuery; host = ([Uri]$Url).Host }
    try {
        $r = Invoke-WebRequest -Uri $Url -Headers @{ Authorization = "Bearer $key" } -UseBasicParsing -TimeoutSec 60
        $row.status = [int]$r.StatusCode
        $row.bytes = $r.RawContentLength
        $row.limitHeaders = @{}
        foreach ($h in $r.Headers.Keys) { if ($h -match 'rate|retry|limit|remaining') { $row.limitHeaders[$h] = $r.Headers[$h] } }
        $body = if ($Raw) { $r.Content } else { $r.Content | ConvertFrom-Json }
        $row.body = if ($Keep) { & $Keep $body } else { $body }
    } catch {
        $row.status = if ($_.Exception.Response) { [int]$_.Exception.Response.StatusCode } else { -1 }
        $row.error = "$($_.ErrorDetails.Message)"
        $row.exception = $_.Exception.Message
    }
    $row.ms = [int]((Get-Date) - $started).TotalMilliseconds
    $script:out.calls += $row
    Start-Sleep -Seconds 13   # stay under 5 a minute
}

$ends = { param($b) [ordered]@{ resultsCount = $b.resultsCount; adjusted = $b.adjusted; nextUrl = [bool]$b.next_url; first = $b.results | Select-Object -First 2; last = $b.results | Select-Object -Last 3 } }
$base = 'https://api.massive.com'

# 1. Two years of raw daily bars for one stock, and what happens just past two years
Invoke-Massive 'range-raw-2y' "$base/v2/aggs/ticker/AAPL/range/1/day/$from2/$($today)?adjusted=false&sort=asc&limit=50000" $ends
Invoke-Massive 'range-too-old' "$base/v2/aggs/ticker/AAPL/range/1/day/$tooOld/$($from2)?adjusted=false&sort=asc&limit=50000" $ends

# 2. Your symbols, last 10 days raw (a mutual fund and a class share show how unknown tickers answer)
foreach ($s in $mine) {
    $f = (Get-Date).AddDays(-14).ToString('yyyy-MM-dd')
    Invoke-Massive "range-$s" "$base/v2/aggs/ticker/$([Uri]::EscapeDataString($s))/range/1/day/$f/$($today)?adjusted=false&sort=asc" $ends
}

# 3. A recent split: find one, then compare raw and adjusted bars around it
Invoke-Massive 'splits-recent' "$base/stocks/v1/splits?execution_date.gte=$((Get-Date).AddMonths(-6).ToString('yyyy-MM-dd'))&execution_date.lte=$((Get-Date).AddDays(-14).ToString('yyyy-MM-dd'))&adjustment_type=forward_split&ticker.any_of=$((@('NVDA','AVGO','WMT','CMG','LRCX','SMCI','ORLY','FAST','IBKR','TSCO','APH','NFLX','NOW','MSTR','COST','AZO') -join ','))&limit=10" { param($b) $b }
if (-not (($out.calls | Where-Object { $_.name -eq 'splits-recent' }).body.results)) {
    Invoke-Massive 'splits-recent-any' "$base/stocks/v1/splits?execution_date.gte=$((Get-Date).AddMonths(-6).ToString('yyyy-MM-dd'))&execution_date.lte=$((Get-Date).AddDays(-14).ToString('yyyy-MM-dd'))&adjustment_type=forward_split&limit=10" { param($b) $b }
}
$split = ($out.calls | Where-Object { $_.name -like 'splits-recent*' }).body.results | Select-Object -First 1
if ($split) {
    $d = [DateTime]::Parse($split.execution_date)
    $a = $d.AddDays(-7).ToString('yyyy-MM-dd'); $z = $d.AddDays(7).ToString('yyyy-MM-dd')
    Invoke-Massive "split-raw-$($split.ticker)" "$base/v2/aggs/ticker/$($split.ticker)/range/1/day/$a/$($z)?adjusted=false&sort=asc" { param($b) $b.results | Select-Object t, c }
    Invoke-Massive "split-adjusted-$($split.ticker)" "$base/v2/aggs/ticker/$($split.ticker)/range/1/day/$a/$($z)?sort=asc" { param($b) $b.results | Select-Object t, c }
}

# 4. Splits and dividends for several symbols in one call each
Invoke-Massive 'splits-mine' "$base/stocks/v1/splits?ticker.any_of=$($mine -join ',')&limit=100" { param($b) $b }
Invoke-Massive 'dividends-mine' "$base/stocks/v1/dividends?ticker.any_of=$($mine -join ',')&ex_dividend_date.gte=$((Get-Date).AddMonths(-4).ToString('yyyy-MM-dd'))&limit=100" { param($b) $b }

# 5. Grouped daily: the last trading day, and today (403 before it's out)
$prev = (Get-Date).AddDays(-1); while ($prev.DayOfWeek -in 'Saturday', 'Sunday') { $prev = $prev.AddDays(-1) }
$pick = { param($text) [ordered]@{
    resultsCount = if ($text -match '"resultsCount":(\d+)') { [int]$Matches[1] } else { $null }
    adjusted = if ($text -match '"adjusted":(true|false)') { $Matches[1] } else { $null }
    mine = foreach ($s in $mine) { if ($text -match ('\{[^{}]*"T":"' + [regex]::Escape($s) + '"[^{}]*\}')) { $Matches[0] } } } }
Invoke-Massive 'grouped-previous' "$base/v2/aggs/grouped/locale/us/market/stocks/$($prev.ToString('yyyy-MM-dd'))?adjusted=false" $pick -Raw
Invoke-Massive 'grouped-today' "$base/v2/aggs/grouped/locale/us/market/stocks/$($today)?adjusted=false" $pick -Raw

# 6. The old host, still answering?
Invoke-Massive 'old-host' "https://api.polygon.io/v2/aggs/ticker/AAPL/prev?adjusted=false" { param($b) $b.status }

# 7. The limit: six quick calls, to see the 429 and its headers
foreach ($i in 1..6) {
    $started = Get-Date
    try { $r = Invoke-WebRequest -Uri "$base/v2/aggs/ticker/SPY/prev" -Headers @{ Authorization = "Bearer $key" } -UseBasicParsing; $s = [int]$r.StatusCode; $hd = $r.Headers }
    catch { $s = [int]$_.Exception.Response.StatusCode; $hd = $_.Exception.Response.Headers }
    $out.calls += [ordered]@{ name = "burst-$i"; status = $s; retryAfter = "$($hd['Retry-After'])"; ms = [int]((Get-Date) - $started).TotalMilliseconds }
}

$json = $out | ConvertTo-Json -Depth 8
$json = $json -replace [regex]::Escape($key), '[key]'
$file = Join-Path $HOME "Downloads\massive-check-$((Get-Date).ToString('yyyyMMdd-HHmm')).json"
$json | Out-File -Encoding utf8 $file
Remove-Variable key
"Wrote $file"
```

3. **You:** run this SQL on production and paste the rows. It shows the closes Finnhub has saved, so they can be
   compared with Massive's raw bars for the same days. Run it after the close job's first evening (Dec 15, from
   4:30 PM ET). On the morning of Dec 15 it returned nothing, because the job had deployed after Dec 14's runs.
   Then run the check script again after 8:30 PM ET, so its grouped call for the same day can be compared:

```sql
SELECT Symbol, TradingDate, Close, Source FROM MarketClose
WHERE Symbol IN ('AAPL', 'MSFT', 'VTI', 'SPY') ORDER BY Symbol, TradingDate;
SELECT * FROM MarketSplit;
```

What each result decides:

| Check | If it's as expected | If not |
|---|---|---|
| `range-raw-2y` returns about 500 bars with `adjusted: false` and no `nextUrl` | One call backfills a symbol | Follow `next_url`. Each page is a call |
| `range-too-old` | Shows where the 2 years stop (an error, or bars only from the boundary) | The backfill starts a week inside the boundary either way |
| Your symbols | Stocks and ETFs return bars. VFIAX (a mutual fund) returns none | A fund with none is marked "not on Massive", and its chart keeps the closes Finnhub saves (none for a mutual fund, as today) |
| `split-raw` vs `split-adjusted` | Raw jumps by the ratio on `execution_date`, adjusted doesn't | If raw is already adjusted, the plan switches to Massive's adjusted bars (see "Splits") |
| `splits-mine`, `dividends-mine` | One call covers many symbols (`ticker.any_of`) | One call per symbol: slower backfill, still fine |
| `grouped-today` | 200 after 8:15 PM ET, 403 `NOT_AUTHORIZED` before | If 403 until midnight, nothing changes but the first useful run time |
| Finnhub's saved closes against Massive's raw `c` | Equal to the cent on the days `pc` corrected; within a few cents on the newest day | A bigger gap would mean Finnhub isn't raw, and the plan would need rethinking. Not expected |
| `burst-6` | 429 | The real limit is higher, and the plan keeps 4 a minute anyway |
| `old-host` | Any answer | Only tells us if `api.polygon.io` is a fallback. The plan doesn't use it |

#### Results (run 2026-12-15, 1:54 AM ET)

`massive-check-20261215-0154.json`, plus a raw-against-adjusted comparison for SNDK run by hand. Everything
answered as the plan expects, with these findings:

| Check | What came back | What it changes |
|---|---|---|
| `range-raw-2y` (AAPL) | 200 in 0.5 s, 55 KB: **500 bars** from 2024-12-16 to 2026-12-14, `adjusted: false`, no `next_url` | One call backfills a symbol, as planned |
| `range-too-old` | 200 with only the bar for 2024-12-16. **Massive cuts the range at 2 years without an error** | The backfill asks from exactly 2 years back. The 7-day margin is dropped |
| Your symbols | AAPL, MSFT, VTI, SPY and **`BRK.B` (with the dot)** each returned 10 bars. **VFIAX returned 200 with 0 bars** | No rename map is needed for class shares. "No bars and a 200 is not on Massive" is right for mutual funds |
| Raw against adjusted (SNDK, 8-for-1 on 2026-11-20) | Raw: 755.16 on Nov 19, then 79.24 on Nov 20. Adjusted: 94.395 on Nov 19 (755.16 ÷ 8) | **Raw bars are raw.** The plan stays on raw bars and Massive's splits |
| `splits-mine` | One call for six symbols. AAPL's 4-for-1 is `split_from 1, split_to 4` (factor = `split_to ÷ split_from`). Records go back to 2014, past 2 years | Factor rule confirmed. The first backfill can ask for every split since 2 years back |
| `dividends-mine` | One call for six symbols. AAPL: ex-date 2026-11-12, paid 2026-11-16, $0.27, `frequency 4`, `distribution_type recurring` | Fields as planned |
| `grouped-previous` (Dec 14) | 200 in 4 s, **1.39 MB, 12,714 bars**, all of your symbols present except VFIAX | As planned. Windows PowerShell couldn't parse it as JSON; Elysian streams it |
| `grouped-today` (Dec 15, before the open) | 403 `NOT_AUTHORIZED`: "Attempted to request today's data before end of day" | "403 means not out yet" is right. **Whether it opens at 8:15 PM ET is still untested**: run the check again after 8:30 PM ET on a weekday |
| The limit | Calls 4–6 of a burst got **429**, five calls into the rolling minute. **No `Retry-After`**. The `x-ratelimit-*` headers show other numbers (100000000) that don't reflect the 5 | 5 a minute confirmed. After a 429 the limiter blocks Massive for a full minute. The `x-ratelimit-*` headers are ignored |
| `old-host` | `api.polygon.io` answered | Not used. `api.massive.com` stays the base URL |
| Finnhub's saved closes | None yet: the close job deployed after Dec 14's runs, so its first evening is Dec 15 | Compare after Dec 15's close job (the SQL above) |

Two details for the code, found in the replies:
- **`T` and `t` are both fields.** In a grouped bar, `T` is the ticker and `t` is the time. Elysian's
  `FinnhubClient` reads with `ReadFromJsonAsync`, whose web defaults ignore case, and that would make the two
  collide. `MassiveClient` uses its own `JsonSerializerOptions` with `PropertyNameCaseInsensitive = false`, and a
  test reads a real grouped bar.
- **A bar's day is the UTC date of `t`, not its New York date.**
  - Range bars came with `t` at 05:00 UTC for 2024-12-16, which is midnight ET.
  - The bar for 2026-12-14 came with `t` at 02:00 UTC on Dec 14, which is 9 PM ET on Dec 13. Its close (332.67)
    matches the grouped bar for Dec 14.
  - So the New York date would be a day early for the newer bars, and the UTC date is right for both.
  - Grouped bars use the date that was asked for, since their `t` (01:00 UTC Dec 15) is past the day.
  - A test uses these three values. The backfill also refuses a bar that lands on a weekend, and counts it in the
    job's line.

### Decisions

| Decision | Choice | Why |
|---|---|---|
| Raw or adjusted bars | **Raw** (`adjusted=false`), with splits from Massive applied when the chart is drawn | Every close already saved is raw (see "What exists today"), so both sources fit in one column. Adjusted bars are adjusted as of the day they're fetched, so a split after the backfill would need two years of rows rewritten, and Finnhub's raw rows would no longer match them. Raw also keeps the close job's split check working, because it compares a raw close with the adjusted `pc`. |
| Who calls Massive | **Only the `market-history` job.** No page ever calls it | 5 a minute can't serve a page. A page reads saved closes and, when a backfill is waiting, says so. |
| Which source wins on a close | **Massive**, then Finnhub's `previous-close`, then Finnhub's `quote` | Massive's bar is the consolidated official close, saved a few hours after Finnhub's 4:30 PM quote. Finnhub's evening row is there so the chart has today right away, and Massive replaces it that night. |
| Splits | Massive's records replace inferred ones | A record beats a guess. The close job's guess stays for the hours before Massive's record arrives. |
| Which symbols | Holdings that can be priced live, every watch list, and SPY: the same set as the close job (`TenantSymbolsAsync`) | The close job already proves the set. A stock page opened for a symbol that is neither held nor watched isn't backfilled; it says "Watch it to load two years of closes". Otherwise browsing could queue any number of calls. |
| How long a symbol stays tracked | 90 days after it was last held or watched | The same rule that forgets `MarketDataCache` rows. Its closes are kept, as today. |
| The limit | 4 a minute, all for the job | One under Massive's 5, for drift in how it counts its minute. Finnhub's rule (55 of 60) is the same idea. |
| Dividends | Saved in Phase 5, one line on the stock page (answer 3) | They come with the splits checks for 2 more calls a day, and Phase 9 needs them. |

### Splits, in detail

- **Factor.** `MarketSplit.Factor` is old price ÷ new price. Massive gives `split_from` and `split_to`; a 4-for-1
  split is `split_from 1, split_to 4`, so the factor is `split_to ÷ split_from` = 4, and a 1-for-10 reverse split
  is 0.1. Step one's split check confirms this. `stock_dividend` records are saved the same way, because they
  change the share count the same way.
- **One source per split.**
  - `MarketSplit` gains `Source`: `inferred` (the close job) or `massive`.
  - When the job saves a Massive split, it deletes any `inferred` row for that symbol dated within 5 trading days.
    So a split is never applied twice.
  - The close job's own check stays. On the evening of a split it records an `inferred` row, so the chart is right
    that night. Massive's record replaces it within a day.
- **A split after the backfill.**
  - Each night's run asks `/stocks/v1/splits?ticker.any_of=…&execution_date.gte=<7 days ago>` (one call per 50
    symbols) and saves any new record.
  - Old closes are never rewritten. The chart divides every close dated before the split by its factor, Massive's
    and Finnhub's alike, because both are raw.
  - A split Massive records late (more than 7 days after it happened) would be missed. So once a week the run also
    asks for the last 90 days.
- **Applied once.** `InvestmentStock.Closes` is unchanged: each close is divided by the product of the factors dated
  after it. A test saves raw closes on both sides of a split from both sources, plus an inferred and a Massive row
  for the same split, and checks the chart is flat across it.
- **Finnhub's saved closes fit.**
  - They are raw, as above. The SQL in step one confirms it against Massive's raw bars.
  - `UsePreviousClose` changes in one place: it never corrects a row whose `Source` is `massive`.
  - It still fills a missed day when there is no row, and Massive overwrites that row the same night.

### The `market-history` job

- **Name and timer.**
  - Tenant job `market-history`, for tenants with the `investments` module, runs `SaveMarketHistoryCommand`.
  - Timer `QueueMarketHistory`, `TenantJobCatalog.MarketHistoryCron = "0 5-55/10 * * * *"`, every 10 minutes,
    offset from the other timers.
  - Like `market-closes`, the data it saves is shared, so a second tenant's run finds the work done.
- **Each run, in order** (one run works for at most 4 minutes, then leaves the rest for the next run, so runs never
  overlap):
  1. **Track.** Read `TenantSymbolsAsync`. Insert new symbols into `MarketHistorySymbol` (waiting), and set
     `NeededAt` on known ones once a day. SQL only, no calls.
  2. **The newest grouped day.**
     - The newest trading day is today after 8:30 PM ET on a weekday, otherwise the weekday before.
     - If it isn't in `MarketHistoryDay`, ask `/v2/aggs/grouped/locale/us/market/stocks/{date}?adjusted=false`
       (one call).
     - Save the bars for tracked symbols whose backfill is done, and record the day with how many bars were saved.
     - A 403 means not out yet: stop this step until the next run.
     - A day with no results is a holiday: record it with 0 bars, so it isn't asked again.
     - The response (12,714 rows and 1.39 MB on Dec 14) is read as a stream and dropped after the run.
  3. **Missed days.** Up to 3 weekdays in the last 30 days that aren't in `MarketHistoryDay` and come after the job
     started, oldest first, one call each. A night the job was down mends itself the next evening.
  4. **Splits and dividends,** once a day after step 2 succeeds.
     - Ask `/stocks/v1/splits` and `/stocks/v1/dividends` for all tracked symbols with `ticker.any_of`, from 7 days
       back, or 90 days back on Saturdays.
     - Dividends are asked with no end date, so declared future ex-dates come too.
     - 2 calls per 50 symbols.
  5. **Backfill.**
     - Take waiting symbols, SPY first, then by `NeededAt`.
     - For each, ask `/v2/aggs/ticker/{s}/range/1/day/{from}/{to}?adjusted=false&sort=asc&limit=50000`, where
       `from` is exactly 2 years back (Massive cuts the range there without an error) and `to` is the newest
       trading day whose data is out.
     - Then one splits call and one dividends call for the whole batch.
     - About 14 symbols a run. 50 symbols take about 40 minutes after the first deploy; a new watch list stock
       takes at most about 15 minutes.
- **Saving a bar.**
  - Upsert `MarketClose (Symbol, TradingDate)` with `Close = c`, `Source = massive`, `SavedAt`. Volume and the
    other fields aren't kept: the pages don't use them.
  - When it replaces a Finnhub row that differs by more than 2%, and the ratio is not a split ratio, the job
    counts it in its line ("3 closes differed from Finnhub's by more than 2%"). It still keeps Massive's.
- **Not on Massive.**
  - No bars and a 200 marks the symbol `not-found`, tried again after 30 days. Mutual funds will land here.
  - A 404 does the same.
  - Other errors count `Attempts` and wait 1, 2, then 4 hours. After 5 attempts it waits 30 days.
- **Ticker spelling.** Massive writes class shares with a dot (`BRK.B`), as Finnhub does: step one got BRK.B's
  bars by that name. Symbols are normalized as today, and no rename map is needed.
- **Its line for the log.** Counts only, for example: "history: grouped Dec 15 (48 bars); backfilled 14, 36
  waiting; 1 split, 3 dividends". No symbols.

### The limiter, per provider

`MarketApiLimiter` becomes per provider rather than a second copy, because the window, the app lock and the block
are the same logic with different numbers.

- **The provider.** `enum MarketProvider { Finnhub, Massive, Fred }`. The limits live in a static
  `ProviderLimits` map:

  | Provider | Per minute | Per second | Job ceiling |
  |---|---|---|---|
  | Finnhub | 55 | 25 | 35 (as today) |
  | Massive | 4 | 1 | 4 |
  | Fred (Phase 6) | 100 | 10 | 60 |

- **The count.** `MarketApiCall` gains `Provider` (nvarchar(20), default `finnhub`, so existing rows are Finnhub's),
  with an index on (`Provider`, `At`).
- **The lock.** One app lock per provider: `market-api-calls:massive` and so on. Finnhub's stays `market-api-calls`,
  so an instance on the old package and one on the new can't both take Finnhub's last call during the deploy.
- **The calls.** `TakeAsync`, `BlockAsync` and `TimeUntilRoomAsync` take the provider. Finnhub's callers pass
  `MarketProvider.Finnhub`; the change is mechanical.
- **Tests.** The existing limiter tests run unchanged for Finnhub. New tests:
  - Massive's count doesn't use Finnhub's room.
  - Massive's block doesn't stop Finnhub.
  - 4 a minute holds across two scopes.

### Tables (one migration, `AddMarketHistory`)

All shared (no tenant, no RLS), in `PlatformContext`, created by `ElysianContext`'s migrations, and added to
`MarketDataCatalogTests`.

| Table | Change | Holds |
|---|---|---|
| `MarketClose` | none (`Source` gains the value `massive`) | |
| `MarketSplit` | + `Source` nvarchar(20) not null, default `inferred` | Which split rows are Massive's records |
| `MarketDividend` | new. Key `Id` (Massive's id, nvarchar(64)); index (`Symbol`, `ExDividendDate`) | `Symbol`, `ExDividendDate`, `PayDate?`, `RecordDate?`, `DeclarationDate?`, `CashAmount` decimal(18,6), `Currency` nvarchar(3), `Frequency` int, `DistributionType` nvarchar(20), `SavedAt` |
| `MarketHistorySymbol` | new. Key `Symbol` | `State` (waiting, done, not-found, failed), `NeededAt`, `BackfilledFrom?`, `BackfilledAt?`, `Attempts`, `NextTryAt?` |
| `MarketHistoryDay` | new. Key `TradingDate` | `Bars` int, `FetchedAt` |
| `MarketApiCall` | + `Provider` nvarchar(20) not null, default `finnhub`; index (`Provider`, `At`) | |

There are no tenant rows, so the script needs no session context. Size: two years for 50 symbols is about 25,000
`MarketClose` rows.

### Elysian files

- `src/Infrastructure/Settings/MassiveSettings.cs`: `BaseUrl` (default `https://api.massive.com/`) and `ApiKey`.
- `src/Infrastructure/Services/Market/MassiveTokenHandler.cs`: sets `Authorization: Bearer <key>` and refuses any
  request whose query contains `apikey=` (any case), as `FinnhubTokenHandler` refuses `token=`.
- `src/Infrastructure/Services/Market/MassiveClient.cs`:
  - Calls: `GetDailyBarsAsync(symbol, from, to)`, `GetGroupedDayAsync(date, wanted)`, which streams and keeps
    only `wanted`, `GetSplitsAsync(symbols, from)` and `GetDividendsAsync(symbols, from)`.
  - Results in the same shape as `FinnhubResult`, with a 403 `NOT_AUTHORIZED` read as "not out yet".
  - It reads JSON with case-sensitive options, because `T` and `t` are different fields. A bar's day is the UTC
    date of `t` (see step one's results).
  - Timeout 60 seconds for the grouped call and 15 for the rest.
- `src/Domain/Responses/Massive/MassiveResponses.cs`: only the fields used.
- `src/Application/Interfaces/IMarketHistory.cs`: `IMassiveClient`, and `IMarketHistory`, which holds the save
  rules so the command stays short.
- `src/Infrastructure/Services/Market/MarketHistoryService.cs`.
- `src/Infrastructure/Services/Market/MarketApiLimiter.cs`: per provider, as above.
- `src/Domain/Data/MarketData.cs`:
  - New and changed entities.
  - Comments to correct: `MarketClose` ("The free market data plan has no price history…"), `MarketSplit` ("split
    data is a paid feature"), `MarketApiCall` ("the market data provider").
- `src/Application/Features/Investments/Commands/SaveMarketHistoryCommand.cs` (new).
- `src/Application/Features/Investments/Commands/SaveMarketClosesCommand.cs`:
  - Its summary loses "these closes are the only history the charts will ever have".
  - `UsePreviousClose` skips `massive` rows.
  - Nothing else changes.
- `src/Application/Features/Platform/TenantJobs.cs`: `MarketHistory = "market-history"`, `MarketHistoryCron`, and
  its catalog line.
- `src/Application/Features/Investments/Queries/GetInvestmentStockQuery.cs`:
  - Closes from 2 years back.
  - A `History` part: `State` (ready, loading, not-on-massive, not-tracked), `From` and `ReadyInMinutes`.
  - The latest and next dividend.
  - `RefreshAfterSeconds` is 120 while a backfill is waiting, even when the market is closed.
- `src/Application/Features/Investments/Models/InvestmentModels.cs`: `HistoryModel` and `DividendModel`.
- `src/Infrastructure/DependencyInjection.cs`: `AddInvestmentFeatures` registers Massive's settings, handler,
  client (`.RemoveAllLoggers()`) and the history service.
- A migration and `elysian-platform/scripts/elysian-0.0.135-migrations.sql`.

### The page (robsmitha.com)

- **The panel.** "Closes we’ve saved" becomes **"Price history"**, with "Daily closes, adjusted for splits" on the
  right.
- **Range.** A `v-btn-toggle` above the chart: 1M, 3M, 6M, 1Y and 2Y.
  - The default is 1Y.
  - A range longer than the saved closes is disabled.
  - The server sends all two years (about 500 points, about 15 KB) and the page slices them, so changing the range
    makes no request.
  - `CloseChart.vue` keeps its gaps, hollow live point, average-cost line and crosshair. For 500 points the hover
    finds the nearest point by date.
- **The line under the chart,** in place of "Price history is a paid Finnhub feature, so this line grows by one
  close a day":
  - Ready: "Closes from Massive. Today’s close is added after 4 PM from Finnhub and checked against Massive’s that
    night."
  - Gaps: "Breaks in the line are days without a close."
  - A split: "Closes before Jun 10 are divided by 10 for a 10-for-1 split." Splits are now worded from the ratio.
- **While a backfill is waiting** (`History.State = loading`):
  - The chart shows the closes saved so far.
  - The line above it reads "Loading two years of closes. This takes about 10 minutes for a new stock." It uses
    `ReadyInMinutes`, rounded up to 5.
  - The page asks again every 2 minutes. When the history arrives, the chart redraws, keeping the chosen range.
- **Not on Massive.** "Massive doesn’t have daily closes for VFIAX. This shows the closes saved since Dec 15."
  Nothing more is said for a mutual fund, which has no closes, as today.
- **Not tracked** (a symbol neither held nor watched): "Watch VTWO to load two years of closes", with the page's
  existing Watch button.
- **Dividends.** One line under Key numbers, for a stock or fund that pays:
  - "Pays $0.26 a quarter. Last went ex-dividend Nov 10, paid Nov 13."
  - When the next ex-date is declared, "Next: ex-dividend Feb 9."
  - Special dividends are named as such. A stock that pays none shows nothing.
- **Also changing:** `views/InvestmentStock.vue`, `components/Financial/CloseChart.vue`, `services/investments.service.ts`
  (`History` and `Dividend` types) and `store/investmentStock.ts` (the 2-minute refresh while loading).
- **Checks.** 375 px, light and dark. `yarn lint:theme` already covers the view.

### Tests (Elysian)

- **`MassiveClientTests`:**
  - The URLs: the range with `adjusted=false&sort=asc&limit=50000`, grouped, splits and dividends with `any_of`.
  - The Bearer header. A request with `apiKey=` in its URL is refused.
  - A 403 `NOT_AUTHORIZED` is read as "not out yet".
  - The base URL is `api.massive.com`.
- **`MarketApiLimiterTests`:** the existing ones, plus the per-provider tests above.
- **`MarketHistoryTests`** (new, with a `FakeMassive` in `MarketTestKit` that records what was asked):
  - **Backfill:**
    - It saves raw closes as `massive` and replaces `quote` and `previous-close` rows.
    - SPY goes first, and at most 4 calls a minute are made.
    - A new watch list symbol is tracked on the next run.
  - **Grouped days:**
    - It saves only tracked, backfilled symbols.
    - A 403 leaves the day for the next run and makes no further grouped call that run.
    - A holiday is recorded with 0 bars and not asked again.
    - A missed day is fetched next run, at most 3 a run, and none from before the job started.
  - **Splits:**
    - A Massive split deletes the inferred row within 5 days.
    - A split after the backfill adjusts both sources' older closes once (the flat-chart test).
    - Reverse splits and `stock_dividend` records are saved.
  - **Not on Massive:** a fund with no bars is marked `not-found`, then tried again after 30 days.
  - **Precedence:** after Massive's bar is saved, the close job's `pc` correction leaves it alone.
  - **Pages never call Massive:** after `GetInvestmentStockQuery` and `GetInvestmentsQuery`, `FakeMassive.Asked` is
    empty.
  - **Nothing in logs:** a test logger sees no symbol and no key in any line the job writes.
- **`StockPageTests`:**
  - It reads two years.
  - Each `History` state: ready, loading with minutes, not-on-massive, not-tracked.
  - The dividend line's latest and next.
  - 120 seconds while loading.
- **`SaveMarketClosesTests`:** all pass, plus one test that a `massive` row isn't corrected.
- **`MarketDataCatalogTests`:** the three new tables, and no personal column.
- **Host** (`tests/ElysianFunctions.Tests`): the timer's cron is `TenantJobCatalog.MarketHistoryCron`, and the
  settings bind.

### Release, by repo, in order

1. **You:** step one. Put `massive-api-key` in Key Vault, run the check, run the SQL, and paste both results. I
   adjust the plan if anything differs.
2. **Elysian**, on `feature/market-history`:
   - Write the code, tests and migration, and generate the 0.0.135 script.
   - `dotnet test` must pass.
   - Build and test the host against a local pack.
3. **Release Elysian v0.0.135** when you say ship. Then check the publish with
   `dotnet package search Elysian --exact-match`.
4. **You:** run `elysian-0.0.135-migrations.sql` on production.
5. **elysian-platform**, on `feature/market-history`:
   - Bump to 0.0.135.
   - Add `QueueMarketHistory` in `TenantJobFunctions.cs`.
   - In `infra/main.bicep`, add `{ setting: 'MassiveSettings__ApiKey', secret: 'massive-api-key' }` to the
     secrets, and `{ name: 'MassiveSettings__BaseUrl', value: 'https://api.massive.com/' }`.
   - Add `QueueMarketHistory` to the comment listing robsmitha.com's functions (line 141 today).
   - Run the host build and tests.
   - **You:** apply Bicep, or give the go-ahead for the two `az functionapp config appsettings set` lines.
   - Merge and push.
6. **Check:**
   - `/api/health` shows 0.0.135.
   - `QueueMarketHistory` is in the function list.
   - Within 15 minutes the job's line shows backfilled symbols.
   - `SELECT Source, COUNT(*) FROM MarketClose GROUP BY Source` shows `massive` rows growing.
7. **robsmitha.com,** on `feature/market-history`:
   - Build the page.
   - Run `yarn build`, `yarn lint:theme` and ESLint.
   - Do a visual check with a two-year fixture at 375 px, light and dark.
   - Merge and push.
8. **You, signed in:**
   - A held stock shows 2Y.
   - A new watch list stock shows "Loading two years…", then the line.
   - A stock that split in the last two years is flat across the split.
   - A mutual fund says it isn't on Massive.

### Risks

- **The free plan can change.** Every Massive call is from the job, so a refusal stops history growing and the page
  keeps what's saved. It also keeps Finnhub's evening close, as today.
- **Massive's terms are for one person's personal use** (answer 1: only the owner uses `/investments`). If anyone
  else is ever given `budget.read` in the robsmitha tenant, or another tenant gets `investments`, Massive's data
  would be shown to them. An owner-only check on every investments endpoint has to come first. A line in
  elysian-platform's tenant setup docs says so where modules are granted.
- **The 2-year boundary moves every day,** so the oldest close in the chart is from when the backfill ran. Older
  closes are kept, so the line grows past 2 years over time. The 2Y button shows the last 2 years.
- **A grouped day is a few MB.** It is streamed and only the wanted rows are kept, so memory stays small. A
  60-second timeout fails the step, and the next run tries again.
- **A split Massive records late,** after the weekly 90-day look, would be missed. The close job's inferred split
  still covers the evening it happens.

---

## Phase 6: the economy (FRED)

### What it does

A panel on `/investments`, after "Coming up" and before News, titled **"The economy"**. It has four figures and a
short list of the reports that move markets. The values below are placeholders; the page shows FRED's.

| Figure | Series | Shown as | Its date |
|---|---|---|---|
| The Fed's rate | `DFEDTARL` and `DFEDTARU` (the target range, which is what the Fed announces) | "x.xx% to x.xx%" | "Set Dec 10": the day the range last changed, found by reading back through the daily series |
| 10-year Treasury | `DGS10` | "x.xx%" | "Dec 12", the newest business day; with "a year earlier x.xx%" |
| Inflation | `CPIAUCSL` with `units=pc1` (FRED works out the change from a year before; the page doesn't) | "x.x%" | "Prices in November against a year before. Without food and energy x.x%" (`CPILFESL`, `pc1`), "out Dec 10" |
| Unemployment | `UNRATE` | "x.x%" | "November, out Dec 4" |

Why these:
- They are what a stock holder hears about: the rate the Fed sets, what a safe 10-year loan pays, how fast prices
  rise, and how many people are out of work.
- They are all in the public domain (BLS and the Fed Board).
- The effective rate (`DFF`) is left out because it sits inside the target range, and the range is what the news
  quotes.

**Coming up** lists the next date of each, at most five rows, soonest first, with times in ET:

| Report | Where the date comes from | Time |
|---|---|---|
| Inflation (CPI) | FRED release 10, Consumer Price Index | 8:30 AM ET |
| Jobs report | FRED release 50, Employment Situation | 8:30 AM ET |
| Spending and PCE inflation | FRED release 54, Personal Income and Outlays | 8:30 AM ET |
| GDP | FRED release 53, Gross Domestic Product | 8:30 AM ET |
| Fed decision | `FomcCalendar.cs`, kept by hand (answer 4). FRED's release 101 only marks when its series were updated | 2:00 PM ET |

Every other FRED release is left out: they rarely move the market.

Under the panel, as FRED's terms require: "This product uses the FRED® API but is not endorsed or certified by the
Federal Reserve Bank of St. Louis." It links FRED's terms, and gives the source line "Source: U.S. Bureau of Labor
Statistics and Federal Reserve Board, via FRED".

### The key in the URL: the exception

FRED's version 1 takes the key only as `api_key=` in the query string
([api_key](https://fred.stlouisfed.org/docs/api/api_key.html)).

Version 2 takes `Authorization: Bearer`, but it has one endpoint, `fred/v2/release/observations`. That returns every
series in a release, and the CPI and jobs releases have hundreds each. It has no series filter, no `units` and no
release dates ([v2 index](https://fred.stlouisfed.org/docs/api/fred/v2/index.html)). So version 2 isn't enough.

Other sources were rejected. BLS's own API takes its key in a POST body, but it covers only two of the four numbers,
so the panel would need four providers instead of one.

The exception (answer 2):

- **Only FRED, only one handler.**
  - `FredKeyHandler` adds `api_key` to the URL as the very last step before the request leaves.
  - `FredClient` builds URLs without the key, so every URL it can log, put in an exception or return is keyless.
  - The handler adds the key only when the host is exactly `api.stlouisfed.org` over https. Any other host throws
    before sending, so a wrong `BaseUrl` can't send the key elsewhere.
- **No logging of requests.**
  - The client is registered with `.RemoveAllLoggers()`, so `IHttpClientFactory` never writes "Start processing
    HTTP request GET <url>".
  - `FredClient` logs its own line: the series or release id and the status, no URL.
- **No redirects.** `AllowAutoRedirect = false`. FRED doesn't redirect, so a 3xx is a failure, and a `Location`
  echoing the query is never followed or logged.
- **Error messages.**
  - FRED's `error_message` is never logged or returned. The client keeps only the status code.
  - Network exceptions are caught in the client and replaced with a result that names the series. Their messages
    can't carry the URL: .NET's `HttpRequestException` and timeouts don't include it, and a test checks that
    `ToString()` of every failure contains no key.
- **Application Insights.**
  - The worker has no Application Insights SDK, so there is no dependency telemetry with URLs. The only path in is
    `ILogger`, covered above.
  - A comment goes in elysian-platform's `functions/Program.cs` at the logging setup. It says that adding the
    worker SDK or OpenTelemetry would record outgoing URLs, including FRED's key, so either needs a processor that
    drops `api_key` first.
  - After the deploy, you run this KQL in Application Insights; it should return nothing:

    ```kusto
    union traces, exceptions, requests, dependencies
    | where timestamp > ago(7d)
    | where * has "api_key" or * has "stlouisfed"
    | take 20
    ```
- **The key itself.** Key Vault secret `fred-api-key`, in Bicep as `FredSettings__ApiKey`, read through `IOptions`.
  FRED asks you to report a key that's misused, so if it ever shows up somewhere, replace it and tell them.

### Step one: check the key (nothing ships)

1. **You:** request a FRED key (free, at fredaccount.stlouisfed.org) and put it in Key Vault as `fred-api-key`.
2. **You:** run this and paste the file. The first call checks whether version 1 takes the header after all; if it
   does, the exception isn't needed.

```powershell
# FRED check. Reads the key from Key Vault into a variable and never prints it.
$kv  = 'kv-elysian-rkm72g5ewkfc6'
$key = az keyvault secret show --vault-name $kv --name fred-api-key --query value -o tsv
$out = [ordered]@{ ranAt = (Get-Date).ToString('o'); calls = @() }
$v1  = 'https://api.stlouisfed.org/fred'

# -Raw hands the text to $Keep unparsed, for a reply too big for Windows PowerShell's ConvertFrom-Json
function Invoke-Fred([string]$Name, [string]$Url, [hashtable]$Headers = @{}, [scriptblock]$Keep, [switch]$Raw) {
    $row = [ordered]@{ name = $Name; path = (([Uri]$Url).AbsolutePath) }
    try {
        $r = Invoke-WebRequest -Uri $Url -Headers $Headers -UseBasicParsing -TimeoutSec 30
        $row.status = [int]$r.StatusCode
        $row.limitHeaders = @{}
        foreach ($h in $r.Headers.Keys) { if ($h -match 'rate|retry|limit|remaining') { $row.limitHeaders[$h] = $r.Headers[$h] } }
        $row.bytes = $r.RawContentLength
        $body = if ($Raw) { $r.Content } else { $r.Content | ConvertFrom-Json }
        $row.body = if ($Keep) { & $Keep $body } else { $body }
    } catch {
        $row.status = if ($_.Exception.Response) { [int]$_.Exception.Response.StatusCode } else { -1 }
        $row.error = "$($_.ErrorDetails.Message)"
        $row.exception = $_.Exception.Message
    }
    $script:out.calls += $row
}

# 1. Does version 1 take the key in a header? (expected: 400 without api_key)
Invoke-Fred 'v1-header-only' "$v1/series/observations?series_id=DGS10&file_type=json&sort_order=desc&limit=1" @{ Authorization = "Bearer $key" }
# 2. Version 2 with the header: what comes back for one release (expected: 200, all CPI series)
Invoke-Fred 'v2-release-10' "$v1/v2/release/observations?release_id=10&limit=3" @{ Authorization = "Bearer $key" } { param($t) $t.Substring(0, [Math]::Min(1500, $t.Length)) } -Raw

# 3. The six series, newest three observations each
$series = @(
    @{ id = 'DFEDTARU'; q = '' }, @{ id = 'DFEDTARL'; q = '' }, @{ id = 'DGS10'; q = '' },
    @{ id = 'CPIAUCSL'; q = '&units=pc1' }, @{ id = 'CPILFESL'; q = '&units=pc1' }, @{ id = 'UNRATE'; q = '' })
foreach ($s in $series) {
    Invoke-Fred "obs-$($s.id)" "$v1/series/observations?series_id=$($s.id)$($s.q)&file_type=json&sort_order=desc&limit=3&api_key=$key" @{} { param($b) $b.observations }
}
Invoke-Fred 'series-CPIAUCSL' "$v1/series?series_id=CPIAUCSL&file_type=json&api_key=$key" @{} { param($b) $b.seriess | Select-Object id, title, frequency, units, last_updated }

# 4. Release dates, including the ones still to come
$start = (Get-Date).AddDays(-45).ToString('yyyy-MM-dd')
foreach ($rid in 10, 50, 53, 54, 101) {
    Invoke-Fred "dates-$rid" "$v1/release/dates?release_id=$rid&realtime_start=$start&realtime_end=9999-12-31&include_release_dates_with_no_data=true&sort_order=asc&limit=20&file_type=json&api_key=$key" @{} { param($b) $b.release_dates }
}
Invoke-Fred 'release-names' "$v1/releases?file_type=json&limit=200&api_key=$key" @{} { param($b) $b.releases | Where-Object { $_.id -in 10, 50, 53, 54, 101 } | Select-Object id, name }

$json = ($out | ConvertTo-Json -Depth 8) -replace [regex]::Escape($key), '[key]'
$file = Join-Path $HOME "Downloads\fred-check-$((Get-Date).ToString('yyyyMMdd-HHmm')).json"
$json | Out-File -Encoding utf8 $file
Remove-Variable key
"Wrote $file"
```

PowerShell keeps `$key` as literal text in its history, not the key itself. The file has every occurrence of the key
replaced.

What decides what:

| Check | Expected | If not |
|---|---|---|
| `v1-header-only` | 400 (no key) | 200 means version 1 takes the header: drop the exception and use the header |
| `dates-10/50/53/54` | Future dates for the next few months | If only past dates come, "Coming up" shows the last date and "next date not posted yet". The plan stays |
| `dates-101` | Few or none ahead | Confirms the Fed list must be kept by hand |
| `obs-CPIAUCSL` with `pc1` | Percent values, about 2 to 4 | If the units are wrong, the plan asks for `lin` and the server works out the year's change in Elysian |
| Release names | 10 Consumer Price Index, 50 Employment Situation, 53 Gross Domestic Product, 54 Personal Income and Outlays | Use the ids the names match |

#### Results (run 2026-12-15, 1:51 AM ET)

`fred-check-20261215-0151.json`, plus three ways of asking for release dates, run by hand. The key appears nowhere
in the file.

| Check | What came back | What it changes |
|---|---|---|
| `v1-header-only` | **400** "Variable api_key is not set" | Version 1 doesn't take the header. The exception (answer 2) is needed |
| `v2-release-10` | 200 with the header, but paged across the whole CPI release (`has_more`, `next_cursor`), starting with Apparel from 1914 | Confirms version 2 can't serve one series |
| The six series | All 200. `DFEDTARU` 4.25 to Dec 14. `DGS10` newest is **Dec 11** at 1:51 AM on Dec 15. CPI `pc1` 3.73 for November; core 2.93; `UNRATE` 4.0 | As planned. The 10-year lags 1 to 2 business days, so its date is always shown |
| CPI for October | **`.`**, FRED's blank, for both CPI series | The "skip `.`" rule matters. The page shows the newest real value with its month |
| `fred/series` | `last_updated` "2026-12-10 08:03:39-06" for CPI | Could date "out Dec 10", but the release dates below do it better |
| `release/dates` for 10, 50, 53, 54 | **Only past dates**, even with `include_release_dates_with_no_data` and an end in 9999 or 2027 | The per-release call can't give "Coming up" |
| `releases/dates` (all releases) from today | **Future dates**: GDP (53) and PCE (54) on Dec 23, and FOMC (101) daily. But **nothing past Dec 31**: January's CPI and jobs dates weren't there | "Coming up" uses one `releases/dates` call a day (see "Decisions"). In late December, January's reports say "next date not posted yet" |
| `release-names` | 10 Consumer Price Index, 50 Employment Situation, 53 Gross Domestic Product, 54 Personal Income and Outlays, 101 FOMC Press Release | Ids confirmed |
| Rate headers | None | The limiter's own count is all there is |

### Decisions

| Decision | Choice | Why |
|---|---|---|
| Version | Version 1, with the exception | Version 2 can't serve one series or a calendar |
| Where | `/investments` only, one panel | It's context for the holdings above it. `/payday` and the budget are about the month's money, not markets |
| Its own request | `GetEconomyQuery`, loaded alongside the page's other requests | FRED being slow or down must not hold up prices. The panel has its own skeleton |
| Caching | `MarketDataCache`: `fred-series` keyed by series id, fresh for 6 hours; `fred-calendar` keyed `US`, fresh for 24 hours | The numbers change at most once a day. A cold panel costs 7 calls, about 2 seconds |
| Report dates | One `fred/releases/dates` call: `realtime_start` today, `realtime_end` today + 90 days, `include_release_dates_with_no_data=true`, `order_by=release_date`, `limit=1000` (and `offset` paging past 1,000). It keeps only releases 10, 50, 53 and 54, and saves the latest past date and the next date of each | Step one found the per-release call returns only past dates. The all-releases call has the future ones, up to the end of the year. A second call with `realtime_start` 45 days back gives "out Dec 10" for the figures |
| Warming | The evening `market-closes` run asks for the economy when it is older than 20 hours | The morning's first visit then costs nothing, as with metrics |
| The Fed's last change | Read back up to 400 daily observations of `DFEDTARU`, newest first, and take the first day it differs | One call, and no hand-kept history |
| Arithmetic | None on the page. The change from a year before is FRED's `pc1`. The 10-year "a year earlier" is FRED's observation for that day | Money has to be right: a number on the page is one FRED gave |
| Limit | `MarketProvider.Fred`: 100 a minute (FRED allows 120) | Its own count, per "For every provider" |

### Files

- **Elysian:**
  - `src/Infrastructure/Settings/FredSettings.cs`: `BaseUrl` (`https://api.stlouisfed.org/fred/`) and `ApiKey`.
  - `src/Infrastructure/Services/Economy/FredKeyHandler.cs` and `FredClient.cs`.
  - `src/Domain/Responses/Fred/FredResponses.cs`.
  - `src/Application/Interfaces/IEconomyData.cs`: `IFredClient` and `IEconomyData`.
  - `src/Infrastructure/Services/Economy/EconomyDataService.cs`.
  - `src/Application/Features/Investments/FomcCalendar.cs`: the 2027 decision days, copied from the Fed's calendar
    when this is built.
  - `src/Application/Features/Investments/Queries/GetEconomyQuery.cs`. It needs `BudgetRead`, which puts it in the
    investments module.
  - `src/Application/Features/Investments/Models/InvestmentModels.cs`: `EconomyModel`, `EconomyFigureModel` and
    `EconomyReportModel`.
  - `SaveMarketClosesCommand`: warm the economy.
  - `DependencyInjection.AddInvestmentFeatures`.
- **elysian-platform:**
  - `functions/InvestmentFunctions.cs`: `GetEconomy` (GET).
  - `infra/main.bicep`: `{ setting: 'FredSettings__ApiKey', secret: 'fred-api-key' }` and `FredSettings__BaseUrl`.
  - `functions/Program.cs`: the comment about the worker SDK.
- **robsmitha.com:**
  - `services/investments.service.ts`: `getEconomy`.
  - `store/investments.ts`: load it alongside, with its own `loading` and error.
  - `components/Financial/EconomyPanel.vue`: four figures in the `InvestmentFigures` style and the "Coming up" list.
  - `pages/investments.vue`: the panel.

No SQL: the cache table exists, and `MarketApiCall.Provider` comes in Phase 5.

### Tests

- **`FredClientTests`:**
  - The URLs carry no `api_key` before the handler.
  - The handler adds it only for `https://api.stlouisfed.org`, and throws for any other host.
  - Redirects aren't followed.
  - A test logger captures every line and finds neither the key nor a URL.
  - A 400 with an `error_message` keeps only the status.
  - The `ToString()` of a timeout and a network failure has no key.
- **`EconomyTests`:**
  - The four figures from fake observations.
  - The Fed's "set on" day across a change, and with no change in 400 days ("Set before Jul 2025").
  - `.` observations (FRED's blank) are skipped.
  - "Coming up" order, at most five, with the Fed list.
  - The list running out gives the fallback line.
  - FRED down gives the saved values with their dates and `ProviderDown`.
  - FRED down with nothing saved gives the panel's "FRED isn't answering".
  - The policy and module checks for `GetEconomyQuery`.
- **`MarketDataCatalogTests`:** unchanged (no new table).

### Release, by repo, in order

1. **You:** the FRED key in Key Vault, and run the check.
2. **Elysian** `feature/economy`. Then release v0.0.136 when you say ship. No SQL.
3. **elysian-platform:**
   - The version, the function and the Bicep settings.
   - **You:** apply Bicep, or give the go-ahead for the `az` lines.
   - Push.
4. **Check:**
   - Health shows 0.0.136.
   - `GetEconomy` answers 401 signed out.
   - **You:** run the KQL above a day later; it returns nothing.
5. **robsmitha.com:** the panel, then push.
6. **You, signed in:**
   - The four figures, each with its date.
   - The next CPI and jobs dates match the BLS schedule.
   - The FRED notice is under the panel.

### Risks

- **FRED's future release dates stop at the end of the year.** Step one on Dec 15 showed no dates past Dec 31. A
  report with no next date says "next date not posted yet" rather than being dropped. In late December that will
  be the jobs and inflation reports until FRED posts the new year.
- **The Fed list goes out of date** once a year. The fallback line says so, and links the Fed's calendar.
- **A key in a URL** is the one exception to the rule. The handler, the tests and the KQL check are what keep it
  contained. If the worker ever gets the Application Insights SDK, the comment in `Program.cs` is the warning.
- **A government shutdown delays BLS reports.** FRED's dates move and the list follows them. A report that slips
  shows its new date when FRED has one.

---

## Outlines: phases 7 to 10

Each outline says what the phase adds, what to check first, its rough size, and what it depends on. Each gets a
full plan like Phases 5 and 6 before it is built.

### Phase 7: company filings (SEC EDGAR 8-K)

Status: **shipped 2026-12-15** as Elysian 0.0.136. `/api/health` reports it; `main` merged in all three repos (Elysian 680ec5e, elysian-platform 7bbd59f, robsmitha.com cb3ab45). There is no SQL. The `edgar-user-agent` secret and the `EdgarSettings__UserAgent` setting are set, and the setting resolves.

**Answered.** The User-Agent is `robsmitha.com` and the owner's Gmail (answered 2026-12-15). It is kept in Key Vault as
`edgar-user-agent`, so the email is in no committed file and no log. Filings show in "Worth a look" and on each
stock's page (answered: both).

**What it adds.**
- **"Worth a look"** gets a new kind, `filing`. The line reads "AAPL had a director or officer leave or join (SEC
  filing, Dec 11)", and the parenthesis links to the filing on sec.gov. Stocks only: a fund's own filings aren't
  looked up.
- **Each stock's page** gets "Filings with the SEC": the last 90 days of 8-Ks that say something, newest first, up
  to 10. A filing lists its other items under its first, and an 8-K/A says "Corrects or adds to an earlier filing".

| Item | Words after the symbol | Weight |
|---|---|---|
| 1.03 | went into bankruptcy or receivership | Serious |
| 4.02 | said its earlier results can't be relied on | Serious |
| 3.01 | was told it may be delisted, or moved its listing | Serious |
| 1.05 | reported a serious cybersecurity incident | Serious |
| 5.01 | had a change in who controls the company | Serious |
| 1.01 / 1.02 | signed / ended a major agreement | Notable |
| 2.01 | bought or sold a business or assets | Notable |
| 2.05 / 2.06 | announced job cuts or closing costs / wrote down the value of an asset | Notable |
| 4.01 | changed its auditor | Notable |
| 5.02 | had a director or officer leave or join | Notable |
| 2.02 | reported results | Notable |
| everything else (2.03, 3.02, 3.03, 5.03 to 5.08, 7.01, 8.01, 9.01, 6.x) | left out; a filing with only these isn't shown | |

**The rules in "Worth a look"** (one alert per symbol, most important first):
1. A serious filing.
2. A new 52-week high or low.
3. Earnings reported.
4. Any other filing.
5. Near the 52-week high.
6. A big move.

A filing counts there for 3 weekdays, today included. On a Saturday that is Friday, Thursday and Wednesday. Only
an original 8-K counts, because an amendment repeats an old event. Earnings reported outrank a filing that only
says "reported results", so that filing shows only when Finnhub has no report.

**How it's built.**
- **`EdgarClient`** sends the ticker list request to `https://www.sec.gov/files/company_tickers.json` and a
  company's filings request to `https://data.sec.gov/submissions/CIK##########.json`.
  - It keeps only 8-K and 8-K/A rows, with their item codes, which are read strictly.
  - `EdgarUserAgentHandler` adds the User-Agent as the request leaves. It sends nothing unless the request is https
    to those two hosts and the setting is a name plus an email. An unresolved `@Microsoft.KeyVault(...)` value is
    refused, so it can never go out.
  - Gzip is turned on, redirects aren't followed, and no request is logged. Log lines name only the call and its
    status: never a company id, which would show what's held.
- **`EdgarFilingsService`** keeps two kinds of entry in `MarketDataCache`:
  - `edgar-cik`, keyed by symbol: 30 days, or 7 when the SEC doesn't list the symbol. The ticker list is fetched
    only when a symbol has no saved id. BRK.B is looked up as BRK-B, and GOOG and GOOGL share one company.
  - `edgar-filings`, keyed by company id: the last 100 days of 8-Ks. They stay fresh for 30 minutes on weekdays
    from 6 AM to 10 PM ET, and for 6 hours otherwise.
  - Links are built on the server from the filing's parts and checked. The page also shows a link only when it is
    under `https://www.sec.gov/Archives/edgar/data/`.
- **The limiter's `Edgar` provider** allows 300 a minute and 5 a second; the SEC's limit is 10 a second.
  - A 403 or 429 holds every instance off for 10 minutes, and what was saved is still shown.
  - A page's SEC calls together get 6 seconds, so a slow SEC never holds up prices.
- **Warming, built differently from the plan:** the plan had the evening close job warm the filings. Filings now
  change all day, so the 10-minute `market-history` job refreshes each company 15 minutes before it would go
  stale. It does this first, before the Massive work. A page then almost never calls the SEC. A company's filings
  cost about 3 calls an hour during the day.
- **The host** gets no new function. Bicep adds `EdgarSettings__UserAgent` as a Key Vault reference to
  `edgar-user-agent`, and the version goes to 0.0.136.

**Checked:**
- Elysian's full `dotnet test` passed all 2,960 tests. The Investments and job tests (268) were run again after the
  contact check was added. The new tests are `EdgarClientTests` and `FilingTests`.
- The host built against a local pack, and its 153 tests passed.
- The site: `yarn build` and `yarn lint:theme` passed, and ESLint was clean.

**The SEC check** (the owner ran it on 2026-12-15, with the contact read from an environment variable):
- **The ticker list:** 200 in 0.6 s, 218 KB gzipped, keyed `"0"`, `"1"`, and so on.
  - AAPL is 320193, MSFT 789019, GOOGL 1652044 and BRK-B 1067983. The SEC writes BRK-B with a dash, which is how the
    code looks up BRK.B.
  - SPY is listed, as an ETF trust (884394). VTI and VFIAX are only in the fund list. Only stocks are looked up.
- **Apple's filings:** 200 in 0.3 s, 28 KB gzipped. `filings.recent` holds parallel arrays: 1,002 rows back to 2015,
  plus one older file, so 100 days is always in `recent`.
  - Items read like `"2.02,9.01"` and `"8.01,9.01"`, and 8-K/A rows are there (Sep 1, `"5.02"`).
  - Document names like `ef20085077_8k.htm` pass the link check.
  - Apple's last 100 days hold Nov 9 (8.01 and 9.01, routine, so not shown) and Nov 2 (2.02, results).
- **No User-Agent:** 403, which the code treats as a refusal.

The check confirmed the design and changed nothing in it. The pages haven't been looked at by eye.

### Phase 8: your trades (Plaid investment transactions)

**What it adds.**
- Buys, sells, dividends and fees for up to 24 months before the brokerage was linked, and every one after.
- A "Your trades" list on the stock page, and dividends received.
- Shares no longer lag a trade until the next holdings sync.
- A new strict tenant table `InvestmentTransaction` (per person, with RLS), synced like bank transactions.
- The webhook learns `INVESTMENTS_TRANSACTIONS` (`HISTORICAL_UPDATE`, `DEFAULT_UPDATE`).
- It stays out of every budget number, like holdings.

**Check first**, in this order, because the first real call costs money:
1. **The price.** Plaid bills Investments as two separate subscriptions per Item, Holdings and Transactions. Your
   first call to `/investments/transactions/get` adds the Transactions one. It is monthly, isn't prorated, and runs
   as long as the access token exists ([billing](https://plaid.com/docs/account/billing/)). Look in the Plaid
   Dashboard, under Billing and your plan's pricing, for the Investments Transactions monthly fee. There is no free
   way to try it on the real E*TRADE link.

   **Result (2026-12-15): free.** The Dashboard shows the **free Trial plan** (an individual account, no paid plan
   chosen) with **5 of 10 Production Items used**. Per Plaid's billing page:
   - The Trial includes "Investments (including Investments Refresh)" with real data for free, so calling
     `/investments/transactions/get` costs nothing now.
   - The Transactions subscription it adds to the E*TRADE Item only starts charging "upon upgrading to a paid
     plan".
   - The only way to drop that subscription is to remove the Item, and on Trial a removed Item never frees its slot.
     So every relink, of E*TRADE or a bank, uses up one of the 5 left for good. E*TRADE's move to OAuth will
     probably take one.
2. **Whether E*TRADE says it supports it.** This call is free and uses no access token. It reads Plaid's id and
   secret from Key Vault into variables and prints neither:
   ```powershell
   $kv = 'kv-elysian-rkm72g5ewkfc6'
   $body = @{ client_id = (az keyvault secret show --vault-name $kv --name plaid-client-id --query value -o tsv)
              secret    = (az keyvault secret show --vault-name $kv --name plaid-secret --query value -o tsv)
              institution_id = 'ins_129473'; country_codes = @('US')
              options = @{ include_optional_metadata = $true; include_status = $true } } | ConvertTo-Json -Depth 4
   $r = Invoke-RestMethod -Method Post -Uri 'https://production.plaid.com/institutions/get_by_id' -ContentType 'application/json' -Body $body
   $body = $null
   "products: " + ($r.institution.products -join ', ') + "; oauth: $($r.institution.oauth)"
   $r.institution.status | ConvertTo-Json -Depth 6
   ```
   `institutions/search` doesn't take `include_status`. Search without it to find the id, then use `get_by_id` as
   above.

   **Results** (run 2026-12-15, about 2 AM ET):
   - **E*TRADE is `ins_129473`,** "E*TRADE from Morgan Stanley". It lists `investments` among its 15 products.
     Plaid lists one `investments` product, so this can't show whether trades come through, only that investment
     data does.
   - **`oauth: false`.** Your link isn't on OAuth yet. Morgan Stanley's move to OAuth hasn't happened for Plaid,
     and when it does, a relink is likely.
   - **Status:**
     - `investments` was DEGRADED (97% success), changed at 02:30 UTC that day.
     - `investments_updates` was HEALTHY (99.5%, normal refresh).
     - `item_logins` was DEGRADED (96%).
     - A "Temporary Batch Traffic Pause" ran from 2026-11-13 to 11-21. E*TRADE has short outages, so the sync
       needs to retry and say when it last succeeded.
   - So the free check says E*TRADE sends investment data through Plaid, but not how complete its trades are. That
     is still only learned by paying for the Transactions subscription (step 4).
3. **Relinking.** Plaid's docs say an Item linked for holdings can call `/investments/transactions/get` without
   relinking; it answers `PRODUCT_NOT_READY` until the first pull finishes. Morgan Stanley is moving E*TRADE to
   OAuth ([client guide](https://www.morganstanley.com/cs/2026/pdf/ETrade-total-wealth-view-client-guide.pdf)),
   which may force a relink anyway. That is separate from this phase.
4. **What E*TRADE really sends.** This is only seen after the subscription starts. So the first build step is
   small and owner-only: an admin request that pulls 90 days once, saves nothing, and returns counts by type and
   subtype plus how often price, quantity and security are missing. It returns no amounts and no names. If it
   shows buys without prices, or dividends as cash with no security, the plan adapts before anything is saved.

**Size and depends on.** Large: a migration, sync, webhook, pages, and Plaid's monthly fee. It depends on nothing
here, but its value is mostly Phase 9.

### Phase 9: did my picks beat the index?

**What it adds.** One answer on `/investments`: "The $N you put into stocks since Jan 2025 is worth $X. The same
buys and sells in the S&P 500 would be worth $Y." There is a chart of both lines over time. All of it is worked out
in Elysian.

**How it works.** Every real trade is replayed as a trade in SPY:
- **A buy** of $N on day D also buys $N of SPY at SPY's close on D.
- **A sell** of $N sells $N of the SPY copy that day. If the copy has less than $N, it sells it all and counts the
  rest as taken out.
- **Dividends.**
  - The real side counts the dividends Plaid shows you received, reinvested or paid out.
  - The SPY side reinvests SPY's dividends (Phase 5's `MarketDividend`) at the close on the ex-date.
  - So both are total return.
- **Deposits, withdrawals and cash** aren't trades. They move nothing on either side, and idle cash is left out of
  both. The question is "did what I picked beat the index", not "did my account".
- **Positions older than the history.**
  - The replay starts on the first day both Plaid's trades and Massive's closes exist.
  - Shares held on that day come from today's holdings minus the trades since.
  - Both sides "buy" them at that day's close: the real side in the stock, the copy in SPY.
  - The page names that start date.

**When the page says it can't tell**, instead of a number:
- Working back from today's shares gives a negative count, or misses by more than 2% of the value.
- A security was transferred in or out (Plaid type `transfer`) during the window, since its cost isn't a trade.
- A holding worth more than 5% has no Massive history (a mutual fund).
- Fewer than 3 months overlap.
- A buy or sell has no price.

The page says which reason applies.

**Check first:**
- Phase 8's counts show E*TRADE sends buys and sells with dates, quantities and prices.
- Phase 5's history covers every symbol you've traded in the window.

**Size and depends on.** Medium: one query and one panel, but it needs careful tests. It depends on Phases 5 and 8.

### Phase 10: maybe later

**What your funds hold (Alpha Vantage `ETF_PROFILE`).**
- It gives a fund's holdings with weights, its sectors and its expense ratio.
- The free plan allows 25 calls a day, enough when cached for 30 days (funds report holdings quarterly).
- The terms allow personal, non-commercial use.
- But the key goes only in the query string (`apikey=`), a second exception like FRED's.
- **Worth doing only if you hold several funds** and want "how much Apple do I really own across VTI and AAPL".
  Otherwise it's a second key-in-URL exception for little.
- Check first: `ETF_PROFILE` for VTI on the free key (the docs don't mark it premium, but that's inferred), and
  whether a header is accepted.
- Size: medium. It depends on the per-provider limiter.

**Congress trades in stocks you own.**
- The robsmitha tenant already has the `congress` module, but the data is poor for this:
  - The STOCK Act allows up to 45 days to report a trade, so it is old news by the time it shows.
  - The House publishes an XML index, but each trade is in a PDF that would have to be parsed.
  - The Senate's site makes you accept terms against commercial use, and has no bulk data.
  - Finnhub's congressional trading endpoint is premium.
  - Quiver's Hobbyist plan has it, for non-commercial use, at about $25–30 a month.
- **Not worth doing**, unless you would pay for Quiver. Then it is a small phase, a "Congress traded this" line on
  the stock page, with the 45-day lag stated next to it.

---

## Lines in investments-plan.md that become untrue

That plan stays as the record of what was built, and isn't edited beyond a link to this one. These lines will stop
being true when each phase ships:

| Where in investments-plan.md | The line | Untrue after |
|---|---|---|
| "Pages, components and the store", **Words** | "Closes we've saved". "Price history is a paid Finnhub feature, so this line grows by one close a day." | Phase 5 (the panel is "Price history"; closes come from Massive) |
| "Decisions", **Closes** | "Every day the job isn't running is a day missing from the chart for good." | Phase 5 (a missed day is filled from the grouped day) |
| "What is shared and what is yours" | `MarketSplit`: "A split the close job inferred"; `MarketApiCall`: "The rate count" (Finnhub's alone); `MarketClose` `Source` (`quote` or `previous-close`) | Phase 5 (Massive's splits, per-provider counts, `massive` closes) |
| "The close job", **A missed day** | "A longer gap stays a gap" and "a first close for a new symbol saves only today's; its chart starts the next evening" | Phase 5 (backfill and grouped days) |
| "The close job", **A split** | "Split data is a paid feature" and "If the job missed the split day, the jump stays in the chart" | Phase 5 |
| "Risks", **A split** | "can be missed if the close job is down that day" | Phase 5 |
| "Risks", **Shares lag trades** | "Plaid's investments product has no trades" | Phase 8 checks it: Plaid has `/investments/transactions/get`; whether it can be used is the question |
| "Left out of the first version" | "any price history before the close job started" | Phase 5 |
| "Left out of the first version" | "Paid Finnhub data: dividends, splits, …" | Phase 5 (from Massive; candles, price targets and fund holdings stay left out of Finnhub) |
| "Left out of the first version" | "Trades, realized gains and tax lots" | Phase 8 adds trades. Realized gains and tax lots stay left out |
| "Left out of the first version" | "The portfolio's return over time" | Phase 9 answers part of it (against SPY), not time-weighted return |
| "What is shared…", `MarketDataCache` endpoints | The list of Finnhub endpoints | Phase 6 adds `fred-series` and `fred-calendar` |

Code comments that say the same and change in Phase 5:
- `SaveMarketClosesCommand`'s summary: "these closes are the only history the charts will ever have".
- `MarketClose`: "The free market data plan has no price history".
- `MarketSplit`: "split data is a paid feature".
- `MarketApiCall` and `MarketApiLimiter`'s summaries, which speak of one provider.

## Terms relied on

Read on 2026-12-15. Each is linked so it can be read again before its phase is built.

- **Massive:**
  - [Individuals terms of service](https://massive.com/legal/individuals-terms-of-service) (updated 2026-11-24). Use
    is "solely for your own personal, non-commercial, and non-business purposes", and you may run your own personal
    applications.
  - [Market data terms of service](https://massive.com/legal/market-data-terms-of-service) (updated 2026-11-03):
    - No sharing the data with anyone else, and no service for other users (§1, §5(c)).
    - No training AI models on it (§5(g)).
    - Data is kept only while licensed, and deleted within 30 days after it ends (§8).
    - No general credit line is required; proprietary notices are preserved (§6).
  - [Stocks plans](https://massive.com/stocks): Basic is $0, 5 calls a minute, 2 years, end of day, with corporate
    actions.
  - [Request limits](https://massive.com/knowledge-base/article/what-is-the-request-limit-for-massives-restful-apis).
  - [Quickstart: authentication](https://massive.com/docs/rest/quickstart): `Authorization: Bearer`.
  - [Custom bars](https://massive.com/docs/rest/stocks/aggregates/custom-bars),
    [daily market summary](https://massive.com/docs/rest/stocks/aggregates/daily-market-summary),
    [splits](https://massive.com/docs/rest/stocks/corporate-actions/splits) and
    [dividends](https://massive.com/docs/rest/stocks/corporate-actions/dividends).
- **FRED:**
  - [Terms of use](https://fred.stlouisfed.org/docs/api/terms_of_use.html). The notice above is required. Personal
    use is allowed. Series marked copyrighted need their owner's permission; the six here are public domain, with
    a citation requested.
  - [API keys](https://fred.stlouisfed.org/docs/api/api_key.html),
    [version 2](https://fred.stlouisfed.org/docs/api/fred/v2/index.html) and
    [errors and the 120-a-minute limit](https://fred.stlouisfed.org/docs/api/fred/errors.html).
  - [series/observations](https://fred.stlouisfed.org/docs/api/fred/series_observations.html) and
    [release/dates](https://fred.stlouisfed.org/docs/api/fred/release_dates.html).
  - The Fed's [meeting calendar](https://www.federalreserve.gov/monetarypolicy/fomccalendars.htm).

- **SEC EDGAR** (Phase 7):
  - [Accessing EDGAR data](https://www.sec.gov/search-filings/edgar-search-assistance/accessing-edgar-data): at most
    10 requests a second, and a User-Agent with a name and contact email.
  - [EDGAR APIs](https://www.sec.gov/search-filings/edgar-application-programming-interfaces).
  - [Privacy and reuse](https://www.sec.gov/privacy): the data may be copied without permission, citing the SEC as
    the source.
  - [Form 8-K](https://www.sec.gov/files/form8-k.pdf) for the item titles.
- **Plaid** (Phase 8): [billing](https://plaid.com/docs/account/billing/),
  [investments](https://plaid.com/docs/investments/) and
  [investments API](https://plaid.com/docs/api/products/investments/).
- **Alpha Vantage** (Phase 10): [ETF profile](https://www.alphavantage.co/documentation/#etf-profile),
  [limits](https://www.alphavantage.co/support/) and [terms](https://www.alphavantage.co/terms_of_service/).
- **Congress trades** (Phase 10):
  - [STOCK Act reporting time](https://www.law.cornell.edu/uscode/text/5/13105).
  - [Senate eFD](https://efdsearch.senate.gov/search/home/).
  - [Quiver pricing](https://api.quiverquant.com/pricing/).
  - [Finnhub congressional trading](https://finnhub.io/docs/api/congressional-trading), which is premium.

Two of the research fetches paraphrased pages rather than quoting them. Before a phase is built, the quotes in its
section are read again on the page itself.
