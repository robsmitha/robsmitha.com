# Congress Trades

Status (2026-12-16): **Phases 0 to 5 shipped** as Elysian 0.0.138 (tag on e5024dd), elysian-platform 2d5d2f9 and
robsmitha.com 5f73ced. The owner ran `elysian-0.0.138-migrations.sql` and the access check first. The five new Function
App settings were set by az (both Key Vault references resolve) and are in Bicep. Not yet seen signed in on the live site.

Update (2026-12-17): the easier-to-read page shipped as Elysian 0.0.149 (tag on b1e8812), elysian-platform 7ed999b and
robsmitha.com a4db1ea. No SQL. See "The page, easier to read" under Progress.

This is a private dashboard that shows stock trades reported by members of Congress and how they line up with what
those members voted on. It goes in Markets (`layouts/markets.vue`), where "Congress trades · Soon" already
waits in the drawer. Investments shipped there with Elysian 0.0.137 (see [investments-plan.md](investments-plan.md),
"Markets").

Every claim in the brief was checked against the code in the three repos and against the sources' own docs and
live responses on 2026-12-15. The results are in "What was checked". Where the brief and what was found disagree,
the plan follows what was found and says so in "Where this differs from what was asked".

---

## Progress

### Phase 0 (live checks, 2026-12-15 and 16)

- **Bargo.** `GET /trades?from&to&limit=250&page` answers `{trades, page, limit, count}`, sorted by *trade* date,
  newest first. About 92 days of trade dates are served. A page past 1,000 rows of one query is a 400 ("Pagination
  capped"). `X-RateLimit-Remaining` already counts the call; `X-RateLimit-Rows-Remaining` is from before its rows.
  Asking the same query twice cost nothing. Repeated rows are identical in every field and sit together in one
  answer (11 of 100), and the same query gives the same answer. Seats are written "CA11", "WY00" (at large) and
  "AL" (a senator).
- **Congress.gov.** `X-Api-Key` works with no key in the address. `/house-vote` lists votes, not newest first.
  `/members` gives `bioguideID` (capital D) and `voteCast` ("Yea"/"Nay" or "Aye"/"No", and "Not Voting"). Related
  bills don't list a Senate twin as identical, so a bill's family is the same Congress, title and sponsor.
- **senate.gov.** The vote list's questions carry trailing spaces and line breaks. Senators are named by lis id.
- **LDA.gov.** `Authorization: Token` works (so does no key). `client_name`, `filing_year` and `filing_period`
  filter; `page_size` is ignored (25 a page). Each lobbying firm has its own client record for a company. Report
  text writes bills every way: "S. 4784, H.R. 8880, National Defense Authorization Act", "H.R.8800/S.4784". The
  API's terms page still hasn't been read (it needs JavaScript). **The owner should read
  https://lda.gov/api/tos/ before release.**
- **congress-legislators.** `historical.json` is 1.26 MB gzipped, and ETags work. Committee membership is keyed by
  thomas id; a subcommittee's id is its parent's plus its own ("SSAF13").

### What was built

- **Elysian** (`Features/CongressTrades`):
  - the trade job (Phase 1);
  - member matching, votes in both chambers, committee seats, lobbying suggestions and reports, and the links, all
    run by one hourly job (`congress-record`, at 40 past the hour);
  - the page, list, member and review queries, and the two choices;
  - clients for Bargo, congress-legislators, Congress.gov, senate.gov and LDA.gov;
  - migrations `AddCongressTrades` and `AddCongressData`.

  `dotnet test`: 3,071 passed, 0 failed. The new tests use made-up people, companies and bills only.
- **elysian-platform:**
  - `CongressTradeFunctions`: 6 endpoints, every answer `private, no-store`;
  - the two timers;
  - Bicep: `BargoSettings__ApiKey` and `LdaSettings__ApiKey` from Key Vault; `BargoSettings__BaseUrl`,
    `LdaSettings__BaseUrl` and `CongressTrades__Tenants__0`;
  - `scripts/elysian-0.0.138-migrations.sql`, proven on a scratch LocalDB database: it ran twice, and a strict table
    refused a write without the session's TenantId.

  The host was built and its 156 tests passed against a local Debug pack of Elysian. The project file still names
  0.0.137.
- **The site:** `/markets/congress` and `/markets/congress/members/:bioguideId`, the drawer item, the review panel,
  "Data via Bargo" in the header (shown before anything loads), and both views in the theme check. `yarn build`,
  `yarn lint:theme` and ESLint pass, and the Worker dry run bundles. **Not seen signed in:** there is no local
  backend.

### Where the build differs from this plan

- **One release, not five.** Phases 1 to 5 ship together as Elysian 0.0.138 with one script, because they were
  built together. The migrations are `AddCongressTrades` and `AddCongressData`, not one per phase.
- **The trade job sweeps.** Instead of "newest until known rows" plus a backfill, each run walks the 92 days a week
  at a time, newest first, from a cursor. A new sweep starts at most every 20 hours; the job runs at 3:20 and 15:20
  UTC. It follows Bargo's own headers rather than a limiter: it stops with 2 calls or fewer left, when fewer rows are
  left than a page holds, or after 40 calls. After a 429 it waits until Retry-After or the next UTC day.
- **Repeated rows** are counted per week (all pages of one week together). The most times a row was seen is kept and
  never lowered.
- **One record job.** Members, votes, committees, lobbying and links are steps of one hourly job, each guarded by how
  fresh its data is, instead of separate timers.
- **Links are stored.** The job writes `CongressTradeLink` rows and each trade's related state, so the pages only
  read and never ask Finnhub about many companies at once.
- **Lobbying approvals are per company name**: one choice covers every firm's record for "Example Inc.", not one LDA
  client id.
- **The Congress.gov key** is the bill tracker's (`CongressApiSettings__ApiKey`), read into the trades' own settings.
- **Votes go back 150 days** on the first runs (the plan said about 100), so votes before the oldest trade are there.
- **Days from the vote** are shown only on lobbying links, where the bill is known. Committee links name the
  committee and the date only.
- **The mock** still isn't in `docs/mockups/` (the exclude rule is in place), so the pages follow this plan, not the
  mock.

### Shipped (2026-12-16)

- Elysian 0.0.138 published; the host built and passed its 156 tests on it.
- `/api/health` reported 0.0.138. Signed out, the four reads and both saves answered 401.
- The LDA.gov terms were read: the pages now cite the retrieval date and the Senate Office of Public Records' statement
  word for word (`LdaCitation.vue`). Calls stay well under the 120 a minute a key allows, and no Senate seal is used.
- The stock-trading bills list shipped as listed above.

Still for the owner: open `/markets/congress` signed in. Trades arrive with the job at 3:20 or 15:20 UTC, and votes,
committees and lobbying with the hourly job at 40 past; names and lobbying clients then wait in the review panel.

### The page, easier to read (shipped 2026-12-17)

The owner found "Needs your choice" long and its rows hard to read, and the trades list long and hard to take in. The
redesign was agreed from a mockup canvas (artifact "Congress trades page redesign": desktop review, desktop trades,
phone trades), then built on `feature/congress-trades-ui` in all three repos. Elysian goes out as 0.0.149. It needs no
migration and no new settings.

- **Needs your choice** (`CongressReview.vue`) has four tabs with counts: Who filed, Lobbying names, Bill numbers and
  Decided. Each shows a few at a time with numbered pages. There's a "N of M decided" bar, and "Hide for now" is
  remembered on the device.
  - A name reads across in three parts: what's on the filing (seat, trades, first and last trade dates), why it's
    asking, and each candidate with party, seat and years served.
  - Lobbying names are grouped by company: the person's stocks first, then the most traded. Each company shows how many
    trades the choice decides links for. Each name is a question, "Is “NAME” {company}?", answered with
    "Yes, use its lobbying" or "No, ignore it". (The first build said "It's {company}" and "Someone else" without the
    question, which didn't read; changed 2026-12-17.)
  - "Say yes to all N…" covers the names that are exactly their company's own name. It asks for a confirm,
    then sends those names (`SaveLobbyingClientMatches`, all or none, at most 100).
  - Every choice can be undone right away, or changed later under Decided. Undo uses `reopen` on both saves: the name
    waits again.
- **Stock trades** (`CongressTradesTable.vue`, `CongressTradeWords.vue`) shows one row per trade, with one fact in each
  column: Who, Bought or sold, Stock, When, and On the record.
  - Paging: 10, 25 or 50 a page, numbered pages, and "11–20 of 72".
  - Search: a ticker, or words of a member's or a company's name.
  - Filters: chamber, bought or sold, disclosed in (30 days, 90 days, a year, all), only stocks I hold or watch, only
    trades with links.
  - The chosen trade is read out beside the table: a sentence, a line from trade to disclosure against the 45-day
    limit, its links, and "Not checked" with a link to the choice that would fix it. "Show that filing" narrows the
    table to the member's filing of that day.
  - The table shows amounts short ("$100K–$250K"); the read-out and cards give the range as filed. When the section
    is under 1040px wide (measured, since the markets menu takes room), each trade is a card that opens in place.
  - Checked in a local preview with made-up data, wide and at phone width: tabs, mark all and undo, search, the filing
    filter, the pager, and "Choose it" jumping to the right tab. Not checked signed in, or with real data.
- **Also fixed:** on every money page the current page number in a pager was a solid square with the number hidden
  (the theme's border opacity is 1, and Vuetify shades the current page with it). It's now a light tint, in
  `MoneyPage.vue`. `/transactions` had it too.
- **Elysian:** `GetCongressTradesQuery` gains `Search`, `Linked`, `Slug`, `DisclosedOn` and `PageSize`.
  - With a page size it returns `Rows` and a `Total`. Without one it returns the grouped list exactly as before, for
    the assistant, the briefings and the old page.
  - The review adds `Exact`, `Held`, `Watching`, `Trades` and `DecidedAt` to each lobbying name, and first and last
    trade dates and each candidate's years to each waiting name. It also lists the names the person already decided
    (`DecidedMembers`).
- **Host:** `ListCongressTrades` passes `size`, `q`, `since`, `mine`, `linked`, `slug` and `on`.
  `SaveLobbyingClientMatches` is new.

### Split into pages (built 2026-12-21, on `feature/congress-pages`)

The owner found `/markets/congress` long and hard to take in: nine sections on one page. It was split, agreed from a
mockup canvas (artifact "Congress pages split"). Only robsmitha.com changed. There is no Elysian or host change and
no migration: each page reads one of the three calls the store already made.

- **The menu.** "Congress trades" left the Markets list. Congress is a section of its own under Markets, with five
  pages: Overview, Trades, Links, Votes & bills, and Choices (the page is titled "Needs your choice"; the menu says
  less so the count fits). Choices shows a count of what waits, read by the layout once (`ensureReview`). On a phone
  the Markets tabs have one "Congress" tab, and a Congress page adds a second row of tabs for the five.
- **Overview** (`/markets/congress`, `MarketsCongress.vue`): the "as of" dates, a box saying how many choices wait,
  the person's stocks (four filings, then "See all N filings in Trades", which opens Trades with `?mine=1`), Most
  traded (a ticker now opens Trades searched for it, `?q=NVDA`, instead of the stock's page), Disclosed on time, the
  three strongest links with "See all", and a card for each other page.
- **Trades** (`/markets/congress/trades`): the trades table, alone. Its filters are in the address (`q`, `chamber`,
  `type=bought|sold`, `days=30|365|all`, `mine=1`, `linked=1`, `page`, `size`; only what differs from the default),
  written with `replace` so each filter isn't a step in history, and read back on Back. "Show that filing" isn't kept
  in the address. The trades are read fresh on each visit.
- **Links** (`/markets/congress/links`): every link, 20 at a time, with a filter for lobbying or committees (from each
  link's `kind`, in the page). "How links are made" is a panel beside the list instead of a closed details box.
- **Votes & bills** (`/markets/congress/votes`): the stock-trading bills as cards, and the latest votes with a
  chamber filter (in the page). "Members on this page" now reads "Members with disclosed trades", which is what the
  list is (`StockBillsAsync`).
- **Needs your choice** (`/markets/congress/review`): the review, always open; "Hide for now" is gone. The open tab
  is in the address (`?tab=names`), and "Choose it in Needs your choice" on a trade opens that page on that tab.
- **The store:** `ensurePage()` reuses the shared sections for five minutes, so moving between Overview, Links and
  Votes doesn't ask again. A choice still reloads the review and the sections. `waiting` is the count from the review
  once it's loaded, else the sections' `waiting`.
- **Checked:** `yarn build`, `yarn lint:theme`, ESLint on the files touched. In a local preview with made-up data and
  sign-in stubbed (not committed): each page, the menu and its count, `?mine=1` and `?q=NVDA` arriving from Overview,
  a filter writing the address and Back restoring it, "Choose it" opening the right tab, the tab writing the address,
  the Links and Votes filters, and the two rows of tabs at phone width. Not checked signed in, or with real data.

---

## Do this first, before the mock goes in

**`docs/mockups/` is not ignored by git.** It is only untracked (`git status --ignored` lists it under `??`, there is
no root `.gitignore`, and `.git/info/exclude` is empty). One `git add -A` or `git add docs` would commit the mock's
real Bargo rows to a public repo. Before putting `congress-trades-*.png` and `congress-trades-mock.html` there, add
this line to `robsmitha.com/.git/info/exclude`, which stays on this machine and is never committed:

```
docs/mockups/
```

Then `git check-ignore -v docs/mockups/congress-trades-page.png` should print the exclude rule. The other plan docs
(`docs/*-plan.md`, `docs/migrations/`) are also only untracked. They hold no licensed data, so they can stay as
they are.

The mock files weren't in `docs/mockups/` when this plan was written. So the page layout below follows the brief,
and it gets checked against the mock at the start of Phase 2 (see "Phase 2: step one").

## Answered

The owner answered these on 2026-12-15.

1. **It lives at `/markets/congress`, in the Markets layout,** replacing "Congress trades · Soon". Members are at
   `/markets/congress/members/:bioguideId`. `/markets` is already in `PROTECTED_PATHS`.
2. **Trades are kept forever,** with no rolling window and no `KeepDays` setting. Bargo isn't asked. The risk
   stays listed under "Risks": §6 of Bargo's terms allows caching "for your own application's performance and
   reliability", and keeping trades past Bargo's 3 months, for the owner's private use only, is the owner's
   reading of it.
3. **Lobbying mappings cover what the owner holds and watches, plus the 25 most traded by members over 90 days.**
   - **What an approval is:** LDA lists lobbying clients by name, and a name search finds more than the company.
     "Apple" finds Apple Inc. and the U.S. Apple Association; "Microsoft" can find the company and unrelated
     clients with "Microsoft" in their name. Using the wrong client would tie a member's trade to someone else's
     lobbying.
   - **How the review works:** for each ticker, the lobbying job suggests the LDA client records whose names fit.
     The review panel on the page shows each suggestion as "AAPL → Apple Inc. (LDA client 12345)". You tap
     **Approve** or **Reject** once per suggestion.
   - **What happens next:** only approved clients' reports are used. A rejected one is never suggested again for
     that ticker. Most tickers have one obvious client, so the first review is about 40 taps, then a few a month
     as new tickers enter the top 25.
   - **Until a ticker has an approved client,** its trades show "Not checked: company not mapped" rather than
     "Nothing found".
   - **Member matching works the same way:** only members Bargo names who can't be matched to exactly one member
     of Congress wait for a tap, which should be rare.
4. **The industry-to-committee list is a file in Elysian,** `Features/CongressTrades/CommitteeCoverage.cs`, shown
   on the page under "How links are made". A change is an Elysian release.
5. **Stock-trading bills are a hand-kept list,** `StockTradingBills.cs`. Phase 3 starts by searching Congress.gov for
   the current Congress's bills on members trading stock. The owner approves the list before it ships, and it's
   redone when the 120th Congress starts.
6. **If Congress.gov refuses the key in a header for `house-vote`, it may go in the URL** under the same exception
   as FRED:
   - a handler adds it at the last moment, to `api.congress.gov` over https only;
   - it's never logged;
   - a KQL query after deploy checks that it appears in no log.

## Key Vault: set up front

All the secrets every phase needs, in `kv-elysian-rkm72g5ewkfc6`:

| Secret | Setting (Bicep, added in its phase) | Phase | Status |
|---|---|---|---|
| `bargo-api-key` | `BargoSettings__ApiKey` | 1 | New: the owner sets it now |
| `lda-api-key` | `LdaSettings__ApiKey` | 5 (its key check is in Phase 0) | New: the owner sets it now |
| `congress-api-key` | `CongressApiSettings__ApiKey`, reused by the House vote client | 3 | Already there |
| none | Senate.gov XML, congress-legislators | 3, 2 | No key |

No other phase adds a secret. The Senate client sends a plain User-Agent naming the site, not the SEC contact in
`edgar-user-agent`, because Senate.gov asks for none.

---

## What was checked

### Access: who can open it today

- **The policy:** `[Authorize(Policy = PolicyNames.BudgetRead)]` is `budget.read`
  (`Elysian/src/Domain/Security/PolicyNames.cs`). Production reads roles from the person's membership of the tenant
  (`Auth__RoleSource = Membership` in `elysian-platform/infra/main.bicep`).
  - `IdentityService.GetOrCreateFromMembershipAsync` refuses anyone who has no `TenantMembership` row, unless their
    sign-in subject is in `Auth__PlatformAdminSubjects`.
- **Which roles get `budget.read`:** `PolicyNames.GetDefaultPolicies` gives a role every policy at its level and
  below:

  | Role | Level | `budget.read`? |
  |---|---|---|
  | `owner` (membership) | 110 | **Yes** (it is above `merchantAdmin`, 100, which holds the budget policies) |
  | `systemAdmin` (anyone in `Auth__PlatformAdminSubjects`, acting in any tenant) | max | **Yes** |
  | `editor` (membership) | 50 | No |
  | `authenticated` | 1 | No |
  | No membership | n/a | Refused before any policy is checked |

  A person's policies are saved on their `User` row (`AccessControl`, a JSON column). The membership code only
  ever adds policies to it while the role stays the same. So a policy granted by hand on `/users` would stay, and
  that has to be checked as well as the roles.
- **Who holds them in `robsmitha`:** this needs production, which only the owner reads. Phase 0 has a read-only
  script, `elysian-platform/scripts/elysian-robsmitha-congress-access-check.sql`, written like
  `elysian-robsmitha-users-check.sql`. It lists:
  - every `TenantMembership` row of the tenant, with its role;
  - every `User` row whose `AccessControl` includes `budget.read`;
  - how many `Auth__PlatformAdminSubjects__*` entries there are (`az functionapp config appsettings list`, names
    only).

  The plan assumes the answer is "only the owner", as Investments did (investments-data-plan.md, answer 1). If
  anyone else shows up, an owner-only check goes into Phase 2 before the page ships.
- **The module:** a request takes its module from its feature folder (`Elysian/src/Application/Behaviors/RequestModules.cs`).
  `ModuleBehavior` refuses it before authorization runs if the tenant doesn't have that module.
  - `Congress` maps to the public `congress` module, and `Investments` to `investments`.
  - `investments` isn't in any plan in `SitePlanCatalog`, so it is only ever switched on by hand. Today only
    `robsmitha` has it (`scripts/elysian-robsmitha-investments-module.sql`).
  - A new feature folder must be listed in `FeatureModules`, or `ModuleTests` fails.

### Where `/api/*` answers can be stored

- **The Worker** (`robsmitha.com/worker/src/index.ts`, then `@robsmitha/site-edge`'s `forwardToElysian`) uses a
  plain `fetch`. It has no Cache API, no `cf.cacheEverything`, and no cache rule, and it passes the backend's
  answer back unchanged.
- **Cloudflare** reports `CF-Cache-Status: DYNAMIC` for `/api/GetInvestments`, meaning it isn't cached.
- **The backend** sets no `Cache-Control` on most JSON answers. Some functions add `no-store` themselves
  (`BillingFunctions.cs`, `BookingFunctions.cs`).
- **Decision:** every Congress Trades endpoint sets `Cache-Control: private, no-store`. A host test checks it, so a
  future cache rule or browser cache can't keep a copy.

### The public Congress endpoints

`CongressFeed` and `CongressOverview` (`elysian-platform/functions/CongressFunctions.cs`) call Congress.gov through
CapitolSharp from the function itself. They are not MediatR requests, and they read no table. Nothing in this plan
touches them or the public `/congress` page. A test guards this (Phase 2).

### Sources, checked against their docs and live responses

| Source | What the brief said | What was found |
|---|---|---|
| **Bargo** ([docs](https://www.bargo.ai/free-apis/congress), [OpenAPI](https://www.bargo.ai/free-apis/congress/openapi.json), [terms](https://www.bargo.ai/free-apis/terms)) | Bearer or X-Api-Key; not `?token=`. 100 requests and 1,000 rows a day, 250 rows a request, last 3 months | **All confirmed.** Base `https://www.bargo.ai/free-apis/congress/v1`. `GET /trades` takes `limit` (250 with a key), zero-based `page`, `ticker`, `member`, `chamber` (house or senate), `type` (purchase, sale or exchange), and `from`/`to` on the transaction date. Answers carry `X-RateLimit-Remaining` and `X-RateLimit-Rows-Remaining`; over the limit is a 429. A deep `page` is a 400 ("pagination depth"). `?token=` exists, but the plan never uses it |
| | No bioguide ID, no owner, no link to the filing | **Confirmed.** The fields are `member`, `member_slug`, `chamber`, `state` ("CA11": state and district together), `ticker`, `asset`, `type`, `amount_low`, `amount_high`, `amount_range`, `transaction_date`, `disclosure_date`, `est_price`, `recent_price`, `recent_price_date`, `perf_pct`, `realized_return_pct`, `outcome` and `filing_portal` (only the Clerk's home page). There is **no party and no row id.** `member_slug` is stable, which helps matching. The docs' own example leaves out fields the schema calls required, so the client tolerates missing ones |
| | Licensed to me, no passing raw records to others | **Confirmed, and stricter.** §1 grants a "free, personal, non-exclusive" licence. §2 asks for a visible, above-the-fold "Data via Bargo" link. §3 bars redistributing "in bulk or in part". §5 says that storing the data and "exposing it through your own endpoint" is redistribution. §6 allows caching "for your own application's performance and reliability". Answer 2 keeps everything |
| **Congress.gov House votes** ([doc](https://github.com/LibraryOfCongress/api.congress.gov/blob/main/Documentation/HouseRollCallVoteEndpoint.md), [changelog](https://github.com/LibraryOfCongress/api.congress.gov/blob/main/ChangeLog.md)) | `/v3/house-vote/{congress}/{session}` is beta and covers the 118th and 119th | **Out of date.** The endpoint doc still says beta, 118th and 119th. The changelog says the beta label came off in December 2025 and that the 117th was added in April 2026. Only votes on legislation are included. Paths: `/house-vote/{congress}/{session}`, `/{voteNumber}`, `/{voteNumber}/members`. Members carry `bioguideId` and `voteCast`, which is **"Aye"**, "Nay", "Present" or "Not Voting" (the Senate says "Yea"). Bills come as `legislationType` plus `legislationNumber`. `limit` goes up to 250; the rate limit is 5,000 requests an hour. **There is no Senate vote endpoint** |
| | CapitolSharp doesn't have it | **Confirmed.** CapitolSharp.Congress 0.0.8 has `/member/...` and bill requests, but no vote request. It sends the key in a header, not as `api_key=` (no such string in the DLL). The House vote docs show only `?api_key=`; Phase 0 tests the `X-Api-Key` header |
| **Senate.gov XML** | `vote_menu_119_2.xml`, `vote1192/vote_119_2_00307.xml`, members by `lis` | **Confirmed. Both answered 200 without a key.** The menu (`<vote_summary>`) lists entries newest first, with `vote_number`, `vote_date` ("15-Dec", **no year**), `issue`, `question`, `result`, `vote_tally` and `title`. Vote 307 (Dec 14, 2026) is cloture on H.R. 11270, the farm bill. A vote file (`<roll_call_vote>`) has `<document>` with `document_type` ("H.R.") and `document_number`, and each `<member>` has `lis_member_id`, `vote_cast` (Yea, Nay, Not Voting) and `first_name`, which sometimes has a trailing space. `vote_menu_119_1.xml` exists too |
| **LDA.gov** ([API](https://lda.gov/api/v1/)) | The old lda.senate.gov address is retired; 120 requests a minute with a key | **The address is confirmed:** `lda.senate.gov` no longer resolves, and its last notice said the site closes after 06/30/2026. `https://lda.gov/api/v1/` lists `filings`, `clients`, `registrants` and `constants/filing/lobbyingactivityissues`. Pages are `{count, next, previous, results}`, 25 to a page. A filing has `filing_uuid`, `filing_year`, `filing_period`, `income`, `expenses`, `filing_document_url`, `client {id, name}`, and `lobbying_activities[]` with `general_issue_code` and `description`. **No structured list of bills:** bill numbers are only in the free-text `description`. **Not confirmed (the docs page needs JavaScript):** how the key is sent, the rate limits, and the filter names. Phase 0 tests these |
| **congress-legislators** ([repo](https://github.com/unitedstates/congress-legislators)) | Members, committees, bioguide to lis, public domain | **Confirmed; CC0.** It's also published as JSON at `https://unitedstates.github.io/congress-legislators/`. Ids include `bioguide` and `lis`. Terms carry `type` (rep or sen), `start`, `end`, `state`, `district` and `party`. **Committee membership is current only.** There's no history, so dated memberships have to be built by saving a copy each day |
| **Finnhub and holdings** | Company names, industry, what I own | **Already there:** `HoldingLots.ForUserAsync`, `HoldingLots.StockSymbols`, `WatchList.ForUserAsync` (`Features/Investments/Queries/GetInvestmentsQuery.cs`), and `IMarketData.GetProfilesAsync` (name, exchange, Finnhub industry, kept 30 days) |

### The examples in the brief

All of these were confirmed (congress.gov itself answered 403 to automated reads, so other official sources were used):
- **Kevin Hern**: he won the Oklahoma Senate seat on Nov 3, 2026, resigned from the House (OK-1) on Nov 27, and was
  sworn in on Nov 30. Source: Roll Call, Nov 30, 2026.
  - He was elected, not appointed, to finish the term he won (the seat Markwayne Mullin left), which ends Jan 3, 2027.
    His own term starts that day.
- **H.R. 8800 is the FY2027 National Defense Authorization Act**, passed by the House around July 22, 2026.
  Sources: GovInfo and rules.house.gov.
  - **H.R. 8880** is the "Small Business Cybersecurity Assistance Evaluation Act of 2026", so a report that gives
    "H.R. 8880" for the defense bill really is naming the wrong bill.
- **The farm bill:** H.R. 7567 and H.R. 11270 have the same title, the "Farm, Food, and National Security Act of 2026",
  and the same sponsor, Rep. Glenn Thompson.
  - H.R. 7567 was introduced Feb 13, 2026.
  - H.R. 11270 was introduced Dec 9, 2026, and passed the House 376–43 on Dec 11.
- **The 120th Congress meets at noon on Sunday, Jan 3, 2027.**

---

## Where this differs from what was asked

1. **The address is `/markets/congress`, not `/congress-trades`, and it uses the Markets layout, not the money
   drawer.** Since the brief was written, Investments left the money drawer for Markets, which has a "Congress
   trades · Soon" item waiting.
   - The member page is `/markets/congress/members/:bioguideId`.
   - `/markets` is already in `PROTECTED_PATHS`, so both pages are protected by the existing entry.
   - The routes are declared in `router/index.ts`, like the other Markets pages, so `pages/markets.vue` doesn't
     become a parent route.
   - Answered: yes (answer 1).
2. **The House vote endpoint is no longer beta, and it reaches back to the 117th.** That changes nothing, except
   that the client doesn't need to treat it as unstable.
3. **Congress.gov votes are called directly from Elysian, not through CapitolSharp.** Adding a request to
   CapitolSharp means another package to release (`github.com/robsmitha/CapitolSharp`) before Elysian can use it.
   The vote client also has to follow the market client rules: the shared limiter, `.RemoveAllLoggers()`, counts-only
   logs and a handler limited to one host. A small typed client in Elysian is less work and fits those rules. The
   public pages keep using CapitolSharp as they do.
4. **Bargo's price, performance and outcome fields are dropped as each row arrives, and never stored.** That's
   `est_price`, `recent_price`, `recent_price_date`, `perf_pct`, `realized_return_pct` and `outcome`, which is
   "winner" in Bargo's own example. Showing them would hint at a judgement the brief rules out ("no score, no
   'suspicious' label"). Bargo's `filing_portal` is only the Clerk's home page, so it isn't kept either.
5. **The job runs only for the tenants listed in a host setting, as well as needing the `investments` module.**
   That setting is `CongressTrades__Tenants`, set to `robsmitha`. The Bargo key is one person's licence. If another
   tenant were ever given `investments`, the module check alone would run the job for them on the owner's key and
   store the owner's licensed data in their tenant.

---

## What exists today that this reuses

| What | Where |
|---|---|
| Module gating by feature folder, and its test | `Elysian/src/Application/Behaviors/RequestModules.cs`, `ModuleBehavior.cs`; `tests/Elysian.Tests/Platforms/ModuleTests.cs` |
| Policies and membership roles | `Elysian/src/Domain/Security/PolicyNames.cs`, `RoleNames.cs`; `src/Infrastructure/Identity/IdentityService.Membership.cs`; `tests/.../Platforms/MembershipTests.cs` |
| Daily jobs per tenant | `Elysian/src/Application/Features/Platform/TenantJobs.cs` (`TenantJobCatalog`, crons as constants), `Commands/TenantJobCommands.cs`; host timers in `elysian-platform/functions/TenantJobFunctions.cs` |
| A provider client with a key handler and no factory logging | `Infrastructure/Settings/FredSettings.cs` and `Services/Economy/FredKeyHandler.cs` (key added at the last step, one host only); `Finnhub*` and `Edgar*` (header and User-Agent versions); their registration in `Infrastructure/DependencyInjection.cs` |
| Per-provider limits, a lock across instances, hold-off after a 429 | `MarketApiLimiter` (`ProviderLimit`), `MarketJobPacing`, `EdgarFilingsService.HoldOff` |
| Shared tables with nothing personal, and the test for that | `PlatformContext`, `MarketDataCache`; `MarketDataCatalogTests` in `tests/.../Investments/GetInvestmentsTests.cs` |
| Holdings, watch list, stock vs fund | `HoldingLots`, `WatchList` (`Features/Investments/Queries/GetInvestmentsQuery.cs`) |
| Company name and industry | `IMarketData.GetProfilesAsync` (Finnhub profile, 30 days) |
| A hand-kept dated list in code | `Features/Investments/FomcCalendar.cs` |
| Fake clients and test kits | `tests/.../Investments/MarketTestKit.cs` (`FakeFinnhub`, `FakeEdgar`, `NoWaitPacing`, `FakeClock`), `PlaidTestKit`, `HoldingSeeds`, `TestHost` |
| Key Vault references in Bicep | `elysian-platform/infra/main.bicep`, the `{ setting, secret }` list (e.g. `FredSettings__ApiKey` → `fred-api-key`) and the plain settings list (`FredSettings__BaseUrl`) |
| The Markets layout, store pattern and page frame | `clientapp/src/layouts/markets.vue` (the "Soon" item), `components/Financial/MoneyPage.vue`, `store/investments.ts` (`start(parts)` with a session), `views/Markets*.vue`, `router/index.ts` |
| Bill pages to link to | `/bill/:congress/:billType/:billNumber` (public, `pages/bill.vue`) |
| Theme check list | `clientapp/scripts/check-theme-colors.mjs` |

---

## For every source

These rules are the same as for the market providers (investments-data-plan.md, "For every provider"):

- **Its own interface, typed `HttpClient`, settings class, timeout and `.RemoveAllLoggers()`.** Each client logs one
  line per call that names the endpoint and the status, never the URL, a name, a symbol or a key.
- **A key handler that sends the key only to its own host over https**, and refuses otherwise. The key is never in a
  URL:
  - Bargo uses `Authorization: Bearer`.
  - LDA's header comes from Phase 0.
  - Congress.gov uses `X-Api-Key`, if Phase 0 shows it is accepted. If it isn't, it gets the FRED exception, which
    which the owner allowed (answer 6).
- **Its own limit** in `MarketApiLimiter`. Bargo also needs a **daily** count (100 requests and 1,000 rows), which the
  limiter doesn't have yet. It's added as a daily window for one provider, set from the `X-RateLimit-*-Remaining`
  headers whenever they come back.
- **Each source fails alone.** A failed run keeps the last good data. Every section of the page shows "as of
  {date}" from its source's last good run, and says plainly when that run is older than it should be. The rest of
  the page still loads.
- **Behind an interface, so the provider can change:** `ICongressTradeSource` returns `CongressTradeRow` records in
  the plan's own words, not Bargo's. Only `BargoTradeSource` knows Bargo.

---

## Tables

### Shared (`PlatformContext`): public facts, nothing personal, nothing from Bargo

| Table | Holds | Key |
|---|---|---|
| `CongressMember` | bioguide, lis, official name, nickname, last name, the terms (type, state, district, party, start, end) as JSON, `SeenAt` | bioguide |
| `CongressCommittee` | thomas id (e.g. `HSAS`), name, chamber, parent (for subcommittees), URL | thomas id |
| `CongressCommitteeSeat` | bioguide, committee, title, rank, `Congress`, `FirstSeen`, `LastSeen` (null while current) | id; unique (bioguide, committee, congress, first seen) |
| `CongressBill` | congress, type, number, title, sponsor bioguide, introduced on, `FamilyId` | (congress, type, number) |
| `CongressVote` | chamber, congress, session, roll number, date, question, result, bill (congress, type, number) or none | (chamber, congress, session, number) |
| `CongressVoteCast` | vote, bioguide, cast, normalized: `Yes`, `No`, `Present`, `NotVoting` (House "Aye" and Senate "Yea" are both `Yes`) | (vote, bioguide) |
| `LobbyingReport` | filing uuid, client id, client name, year, period, income, expenses, document URL, how many bills it names | filing uuid |
| `LobbyingReportBill` | report, bill as written ("H.R. 8880"), title words next to it, the matched `CongressBill` or none, `Check` (`Matches`, `TitleDisagrees`, `NotFound`) | id |
| `SourceRun` | source, when, outcome, counts only | id |

`MarketDataCatalogTests` grows to cover these tables. No user id, no tenant id, nothing from Bargo.

### Tenant (`ElysianContext`, under strict row-level security): what Bargo licenses to the owner, and the owner's choices

| Table | Holds | Why it's here |
|---|---|---|
| `CongressTrade` | `MemberSlug`, member name and state as Bargo gives them, `Chamber` as reported (the chamber **at the time of the trade**), ticker, asset, type, amount low, high and range, transaction date, disclosure date, `Count` (see the duplicate rule), `FirstSeenAt`, `LastSeenAt`, `Bioguide` (null until matched) | Licensed to the owner. Row-level security keeps it inside `robsmitha`. It's deleted with the tenant, and it can never appear in a shared table or `MarketDataCache` |
| `CongressMemberMatch` | `MemberSlug` → bioguide, `Source` (`Auto`, `User`), `Status` (`Matched`, `NeedsReview`), candidates seen | The owner's decisions. A `User` choice is never overwritten |
| `LobbyingClientMatch` | ticker → LDA client id and name, `Status` (`Suggested`, `Approved`, `Rejected`), who decided and when | The owner approves each one |
| `CongressTradeBackfill` | the transaction-date windows still to fetch, oldest first, and the rows each produced | Shows how far the 3-month fill has got |

The brief's question was "trades are licensed to me: say where they go and why". They go in the tenant tables:
- **Row-level security:** a query from another tenant, or from shared code, can't read them.
- **No shared table holds them,** so the "nothing personal in shared tables" test catches a mistake.
- **Deleting the tenant deletes them.**

Members, votes, bills and lobbying are public. They're shared, so a second tenant would reuse them rather than
fetch them again.

---

## Jobs

All are `TenantJobCatalog` entries with `ModuleNames.Investments`. The trade job also checks `CongressTrades__Tenants`.
Times are UTC as cron constants, off the existing :04/:14 market-history and the :09/:11 sweeps.

| Job | When | Does | Call budget |
|---|---|---|---|
| `congress-trades` | `0 20 3,15 * * *` (10:20 PM and 10:20 AM ET) | **Daily:** asks `/trades` newest first, 250 a page, until it reaches rows it already has, then goes 7 days further (late disclosures). **Backfill:** then spends what's left of the day on the oldest window still to fetch | At most 100 requests and 1,000 rows a day, read from the headers. It keeps 10 requests and 250 rows for the second run. Backfill windows are 7 days of transaction dates, so `page` never gets deep |
| `congress-members` | `0 40 5 * * *` | Fetches `legislators-current.json`, `committees-current.json` and `committee-membership-current.json` with `If-None-Match`. It updates `CongressMember`, opens and closes `CongressCommitteeSeat` rows, and matches any slug still waiting | 3 calls, or 3 `304`s |
| `congress-votes` | `0 50 5 * * *` | **House:** `house-vote/{congress}/{session}` from the newest vote it has, then `/members` for each new vote. **Senate:** the vote menu, then each new vote file. Each vote's bill goes into `CongressBill`, with its title from Congress.gov | About 5 to 40 calls a day. The first run fills 100 days (about 250 House votes and 200 Senate votes, about 450 calls) |
| `congress-lobbying` | `0 10 6 * * 1` (Mondays), and daily from the 20th to the 10th of the following month after each quarter's deadline (Jan 20, Apr 20, Jul 20, Oct 20) | For each `Approved` client, fetches the newest quarter's and the previous quarter's filings, then parses the bills and checks each number against its title | 1 to 2 calls per approved client, against a limit of 120 a minute |

**Backfill order.** Bargo serves only the last 3 months by transaction date, so the oldest week is the next to
disappear. The fill starts there and moves forward. About 750 rows a day are left after the daily feed, so 4,500 rows
take 6 days. Phase 0 measures the real count.

**The Congress number is never written as 119.** A small `CongressCalendar` works it out from the date:
- Congress = (year − 1789) / 2 + 1, and session 1 in odd years, 2 in even years.
- January 1 and 2 of an odd year still belong to the previous Congress.

Every URL is built from it: `house-vote/{c}/{s}`, `vote_menu_{c}_{s}.xml`, `vote{c}{s}/vote_{c}_{s}_{n:00000}.xml`.
For 14 days after Jan 3, the vote job reads the previous Congress's last session too, to catch votes posted late.

---

## Requests and endpoints

Everything lives in `Elysian/src/Application/Features/CongressTrades/`. It's listed in `RequestModules.FeatureModules`
as `["CongressTrades"] = ModuleNames.Investments`, and every request carries `[Authorize(Policy = PolicyNames.BudgetRead)]`.
The two that save something need `BudgetWrite`.

| Request | Function (host) | Returns |
|---|---|---|
| `GetCongressTradesPageQuery` | `GetCongressTradesPage` | Everything on the main page except the trade list: stocks you own, most traded, on time, where trades and votes meet, stock-trading bills, latest votes, each section's "as of" date, and how many matches wait for review |
| `GetCongressTradesQuery(chamber?, type?, page)` | `GetCongressTrades` | The trade list: newest disclosure first, one row per member and disclosure date, with "and N more" |
| `GetCongressMemberQuery(bioguideId)` | `GetCongressMember` | The member page |
| `GetCongressReviewQuery` | `GetCongressTradesReview` | Slugs waiting for a match, and ticker-to-client suggestions |
| `SaveCongressMemberMatchCommand(slug, bioguide?)` | `SaveCongressMemberMatch` | `BudgetWrite`. A `User` match, or "not a member" |
| `SaveLobbyingClientMatchCommand(ticker, clientId, approve)` | `SaveLobbyingClientMatch` | `BudgetWrite` |
| `SaveCongressTradesCommand`, `SaveCongressMembersCommand`, `SaveCongressVotesCommand`, `SaveLobbyingCommand` | timers in `TenantJobFunctions.cs` | Job lines, counts only |

Every function sets `Cache-Control: private, no-store`. None goes in `SLOW_API`: pages read only the database, so
they answer in well under 60 seconds. Opening a page never calls Bargo, Congress.gov, Senate.gov or LDA.

---

## Pages (robsmitha.com)

All pages use `MoneyPage`, Vuetify components and theme colors. Both get added to `check-theme-colors.mjs`.
**"Data via Bargo"** is a link to `https://www.bargo.ai` in the header's line under the title, so it is visible
without scrolling on a phone too.

**`/markets/congress`** (the drawer's "Congress trades" replaces "Soon"). Sections in order:

1. **Stock trades.**
   - The list is newest disclosure first, one row per member and disclosure date, with "and N more" opening the
     rest.
   - Each row shows the member (linked to their page), the chamber at the time, the stock, bought or sold, the
     amount range as reported, the trade date, the days to disclose, and the related record.
   - Filters for chamber and bought/sold.
   - The related record has three looks that never resemble each other:
     - a linked vote or bill;
     - "Nothing found";
     - "Not checked", with why: "member not matched yet", "company not mapped", or "lobbying not loaded for
       that quarter".
2. **In stocks you own.**
   - Trades in what you hold or watch.
   - **Most traded, 90 days:** tickers by number of distinct members, with the count.
   - **Disclosed on time:** how many of the trades were disclosed within the 45-day limit, and how many weren't.
     These are counts only, with no names singled out.
3. **Where trades and votes meet.** Links made by the rules below, strongest first. Each shows its basis in words
   ("Microsoft's Q3 2026 lobbying report names H.R. 8800 among 37 bills"), followed by the dates. The note stays
   on the section: trades may be by a spouse, child or broker, and lobbying totals cover a whole quarter.
4. **Stock-trading bills.** The key votes on bills about members trading stock, and how the members on this page
   voted.
5. **Latest votes in both chambers**, linked to the public bill page when they're on a bill.

The mock's Became Law and Latest Activity sections, its Sign in button and its sign-in prompt are left out.

**`/markets/congress/members/:bioguideId`:**
- the 30-day timeline (trades and votes on one line of dates);
- the member's trades;
- links to votes;
- votes;
- committees, as of each trade's date.

**Review**, a panel on the main page that's shown only when something waits:
- members Bargo named that weren't matched, each with the candidates;
- ticker-to-client suggestions.

Each choice is a button with `:loading`, and only the one tapped spins.

---

## Matching rules

### Members (a Bargo row to a bioguide)

1. If the slug already has a match, use it. A `User` match always wins.
2. Otherwise, look for candidates: members with a term that covers `transaction_date`, in Bargo's chamber, with the
   same state. For a representative, the district must match too (Bargo gives state and district together, as in "CA11"; Phase 0 shows how it writes a one-digit district such as OK-1). The names
   must agree once normalized: drop "Hon.", "Jr.", middle initials and punctuation, and allow a nickname from the
   file.
3. **Exactly one candidate** gives an `Auto` match. **None, or more than one,** puts the slug in `NeedsReview`.
   Its trades are saved, with no member page link, and shown as "member not matched yet". **Nothing is ever guessed.**
4. **The chamber is the one at the time of the trade.** Kevin Hern's trades before Nov 27, 2026 match his House term
   (OK-1) and show "House". A trade after Nov 30 would match his Senate term and show "Senate".
   - His member page lists both, each with the chamber it had.
   - If the legislators file hasn't caught up with a change of chamber, the rows wait in review. They're matched
     on the next run after it does.

### Repeated rows (Bargo has no row id)

- **A trade's fingerprint** is (slug, ticker, asset, type, amount low, amount high, transaction date, disclosure
  date).
- **Counting within one answer:** two genuine trades can look exactly alike (two $1,001–$15,000 purchases of the same
  stock on the same day, in the same filing). Inside a single answer they come back as two rows. So each answer is
  counted on its own, and the row's `Count` is **the most times that fingerprint appeared in any one answer**.
- **Why:** repeats that come from paging (new rows push old ones onto the next page) show up in different
  answers. They don't add to the count, but two real trades always do.
- **Phase 0 tests the rule:** it asks for the same fixed past week twice, to see whether Bargo repeats a row inside
  one answer. If it does, the rule changes before Phase 1. The plan for that case is to also compare where each row
  sits in the answer.

### Companies (a ticker to LDA clients)

- **Suggestions:** search LDA clients by the company's name from Finnhub's profile, normalized (drop "Inc", "Corp",
  "Co", "Common Stock", punctuation). Suggest the clients whose normalized name matches **exactly**, or starts with
  the company's name followed by a corporate word.
- **Nothing is used until the owner approves it.** "Apple" finds both "Apple Inc." and the "U.S. Apple Association",
  so the review shows both and the owner approves only Apple Inc. A rejected client is never suggested again for
  that ticker.
- **Which tickers get suggestions:** held and watched stocks, plus the 25 most traded by members over 90 days
  (answer 3).

### Bills in a lobbying report

1. **Read the bills out of `description`:** "H.R. 8880", "HR 8800", "S. 1234", "H.Res.", "S.J.Res.", with the
   words that follow as the title written. The bill's Congress is the one in session in the report's period.
2. **Check the number against the title.** Look the number up in `CongressBill`, fetching it from Congress.gov if
   it's new.
   - The title written and the bill's real title must share its distinctive words. Common words like "act",
     "of", "the", "for" and "fiscal year" don't count.
   - Short titles and popular names also count: "NDAA" matches "National Defense Authorization Act".
   - Microsoft's Q3 2026 report says "H.R. 8880, National Defense Authorization Act". H.R. 8880 is a small business
     cybersecurity bill, so its `Check` is `TitleDisagrees`. **It isn't linked**, and the review shows it as "the
     report gives H.R. 8880; the title is the defense bill's (H.R. 8800)". The plan never links the corrected number
     by itself.
3. **Bill families:** bills in one Congress with the same title and the same sponsor share a `FamilyId`, as do bills
   Congress.gov lists as "Identical bill". H.R. 7567 and H.R. 11270 are one family.
   - A report that names H.R. 7567 links to a vote on H.R. 11270, and says so: "the report names H.R. 7567; the
     vote was on H.R. 11270, the same bill reintroduced".
4. **The number of bills in the report is shown with every link** ("names 37 bills"). A report that names fewer
   bills ranks higher. Four of the mock's five links rest on the defense bill; under this rule they rank below a
   report naming 3 bills, and their count makes that visible.

---

## Rules for linking trades to votes

1. **Main link:** a member traded a stock, that company's approved lobbying report names a bill (with
   `Check = Matches`, or through a family), and the member voted on that bill. The report's quarter must overlap the
   90 days before or after the trade. A link shows the report, the bill, the vote and its date, the member's vote,
   and how many bills the report names.
2. **Committee link:** the member sat on a committee or subcommittee **on the trade date** that covers the company's
   Finnhub industry. Coverage comes from a short written list in `Features/CongressTrades/CommitteeCoverage.cs`
   (for example "Aerospace & Defense" → `HSAS`, `SSAS`; "Banking" → `HSBA`, `SSBK`).
   - The page shows the list under "How links are made".
   - Changing it is an Elysian release (answer 4).
3. **Within 30 days:** a trade within 30 days of a vote on a related bill is added as a detail on a rule-1 or
   rule-2 link ("traded 12 days before the vote"). It is **never a link by itself.**

**Ranking:** rule 1 first, then rule 2. Within each, the report naming fewer bills ranks higher, then the newer one.

**Wording rules,** checked by a test against the page's text and the server's fixed phrases:
- Show dates and facts only. Never use words of cause or motive: "because", "after learning", "ahead of", "profited",
  "suspicious", "timed".
- No score, and no ranking of members.
- Both parties are treated the same. Party is never a sort key or a filter.
- Amounts stay as the reported ranges.
- No buy or sell suggestions. The footer says "Not investment advice."

---

## Phases

Each phase ships alone, in the usual order:
1. Elysian tag.
2. The owner runs the SQL.
3. The host, with Bicep and any new secret.
4. `/api/health`.
5. The site.

Version numbers are one patch up from whatever is out at the time; today that's 0.0.137.

### Phase 0: checks (nothing ships)

**Owner:**
1. Add `docs/mockups/` to `.git/info/exclude`, then put the mock files there.
2. Create the two Key Vault secrets (see "Key Vault: set up front"). They were set up front on 2026-12-15, so
   this step is only a check: `az keyvault secret show --vault-name kv-elysian-rkm72g5ewkfc6 --name bargo-api-key
   --query name` (and the same for `lda-api-key`) prints each name and never its value.
3. Run the access check script (`elysian-robsmitha-congress-access-check.sql`, read-only), and the
   `az functionapp config appsettings list ... --query "[?starts_with(name,'Auth__PlatformAdminSubjects')].name"`
   names-only listing.
4. Run the check script and paste its output. It reads each key from Key Vault into a variable, never prints it, and
   writes `[key]` wherever a key would appear. It runs:
   - **Bargo:**
     - `/health`;
     - `/trades?limit=5`, printing the header values;
     - the same fixed past week (`from`/`to`) twice, comparing them for rows repeated inside one answer;
     - `/trades?member=Hern`, to see which chamber his House trades carry;
     - a `page` deep enough to show the depth limit;
     - the daily reset time, read from the headers on two days.
   - **Congress.gov:** `house-vote/119/2?limit=1` with `X-Api-Key` and no `api_key=`, then one vote's `/members`.
   - **LDA:**
     - `filings/?client_name=Microsoft&filing_year=2026` with `Authorization: Token [key]`, then the same without a
       key;
     - the filter names that work;
     - one Q3 2026 Microsoft filing's `description` text, to confirm "H.R. 8880" really appears;
     - whether a `page_size` is accepted.
   - **Senate.gov:** the 119-2 menu, sent with a plain User-Agent (both files answered a plain client on Dec 15).

**How you'll know:** every check prints a pass or fail line, with no keys and no member names beyond the one asked
about. The results go in this plan under Phase 0, and anything that contradicts the plan is fixed before Phase 1.

### Phase 1: the daily trade save (ship this alone, first)

**What it adds:**
- `ICongressTradeSource` and `BargoTradeSource`, with `BargoSettings` (`BaseUrl`, `ApiKey`) and a `BargoKeyHandler`
  that sends Bearer only to `www.bargo.ai` over https.
- The Bargo limiter window (daily).
- The tenant tables `CongressTrade` and `CongressTradeBackfill`.
- The `congress-trades` job, with the backfill and the duplicate rule.
- The new feature folder in `FeatureModules`.

There is no page yet.

**Tests** (all with made-up people and trades, such as "Rep. Ada Example (ZZ-01)", and fake tickers or ordinary ones;
never a Bargo record):
- The client:
  - sends the key as Bearer only to its host;
  - refuses any other host;
  - never puts the key in a URL;
  - its log line holds counts only.
- 429 handling:
  - a 429 stops the run and keeps what was saved;
  - the headers set the daily window.
- Repeated rows:
  - a row repeated across pages counts once;
  - two identical rows in one answer count twice;
  - a later answer with one copy doesn't lower the count.
- The price, performance and outcome fields are never saved, and a reflection test checks that `CongressTrade` has
  no such property.
- Backfill:
  - it goes oldest window first;
  - it stops at the row reserve;
  - it resumes the next day.
- Tenants and access:
  - a tenant not in `CongressTrades__Tenants` gets no call;
  - a tenant without `investments` is never queued (`TenantJobTests` style).
- `ModuleTests` covers the new folder.

**Migration:** `AddCongressTrades` (tenant tables, with row-level security).
- **Script:** `elysian-platform/scripts/elysian-0.0.138-migrations.sql`, generated idempotent from
  `AddMarketHistory` (the last released migration).
- **Settings in Bicep:**
  - `{ setting: 'BargoSettings__ApiKey', secret: 'bargo-api-key' }`
  - `BargoSettings__BaseUrl` = `https://www.bargo.ai/free-apis/congress/v1/`
  - `CongressTrades__Tenants__0` = `robsmitha`

**Release:**
1. Elysian 0.0.138.
2. The owner runs the SQL.
3. The host: version, `QueueCongressTrades` timer, Bicep, and the `az ... appsettings set` for the three settings
   with the owner's go-ahead.
4. Health.

There's no site change.

**How you'll know:**
- **Logs:** KQL on the job line shows "trades: N new, M seen, backfill window {date}, rows left R" each run, with
  no names.
- **The table:** a read-only SQL count by disclosure month grows every day.
- **The backfill:** `CongressTradeBackfill` shows the windows filling, oldest first, and finishing within about a
  week.

#### After release (Dec 16, 2026)

- **The first scheduled run** was 03:20 UTC on Dec 16 (the timer had never fired before). It saved 381 trades from
  8 weeks in 9 calls. It then stopped on the week of Oct 15–21 with "Bargo trades failed: JsonException", and the
  15:20 run stopped on the same week in its first call. Every later run would have done the same.
- **The cause:** one sale that week was reported to the cent ("$999.99 - $999.99" in shape), and the client read
  `amount_low` and `amount_high` as whole numbers. One row made the whole answer fail. This was found with one call
  for that week, printing field types only, never values. The saved answer was deleted after the check.
- **The fix** is Elysian `feature/congress-trade-amounts` (`5cfca6f`), released as **v0.0.139** on Dec 16 (Elysian
  merge `8861d0d`, host merge `1c5295c`, host tests 156 of 156). The next scheduled run, 03:20 UTC Dec 17, should
  read the Oct 15–21 week and go on from there:
  - Amounts are read as decimals. Whole dollars are kept as before.
  - An amount with cents keeps its reported text, with no low or high end, so no rounded figure is stored or added
    up.
  - Each row is read on its own, so a row in an odd shape is skipped and counted instead of blocking its week.
  - The real answer for that week now reads as 73 trades, none skipped, one without ends. 3,076 offline tests pass.

### Phase 2: the private page with trades and stocks you own

**What it adds:**
- The `congress-members` job: `CongressMember`, and `CongressCommittee` metadata only, with no seats yet.
- Member matching, and the review panel with `SaveCongressMemberMatch`.
- `GetCongressTradesPageQuery` (sections 1 and 2 only), `GetCongressTradesQuery`, and the member page with
  trades only.
- The site: the routes, the drawer item, both pages, "Data via Bargo", and the theme list.

**Step one:** compare the mock (`docs/mockups/congress-trades-page.png`, `-member.png`, `-mock.html`) with the
sections above, fix the wording and layout here, and say in this plan where the build differs from the mock.

**Tests:**
- **Refused** for each request type, through the real pipeline (`ModuleBehavior`, then `AuthorizationBehavior`, then
  identity):
  - signed out (no principal): unauthorized;
  - signed in with no membership: forbidden;
  - an editor: forbidden, no `budget.read`;
  - a tenant without `investments`: module not enabled;
  - an owner on a tenant not in `CongressTrades__Tenants`: the trade requests answer empty, and the job never ran
    for it;
  - the owner: allowed.
- **Reflection tests:**
  - every request in `Features.CongressTrades` has `[Authorize]` with `BudgetRead` or `BudgetWrite`;
  - no type outside `Features.CongressTrades` returns or references `CongressTrade`. This covers `Features.Congress`,
    `Features.Assistant` and every email builder.
  - The assistant reads trades only through `get_congress` in `AssistantTools`, which sends this folder's queries
    with the person's own permissions. The tool is listed only when the tenant is in `CongressTrades__Tenants` and
    has `investments`, and an editor without `BudgetRead` gets an error. No other type in the assistant's code
    names a `Features.CongressTrades` type, in a signature or a method body (`CongressReachTests`, added with the
    markets assistant's Phase 2: docs/markets-assistant-review.md).
- **Host:** every function sets `Cache-Control: private, no-store`.
- **Matching:**
  - a unique match is `Auto`;
  - two candidates go to review;
  - a `User` match survives the next sync;
  - a made-up member who changed chamber shows each trade with the chamber at its date.
- **Page figures:**
  - "on time" uses 45 days;
  - "most traded" counts distinct members;
  - amounts stay as ranges.
- **Wording:** the wording rules test checks the fixed phrases.

**Migration:**
- `AddCongressMembers` (shared) and `AddCongressMemberMatch` (tenant).
- Script `elysian-0.0.139-migrations.sql`.
- A one-time script to switch on nothing new: `investments` is already on.

**Settings:** none new. The legislators URL is a constant.

**Release:** Elysian 0.0.139, then SQL, then the host (5 functions, the members timer), then health. The new
endpoints answer 401 signed out. Then the site.

**How you'll know:** you open `/markets/congress` and see the trades and the stocks you own. Then, signed out, the
endpoints answer 401, and with an editor account (if one exists) 403.

### Phase 3: members' votes

**What it adds:**
- `CongressVotesClient` for Congress.gov (House), with an `X-Api-Key` handler limited to `api.congress.gov`.
- `SenateVotesClient` for the Senate's XML, with no key, a User-Agent and 1 request a second.
- `CongressCalendar`.
- The `congress-votes` job, with a 100-day first fill.
- Sections 4 and 5 on the page; votes and the 30-day timeline on the member page.
- `StockTradingBills.cs`: a hand-kept list of the bills about members trading stock in the current Congress, like
  `FomcCalendar.cs` (answer 5).

**Tests:**
- "Aye" and "Yea" both become `Yes`.
- The Senate maps `lis` to bioguide; an unknown `lis` is held and not dropped.
- `first_name` is trimmed.
- The menu's yearless dates take the Congress's year.
- `CongressCalendar`:
  - Jan 2, 2027 is the 119th, session 2;
  - Jan 3, 2027 is the 120th, session 1;
  - URLs are built from it, never from a constant 119.
- The previous Congress is still read for 14 days after Jan 3.
- A failed Senate run keeps the House votes and the saved Senate votes, and the page shows each one's "as of"
  date.

**Migration:** `AddCongressVotes` (shared). Script `elysian-0.0.140-migrations.sql`.

**Settings:** `CongressVotes__HouseBaseUrl` = `https://api.congress.gov/v3/`. The key reuses
`CongressApiSettings__ApiKey`, so there's no new secret.

**Release:** the usual order.

**How you'll know:** latest votes appear for both chambers with today's date, and a member page shows their votes on
a timeline next to their trades.

### Phase 4: committees

**What it adds:**
- Seats in `CongressCommitteeSeat`, opened and closed by the daily members job, each tagged with its Congress.
- Committees on the member page, as of each trade's date.
- Rule 2 links, from `CommitteeCoverage.cs`.

**Tests:**
- A seat that disappears from the file gets `LastSeen` set, and not deleted.
- A trade before the first snapshot says "committees before {first snapshot date} weren't recorded", and doesn't
  use today's list.
- After Jan 3, 2027, until the file lists the 120th Congress's seats, a new trade says "committees for the 120th
  Congress aren't posted yet". Last Congress's seats are never shown for it.
- Rule 2 covers subcommittees too.

**Migration:** `AddCongressCommitteeSeats` (shared). Script `elysian-0.0.141-migrations.sql`.

**How you'll know:** the member page lists committees, and "Where trades and votes meet" shows committee links for
industries on the list.

### Phase 5: lobbying and links

**What it adds:**
- `LdaClient` (with the key header from Phase 0), `LdaSettings`, and the `congress-lobbying` job.
- Client suggestions and approval (`SaveLobbyingClientMatch`).
- Reading bills out of the reports, the number-against-title check, bill families from Congress.gov's related
  bills, and rule 1 links with the rule 3 detail.
- Section 3 on the page, and links on the member page.

**Tests** (made-up companies and reports):
- A report whose number disagrees with its title isn't linked, and shows in review.
- A family links H.R. 7567 to a vote on H.R. 11270, with the sentence that says so.
- A report naming 3 bills ranks above one naming 37.
- "Apple" suggests both clients, and nothing is used until one is approved.
- A trade 12 days from a vote adds the detail to an existing link; with no rule 1 or 2 link, no link appears.
- "Not checked" and "Nothing found" come out as different states.

**Migration:** `AddLobbying` (shared `LobbyingReport`, `LobbyingReportBill`; tenant `LobbyingClientMatch`). Script
`elysian-0.0.142-migrations.sql`.

**Settings:**
- `{ setting: 'LdaSettings__ApiKey', secret: 'lda-api-key' }`
- `LdaSettings__BaseUrl` = `https://lda.gov/api/v1/`

**How you'll know:** after you approve a few clients, the next lobbying run fills section 3. Each link names its
report, its bill and how many bills that report names.

---

## Risks

- **Bargo's terms.**
  - §5 calls storing the data and "exposing it through your own endpoint" redistribution. The plan's endpoints
    serve only the owner, behind `budget.read` and the module, and §5 allows showing results to your own users. So
    the plan reads the terms as allowing this. But keeping trades past Bargo's 3 months goes beyond "cache for
    performance and reliability" (§6). The owner chose to keep everything (answer 2).
  - Bargo can change its terms, limits or fields at any time (§9). The source interface keeps a change of provider
    inside one class.
- **A second person or tenant.** If anyone else ever holds `budget.read` in `robsmitha`, or another tenant gets
  `investments`, licensed data could reach them. Phase 0's access check, the tenant allow-list and the reflection
  tests cover this. An owner-only check is the fallback.
- **Wrong matches look like facts.**
  - Only unique member matches are automatic.
  - Clients are approved by hand.
  - A bill number whose title disagrees isn't linked.
  - Every link shows its basis.
- **Reading cause into dates.** This is the point of the wording rules, the note, and having no score. It's also why
  rule 3 never makes a link alone.
- **LDA `description` is often empty.** The sample of old filings had none. If recent filings for approved clients
  are also mostly empty, rule 1 links will be rare. Phase 0 measures this.
- **Senate.gov blocks automated clients.** congress.gov already answers 403 to some of them. If senate.gov starts
  doing the same, the Senate votes stop, the page says so with the last date, and the House carries on.
- **Bargo's daily reset time is unknown.** The job reads the remaining counts from the headers, so it never goes
  over, whenever the reset falls.
- **The new Congress on Jan 3, 2027** lands soon after Phase 1 ships. Phase 1 doesn't depend on it, and Phases 3 and
  4 are tested for it.

## What to drop if this gets too big

In order:
1. **Phase 5's lobbying links** (and with them the LDA key). The page keeps committee links, and section 3 says
   lobbying isn't loaded.
2. **The 30-day timeline** on the member page. The lists stay.
3. **The Senate**, until a later phase. The House alone, with a note.
4. **Subcommittees** in rule 2.

Never dropped: Phase 1, which every day of delay costs, and the privacy tests.

---

## Questions for the owner

The six asked are under "Answered". Two more are under "Progress": the stock-trading bills and LDA.gov's terms.

## Terms relied on

- Bargo terms of use, read 2026-12-15: https://www.bargo.ai/free-apis/terms (§1 licence, §2 attribution, §3
  redistribution, §5 display, §6 caching, §9 changes).
- congress-legislators: CC0-1.0, https://github.com/unitedstates/congress-legislators.
- Congress.gov API: https://api.congress.gov/ (key by sign-up; 5,000 requests an hour).
- LDA.gov API terms: https://lda.gov/api/tos/. Not yet read, because the page needs JavaScript; Phase 0 reads it.
- Senate.gov roll call XML: public, no stated terms beyond the site's.
