# Investments: gaps against professional practice

Written 2026-12-17. Research only: no code, setting or data was changed.

**How this was checked**
- **Our side** was read from the code in Elysian (0.0.149), elysian-platform and robsmitha.com. I didn't run the app or
  see the signed-in pages.
- **APIs** were checked on each provider's own docs on 2026-12-17. No key was used, so "free" means "documented as
  free". Anything weaker is marked **unconfirmed**.
- **Value ratings** are for one person managing their own portfolios. I haven't seen what you hold, so a few depend on
  facts only you know, and say so.

---

## 1. Summary

**The area is strong on "what happened" and weak on "how am I doing, what could hurt me, and why do I own this".**
Company facts, filings, insiders, news, earnings dates, briefings and Congress trades are well covered, often better
than retail tools. The gaps are the four things a professional desk does first: keep a record of its own trades,
measure true performance, measure risk, and write down the reason for each position.

### Top 5 recommendations

1. **Keep your own record: tax lots, trades and a daily snapshot.**
   - Each sync deletes the previous holdings, so your past positions are lost every day.
   - Plaid added tax lots for E\*TRADE in June 2026, in the call we already make, and we don't read them.
   - Trades are free on your current Plaid plan. Recommendation 2 depends on this.
2. **Show true performance against the S&P 500, and which holdings caused it.**
   - Today you see one day against SPY, plus unrealized gain. That leaves out dividends, sold positions and time.
   - This is the number that says whether picking stocks is paying off.
3. **Add a risk panel: worst drop, swings, beta, what moves together, and a stress test in dollars.**
   - It needs only the closes we already save, and much of the math already exists in `PriceMath`.
   - Best value for effort on this list.
4. **Write a short plan for each position, with alerts on its levels.**
   - Why you own it, what would make you sell, a target weight and a review date.
   - No API is needed. It's the cheapest item that can change a decision.
5. **Put company figures and valuation on the stock page.**
   - SEC revenue, margins, capital spending and debt are already built, but only the assistant can reach them.
   - Adding free cash flow and the stock's own valuation history answers "is this expensive for this company?"

### Decide this first: FRED's terms

FRED's legal page now says you may not use its API "in connection with storing, caching, or archiving any portion of
the FRED® Services or FRED® Content" ([terms, API prohibition (l)](https://fred.stlouisfed.org/legal/)).
`EconomyDataService` saves FRED series in `MarketDataCache`, for 6 hours at a time and longer as a fallback.
`investments-data-plan.md` relied on the [older API terms page](https://fred.stlouisfed.org/docs/api/terms_of_use.html),
which has no such clause but does incorporate the Bank's website legal terms.

I'm not a lawyer, and only the Bank can say whether a private cache counts. I recommend moving the main figures to
Massive, which we already use. Its [Treasury yields](https://massive.com/docs/rest/economy/treasury-yields),
[inflation](https://massive.com/docs/rest/economy/inflation) and
[labor market](https://massive.com/docs/rest/economy/labor-market) endpoints are "Included in all plans". The other
option is to ask the Bank for permission.

### What I'd stop investing in

**Congress trades.** It's finished and works as a public-record tool, but don't extend it as a trading signal. A 2026
NBER paper finds members' portfolios underperform or at best match the market after the STOCK Act
([Chen and Sacerdote](https://www.nber.org/papers/w35041); I read a search extract, not the paper). Disclosures can
also arrive 45 days after the trade.

---

## 2. What we have today

### Features

| Feature | What it does | Data from |
|---|---|---|
| **Investments** (`/markets`) | Worth, today's change, today against SPY, unrealized gain, weights, 52-week range, what moved the balance, up to 5 "Worth a look" items | Plaid holdings, Finnhub prices |
| **Stock page** (`/markets/stocks/:symbol`) | 2-year price chart, returns against SPY, EPS against estimates (4 quarters), analyst ratings, 10 key numbers, insiders, 8-Ks, dividends, news, your position | Finnhub, Massive, SEC |
| **Watch list** | Up to 20 stocks or funds, priced live | Finnhub |
| **News & filings** | 3 days of headlines with a phrase filter; 90 days of 8-Ks | Finnhub, SEC |
| **Economy & calendar** | Fed rate, 10-year, inflation, unemployment, report dates, earnings dates | FRED, Finnhub, a hand-kept Fed calendar |
| **Congress trades** | Trades, members, votes, committees, lobbying links, a review queue | Bargo, Congress.gov, senate.gov, LDA.gov, congress-legislators |
| **Briefings** | Daily digest with up to 11 sections, checked AI writing, marks, mutes | All of the above, Claude |
| **Alerts** | Email for a serious 8-K, a move of 8% or more, or (off by default) several insiders buying. Held stocks only | SEC, Finnhub |
| **Research topics** | Weekly or monthly research on a question you write, with filings, saved figures and web search | SEC, FRED, Finnhub, Claude web search |
| **Assistant** | Answers about portfolio, stocks, price moves, company figures, filing text, economy and Congress, with every number checked | All saved data, Claude |

### Scheduled jobs

| Job | When | Does |
|---|---|---|
| Nightly Plaid sync | Nightly, and on webhooks | Replaces holdings |
| `market-closes` | Weekday evenings | Saves the day's closes |
| `market-history` | Every 10 minutes | Two-year backfill, splits, dividends |
| `market-watch` | Morning and evening | Warms data, reads Form 4s |
| `briefings-due` | Every 5 minutes | Digests, alerts, topics |
| `congress-trades` | Twice a day | Saves trades |
| `congress-record` | Hourly | Members, votes, committees, lobbying, links |
| `congress-refresh` | Every 6 hours | Updates saved bills |

### Tables

- **Yours:** `InvestmentHolding`, `WatchListItem`, `InvestmentSettings`, the `Briefing*` tables, `CongressTrade*`, and the
  match choices.
- **Shared market facts:** `MarketClose` (**closing price only**; no volume, high or low), `MarketSplit`,
  `MarketDividend`, `MarketDataCache`, and the Congress record tables.
- **Not stored anywhere:** past positions, trades, tax lots, notes about a stock, target weights, portfolio value over time.

### External APIs

| API | Plan we appear to be on | Limit | Useful and unused |
|---|---|---|---|
| **Plaid** | Free Trial, 5 of 10 Items used (your notes, Dec 15) | [10 Items; a removed Item doesn't free its slot](https://plaid.com/docs/account/billing/) | [`tax_lots`](https://plaid.com/docs/api/products/investments/) on holdings; `/investments/transactions/get` (24 months) |
| **Finnhub** | Free, personal use | [60 a minute, 30 a second](https://finnhub.io/pricing); we keep to 55 and 25 | [Insider sentiment, as-filed financials, IPO calendar, market holidays](https://finnhub.io/static/swagger.json); 50-symbol live stream |
| **Massive** | Free Stocks Basic | [5 a minute, 2 years, end of day](https://massive.com/pricing); we keep to 4 | [Short interest](https://massive.com/docs/rest/stocks/fundamentals/short-interest), short volume, technical indicators, news with sentiment, Treasury yields and inflation. Also 13-F, Form 4 and risk factors, "free to use during the early-access beta period" |
| **SEC EDGAR** | Public, no key | [10 a second](https://www.sec.gov/search-filings/edgar-search-assistance/accessing-edgar-data); we keep to 5 | 13D/13G, [bulk 13F, insider and fund-holding files](https://www.sec.gov/data-research/sec-markets-data/form-13f-data-sets), one figure across all companies (`frames`) |
| **FRED** | Free key | [120 a minute](https://fred.stlouisfed.org/docs/api/fred/errors.html); we keep to 100 | See the terms problem above before adding more |
| **Bargo** | Free key, personal licence | 100 calls and 1,000 rows a day, last 3 months (your notes) | Nothing needed |
| **Congress.gov** | Free key | 5,000 an hour (your notes) | Nothing needed |
| **LDA.gov** | Free key | 120 a minute (your notes) | Nothing needed |
| **senate.gov, congress-legislators** | Public, no key | None stated | Nothing needed |
| **Claude** | Paid | $10 a month per person for briefings; a token cap for the assistant | — |

**All the market-data licences are for one person's own use.** Finnhub bars sharing "data or derived results" with
anyone ([terms](https://finnhub.io/terms-of-service)), and Massive bars any service "to other users"
([terms](https://massive.com/legal/market-data-terms-of-service)). That holds while only you can open Markets.

### Broken, stubbed or half-finished

I found no stubs or TODOs, and no defect that breaks a page. These are the loose ends:

| What | Where | Why it matters |
|---|---|---|
| **Past positions are erased on every sync** | `TransactionSyncService.ReplaceHoldingsAsync` | You can't work out past portfolio value, and each day lost is gone unless trades can rebuild it |
| **FRED caching against its terms** | `EconomyDataService` | See section 1 |
| **Analytics with no page** | `GetPriceMovesQuery` (drawdown, swings, correlation with SPY, total return), `GetCompanyFiguresQuery`, `SearchFilingsQuery` | No endpoint serves them. Only the assistant, briefings and topics can use them |
| **Ten economic series not on the economy page** | `EconomyDataService.ExtraSeries` (payrolls, PCE, GDP, GDPNow, 2-year, claims, mortgage, oil, gasoline) | Fetched for briefings and topics only |
| **"Gain since you bought" is partial** | `InvestmentMath.Build` | Unrealized only: no dividends, no sold positions. The page doesn't say so |
| **Two sources for insider trades** | Stock page uses Finnhub; briefings use the SEC's Form 4s | The stock page lacks the insider's role and whether a sale was pre-planned |
| **The assistant can't read a topic's update** | `get_briefing` | Already noted as a follow-up in `market-briefings-review.md` |
| **Alerts are fixed and cover holdings only** | `BriefingAlerts` | No price, valuation or weight levels of your own; nothing for the watch list |
| **Work your notes list as owed** | `market-briefings-review.md`, `markets-assistant-review.md` | Signed-in pages and live emails not checked; assistant and briefing review sets not rerun |
| **Phases 8 to 10 never built** | `investments-data-plan.md` | Trades, "did my picks beat the index", fund holdings |

---

## 3. What professionals do

| Area | The core practice | Source |
|---|---|---|
| **Performance** | Three steps: measure the return, attribute it to decisions, then judge skill against luck. Includes capture ratios, maximum drawdown and its length | [CFA Institute](https://www.cfainstitute.org/insights/professional-learning/refresher-readings/2026/portfolio-performance-evaluation) |
| **Return standards** | Time-weighted total return, with cash, after costs, plus three-year volatility for the portfolio and its benchmark | [CFA Institute on GIPS](https://www.cfainstitute.org/insights/professional-learning/refresher-readings/2026/overview-of-the-global-investment-performance-standards), [GIPS](https://www.gipsstandards.org/wp-content/uploads/2021/03/2020_gips_standards_firms.pdf) |
| **Risk** | VaR, sensitivities such as beta, and scenarios, enforced with position limits, scenario limits and stop-loss limits | [CFA Institute](https://www.cfainstitute.org/insights/professional-learning/refresher-readings/2026/measuring-managing-market-risk) |
| **Fund reporting** | Large hedge funds report VaR and stress tests to the SEC | [OFR Hedge Fund Monitor](https://financialresearch.gov/hedge-fund-monitor/categories/risk-management/chart-56) |
| **Selling** | Even professionals are weak here: in one study they gave up about 80 basis points a year against selling at random, and did better around earnings, when they paid attention | [Akepanidtaworn et al.](https://nber.org/papers/w29076) |
| **Trading less** | Individuals who traded most earned least after costs, and many hold losers too long and sell winners too soon | [Barber and Odean](https://faculty.haas.berkeley.edu/odean/papers/returns/returns.html) |
| **Backtesting** | Strong results are easy to produce by trying a few variations, so discipline about trials matters more than the tool | [Bailey et al.](https://scholarworks.wmich.edu/math_pubs/40/) |

I read these sources through search extracts, not in full. The practice list for fundamentals, macro, alternative data
and trade process in section 4 also draws on general industry knowledge.

**Categories you didn't list that matter:** taxes (lots, holding periods, wash sales), income and cash, and decision
review (were my buys and sells any good?). Liquidity, leverage, counterparty and compliance systems are left out because
they only matter at fund scale.

---

## 4. Gap table

**Effort:** S = uses existing data, little or no migration. M = a new table or source, plus a page. L = several of these.
**Data source:** "stored" means nothing new to fetch.

### Performance and record keeping

| Capability | Why professionals use it | Status | Data source | Free-tier limits | Value | Effort |
|---|---|---|---|---|---|---|
| Position history | Everything else is measured from it | **Missing** | Stored: copy holdings each day | None | High | S |
| Tax lots, holding period | Choose which shares to sell; see when a gain turns long-term | **Missing** | [Plaid `tax_lots`](https://plaid.com/docs/api/products/investments/); [E\*TRADE supported](https://plaid.com/docs/changelog/) | Same call as today. May come back empty | High | S |
| Trades, fees, dividends received | The book of record | **Missing** | [Plaid transactions](https://plaid.com/docs/investments/) | 24 months; refreshed at least daily on market days; free on Trial, a monthly fee per Item if you upgrade | High | L |
| Return against a benchmark over time | Shows whether the picks add value | **Partial**: one day only | Trades plus stored closes and dividends | Closes go back 2 years | High | M |
| Contribution by holding | Shows which decisions made or lost the money | **Partial**: today only | Same | Same | High | S after trades |
| Realized gains, wash-sale warning | After-tax return | **Missing** | Trades and lots | Sees linked accounts only | Med | M |
| Dividend income, next 12 months | Plan cash | **Partial**: per stock only | Stored dividends | 2 years | Med | S |
| Review of past sells | Finds habits such as selling winners early | **Missing** | Trades and closes | 24 months | Med | S after trades |

### Risk

| Capability | Why professionals use it | Status | Data source | Free-tier limits | Value | Effort |
|---|---|---|---|---|---|---|
| Drawdown, volatility, beta for the portfolio | Know the size of a normal bad month | **Partial**: per stock, assistant only | Stored closes | 2 years | High | S |
| Correlation between holdings | Ten stocks that move together are one bet | **Partial**: against SPY only | Stored closes | 2 years | High | S |
| Concentration by stock and industry | Limits the damage from one mistake | **Partial**: one-stock limit in briefings; industry in the assistant | Stored | None | High | S |
| Loss on a bad day or month, in dollars (simple VaR) | One number for risk | **Missing** | Stored closes | 2 years, so it understates rare events | Med | S |
| Stress test ("market falls 20%", "replay April 2025") | Decide before the fall, not during | **Missing** | Stored closes and beta | 2 years covers 2025, not 2020 or 2022 | High | S |
| Share of total risk by holding | The biggest risk is often not the biggest position | **Missing** | Stored closes | 2 years | Med | S |
| Looking through funds to their holdings | Shows the real weight in one company | **Missing** | [Alpha Vantage `ETF_PROFILE`](https://www.alphavantage.co/documentation/) | [25 calls a day](https://www.alphavantage.co/premium/). Not marked premium; **free access unconfirmed**. Key travels in the URL | High if you hold several funds, else low | M |
| Factor exposure (size, value, momentum) | Separates skill from style | **Missing** | [Ken French library](https://mba.tuck.dartmouth.edu/pages/faculty/ken.french/data_library.html) | Free files, 1–2 months behind, no redistribution | Low | M |

### Fundamentals, valuation and estimates

| Capability | Why professionals use it | Status | Data source | Free-tier limits | Value | Effort |
|---|---|---|---|---|---|---|
| Revenue, margins, spending and debt over time | Is the business getting better? | **Partial**: assistant only | SEC, already built | 10 a second | High | S |
| Free cash flow | Harder to flatter than earnings | **Missing**: operating cash flow isn't read | [SEC company figures](https://www.sec.gov/search-filings/edgar-application-programming-interfaces) | Same | High | S |
| Valuation against its own past | Is it expensive for this company? | **Partial**: current P/E only | SEC earnings per share and stored closes | 2 years of prices | High | M |
| Peer comparison | Is it expensive for its industry? | **Partial**: assistant only | Finnhub, already built | 60 a minute | Med | S |
| Next earnings estimate, past surprises | Expectations move prices | **Have** | Finnhub | 4 quarters back | — | — |
| Estimate revisions | Direction of estimates often matters more than level | **Missing** | [Alpha Vantage `EARNINGS_ESTIMATES`](https://www.alphavantage.co/documentation/), or save Finnhub's estimate daily | 25 a day; **free access unconfirmed**. Saving our own is certain but starts empty | Med | S–M |
| Analyst ratings and their change | A read on consensus | **Have** | Finnhub | 60 a minute | — | — |

### Signals, macro and alternative data

| Capability | Why professionals use it | Status | Data source | Free-tier limits | Value | Effort |
|---|---|---|---|---|---|---|
| Trend against 50- and 200-day averages | Simple trend and exit rules | **Missing** | Stored closes | 2 years | Med | S |
| Volume, daily high and low | Confirms moves; sizes stops | **Missing**: fetched daily, then dropped | [Massive daily summary](https://massive.com/docs/rest/stocks/aggregates/daily-market-summary) | No extra calls for new days | Med | S |
| Market-wide screener | Find ideas | **Missing** | Massive daily summary, SEC `frames` | About 500 calls at 5 a minute for 2 years of prices | Low to med | L |
| Backtesting | Test a rule before using it | **Missing** | Massive | 2 years is too short to trust | Low | L |
| Core economic figures | Context for rates and earnings | **Have** | FRED; better from Massive | See section 1 | — | — |
| Yield curve and recession signs | Where we are in the cycle | **Partial**: 2-year saved, not shown | [Massive Treasury yields](https://massive.com/docs/rest/economy/treasury-yields) | Daily, "Included in all plans" | Low to med | S |
| Insider trades | Buying by several insiders is worth noticing | **Have** (the role is missing on the stock page) | SEC, Finnhub | — | Low to add | S |
| Short interest | Shows crowded bets against a stock | **Missing** | [Massive](https://massive.com/docs/rest/stocks/fundamentals/short-interest) | Every 2 weeks, 2 years | Med | S |
| Holdings of chosen funds (13F) | See what respected managers own | **Missing** | [Massive 13-F](https://massive.com/docs/rest/stocks/filings/13-f-filings), or [SEC files](https://www.sec.gov/data-research/sec-markets-data/form-13f-data-sets) | Filed up to 45 days after quarter end. Uses CUSIPs, so tickers need [OpenFIGI](https://www.openfigi.com/api/documentation). Massive's is free only "during the early-access beta period" | Low to med | M |
| 5% owners (13D/13G) | Activists often move a price | **Missing** | SEC | 13D due in [5 business days](https://www.sec.gov/files/33-11253-fact-sheet.pdf) | Low to med | S |
| News sentiment | A quick filter | **Partial**: phrase filter and AI digest | Massive news | Hourly, 5 a minute | Low | S |
| Congress trades | Public interest; weak signal | **Have** | Bargo | 100 calls a day | Low | — |
| Options flow and implied moves | Shows what the market expects | **Missing** | See section 6 | — | Low unless you trade options | M |

### Trade process

| Capability | Why professionals use it | Status | Data source | Free-tier limits | Value | Effort |
|---|---|---|---|---|---|---|
| Written thesis and sell rule | Turns selling into a decision, not a mood | **Missing** | Yours | None | High | M |
| Alerts on your own levels (price, weight, P/E) | Acts on the plan | **Partial**: fixed rules, held stocks only | Stored, Finnhub | 60 a minute | High | S after the plan |
| Target weights and drift | Says when to rebalance | **Missing** | Yours and stored prices | None | Med | S |
| Position-size helper | Keeps one mistake affordable | **Missing** | Stored closes | None | Med | S |
| Review after earnings | Checks the thesis when facts arrive | **Partial**: the digest reports results but knows no thesis | Yours | None | Med | S after the plan |

---

## 5. Suggested build order

**Step 0. Stop losing data (S).** Nothing visible, but every day of delay costs history.
- Save a dated copy of each day's positions and total value.
- Read `tax_lots` from the holdings call we already make. If E\*TRADE sends them empty, we learn it for free.
- Keep volume, high and low from the daily bars.
- Decide on FRED: move to Massive or ask permission.

**Step 1. Risk panel on Investments (S).** No new source.
- Biggest drop, average swing, beta, the pairs that move together, industry weights, and "if the market fell 20%".
- Label it plainly: "today's holdings over the last two years", because that isn't your actual history.

**Step 2. Fuller stock page (S, then M).**
- Put the SEC figures on the page and add free cash flow.
- Add P/E against its own two-year range, short interest and the 200-day average.
- Use the SEC's Form 4s for insiders, as briefings do, so roles show.

**Step 3. A plan for each position (M).**
- Four fields: why I own it, what would make me sell, target weight, review date.
- Add your own alert levels, for held and watched stocks, through the existing alert email.
- Have the digest show your plan beside an earnings report or serious filing. Decide then whether your own words may go
  to Claude; today your amounts don't.

**Step 4. Trades and income (L).** This is Phase 8 of `investments-data-plan.md`.
- Start with that plan's check: pull 90 days, save nothing, and count what's missing.
- **This is the main risk on the list.** Nobody has confirmed how complete E\*TRADE's trades are through Plaid.

**Step 5. Performance scorecard (M).** This is Phase 9, with two additions.
- Your return against the same money in SPY, with dividends on both sides.
- Add contribution by holding, and a review of past sells ("what happened after I sold?").
- If Step 4's data is poor, this still works from Step 0's snapshots, starting the day those begin.

**Step 6. Only if they apply to you.**
- Fund look-through, if you hold several funds. Test `ETF_PROFILE` on a free key first.
- Estimate revisions, realized gains and wash-sale warnings, income forecast.

**Leave out:** a screener, backtesting, factor models and more Congress work. They cost the most and would change the
fewest decisions.

---

## 6. What we can't replicate for free

| Capability | Why not | Closest free substitute |
|---|---|---|
| Real-time options flow | Exchange data is licensed. Massive's free plan has [no chains, greeks or open interest](https://massive.com/pricing), and [Cboe bars automated downloads](https://www.cboe.com/delayed_quotes/spy/quote_table) | [Alpaca's indicative feed](https://docs.alpaca.markets/us/docs/historical-option-data.md) ("not actual OPRA quotes"), or [MarketData.app](https://www.marketdata.app/pricing/) at 100 credits a day, 24 hours old |
| Analyst price targets | Premium at [Finnhub](https://finnhub.io/static/swagger.json); no free source found | Ratings trend (have) and estimate revisions |
| Earnings-call transcripts | Premium at Finnhub and FMP | [Alpha Vantage](https://www.alphavantage.co/documentation/) lists them without a premium mark (25 a day, **unconfirmed**); the 8-K results release, which the assistant already reads |
| Long price history | Massive's free plan stops at 2 years | Keep saving: ours grows daily. [Tiingo](https://www.tiingo.com/about/pricing) lists 30+ years free for personal use (**its storage terms are unconfirmed**) |
| VIX and credit spreads as stored series | Cboe and ICE copyright; [FRED's high-yield spread](https://fred.stlouisfed.org/series/BAMLH0A0HYM2) now has only 3 years | SPY's own recent swings, and a high-yield bond fund against a Treasury fund |
| Current fund holdings | 13Fs are up to 45 days late; funds' public reports cover [one month a quarter](https://www.sec.gov/data-research/sec-markets-data/form-n-port-data-sets) | The same filings, shown with their dates |
| Card spending, web traffic, satellite data | Sold to institutions | None worth building |
| Full risk models (Barra, Axioma) | Expensive licences | Step 1's panel |

---

## 7. Not confirmed

- Whether FRED treats a private cache as a breach, or whether showing a figure to Claude falls under its AI clause,
  which is worded around "development or training".
- How complete E\*TRADE's trades and tax lots are through Plaid.
- Whether Alpha Vantage's unmarked endpoints answer on a free key. One call each would settle it.
- Which valuation ratios and how much history Finnhub's `stock/metric` returns in its `series` field. One logged
  response would show whether Step 2's valuation history comes free.
- Whether an Alpaca paper-only account gets full-market history: its
  [paper trading page](https://docs.alpaca.markets/us/docs/paper-trading.md) says IEX only, its
  [FAQ](https://docs.alpaca.markets/us/docs/market-data-faq.md) suggests otherwise.
- How long Massive's early-access endpoints stay free.
- The Bargo, Congress.gov and LDA limits come from your notes of this week. I didn't recheck them.
