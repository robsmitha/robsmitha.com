# Investments

Status: **phases 1 and 2 shipped** (Elysian 0.0.132 on 2026-12-14, 0.0.133 on 2026-12-15), phases 3 and 4 on 2026-12-15 (Elysian 0.0.134). The assistant is the only part left. See "Progress" under "Phases". The holdings this area starts
from shipped in Elysian 0.0.131: "Link investments" on `/accounts`, and holdings saved from Plaid.

What comes next (price history, the economy, filings, trades) is planned in
[investments-data-plan.md](investments-data-plan.md), which also lists the lines here that it will make untrue.

The page shows how your holdings and a short watch list are moving, what is in the news, and what is coming up.
Tapping a stock opens its own page. Prices and company data come from Finnhub on the owner's free key. Shares and
cost come from the brokerage through Plaid. The mockup is https://claude.ai/artifact/AgDc4Y6Rd4kDhVGsJDUyXy; its
share counts and costs are samples.

## Answered

1. **What the key can use.** The owner ran `finnhub-snapshot.mjs AAPL MSFT VTI` on 2026-12-14, after the
   close.

   | Status | Endpoints |
   |---|---|
   | 200 | `stock/market-status`, `quote`, `stock/metric`, `stock/profile2`, `stock/earnings`, `stock/recommendation`, `stock/insider-transactions`, `company-news`, `calendar/earnings` (asked per symbol) |
   | 403 | `stock/candle`, `stock/price-target`, `stock/dividend`, `etf/holdings` |

   Every panel in the plan can be built. What the saved responses (`finnhub-snapshot.json`) showed, and what
   changed because of it:
   - **Funds work.** VTI's `/quote` is normal. Its `/stock/metric` has the 19 price fields: 52-week high and low
     with their dates, and all five returns. Its `profile2` is `{}`, and its earnings, ratings and insiders are
     empty. That confirms the fund rule: a fund shows price, ranges, returns and news.
   - **Earnings dates are asked per symbol.** The script called `/calendar/earnings` with a symbol, and it gave
     each stock's next date (AAPL 2027-01-27, MSFT 2027-01-26). The whole-market call without a symbol wasn't
     tried. The plan now uses the per-symbol call, which is proven. It costs one call per stock, saved for 24
     hours and refreshed by the evening job, so a normal visit costs nothing for it. `hour` came back `""`, which
     the page reads as "time not given".
   - **Market open or closed comes from `/stock/market-status`**, which answered 200 with `isOpen`, `session`
     and `holiday`. `/stock/market-holiday` wasn't in the run. The plan uses market status and treats the
     holiday list as optional (see "Is the market open").
   - **Analysts.** `/stock/recommendation` returns 4 months (Dec, Nov, Oct, Sep). "3 months ago" is the oldest
     of the four. If a month is missing, the page names the month it compares with.
   - **A quote after the close** has `t` = 4:00 PM ET exactly (`1797282000` for Dec 14). The close job uses this
     to know a quote is that day's close.
   - **Field names to use:**
     - `peTTM` for price to earnings.
     - `dividendYieldIndicatedAnnual` for the dividend yield.
     - `marketCapitalization`, which is in millions.
     - `surprisePercent` from `/stock/earnings`. The page doesn't work it out itself.
     - The insider `change`, which is negative for a sale, for the 90-day net.
   - **News links** are Finnhub's own links (`https://finnhub.io/api/news?id=…`), which forward to the article.
     They carry no key.
   - **Still unknown:**
     - Whether Finnhub sends `X-Ratelimit-Remaining`. The limiter works without it and uses it if it comes.
     - How Finnhub prices VFIAX and BRK.B. Mutual funds use the bank's price anyway, and the 10% check catches a
       ticker that doesn't match.
2. **A big move must also be at least 1%.** Answered yes on 2026-12-14. The 1% floor is part of the rule below.

Nothing else needs an answer before Phase 1 starts. The owner still has the actions listed under each phase: the
Key Vault secret, the SQL, and the Bicep.

## Where this goes against the code or a CLAUDE.md

- **Today is New York's date here, not the browser's.** CLAUDE.md says requests send `today` from the browser.
  Markets open and close on New York time, so the server works out the trading day from its own clock in
  `America/New_York`. Market times on the page are shown in ET ("opens 9:30 AM ET"). These requests send no
  `today`.
- **Market data is shared, not per tenant.** Elysian's rule is that a new tenant table gets strict row-level
  security. A stock's price is the same for everyone and holds nothing about a person, so it goes in shared
  tables with no tenant (see "What is shared and what is yours"). Everything personal is a strict tenant table as
  usual.
- **The mockup does some math in the page.** It works out price to earnings from four quarters of EPS, returns
  from closes, and totals by adding rows. Here all of those come from the server: price to earnings from
  Finnhub's `peTTM`, returns from `/stock/metric`, and totals from Elysian's math.
- **The mockup uses plain HTML controls.** The watch list box is a raw `<input>` and the news filter is a row of
  buttons. Here they are a `v-autocomplete` and a `v-btn-toggle`. The tables stay plain HTML tables, as
  CLAUDE.md allows.
- **robsmitha.com's CLAUDE.md lists the tenant's modules** as `finance, assistant, congress, code`. Phase 1 adds
  `investments`, and `/investments` joins the list of signed-in pages, so that file changes too.

## What exists today that this reuses

**Elysian**
- Holdings from Plaid:
  - `src/Domain/Data/InvestmentHolding.cs`: quantity, the bank's price and its date, value, cost basis, type,
    cash flag, and `SyncedAt`.
  - `FinancialAccount.Holdings`, and `InstitutionAccessItem.SyncsHoldings`.
  - `src/Infrastructure/Services/TransactionSyncService.cs` (`ReplaceHoldingsAsync`), and the `HOLDINGS`
    webhook in `PlaidWebhookService.cs`.
  - Investment accounts default to the budget role Ignore, so no budget number ever includes them. This area
    keeps it that way.
- `ConnectionService.ToHoldingModels` (`src/Infrastructure/Services/ConnectionService.cs`): the rule "gain is
  value minus cost basis, or nothing". It moves into the new `InvestmentMath` so `/accounts` and `/investments`
  can't disagree.
- Who can see whose holdings: `InstitutionAccessItems.Where(i => i.AccessUsers.Any(u => u.User.ExternalUserId ==
  userId))` in `ConnectionService`. Holdings belong to the people on the bank link, not to the whole tenant.
- Modules and permissions:
  - `src/Domain/Platforms/ModuleNames.cs`.
  - `src/Application/Behaviors/RequestModules.cs`: feature folder to module. A test fails when a folder is
    missing.
  - `src/Domain/Security/PolicyNames.cs`: `BudgetRead` and `BudgetWrite`, which the owner already has.
- Scheduled work for each tenant: `src/Application/Features/Platform/TenantJobs.cs` (`TenantJobCatalog`,
  queue `tenant-jobs`, 5 tries).
- An atomic limit shared by every instance: the `sp_getapplock` pattern in
  `src/Infrastructure/Assistant/AssistantLimiter.cs`.
- Wrapping an outside API:
  - `src/Infrastructure/Services/PlaidRetryHandler.cs`: a delegating handler on a named `HttpClient`.
  - `AddFinancialFeatures` and `AddCongressFeatures` in `src/Infrastructure/DependencyInjection.cs`.
  - `src/Infrastructure/Settings/PlaidSettings.cs`.
- Asking once per distinct key across readers, with a few calls at a time, where one failure doesn't stop the
  rest: `RefreshTrackedBillsCommand` (`src/Application/Features/Congress/Commands/`).
- `src/Application/Exceptions/TooManyRequestsException.cs`.
- Tenant tables:
  - `src/Infrastructure/Context/RowLevelSecurity.cs`: `ProtectedTables`, `AddTenantRowLevelSecurity(…,
    strict: true)`.
- Test fixtures: `tests/Elysian.Tests/Financial/InvestmentHoldingsTests.cs`. Tests run on the in-memory
  provider, so anything SQL Server–only is proven by hand on LocalDB, as 0.0.131's migration was.

**elysian-platform**
- `functions/FinancialFunctions.cs`: how a page endpoint is written.
- `functions/TenantJobFunctions.cs` and `functions/CongressRefreshFunctions.cs`: timers that only queue tenant
  jobs.
- `infra/main.bicep`:
  - The Key Vault secret list (`{ setting: 'PlaidSettings__Secret', secret: 'plaid-secret' }`, about line 183).
  - The plain settings (about line 304).
  - `Modules__Enforce: true`.
- `scripts/elysian-robsmitha-modules.sql`: how a module is switched on for this tenant.
- `functions/host.json`: queue messages are tried 5 times.

**robsmitha.com**
- `clientapp/src/layouts/money.vue`: the money drawer (`main` list) and the tabs on a phone.
- `clientapp/src/components/Financial/MoneyPage.vue`: the frame and shared styles.
- `clientapp/src/components/Financial/ConnectionCard.vue`: the holdings table on `/accounts`, with its helpers
  `shares`, `holdingLabel`, `gainText` and `pricesNote`. Those helpers move to `budgetFormat.ts` so both pages
  use them.
- `clientapp/src/services/connection.service.ts`: the `Holding` type.
- `clientapp/src/components/Financial/DebtChart.vue`: a hand-made SVG chart that sizes itself and shows a value
  on hover. The site has no chart library, and the closes chart follows this one.
- `clientapp/src/composables/budgetFormat.ts`: `money`, `shortDate`, `dayDate`. It gains `percent`,
  `signedMoney` and `sharesText`.
- `clientapp/src/services/auth.ts` (`PROTECTED_PATHS`), `clientapp/scripts/check-theme-colors.mjs`, and
  `clientapp/src/plugins/vuetify.ts`. The page uses the theme's `success`, `error`, `chart-1`, `subtle`,
  `border`, `rule` and `primary`, which already work in light and dark.
- `worker/src/index.ts`: no change. Every endpoint here stops well inside the Worker's 60 seconds (see
  "Timeouts"), so nothing goes in `SLOW_API`.

## Decisions

| Decision | Choice | Why |
|---|---|---|
| Module | A new module, `investments` | Finnhub's free plan is for personal use. A module is the switch that keeps another tenant that has `finance` from running on the owner's key, and it means the close job is only queued for tenants that have it. It costs one SQL script. |
| Permissions | `budget.read` to see, `budget.write` to change the watch list and news filter | These are money pages and the owner already has both. A new policy would only add a role change for nothing. |
| Watch list belongs to | The signed-in person (`UserId`), not the whole tenant | The budget and holdings are per person, so the watch list is too. |
| Watch list size | At most 20 | It keeps a cold load within the call budget (see the table below). Holdings are not capped: they come from the bank. |
| Where Finnhub data is kept | One shared SQL table of saved responses, read by every instance | The Function App runs up to 40 instances. A cache in one instance's memory isn't seen by the others, and each would spend the shared 60 calls a minute on its own. |
| Limiting calls | A rolling 60-second count in SQL, taken under `sp_getapplock` | It is the only count that is right across instances. It is the same pattern as `AssistantLimiter`. |
| Price refresh | The page asks every 60 seconds while it is visible and the market is open | Decided. The server answers from saved prices and only asks Finnhub about the ones that are out of date. |
| Is the market open | `/stock/market-status`, saved until the session can change (see "How long each answer is kept") | It answered 200 in the snapshot and gives the holiday and the session in one call. That costs about 4 calls an hour while a page is open and the market is closed. |
| Today % | Today's $ against the whole account, cash included | That is what the account did, and what a brokerage shows. The S&P comparison uses this figure. |
| Closes | Start saving them in Phase 1, before the chart exists | Every day the job isn't running is a day missing from the chart for good. |
| The assistant | Later, after Phase 4 | See "The assistant". |

## What is shared and what is yours

**Shared market data.** These tables have no tenant and no row-level security, and are not in `ProtectedTables`.
They hold only public facts about a symbol: prices, closes, company numbers, earnings dates and headlines.

| Table | Key | What it holds |
|---|---|---|
| `MarketDataCache` | (`Endpoint`, `Key`) | A saved Finnhub response, trimmed to the fields we use: `Json`, `FetchedAt`, `FreshUntil`. Endpoints are `quote`, `market-status`, `holidays`, `metric`, `profile`, `calendar`, `eps`, `ratings`, `insiders` and `news`. Rows past `FreshUntil` are kept, because they are the "last known" fallback. |
| `MarketClose` | (`Symbol`, `TradingDate`) | One close a day: `Close` decimal(18,4), `Source` (`quote` or `previous-close`), `SavedAt`. |
| `MarketSplit` | (`Symbol`, `EffectiveDate`) | A split the close job inferred: `Factor`, `DetectedAt`. |
| `MarketApiCall` | identity | The rate count: `At`, `Calls`. Rows older than 2 minutes are deleted as new ones are written. |

Rules that keep shared data from leaking anything personal:
- No shared table has a `UserId`, `TenantId`, share count, cost or account. A test checks every shared entity's
  columns against that list.
- The set of symbols in the cache does say what someone holds or watches. No endpoint ever lists it. Each
  request reads only the symbols it is allowed to:
  - the caller's own holdings and watch list;
  - SPY;
  - the one symbol on a stock page.
- Saved responses are trimmed before saving: news keeps headline, source, time, URL and related symbols, and
  nothing else.

**Yours.** These are strict tenant tables with `AddTenantRowLevelSecurity(…, strict: true)`, in
`ProtectedTables`, and filtered by `UserId` in every query.

| Table | What it holds |
|---|---|
| `InvestmentHolding` (exists) | Shares, the bank's price, value and cost, per account, from Plaid |
| `WatchListItem` (Phase 2) | `UserId`, `Symbol`, `Name`, `AddedAt`; unique (`UserId`, `Symbol`) |
| `InvestmentSettings` (Phase 2) | `UserId`, `HiddenHeadlinePhrases` (null means the defaults), `ShowHiddenHeadlines` |

## Finnhub

### The client

The `FinnhubClient` in `src/Infrastructure/Services/Finnhub/` sits behind `IMarketData` in
`src/Application/Interfaces/`.
- It uses a named `HttpClient` "FinnhubClient" with base URL `FinnhubSettings:BaseUrl`
  (`https://finnhub.io/api/v1`) and an 8-second timeout.
- A `FinnhubHandler` adds `X-Finnhub-Token` to every request. The key is never put in a query string. The
  handler throws if a request URI already contains `token=`, so a later change can't slip it in.
- The client's default request logging is turned off (`RemoveAllLoggers()`). The client logs its own line with
  only the endpoint name, the status and the time taken. It logs no symbol, so a log never shows what someone
  holds, and it never logs a header.
- Numbers are read as `decimal`, never `double`. A `/quote` with `c == 0` and `t == 0` means Finnhub doesn't
  know the symbol. That is saved as "unknown" for 24 hours, so it isn't asked again every minute.
- Responses are untrusted, like bank text: text is kept as text, never rendered as HTML. A news URL is kept only if it is `http` or `https`.

### Where the key lives

- The owner adds the secret `finnhub-api-key` to the platform's Key Vault.
- `infra/main.bicep` gains `{ setting: 'FinnhubSettings__ApiKey', secret: 'finnhub-api-key' }` in the secret list,
  which becomes a Key Vault reference. It also gains `{ name: 'FinnhubSettings__BaseUrl', value:
  'https://finnhub.io/api/v1' }`.
- `FinnhubSettings` is read with `IOptions`, as Plaid's is. It is platform-wide, so no tenant can set its own.
- The key never reaches the browser. The Worker only forwards `/api/*`, and no response contains it.

### Staying under 60 calls a minute

**The count.**
- Every call first takes a slot from `MarketApiLimiter`.
- It locks `finnhub` with `sp_getapplock` and sums `MarketApiCall.Calls` for the last 60 seconds and the last
  second. It grants a call only while:
  - the minute stays at or under **55**, which leaves room for clock drift and for however Finnhub counts its
    minute;
  - the second stays at or under **25** (Finnhub's cap is 30).
- Bursts are fine: a cold load of 10 symbols goes out in under two seconds.
- **The close job is held back.** It only takes a slot while the minute is under **35**, and never more than 25
  in a second. That always leaves 20 a minute for an open page. Between passes it waits until the job, not a
  page, would be let in again.
- **On a 429**, the limiter writes a row of 55 calls at that moment. That fills the window, so no instance calls
  for the next 60 seconds, or for `Retry-After` if Finnhub sends it.
  - A page request doesn't retry. It returns what is saved, marked out of date, and the page asks again on its
    next tick.
  - The close job waits for a slot and goes on.
- If Finnhub sends `X-Ratelimit-Remaining` (the snapshot didn't record headers), the limiter also stops at Finnhub's own count when
  that is lower.

**What one request does.** A request:
1. reads what it needs from `MarketDataCache`;
2. makes a list of what is missing or out of date, in priority order: quotes, then market status, then
   `/stock/metric`, then earnings calendars, then the rest;
3. takes as many slots as it can (up to 4 calls at a time);
4. saves each answer, and returns.

What it couldn't fetch comes back in `pending`, with `retryAfterSeconds`. The page shows a skeleton for those
parts and asks again then. Two instances can both fetch the same stale quote in the same second. That wastes a
call, and the limiter still caps the total.

**How long each answer is kept**

| Endpoint | Used for | Fresh for |
|---|---|---|
| `/quote` | Price and today's change | 60 s while the market is open (120 s when the page has more than 30 symbols). After the close, until the next open. An unknown symbol: 24 h |
| `/stock/metric?metric=all` | 52-week high and low, returns, key numbers | 24 h. The close job refreshes it each evening |
| `/stock/market-status?exchange=US` | Open or closed, the session, a holiday | 15 min, open or closed (built simpler than planned: an hour after the close it says closed). The close job asks once a run |
| `/stock/market-holiday?exchange=US` | Optional: when the market next opens, and early closes ahead | 7 days. Phase 1 tries it once. If it's refused, the page just says "Market closed" without the reopening time |
| `/calendar/earnings?symbol=…` (today−7 to today+90) | Earnings coming up, and "reported this week" | 24 h. The close job refreshes it each evening. Stocks only |
| `/stock/profile2` | Name, exchange, industry, stock or fund | 30 days |
| `/search` | Adding to the watch list | 1 day, in memory only (small, and per search) |
| `/stock/earnings` | Last 4 quarters of EPS | 24 h |
| `/stock/recommendation` | Analyst counts | 7 days |
| `/stock/insider-transactions` (90 days) | Insider trades | 12 h |
| `/company-news` (last 3 days) | Headlines | 30 min while the market is open, 2 h otherwise |
**A cold load** means nothing is saved yet. N is holdings with a ticker plus the watch list, and every one is
counted as a stock, which is the worst case (a fund skips its calendar call):
- the page (`GetInvestments`) needs N+1 quotes (with SPY), 1 market status, N metrics and N earnings calendars,
  so 3N+2;
- the earnings list comes from the calendars already fetched, so 0;
- news is N calls.

| Symbols | Calls | On screen |
|---|---|---|
| 10 | 42 | All of it at once |
| 25 | 102 | Figures, holdings, ranges and the watch list at once. Earnings and "reported" alerts in the second minute. News by the third |
| 50 | 202 | Prices at once. 52-week ranges in the second minute. Earnings by about the fourth, news by about the sixth. Quotes refresh every 2 minutes, to leave room |

**A warm load** is the usual case: the close job saved metrics and the calendar the evening before. It costs
N+1 quotes, plus N news calls if the headlines are over an hour old. After that, each minute costs only the
quotes that went out of date, so 11 for 10 symbols.

**Timeouts.** Each Finnhub call stops at 8 seconds. A page request stops fetching after 15 seconds and returns
what it has, so it never gets near the Worker's 60.

### When Finnhub is slow or down

For each holding, the price comes from the first of these that works, and the page says which it used:

1. A live quote: "3:41 PM ET".
2. The last saved quote, at any age: "Price from 2:10 PM. Finnhub isn't answering."
3. The bank's price from Plaid (`InstitutionPrice`, `InstitutionPriceAsOf`): "E*TRADE's price from Dec 12".

A holding on the bank's price has no "today" change. It is left out of today's $ and out of the moves chart, and
the Today figure says "Leaves out VFIAX: no live price".

## The money math (all in Elysian)

`InvestmentMath` in `src/Application/Features/Investments/` makes the figures, rows and alerts. The page formats
them and sorts the table, and adds nothing up itself.

**Which holdings are priced live.** A holding is priced live when all of these are true:
- it has a ticker;
- its type is equity or etf;
- it is not cash;
- it is in US dollars;
- Finnhub knows the symbol.

Every other holding counts at the bank's value:

| Holding | Worth | Today | Gain |
|---|---|---|---|
| Stock or ETF with a ticker Finnhub knows | shares × live price | shares × (price − previous close) | worth − cost basis, if every lot has a cost basis |
| Same ticker in several accounts | One row: shares and cost added up. The stock page lists each account | Added up | Only if every account's lot has a cost basis; otherwise "—" for that row |
| Cash, or a cash equivalent | The bank's value | None | None |
| No ticker | The bank's value, listed under "Other holdings" | None | Bank value − cost basis if both exist, dated the bank's day |
| Mutual fund | The bank's value. Its price changes once a day after the close, so a live "today" would really be yesterday's | None | As for no ticker |
| Option (`derivative`), crypto, bond (`fixed income`), anything else | The bank's value | None | As for no ticker |
| A ticker Finnhub doesn't know | The bank's value, marked "No live price for XYZ" | None | As for no ticker |
| Not in US dollars | Left out of every total, shown with its currency and a note | None | None |
| Short (negative shares) | The bank's value, marked "Not priced live" | None | None |

**Totals.**
- Each row's worth is rounded to cents first. The total is the sum of the rounded rows, so the column always adds
  up to the figure above it.
- **Today $** is the sum over holdings priced live. **Today %** is today $ ÷ (worth − today $).
- **Against the S&P** is today % minus SPY's change %, in percentage points.
- **Gain** is the sum over the rows that have one. **Gain %** is gain ÷ the cost basis of those same rows. When a
  row is left out, the figure says so by name: "Leaves out AAPL, MSFT: E*TRADE didn't send what you paid."
- **Share of total** is a row's worth ÷ the total. Shares to 1 decimal can add up to 99.9%, and that is fine.

**Mixing sources, and what each date means.**
- Shares and cost are from the brokerage's last sync. Prices are newer. The header says both: "Prices from
  Finnhub, 3:41 PM ET. Shares from E*TRADE, synced today 9:02 AM." The sync time is the newest
  `InvestmentHolding.SyncedAt` for each institution.
- When the last sync is from before today's open, the header adds "Trades made today show after the next sync."
- If you bought shares today, "today $" counts them from yesterday's close, because Plaid's investments product
  doesn't include trades (see "Left out").
- **A ticker that doesn't match.** When Plaid's price is from the last trading day, it is compared with Finnhub's
  previous close. If they differ by more than 10%, the live price isn't trusted for that row. Plaid's price can
  also be older: then it is compared with the saved close for that day, when there is one. The row uses the bank's
  value with "Prices don't match E*TRADE's for this ticker". This catches a different share class (BRK.B against
  BRK-B), a symbol reused by another company, and a split the bank hasn't applied yet.

**A market that is closed.** On a weekend, a holiday or before the open, a quote's change is the last session's.
The figures say whose: "Friday" instead of "Today", with "Market closed · opens 9:30 AM ET Monday".

## Alerts ("Worth a look")

One alert per symbol, across holdings and the watch list, at most 5. The rules, in order of importance:

| Rank | Rule | How it is checked |
|---|---|---|
| 1 | New 52-week low or high | Today's low from the quote ≤ the metric's 52-week low (or today's high ≥ the 52-week high). Equal counts, because the metric may already include today. The metric can lag by a day, so a stale high never fires on its own: only the quote's high or low can set it off |
| 2 | Reported earnings in the last 7 days | The calendar has a date from today−7 to today with an actual EPS. Shows actual against expected. Stocks only |
| 3 | Within 3% of the 52-week high | (high − price) ÷ high < 3%, where high is the larger of the metric's and today's |
| 4 | Moved more than twice the S&P 500 | \|change %\| > 2 × \|SPY change %\|, and \|change %\| ≥ 1% (decided 2026-12-14) |

When two symbols tie, a holding comes before a watch list stock. Then holdings go by today's $ size, and the watch
list by the size of its change. A symbol on the bank's price can't set off a rule that needs a quote. The server
returns each alert's kind and numbers, and the page writes the sentence ("NVDA fell 3.1%, more than twice the
market's move").

## The close job

- **Name.** Tenant job `market-closes`, for tenants with the `investments` module, runs
  `SaveMarketClosesCommand`.
- **When.** The timer `QueueMarketCloses` runs at `0 30 20-23 * * 1-5` (UTC), four times each weekday evening.
  - The close is 21:00 UTC in winter and 20:00 UTC in summer. An early close at 1 PM ET is earlier still.
  - Each run first checks the time in New York: a weekday, at least 20 minutes after 4 PM. Early closes are covered
    because the quote's own time is checked below. If not, it stops without a call.
  - It then asks `/stock/market-status` (one call). A `holiday` means no closes today. A `session` of `regular`
    means the market is still open, so it stops and the next run tries again.
  - A run that finds today's closes already saved makes no calls either, so the extra runs cost nothing.
- **Which symbols.** This tenant's holdings with a ticker, every watch list, and SPY. Another tenant's job finds
  the shared closes already saved and skips them.
- **What it saves.** For each symbol, the quote's price, dated with the ET date of the quote's own time `t`. A
  quote whose `t` isn't from today (a halted stock) saves nothing for today.
- **A missed day.** Today's quote also carries yesterday's close (`pc`). When the previous trading day has no
  close, `pc` fills it (`Source = previous-close`). One missed day mends itself. A longer gap stays a gap, and the
  chart shows it ("No closes saved Dec 9–10") rather than drawing a line across it. As built, a first close for a
  new symbol saves only today's; its chart starts the next evening (it can't tell whether `pc` is yesterday's or
  older without a saved close to compare).
- **Correcting a close.** `pc` is Finnhub's official close for yesterday. When it differs slightly from what was
  saved (the closing auction can settle a few cents away), the saved close is corrected.
- **Weekends and holidays.** No rows. The chart's x-axis is trading days.
- **A split.** Split data is a paid feature. Finnhub adjusts `pc` on the day of a split, so the job compares it
  with the close it saved:
  - If saved ÷ `pc` is within 1.5% of a common ratio (2, 3, 4, 5, 8, 10, 15, 20, 3:2, or any of these upside
    down) and more than 30% from 1, it records a `MarketSplit`.
  - The chart then divides the closes before that date by the factor, so a 4-for-1 split doesn't draw a 75% crash.
  - Alerts skip that symbol's "new low" for the day.
  - If the job missed the split day, the jump stays in the chart, with a note when a one-day move is within 1.5%
    of a split ratio: "Looks like a split on Dec 10".
- **Warming.** After the closes, the job refreshes `/stock/metric` for each symbol that is more than 20 hours old,
  and the earnings calendar. The first visit the next morning then costs only quotes. For 50 symbols that is about
  100 calls, about five minutes at the job's pace.
- **Tidying.** It deletes `MarketDataCache` rows not fetched for 90 days, and `MarketApiCall` rows older than 2
  minutes. Closes are kept: they are tiny, and they are the chart.
- **Failure.** A run that throws is retried by the queue (5 tries). One symbol that fails is logged by symbol
  count, not by name, and tried at the next run.

## Requests and endpoints

Everything is under `src/Application/Features/Investments/`, which `RequestModules` maps to `investments`.
- Reads need `budget.read`; writes need `budget.write`.
- Each is a few lines in a new `functions/InvestmentFunctions.cs` in the host.
- Symbols are upper-cased and checked against `^[A-Z0-9.\-]{1,12}$`, first on the page and again on the server.

| Endpoint | Phase | Request | What it returns |
|---|---|---|---|
| `GetInvestments` (GET) | 1 (watch list and alerts in 2) | — | `InvestmentsModel` |
| `GetInvestmentEarnings` (GET) | 2 | — | `EarningsModel` |
| `SearchInvestmentSymbols` (GET) | 2 | `q` (1–40 characters) | `{ symbol, name, kind }[]`. US only (no `.` suffix such as `.MX`); common stock and ETFs only |
| `AddWatchListItem` (POST) | 2 | `{ symbol }` | The new `WatchRow`. Refuses a symbol Finnhub doesn't know, a 21st item, or one already on the list. Owning a stock is no reason to refuse it, but the page says it is in Holdings |
| `RemoveWatchListItem` (POST) | 2 | `{ symbol }` | 204 |
| `GetInvestmentNews` (GET) | 3 | `filter` = `all`, `holdings` or `watch`, or `symbol` | `NewsModel` |
| `SaveInvestmentNewsFilter` (POST) | 3 | `{ phrases: string[] \| null, showHidden: boolean }` | The saved filter. Null phrases means the defaults again |
| `GetInvestmentStock` (GET) | 4 | `symbol` | `StockModel` |

Shapes (amounts in dollars as numbers; times as ISO strings; null means "not known", never zero):

```ts
type MarketState = { isOpen: boolean, sessionDate: string, label: string, nextChangeAt: string | null }
type PriceSource = 'live' | 'last-known' | 'bank'

type InvestmentsModel = {
  market: MarketState
  pricesAsOf: string | null
  sharesAsOf: { institution: string, syncedAt: string }[]
  totals: {
    worth: number, count: number,
    dayChange: number | null, dayChangePercent: number | null, dayLeavesOut: string[],
    spyChangePercent: number | null, versusSpyPoints: number | null,
    gain: number | null, gainPercent: number | null, gainLeavesOut: string[],
    leftOutForeign: { name: string, value: number, currency: string }[]
  }
  holdings: HoldingRow[]            // the server's order is by worth; the page re-sorts
  other: HoldingRow[]               // cash and bank-priced holdings
  watch: WatchRow[]                 // Phase 2
  alerts: Alert[]                   // Phase 2
  pending: ('quotes' | 'ranges')[]
  retryAfterSeconds: number | null  // when to ask again for pending parts
  refreshAfterSeconds: number | null // null while the market is closed
}
type HoldingRow = {
  symbol: string | null, name: string, kind: 'stock' | 'fund' | 'mutual-fund' | 'cash' | 'other',
  shares: number, price: number | null, priceSource: PriceSource, priceAsOf: string | null, note: string | null,
  dayChange: number | null, dayChangePercent: number | null,
  worth: number, costBasis: number | null, gain: number | null, gainPercent: number | null, weightPercent: number,
  range52: { low: number, high: number, at: number } | null, // at = 0..100, where the price sits
  accounts: { name: string, mask: string | null, shares: number, worth: number }[]
}
type WatchRow = { symbol: string, name: string, price: number | null, priceSource: PriceSource,
  dayChangePercent: number | null, yearChangePercent: number | null }
type Alert = { symbol: string, kind: 'new-low' | 'new-high' | 'reported' | 'near-high' | 'big-move',
  price: number | null, percent: number | null, epsActual: number | null, epsExpected: number | null, reportedOn: string | null }

type EarningsModel = {
  upcoming: { symbol: string, owned: boolean, date: string, hour: 'before-open' | 'after-close' | null, epsExpected: number | null }[]
  noDate: string[]
}
type NewsModel = {
  items: { id: number, headline: string, source: string, at: string, url: string, symbols: string[], hidden: boolean }[]
  phrases: string[], showHidden: boolean, hiddenCount: number, pending: boolean
}
type StockModel = {
  symbol: string, name: string, exchange: string | null, industry: string | null, kind: 'stock' | 'fund',
  market: MarketState,
  quote: { price: number, change: number, changePercent: number, low: number, high: number, at: string, source: PriceSource } | null,
  spyChangePercent: number | null,
  position: { shares: number, worth: number, weightPercent: number, dayChange: number | null,
              gain: number | null, gainPercent: number | null, averageCost: number | null,
              accounts: HoldingRow['accounts'] } | null,
  watching: boolean,
  returns: { label: '5 days' | '13 weeks' | '26 weeks' | 'This year' | '52 weeks', own: number | null, spy: number | null }[],
  range52: { low: number, high: number } | null,
  closes: { date: string, close: number }[],   // split-adjusted, oldest first; up to a year
  gaps: { from: string, to: string }[],
  splitNote: string | null,
  eps: { period: string, expected: number | null, actual: number | null, surprisePercent: number | null }[] | null,  // stocks only
  nextReport: { date: string, epsExpected: number | null } | null,
  ratings: { now: Rating, before: Rating | null } | null,  // before = the period 3 months earlier
  keyNumbers: { label: string, value: number | null, unit: 'dollars' | 'percent' | 'ratio' }[] | null,
  keyNumbersNote: string | null,
  insiders: { name: string, role: string | null, kind: string, shares: number, price: number | null, date: string }[] | null,
  insiderNet90Days: number | null,
  pending: string[], retryAfterSeconds: number | null
}
type Rating = { period: string, buy: number, hold: number, sell: number }  // strong buy and strong sell counted in
```

Notes on the stock page:
- **Returns** are Finnhub's figures to the last close (`5DayPriceReturnDaily`, `13WeekPriceReturnDaily`,
  `26WeekPriceReturnDaily`, `yearToDatePriceReturnDaily`, `52WeekPriceReturnDaily`), for the stock and for SPY.
  They don't include today. The page says "To the last close" instead of moving them by today's change, because
  the metric's own date isn't given.
- **Key numbers** are from the metric: company value, price to earnings (`peTTM`), dividend yield, beta, gross,
  operating and profit margins, return on equity, debt to equity, and current ratio. A missing one shows "—".
- **Insider kinds** are mapped from SEC codes: P purchase, S sale, A award, M options used, F shares withheld for
  tax, G gift.
- **A fund** has no `eps`, `ratings`, `keyNumbers` or `insiders`. That costs 3 fewer calls, and Finnhub's fund
  data is paid. A symbol counts as a fund when Plaid says `etf`, when search says ETP, or when `profile2` comes
  back empty.

## The news filter

- A headline is hidden when it contains one of the phrases, ignoring case. The phrases are a list you can read and
  change on the page, under "Hidden headlines". There is no model call.
- The defaults:
  "should you buy", "should you sell", "buy, sell or hold", "is it a buy", "better buy", "stock to buy",
  "stocks to buy", "to own for", "with $1,000", "millionaire", "could make you", "is it too late", "no-brainer",
  "buy now", "before it's too late".
- The server returns every headline, with `hidden` set, so "Show them" needs no new request. The page shows "6
  headlines hidden. Show them".
- The same story for several symbols comes once, with all its symbols, by Finnhub's `id`.
- The filter chips (All, Holdings, Watch list) are a choice of which symbols' news to fetch. On a stock page it is
  that symbol only.

## Pages, components and the store (robsmitha.com)

- **Routes.**
  - `src/pages/investments.vue` (`layout: money`). Not `pages/investments/index.vue`: a folder makes a parent route
    and the page gets two layouts (fixed 2026-12-15). The stock page (phase 4) is declared in `router/index.ts` as
    `/investments/:symbol` with `meta: { layout: 'money' }`, its component outside `pages/`, so it doesn't
    nest under `/investments` either.
  - `'/investments'` goes in `PROTECTED_PATHS`. `isProtected` already covers `/investments/AAPL`.
  - "Investments" (`mdi-chart-line`) goes in `money.vue`'s `main` list after Months, as in the mockup.
  - `src/pages/investments.vue` goes in `check-theme-colors.mjs`.
- **Service.** `src/services/investments.service.ts` holds the types above and one function per endpoint.
- **Store.** `src/store/investments.ts`:
  - It loads the dashboard, earnings and news in parallel. Earnings and news don't wait for prices.
  - It refreshes `GetInvestments` every `refreshAfterSeconds` while `document.visibilityState` is `visible` and
    the market is open. It stops on `visibilitychange` and when the page is left. It asks again for `pending`
    parts after `retryAfterSeconds`.
  - A refresh updates numbers in place, without a skeleton.
- **Components** in `src/components/Financial/`:

  | Component | What it is |
  |---|---|
  | `InvestmentFigures.vue` | The four figures, each with its note line |
  | `MovesChart.vue` | Today's $ bar per holding, biggest first, in `success` and `error`, with a zero line |
  | `HoldingsTable.vue` | A plain table with sort buttons on Holding, Today, Worth and Gain. On a phone, Price, Gain, Share and the range are hidden (`d-none d-md-table-cell`), as in the mockup. "Other holdings" goes below it |
  | `RangeBar.vue` | A low-to-high bar with a mark for the price and, when it fits inside the range, one for your average cost. Used in the table and on the stock page |
  | `AlertList.vue`, `EarningsList.vue` | One-line lists. A symbol links to its page |
  | `WatchList.vue` | The table, and a `v-autocomplete` that searches after 400 ms. The "Add" button spins only while adding. A Remove button disables only its own row while it goes |
  | `InvestmentNews.vue` | A `v-btn-toggle` filter, the list, and "Hidden headlines" in a `<details>` with a `v-combobox` of phrases and a `v-switch` for "Show them", which saves when it changes |
  | `ReturnsChart.vue` | Paired bars for the stock and the S&P 500 (`chart-1` and `subtle`), with a legend |
  | `CloseChart.vue` | Built like `DebtChart.vue`: sizes itself, shows a value on hover, a break at a gap, today's price as a hollow last point while the market is open |
  | `RatingsBar.vue`, `EpsTable.vue`, `InsiderList.vue`, `KeyNumbers.vue` | The stock page's panels |

- **Words.** Use the mockup's words: "Worth now", "Gain since you bought", "What moved your balance today",
  "Worth a look", "Closes we've saved". "Price history is a paid Finnhub feature, so this line grows by one close
  a day."
- **Loading.**
  - A first load is a skeleton per panel, never "None yet".
  - A pending part keeps its skeleton, with "Waiting on Finnhub's limit" under it after 5 seconds.
  - An out-of-date price is shown in `text-muted` with its time.
- **Phone and theme.** Panels stack below `md`. Figures are two across on a phone. The table scrolls sideways
  only if it must. Colors come only from theme keys. Each phase is checked at 375 px wide, in light and in dark.
- **`/accounts`.** Each investment account's holdings table gets a link: "See live prices on Investments".

## The assistant

**Recommended: later, after Phase 4.** Why:
- Every number in an answer must come from a tool. Prices change by the minute, so a tool result has to carry
  each quote's time, and the answer checks have to accept it. That is work on the checks, not just a new tool.
- Adding a tool or changing the prompt means rerunning `AssistantReviewSet`. That calls Claude, costs money and
  needs the owner's go-ahead. Better to do it once, when the data's shape has stopped changing.
- Questions about stocks drift toward "should I buy". The prompt would need a rule against advice and review cases
  for it.

When it comes: one read-only tool, `get_investments`, that returns `InvestmentsModel` with the quote times. No
`propose_*`, because nothing here is changed by the model. It also needs prompt rules to say where prices come
from and how old they are, and never to tell someone to buy or sell.

## Phases

### Progress

- **Phase 1** shipped 2026-12-14: Elysian v0.0.132, the host (health 0.0.132, `GetInvestments` 401 signed out) and the site.
  - Elysian: 67 new tests in `tests/Elysian.Tests/Investments/`, and the whole suite passes. Migration
    `AddMarketData`; its script `elysian-platform/scripts/elysian-0.0.132-migrations.sql` ran twice on a scratch
    LocalDB copy at 0.0.131. The limiter was also run against SQL Server with ten callers at once: 25 granted.
  - elysian-platform: `GetInvestments`, `QueueMarketCloses`, `AddInvestmentFeatures`, the Bicep settings and
    `scripts/elysian-robsmitha-investments-module.sql`. Built and tested against a local 0.0.132 pack.
  - robsmitha.com: the page, nav, `PROTECTED_PATHS`, theme list and the `/accounts` link. `yarn build`,
    `lint:theme` and ESLint pass. Not yet seen in a browser: nothing serves `/api` locally.
  - Differences from this plan: `MarketCalendar` is `MarketTime` plus market status (no `/stock/market-holiday`
    yet); market status is kept 15 minutes, open or closed; a new symbol's first close doesn't save `pc`;
    the job's "20 a minute" became "35 in the minute, 25 in a second"; `ConnectionService` keeps its own gain
    rule for now (the same rule, not yet shared).
- **Phase 2** shipped 2026-12-15: Elysian v0.0.133, the host (health 0.0.133, the five endpoints 401 signed out) and
  the site, which also fixed the doubled layout on `/investments`.
  - Elysian: 52 more tests (alerts on the snapshot's figures, ranges, the watch list and its limits, earnings,
    search, the shared page deadline, and the watch list being each person's own); the whole suite passes (2,835).
    Migration `AddWatchList`; its script `elysian-platform/scripts/elysian-0.0.133-migrations.sql` ran twice on a
    scratch copy at 0.0.132, where a write without the tenant, or for another tenant, was refused.
  - elysian-platform: `GetInvestmentEarnings`, `SearchInvestmentSymbols`, `AddWatchListItem` and
    `RemoveWatchListItem`. No new settings. Built and tested against a local 0.0.133 pack.
  - robsmitha.com: "Worth a look", the watch list with search, "Earnings coming up", and the 52-week range
    column (wide screens only). `yarn build`, `lint:theme` and ESLint pass. Not seen in a browser.
  - Differences from this plan: search also keeps ADRs and REITs (they trade as stocks; leaving out TSM or
    BABA would surprise); `UpcomingEarnings` carries the name; the unique indexes start with `TenantId`, so one
    sign-in on two sites has a list on each; a page request has one 15-second deadline across prices, ranges and
    calendars; the close job also warms ranges and calendars on runs that find the closes already saved.
  - EF writes `AddTenantRowLevelSecurity` bare in an idempotent script, which fails because SQL Server checks
    it before the table exists. The 0.0.131 and 0.0.133 scripts wrap it in `EXEC(N'...')` by hand.
- **Phases 3 and 4** shipped 2026-12-15: Elysian v0.0.134, the host (health 0.0.134, the new endpoints 401 signed
  out) and the site.
  No migration, no SQL and no new settings.
  - Elysian: news (`NewsFilter`, `GetInvestmentNewsQuery`, `SaveInvestmentNewsFilterCommand`) and the stock page
    (`InvestmentStock`, `GetInvestmentStockQuery`), on five more Finnhub calls (profile, EPS, ratings, insiders,
    company news) through one cached batch helper. 31 more tests, on the snapshot's AAPL answers and the mockup's
    headlines; the whole suite passes (2,866).
  - elysian-platform: `GetInvestmentNews`, `SaveInvestmentNewsFilter` and `GetInvestmentStock`. Built and tested
    against a local 0.0.134 pack.
  - robsmitha.com: News on the dashboard; `/investments/:symbol` (`src/views/InvestmentStock.vue`, declared in
    `router/index.ts` and loaded when opened); every symbol on the dashboard links to it. `yarn build`,
    `lint:theme` and ESLint pass. The charts and panels were looked at with the snapshot's figures in a local page
    (light, dark, 375 px); the signed-in page itself wasn't.
  - Differences from this plan:
    - A stock page asks for every holding's price, not just its own, so its share of the whole matches the
      dashboard. They're usually saved already from the page it was opened from.
    - `splits` is a list (date and factor) instead of `splitNote`, and the page words it.
    - Insiders have no `role` (the free plan doesn't give one). Only trades in shares are listed, not options;
      the 90-day net is purchases less sales, leaving out awards, tax withholding and gifts.
    - The returns chart uses `chart-1` and `chart-2`, the theme's checked pair, rather than `subtle` for the S&P.
    - A metric saved before key numbers were kept is asked for again by a stock page.
    - News keeps the newest 30 headlines per symbol and the page shows up to 40. A 404 for an unknown symbol
      reaches the page as "Not found.", so the page words it from the status code.
- **Markets** shipped 2026-12-15 with Elysian v0.0.137 (health 0.0.137, `GetInvestmentFilings` 401 signed out) and
  the site. The mockup is the "Markets area mockup" canvas.
  - Investments moved out of the money drawer into its own area, `layouts/markets.vue`, which opens from "Markets"
    after "Money" in the account menu. It has four pages:
    - `/markets`: the figures, Worth a look, what moved, the soonest three of what's coming up, holdings and
      other holdings.
    - `/markets/watch`: the watch list.
    - `/markets/news`: headlines, and "Filings with the SEC" for every held and watched stock (the last 90 days,
      newest first, up to 40; a filing two share classes share is listed once), from `GetInvestmentFilingsQuery`.
    - `/markets/calendar`: the economy's figures and one "Coming up" list, made of FRED's report dates and the
      earnings dates together (`CalendarList`, which replaces `EarningsList` and the economy panel's own list).
  - Congress trades is in the drawer as "Soon".
  - Stocks moved to `/markets/stocks/:symbol`, so a symbol can never be a page's name.
  - The old addresses still work: `/investments` and `/investments/:symbol` redirect.
  - The store's `start(parts)` asks only for what the open page shows, and it returns a session, so a page that's
    leaving can't stop the next page's refreshes.
  - Checked: Elysian's 2,972 tests (3 new in FilingTests), the host's 153 on 0.0.137, `yarn build`, `lint:theme` and
    ESLint. The live bundle has the new pages. Not seen in a browser, because the pages need sign-in
    and nothing serves `/api` locally.

Each phase ships alone, in the usual order: Elysian tag, then the owner's SQL, then the host and Bicep, then
`/api/health`, then the site. Version numbers are one patch up from whatever is out at the time.

### Phase 0: check the key (nothing ships)

- **Owner:**
  - ~~Run `finnhub-snapshot.mjs` and paste the statuses here.~~ Done on 2026-12-14 (see "Answered").
  - Add the secret `finnhub-api-key` to Key Vault (`az keyvault secret set --vault-name <vault> --name
    finnhub-api-key --value <key>`). Type the key yourself. Don't paste it in a chat. It has to be there before
    Phase 1's host deploys.

### Phase 1: live prices on your holdings

Useful alone: what the account is worth now, what moved it today, and gain since you bought, priced live. Closes
start saving.

- **Elysian** (`feature/investments-prices`):
  - Module `investments` in `ModuleNames` (and `All`), and the `["Investments"]` row in `RequestModules`.
  - `FinnhubSettings`, `FinnhubHandler`, `FinnhubClient`, `IMarketData`, `AddInvestmentFeatures`.
  - `MarketDataCache`, `MarketClose`, `MarketSplit` and `MarketApiCall`: shared, no tenant. Plus
    `MarketApiLimiter`.
  - `MarketCalendar`: open or closed from `/stock/market-status`, plus the next opening time from
    `/stock/market-holiday` if the key can use it (tried once while building). If market status can't be
    reached, assume weekdays, 9:30 AM to 4 PM ET.
  - `InvestmentMath`: the rows and totals above. `ConnectionService` uses its gain rule.
  - `GetInvestmentsQuery`, with no watch list or alerts yet.
  - `SaveMarketClosesCommand`, and `market-closes` in `TenantJobCatalog`.
  - A migration for the four shared tables, and its idempotent script as
    `elysian-platform/scripts/elysian-<version>-migrations.sql`.
- **SQL (owner):**
  - The migration script.
  - `elysian-platform/scripts/elysian-robsmitha-investments-module.sql`, written like
    `elysian-robsmitha-modules.sql`, which switches on `investments` for `robsmitha`.
- **elysian-platform:**
  - The package version, `functions/InvestmentFunctions.cs` (`GetInvestments`), and `QueueMarketCloses` in
    `TenantJobFunctions.cs`.
  - In `infra/main.bicep`: the secret reference `FinnhubSettings__ApiKey` and the setting
    `FinnhubSettings__BaseUrl`.
  - The comment listing robsmitha.com's functions (about line 141) gains the new ones.
- **Owner:**
  - Apply the Bicep, or, with a go-ahead, `az functionapp config appsettings set` for the two settings, before the
    host deploys.
  - Check: `GetInvestments` signed out answers 401.
- **robsmitha.com:**
  - The route, nav, `PROTECTED_PATHS` and theme list.
  - The service and store.
  - `InvestmentFigures`, `MovesChart` and `HoldingsTable` without the range column.
  - The header with both "as of" lines, and the minute refresh.
  - The `/accounts` link.
  - CLAUDE.md: the module list and the page list.

### Phase 2: watch list, 52-week ranges, alerts and earnings

- **Elysian:**
  - The `WatchListItem` and `InvestmentSettings` tables, strict, in `ProtectedTables`. Settings is created now so
    Phase 3 needs no SQL.
  - The metric and calendar caches.
  - `InvestmentAlerts`.
  - The watch list in `GetInvestments`.
  - `GetInvestmentEarningsQuery`, `SearchInvestmentSymbolsQuery`, `AddWatchListItemCommand` and
    `RemoveWatchListItemCommand`.
  - The job also warms metrics and the calendar.
  - The migration and its script.
- **SQL (owner):** the migration script.
- **elysian-platform:** the version and four Functions.
- **robsmitha.com:** `WatchList`, `AlertList`, `EarningsList`, and the range column in `HoldingsTable`
  (`RangeBar`).

### Phase 3: news

- **Elysian:**
  - The news cache, `NewsFilter` (the defaults and the phrase match), `GetInvestmentNewsQuery` and
    `SaveInvestmentNewsFilterCommand`.
  - No migration.
- **SQL:** none.
- **elysian-platform:** the version and two Functions.
- **robsmitha.com:** `InvestmentNews` on the dashboard.

### Phase 4: the stock page

- **Elysian:**
  - The profile, EPS, rating and insider caches.
  - `GetInvestmentStockQuery`: the shape above, funds included. Its closes are adjusted with `MarketSplit`.
  - No migration.
- **SQL:** none.
- **elysian-platform:** the version and one Function.
- **robsmitha.com:**
  - `[symbol].vue` with every panel: `CloseChart`, `ReturnsChart`, `RatingsBar`, `EpsTable`, `InsiderList`,
    `KeyNumbers`, and news for that symbol.
  - Symbols on the dashboard become links.
  - Add to or remove from the watch list on a stock you don't own.
- **Then:** update this plan's status line. After this, the assistant is the next step if wanted.

## Tests

Elysian tests run on the in-memory provider. What only SQL Server can show (row-level security, `sp_getapplock`)
is proven by hand on a scratch LocalDB database, as with 0.0.131, and the result is written in this plan.

The Finnhub client's tests answer from real responses: the AAPL, MSFT, VTI and SPY answers in
`finnhub-snapshot.json` (it holds no key), trimmed and saved as fixtures under `tests/Elysian.Tests/Investments/`.
The mockup's numbers come from the same day, so a test can also check a figure against the mockup. For example, SPY
on Dec 14 is −1.11%.

**Phase 1**
- **Money math.** Each is a single test with its numbers worked out by hand:
  - Rows round to cents, and the total equals the sum of the rows.
  - The same ticker in two accounts becomes one row with both accounts.
  - Cost basis missing on one lot gives that row no gain, and its name is in `gainLeavesOut`.
  - Cash counts in worth but not in today.
  - No ticker, mutual fund, option or crypto: the bank's value and no today.
  - A foreign currency is left out of the totals.
  - Today % against worth − today $.
  - Against the S&P in points.
  - Weekend: "Friday", not "Today".
- **Mixed sources.** The bank's price and Finnhub's previous close 15% apart: the bank's value with the note. 5%
  apart: live.
- **Fallbacks.** Finnhub times out: the last saved quote, marked last-known. No saved quote: the bank's price,
  marked bank. An unknown symbol (`c = 0, t = 0`) is saved as unknown and not asked again for 24 hours.
- **The limiter.**
  - The 56th call in a rolling minute is refused.
  - The 26th in a second is refused.
  - A call 61 seconds later is allowed.
  - The job is refused at 35 while a page is allowed.
  - A 429 blocks every caller for 60 seconds.
  - A request out of slots returns `pending` and `retryAfterSeconds`.
  - The applock serialising two connections is proven on LocalDB.
- **The key.**
  - Every request carries `X-Finnhub-Token`.
  - No request URI contains `token`.
  - A captured log never contains the key or a symbol.
- **Freshness.** With a fake `TimeProvider`: a quote is fresh for 60 s while the market is open, 120 s above 30
  symbols, and until the next open after the close.
- **The market calendar.** Recorded market-status answers for:
  - open;
  - after hours;
  - `overnight`, as in the snapshot;
  - Saturday;
  - a holiday;
  - an early close at 1 PM;
  - the days the clocks change;
  - market status that can't be reached.
- **The close job.**
  - Before 4:20 PM ET it does nothing.
  - On a holiday it does nothing.
  - It saves once, and a second run makes no calls.
  - A missed day is filled from `pc`.
  - A slightly different `pc` corrects the saved close.
  - A 4:1 split is recorded and older closes are adjusted.
  - A real 30% fall is not taken for a split.
  - A quote dated yesterday saves nothing for today.
- **Isolation.**
  - Another person's holdings in the same tenant aren't in `GetInvestments`.
  - Another tenant's aren't either.
  - Without the `investments` module the request is refused.
  - Without `budget.read` it is refused.
  - No shared entity has a column from the personal list (`UserId`, `TenantId`, quantity, cost, account).
  - The responses list only the caller's symbols and SPY.

**Phase 2**
- **Alerts**, as a table of cases:
  - Each rule fires, and doesn't fire just below its line.
  - A stale 52-week high in the metric with today's high below it does not fire.
  - Equal to the high fires.
  - The 1% floor.
  - One alert per symbol, the highest rank winning.
  - A holding before a watch list stock at the same rank.
  - At most 5.
  - A fund never gets "reported".
  - A symbol on the bank's price gets none that need a quote.
- **Watch list.**
  - Add, remove, a duplicate, the 21st, an unknown symbol, a symbol you own.
  - Another person's list isn't visible.
  - Strict row-level security on `WatchListItem` and `InvestmentSettings`, proven on LocalDB with the same three
    checks as `InvestmentHolding`: the owner's tenant sees the row, another tenant doesn't, no tenant doesn't.
- **Search.** Non-US and non-stock results are dropped, and a repeated search makes no new call.
- **Earnings.** Sorted by date, owned or watching marked, stocks without a date listed in `noDate`, funds left out.

**Phase 3**
- The default phrases hide the mockup's "Should You Buy Disney Stock With $1,000 in December?" and "AMD Rises
  103% in a Year: Should You Buy, Sell or Hold the Stock?", and keep "Stocks End Lower as Chip Stocks Crumble".
- Matching ignores case. Edited phrases replace the defaults, and null brings them back.
- The same story for two symbols comes once.
- A `javascript:` URL is dropped.
- A headline with HTML in it comes back as the same text.

**Phase 4**
- A stock and a fund give their shapes. A fund costs 3 fewer calls.
- "3 months ago" picks the period 3 months before the newest.
- The insider net adds sales and purchases.
- The cost mark is inside the range, or a note when the cost is outside it.
- Closes come oldest first, adjusted, with gaps.

**robsmitha.com, each phase**
- `yarn build`, `yarn lint:theme`, and ESLint on the files touched.
- A look at 375 px and at desktop width, in light and in dark, with `yarn dev`. The data calls fail locally, so
  this checks layout and skeletons only.
- Signed in on the live site, only the owner can check the numbers against E*TRADE's own page. Each phase's
  release note says so.

## Risks

- **The free plan could change.** Every endpoint the plan uses answered 200 on 2026-12-14. If one is refused
  later, its panel shows "Not available on this Finnhub plan" instead of an error, and the rest of the page works.
- **Finnhub's terms.** The free key is for personal use. This area stays behind sign-in, on the owner's tenant
  only, through the module. No public page shows Finnhub data.
- **How fresh a free quote is** isn't promised. The page always shows the quote's own time, so a slow price reads
  as slow rather than as now.
- **The rate window's shape is unknown**: a rolling minute or a clock minute. 55 a minute and 25 a second stay
  under either. A 429 still stops everything for a minute, and the page says prices are out of date.
- **A split** can be missed if the close job is down that day, or misread if a real move lands within 1.5% of a
  split ratio. The chart notes the suspicion either way. Bank and Finnhub prices that disagree around a split fall
  back to the bank's value until the next sync.
- **Ticker spellings** differ between brokerages and Finnhub (BRK.B and BRK-B). The 10% check catches a mismatch
  and falls back. It doesn't fix the spelling: a later version could keep a small table of renames.
- **Shares lag trades.** Plaid's investments product has no trades, so a buy today counts from yesterday's
  close until the next sync.
- **Earnings dates move.** The list says "Dates are estimates until the company confirms", as the mockup does.
- **It reads like advice.** "Worth a look" states facts with numbers and never says buy or sell. The analysts'
  panel keeps the mockup's line about analysts leaning toward buy.

## Left out of the first version

- Live streaming (WebSocket), intraday charts, and any price history before the close job started.
- Paid Finnhub data: dividends, splits, price targets, candles, and what a fund holds.
- Live prices for options, crypto, mutual funds, bonds and anything outside the US.
- Trades, realized gains and tax lots (Plaid's investment transactions product).
- The portfolio's return over time (time-weighted or money-weighted). Only today and gain since bought are shown.
- Alerts by email or push. Alerts only show on the page.
- News images and summaries.
- Investments in any budget number, or a net worth figure. Investment accounts stay out of the budget.
- The assistant (see "The assistant").
