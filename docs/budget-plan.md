# Budget tracker: audit, gap analysis and redesign plan

Status: **draft for review** (2026-11-06). No code has been changed. Mockups are in [`docs/mockups/`](mockups/).

Repos covered:

| Repo | Role | Notes |
|---|---|---|
| `robsmitha.com/clientapp` | Vue 3 + Vuetify 3 + Pinia front end | Budget pages, Plaid Link |
| `robsmitha.com/server` | Azure Functions (.NET 8 isolated) | Thin HTTP layer over Elysian through MediatR. Uses **Elysian NuGet 0.0.45** |
| `Elysian/src` | C# library: Application (MediatR), Domain (EF entities), Infrastructure (services) | SQL Server through EF Core, Finbuckle multi-tenancy |
| `thejourneyfi.com` | Reference only, not modified | Supabase Edge Functions + Vue front end |

> **aspensmitha.com:** `aspensmitha.com/server/FinancialFunctions.cs` exposes the same 22 financial endpoints on Elysian 0.0.50, but its budget feature isn't used (decision D1). It stays pinned to 0.0.50, so its build keeps working; delete its `FinancialFunctions.cs` before it next upgrades Elysian.

File references are written `repo/path:line`.

---

## 1. Current state

### 1.1 Architecture

```mermaid
flowchart LR
  subgraph Browser["Browser (Vue 3 + Vuetify)"]
    LA[LinkedAccounts.vue<br/>Plaid Link]
    BUD[budget.vue + tabs<br/>EditBudget / Transactions / Exemptions / Accounts]
    SP[spending.vue → Budgets.vue]
    ACC[account.vue<br/>IncomeSources / IncomeTransactions]
  end

  subgraph Func["robsmitha.com/server (Azure Functions)"]
    FF[FinancialFunctions.cs<br/>22 HTTP endpoints, no webhook, no timer]
  end

  subgraph Elysian["Elysian library (NuGet 0.0.45)"]
    MED[MediatR commands/queries]
    PS[PlaidService]
    ATS[AccessTokenService]
    BS[BudgetService / CategoryService / IncomeService]
  end

  DB[(SQL Server<br/>InstitutionAccessItem: plaintext token<br/>Budget, BudgetCategory, TransactionCategory,<br/>BudgetExcludedTransaction, IncomeSource, IncomePayment)]
  PLAID[(Plaid API<br/>/transactions/get on every page load)]

  LA -- "public_token" --> FF
  BUD & SP & ACC --> FF
  FF --> MED --> PS & ATS & BS
  ATS & BS --> DB
  PS -- "live, unpaginated" --> PLAID
  FF -. "raw access_token in JSON<br/>(ExpiredAccessItem)" .-> BUD
```

The key fact: **transactions are never stored.** Each budget page load reads every linked Item live from Plaid (`/institutions/get_by_id` + `/accounts/get` + `/item/get` + `/transactions/get`, in sequence), then joins your saved categories and exclusions by `transaction_id`. The budget list page does this once per budget you've ever created.

### 1.2 Plaid connection flow (as built)

| Step | Where | What happens |
|---|---|---|
| Link token | `Elysian/src/Infrastructure/Services/PlaidService.cs:73-104` | `/link/token/create` with `products: ["transactions"]`. No `webhook`, no `redirect_uri`, no `account_filters`, no `transactions.days_requested` (Plaid defaults to 90 days). Update mode is triggered by passing a raw `access_token` that the **browser** sends in a query string (`robsmitha.com/server/FinancialFunctions.cs:30-35`). |
| Link UI | `robsmitha.com/clientapp/src/components/Financial/LinkedAccounts.vue:63-122` | Token fetched on mount. Script injected on mount and removed on unmount. `onSuccess` exchanges the token; `onExit` and errors are ignored. |
| Exchange | `Elysian/src/Application/Features/Financial/Commands/SetAccessTokenCommand.cs:17-19` | `/item/public_token/exchange`, then `/item/get`, then save. No duplicate-institution check, no cleanup if saving fails. |
| Storage | `Elysian/src/Infrastructure/Services/AccessTokenService.cs:37-57`, `Elysian/src/Domain/Data/InstitutionAccessItem.cs:16` | `AccessToken` stored as **plaintext** `nvarchar`. Two separate `SaveChanges` calls, no transaction. Tenant-scoped (Finbuckle), linked to the user through `InstitutionAccessItemUser`. |
| Refresh | `PlaidService.cs:118-127` | `RefreshTransactionsAsync` exists but **nothing calls it**. There's no refresh endpoint and no button. "Synced X ago" is Plaid's `last_successful_update`. |
| Delete | `PlaidService.cs:141-151` | `RemoveItemAsync` exists but **nothing calls it**. There's no delete endpoint and no UI. |
| Webhooks | n/a | None. No endpoint, and Items are created without a webhook URL. |
| Health | `GetUserAccessItemsQuery.cs:35-50` | Only `ITEM_LOGIN_REQUIRED` is recognized. Every other error yields an item with `Item = null` and no accounts. |

### 1.3 Transactions

- **Legacy `/transactions/get`**, not `/transactions/sync`. No cursor. `PlaidService.cs:37-44` sends no `options.count` or `offset`, so Plaid returns its default page of **100** transactions and the rest are silently dropped.
- Called live with the budget's start and end dates (`GetBudgetQuery.cs:41`, `GetBudgetTransactionsQuery.cs:29`, `GetBudgetsQuery.cs:54`) and with a 24-month window for income (`GetIncomeTransactionsQuery.cs:77-80`).
- **Pending→posted:** not handled. `pending_transaction_id` is typed `object` and never mapped (`Elysian/src/Domain/Responses/Plaid/TransactionResponse.cs:60`, `TransactionModel.cs:7-22`). When a pending charge posts it gets a new `transaction_id`, so its category and exclusion are lost.
- **Removed transactions:** not applicable (no sync), but stale category and exclusion rows pile up forever.
- **Duplicates:** nothing stops the same bank being linked twice, which double-counts every transaction.
- **Money type:** `amount` is `double` end to end (`TransactionModel.cs:11`).
- `personal_finance_category` is read as `object` and discarded; categories come only from manual tagging.

### 1.4 Budgets, categories and income

| Concept | Model | Calculation |
|---|---|---|
| Budget | `Budget` (`Elysian/src/Domain/Data/Budget.cs`): name + free-form `StartDate`/`EndDate` + `UserId` | Created by hand, usually one per month (`SaveBudgetDialog.vue:69-77` defaults to the current month) |
| Accounts in a budget | `BudgetAccessItem`: whole Items, not individual accounts | Every account at the bank counts, checking included |
| Categories | `FinancialCategory`: **global** table, not tenant- or user-scoped (`FinancialCategory.cs:26`) | Shared by every tenant, including aspensmitha.com |
| Category target | `BudgetCategory.Estimate` per budget | No copy-forward; re-enter every month |
| Tagging | `TransactionCategory(TransactionId, FinancialCategoryId, BudgetId)` | Per budget, so the same transaction can sit in two budgets with different categories |
| Exclusions | `BudgetExcludedTransaction(TransactionId, BudgetId)` | Manual only. "Exemptions" tab |
| Totals | `BudgetViewModel.cs:34`, `GetBudgetsQuery.cs:21-23` | `Sum(amount)` of non-excluded transactions. Negative amounts (card payments, refunds, paychecks if checking is linked) **reduce** spend |
| Income (paychecks) | **Not modeled.** | You compare to paychecks outside the app |
| "Income sources" | `IncomeSource` / `IncomePayment` | These are **receivables** (types `Rent`, `Loan`, `Other`, with `AmountDue` and `DayOfMonthDue`), tracked per bank. Not paychecks |

### 1.5 Payments and transfers

Nothing excludes them automatically. You exclude each card payment or transfer by hand on the Transactions tab, per budget. If a checking account is in the budget, the card payment appears twice: positive on checking (counted as spending) and negative on the card (subtracted from spending).

### 1.6 UI inventory

| Route | Component(s) | What it does |
|---|---|---|
| `/spending` | `spending.vue` → `TrackExpenses.vue` → `Budgets.vue` | Active/past budget cards with spent vs. estimate and a period-progress marker. Loads every budget's transactions from Plaid. |
| `/budget/:id/edit` | `budget.vue` hero + `EditBudget.vue`, `SaveEstimateDialog.vue` | Category cards with estimate vs. spent; click to set an estimate |
| `/budget/:id/transactions` | `Transactions.vue` | Table with multi-select, bulk "set category", per-row "exempt" |
| `/budget/:id/exemptions` | `Exemptions.vue` | Excluded transactions, with restore |
| `/budget/:id/accounts` | `BudgetAccounts.vue` → `AccountList.vue` | Read-only list of the budget's banks |
| `/accounts` | `accounts.vue` → `LinkedAccounts.vue` → `AccountList.vue` | Linked banks with "Synced X ago" and "Link an account". No reconnect, refresh or remove. |
| `/account/:id/income` | `account.vue` + `IncomeSources.vue`, `SaveIncomeSourceDialog.vue` | Receivables due vs. collected per month |
| `/account/:id/transactions` | `IncomeTransactions.vue` | Assign bank transactions to a receivable |
| (unused) | `ExcludedTransactions.vue`, `IncomeTransactions` filter | |

Visual language: dark-only Vuetify theme (`clientapp/src/plugins/vuetify.ts`), JetBrains Darcula accents, Inter + JetBrains Mono, gradient `PageHero` bands, `PageTabs`. It's polished as a portfolio page but has no light mode and no dashboard.

---

## 2. Bug list

Severity: **Critical** = security or data loss. **High** = wrong numbers or a broken core flow. **Medium** = broken edge case. **Low** = cleanup.

### 2.1 Connections (your "refresh doesn't work, add/delete broken, no expired UI")

| # | Sev | Bug | Root cause |
|---|---|---|---|
| B1 | Critical | **Plaid access tokens are sent to the browser.** | `ExpiredAccessItem(string AccessToken, …)` (`Elysian/src/Application/Features/Financial/Models/InstitutionAccessItemModel.cs:9`) is returned in JSON by `GetUserAccessItemsQuery.cs:45`, `GetUserAccessItemQuery.cs:40`, `GetBudgetQuery.cs:50` and `GetBudgetTransactionsQuery.cs:38`. Anyone who sees that response can read the bank data. |
| B2 | Critical | Update mode needs the browser to send a raw access token. | `CreateFinancialLinkToken` reads `?accessToken=` (`robsmitha.com/server/FinancialFunctions.cs:32`); client helper `accessItem.service.ts:25-27`. It also lets a caller create a Link session for **any** token they hold. |
| B3 | Critical | Access tokens are stored in plaintext. | `InstitutionAccessItem.AccessToken` is a plain string column (`InstitutionAccessItem.cs:16`, `AccessTokenService.cs:41`). |
| B4 | High | **"Refresh" does nothing.** | No endpoint calls `RefreshTransactionsAsync` (`PlaidService.cs:118`). Even if wired, `response.request_id as string` on a Newtonsoft `dynamic` returns `null` (`PlaidService.cs:126`). Freshness depends entirely on Plaid's own schedule, and without webhooks the app never learns new data is ready. |
| B5 | High | **Delete isn't possible.** | No endpoint or UI. `RemoveItemAsync` (`PlaidService.cs:141`) is dead code. Removing a row by hand in SQL would leave the Item live (and billed) at Plaid. |
| B6 | High | **Accounts page crashes when any bank has a non-login error.** | `GetUserAccessItemsQuery.cs:37-48` returns `Item = null` for errors other than `ITEM_LOGIN_REQUIRED`. `AccountList.vue:32` then reads `a.item.lastSuccessfulUpdate` → `TypeError`, and the whole grid fails to render. |
| B7 | High | One failed institution lookup fails the whole accounts list. | `GetInstitutionAsync` runs **outside** the `try` (`GetUserAccessItemsQuery.cs:22`, `GetUserAccessItemQuery.cs:19`, `GetBudgetQuery.cs:27`). |
| B8 | High | **No reconnect UI.** | `createLinkTokenForUpdate` (`accessItem.service.ts:25`) is never called. Expired banks show only "re-link it from the accounts page" (`account.vue:50-53`), and that page has no reconnect button. |
| B9 | High | Adding a bank can fail silently or leave an orphaned, billed Item. | `exchangePublicToken` ignores the response (`LinkedAccounts.vue:119-122`). `SetAccessTokenCommand.cs:17-19` doesn't call `/item/remove` if `/item/get` or the DB save fails. `AccessTokenService.cs:48-52` throws `NullReferenceException` if the `User` row is missing. |
| B10 | Medium | Link can break after the page sits open, or after navigating away and back. | Link token is created on mount (`LinkedAccounts.vue:66`) and expires in 4 hours. The script tag is removed on unmount and re-added on mount (`LinkedAccounts.vue:71-76`, `101-106`); Plaid documents that re-injecting `link-initialize.js` breaks Link. |
| B11 | Medium | Linking the same bank twice is allowed and double-counts spend. | No duplicate check in `SetAccessTokenCommand.cs` or `AccessTokenService.SetAccessTokenAsync`. |
| B12 | Medium | Balances and bank logos never show. | `AccountModel` has no `balances` (`AccountModel.cs:6-13`) though `AccountList.vue:47` renders them. `/institutions/get_by_id` is called without `options.include_optional_metadata` (`PlaidService.cs:155-161`) and `InstitutionModel` has no `logo`/`primary_color` (`InstitutionModel.cs:6-9`), though `AccountList.vue:25, 113` use them. |
| B13 | Medium | "Stale" warning never fires for banks that have never synced. | `isStale` uses `moment(undefined)` = now when `lastSuccessfulUpdate` is null (`AccountList.vue:119`). |
| B14 | Medium | Plaid errors with a non-JSON body crash with a `NullReferenceException`. | `FinancialServiceException(Error error) : base(error.error_message)` dereferences before the null check (`Elysian/src/Application/Exceptions/FinancialServiceException.cs:14`). No retries or backoff for `RATE_LIMIT_EXCEEDED` / `INSTITUTION_*` / 5xx (`PlaidService.cs:188-210`). |

### 2.2 Transactions and totals

| # | Sev | Bug | Root cause |
|---|---|---|---|
| B15 | High | **Transactions beyond the first 100 per bank are silently dropped.** | `/transactions/get` without `options.count`/`offset` (`PlaidService.cs:37-44`). A heavy card month, or the 24-month income window (`GetIncomeTransactionsQuery.cs:77-80`), loses data. |
| B16 | High | **Categories and exclusions vanish when a pending charge posts.** | Tagging is keyed by `transaction_id` (`TransactionCategory.cs:15`, `BudgetExcludedTransaction.cs:17`); posted transactions get a new id and `pending_transaction_id` is discarded (`TransactionResponse.cs:60`). |
| B17 | High | Monthly total is wrong when card payments or paychecks are in scope. | Raw `Sum(amount)` (`BudgetViewModel.cs:34`, `GetBudgetsQuery.cs:21-23`). Payments and deposits are negative and reduce spend; checking-side card payments are positive and add to it. |
| B18 | High | `/spending` is slow and gets slower every month. | `GetBudgetsQuery.cs:36-41` calls Plaid for **every budget ever created**, sequentially, per bank. |
| B19 | Medium | Money is `double`. | `TransactionModel.cs:11`, `TransactionResponse.cs:45`. Totals can be off by a cent. |
| B20 | Low | Dead and broken command. | `LoadTransactionsCommand.cs:18` passes `request.UserId` as the access token. |

### 2.3 Budget editing

| # | Sev | Bug | Root cause |
|---|---|---|---|
| B21 | Critical | **Editing one budget can delete another budget's category.** | `UpdateBudgetAsync` finds the row to remove by `FinancialCategoryId` only, without `BudgetId` (`Elysian/src/Infrastructure/Services/BudgetService.cs:91`). |
| B22 | High | **Saving a budget drops banks that are currently expired.** | The edit dialog pre-fills accounts from `budgetAccessItems` (`SaveBudgetDialog.vue:67`), which only contains banks that loaded successfully (`GetBudgetQuery.cs:33-51`). On save, `BudgetService.cs:113-121` removes the missing ones. |
| B23 | High | "Select all" in the budget dialog throws. | `store.accessItems.value` / `store.categories.value` on Pinia state, which isn't a ref (`SaveBudgetDialog.vue:21, 29`). |
| B24 | Medium | Excluding a transaction twice throws a 500. | `SetExcludedTransactionAsync` calls `AddAsync` on an entity it just loaded (`BudgetService.cs:164-175`). |
| B25 | Medium | Saving a budget with no categories or accounts throws. | `model.Categories.Select` / `model.BudgetAccessItems.Select` run before the null check (`BudgetService.cs:82, 110`). |
| B26 | Medium | Any budget user in the tenant can read or edit any budget by id. | `GetBudgetAsync` ignores `userId` (`BudgetService.cs:18-23`); the same goes for categories, exclusions and tags. There are no ownership validators like the income commands have. |
| B27 | Medium | Budget and category names must be unique across all users and tenants. | `SaveBudgetCommand.cs:30-31`, `SaveCategoryCommand.cs:31-32`. Categories aren't tenant-scoped (`FinancialCategory.cs:26`), and `GetCategoriesQuery.cs:7` has no `[Authorize]`. |
| B28 | Low | Setting an estimate looks up the category by **name**. | `UpdateBudgetCategoryCommand.cs:17`; renaming a category mid-edit throws. |

### 2.4 Income (receivables)

| # | Sev | Bug | Root cause |
|---|---|---|---|
| B29 | Medium | Income sources without both dates, or that start mid-month, never show. | `StartDate <= startOfMonth && EndDate >= endOfMonth` (`IncomeService.cs:33-35`); SQL treats `NULL` comparisons as false. |
| B30 | Medium | Due day 29–31 crashes in short months. | `new DateTime(Year, Month, DayOfMonthDue)` (`GetIncomeSourcesQuery.cs:62, 99`). |
| B31 | Medium (verify) | The income Transactions tab may show money **out**, not deposits. | `transactions.filter(t => t.amount > 0)` (`clientapp/src/store/income.ts:26`); in Plaid, positive is money leaving the account. |
| B32 | Low | robsmitha.com runs Elysian 0.0.45 while aspensmitha.com runs 0.0.50. | `robsmitha.com/server/ElysianFunctions.csproj`. Fixes such as `3907cf0 Get income sources between start/end date` may not be deployed here. |

---

## 3. Gap analysis

Legend: **Bug** = exists but broken. **Missing** = not built. **Improve** = works but below the bar set by Monarch, YNAB, Copilot, Rocket Money and Plaid's own guidance. Severity is about your use case (true monthly card spend vs. paychecks).

### 3.1 Connection health

| Area | Standard practice | Today | Gap | Sev |
|---|---|---|---|---|
| `SYNC_UPDATES_AVAILABLE` webhook | Sync when Plaid says new data is ready; no polling on page load | No webhooks | Missing | High |
| `ITEM_LOGIN_REQUIRED` / `ERROR` webhook | Mark the Item "needs attention" right away and tell the user | Detected only when a page happens to load | Missing | High |
| `PENDING_EXPIRATION` / `PENDING_DISCONNECT` | Warn before consent runs out, with the date | Not handled | Missing | Medium |
| `USER_PERMISSION_REVOKED` / `USER_ACCOUNT_REVOKED` | Mark disconnected, stop syncing, offer reconnect or remove | Not handled | Missing | Medium |
| `NEW_ACCOUNTS_AVAILABLE` | Offer update mode with account selection | Not handled | Missing | Low |
| Link update mode | One-click "Reconnect" using a server-side token | Possible only by leaking the token (B2), no UI (B8) | Bug | Critical |
| Per-institution status | Healthy / Needs attention / Disconnected badge, last synced, consent expiry | "Synced X ago" from Plaid; crashes on errors (B6) | Bug | High |
| Manual "Sync now" with rate limit | Button, cooldown, progress state | None (B4) | Missing | High |
| `/item/remove` on delete | Remove at Plaid first, then locally, with a choice to keep history | None (B5) | Missing | High |
| Error states, retry and backoff | Friendly messages per error class; exponential backoff on 429/5xx/`INSTITUTION_*` | Generic 500s; no retry (B14) | Bug | Medium |
| Idempotent sync with stored cursor | `/transactions/sync`, cursor per Item, upsert by `transaction_id` | Legacy `/get`, no storage (B15) | Missing | High |
| Token security | Encrypted at rest; never leaves the server | Plaintext and sent to the browser (B1, B3) | Bug | Critical |
| Duplicate Item detection | Compare institution + account name/mask before saving | None (B11) | Missing | Medium |
| OAuth redirect support | `redirect_uri` + resume page for OAuth banks (Bank of America uses OAuth) | None | Missing | Medium |

### 3.2 Transactions

| Area | Standard practice | Today | Gap | Sev |
|---|---|---|---|---|
| Auto-exclude card payments and transfers | Plaid PFC `LOAN_PAYMENTS_CREDIT_CARD_PAYMENT`, `TRANSFER_IN_*`, `TRANSFER_OUT_*`, plus matched transfer pairs, with manual override | Manual, per budget | Missing | High |
| Refunds | Money in at a merchant you bought from nets against that category, never counts as income | Nets only if you tag it to the same category; untagged refunds lower "Uncategorized" | Improve | Medium |
| User categories mapped from Plaid | Your own category list, seeded from a Plaid PFC map | Global names, no mapping | Missing | High |
| Rules | "Always categorize merchant X as Y", applied to new and (optionally) past transactions | None | Missing | High |
| Splits, notes, hide | Split one charge across categories; notes; "hide from budget" separate from "transfer" | Exclusion only | Missing | Medium |
| Search and filter | By text, category, account, amount, date, status | Vuetify table sort only | Missing | Medium |
| Pending vs. posted | Pending shown with a badge; edits carry over when it posts | Badge shown; edits lost (B16) | Bug | High |
| Account-level inclusion | Choose which accounts count toward the budget (cards yes, checking for income only) | Whole banks only | Missing | High |

### 3.3 Budgeting

| Area | Standard practice | Today | Gap | Sev |
|---|---|---|---|---|
| Monthly periods | Calendar month created automatically, targets copied forward | Hand-made date ranges | Improve | High |
| Target per category | Per month, with "same as last month" and averages | Per budget, re-entered | Improve | Medium |
| Income from paychecks | Detected from deposits (or manual), expected vs. received, 2 vs. 3 paycheck months | Not modeled | Missing | High |
| Budgeted vs. actual with progress | Bars, pace marker (day 6 of 30), over-pace and over-budget states | Bars without pace per category; status thresholds at 85/100% | Improve | Medium |
| Alerts | Over-budget and over-pace notifications | None | Missing | Low |
| Rollover | Optional per category | None | Missing | Low |
| Recurring / subscriptions | Detected from cadence, upcoming list, price-change flags | None | Missing | Medium |
| Month-over-month trends | Six-month spend by category | None | Missing | Medium |
| Safe-to-spend | Income − committed debt payments − goal contributions − spending so far | None | Missing | High |

### 3.4 New features

| Area | Standard practice | Today | Gap | Sev |
|---|---|---|---|---|
| Debt balances, APR, minimums | Balance from the linked card; APR and minimum from Plaid Liabilities or entered by hand | Not modeled | Missing | High |
| Avalanche vs. snowball plan | Schedule, payoff dates, total interest, chart, what-if extra | None | Missing | High |
| Plan vs. actual | Detected card payments vs. plan; balance vs. planned balance | None | Missing | Medium |
| Sinking funds | Target + due date → monthly contribution, pace status, annual reset | None | Missing | High |

---

## 4. Proposed design

### 4.1 Target architecture

```mermaid
flowchart LR
  subgraph Browser
    UI[Vue pages<br/>Dashboard · Budget · Transactions · Accounts · Debt · Goals]
  end

  subgraph Func["Azure Functions"]
    HTTP[HTTP endpoints<br/>no tokens in or out]
    WH[PlaidWebhook<br/>JWT-verified, anonymous]
    Q[[Storage queue<br/>plaid-sync]]
    W[SyncItem<br/>QueueTrigger]
    T[NightlySync<br/>TimerTrigger]
  end

  subgraph Elysian
    SYNC[TransactionSyncService<br/>/transactions/sync + cursor]
    CLS[TransactionClassifier<br/>rules → PFC map → defaults]
    CALC[BudgetCalculator · DebtPayoffCalculator · GoalCalculator<br/>pure, unit-tested]
    PROT[AccessTokenProtector<br/>Data Protection + Key Vault]
  end

  DB[(SQL Server<br/>PlaidItem · FinancialAccount · Transaction<br/>Category · CategoryRule · BudgetMonth<br/>IncomeStream · Debt · DebtPlan · SavingsGoal<br/>PlaidWebhookEvent · SyncRun)]
  PLAID[(Plaid)]

  PLAID -- webhooks --> WH --> Q --> W --> SYNC
  T --> Q
  HTTP -- "Sync now (rate-limited)" --> Q
  SYNC <--> PLAID
  SYNC --> CLS --> DB
  SYNC --> PROT
  UI --> HTTP --> CALC --> DB
```

The main shift is from **read live on every page load** to **sync into our own tables, then read from SQL.** Pages get fast, totals become stable, and user edits attach to stored rows that survive pending→posted.

### 4.2 Data model (C# entities)

All new entities follow the existing pattern: `AuditableEntity`, nested `Configuration` class, `.IsMultiTenant()`, `decimal(18,2)` for money. Names below are proposals.

**Connections** (evolve `InstitutionAccessItem` in place so existing budgets keep their foreign keys):

```csharp
public enum ItemStatus { Healthy, Syncing, LoginRequired, PendingExpiration, Disconnected, Error }

public class InstitutionAccessItem : AuditableEntity           // existing table, new columns
{
    public int InstitutionAccessItemId { get; set; }
    public string ItemId { get; set; }                        // Plaid item_id, unique
    public string InstitutionId { get; set; }
    public string InstitutionName { get; set; }               // new: cached, so no get_by_id per page
    public string? InstitutionLogo { get; set; }              // new: base64 PNG, ≤ 200 KB
    public string? InstitutionColor { get; set; }             // new: #RRGGBB
    public string AccessTokenCiphertext { get; set; }         // replaces AccessToken
    public ItemStatus Status { get; set; }                    // new
    public string? ErrorCode { get; set; }                    // new: last Plaid error_code
    public DateTime? ConsentExpiresAt { get; set; }           // new
    public string? TransactionsCursor { get; set; }           // new: /transactions/sync cursor
    public DateTime? LastSyncedAt { get; set; }               // new: our last successful sync
    public DateTime? LastSyncRequestedAt { get; set; }        // new: rate limit for "Sync now"
    public DateTime? RemovedAt { get; set; }                  // new: soft delete when history is kept
    public int OwnerUserId { get; set; }                      // new: replaces the many-to-many for ownership checks
    public ICollection<FinancialAccount> Accounts { get; set; }
}

public class FinancialAccount : AuditableEntity               // new
{
    public int FinancialAccountId { get; set; }
    public int InstitutionAccessItemId { get; set; }
    public string PlaidAccountId { get; set; }                // unique
    public string Name { get; set; }
    public string? OfficialName { get; set; }
    public string? Mask { get; set; }
    public string Type { get; set; }                          // depository | credit | loan | investment
    public string? Subtype { get; set; }
    public decimal? CurrentBalance { get; set; }
    public decimal? AvailableBalance { get; set; }
    public decimal? CreditLimit { get; set; }
    public string? IsoCurrencyCode { get; set; }
    public DateTime? BalanceAsOf { get; set; }
    public AccountBudgetRole BudgetRole { get; set; }         // Spending | IncomeOnly | Savings | Ignore (checking = Spending, D2)
}
```

**Transactions:**

```csharp
public enum Treatment { Spending, Income, Refund, Transfer, CardPayment, GoalContribution, Hidden }
public enum Source { Plaid, Rule, User }

public class Transaction : AuditableEntity                    // new
{
    public long TransactionId { get; set; }
    public int FinancialAccountId { get; set; }
    public string PlaidTransactionId { get; set; }            // unique
    public string? PendingTransactionId { get; set; }         // links a posted txn to its pending one
    public decimal Amount { get; set; }                       // Plaid sign: + is money out
    public DateOnly Date { get; set; }                        // posted
    public DateOnly? AuthorizedDate { get; set; }
    public DateOnly BudgetDate { get; set; }                  // AuthorizedDate ?? Date; month it counts in
    public string Name { get; set; }
    public string? MerchantName { get; set; }
    public string? MerchantEntityId { get; set; }
    public string MerchantKey { get; set; }                   // normalized, for rules and recurring
    public string? PfcPrimary { get; set; }
    public string? PfcDetailed { get; set; }
    public string? PfcConfidence { get; set; }
    public string? PaymentChannel { get; set; }
    public bool Pending { get; set; }
    public DateTime? RemovedAt { get; set; }                  // Plaid sent it in `removed`

    // What the budget does with it
    public int? CategoryId { get; set; }
    public Source CategorySource { get; set; }
    public Treatment Treatment { get; set; }
    public Source TreatmentSource { get; set; }
    public int? SavingsGoalId { get; set; }                   // when Treatment = GoalContribution
    public int? DebtId { get; set; }                          // when Treatment = CardPayment
    public string? Notes { get; set; }
    public ICollection<TransactionSplit> Splits { get; set; }
}

public class TransactionSplit                                  // new; amounts must sum to the parent
{
    public int TransactionSplitId { get; set; }
    public long TransactionId { get; set; }
    public int CategoryId { get; set; }
    public decimal Amount { get; set; }
    public string? Notes { get; set; }
}
```

**Categories and rules:**

```csharp
public enum CategoryGroup { Fixed, Flexible, NonMonthly }

public class Category : AuditableEntity                       // replaces global FinancialCategory
{
    public int CategoryId { get; set; }
    public int UserId { get; set; }
    public string Name { get; set; }                          // unique per user
    public string Icon { get; set; }                          // mdi-*
    public string? Color { get; set; }
    public CategoryGroup Group { get; set; }
    public int SortOrder { get; set; }
    public bool IsArchived { get; set; }
}

public class PlaidCategoryMap                                  // seed data + per-user overrides
{
    public int PlaidCategoryMapId { get; set; }
    public int? UserId { get; set; }                          // null = default
    public string PfcDetailed { get; set; }                   // e.g. FOOD_AND_DRINK_GROCERIES
    public int? CategoryId { get; set; }
    public Treatment Treatment { get; set; }                  // e.g. CardPayment for LOAN_PAYMENTS_CREDIT_CARD_PAYMENT
}

public class CategoryRule : AuditableEntity
{
    public int CategoryRuleId { get; set; }
    public int UserId { get; set; }
    public RuleField Field { get; set; }                      // MerchantKey | Name | PfcDetailed | Account
    public RuleOperator Operator { get; set; }                // Equals | Contains | StartsWith
    public string Value { get; set; }
    public decimal? AmountMin { get; set; }
    public decimal? AmountMax { get; set; }
    public RuleDirection Direction { get; set; }              // Out | In | Any
    public int? SetCategoryId { get; set; }
    public Treatment? SetTreatment { get; set; }
    public int Priority { get; set; }
}
```

**Budget and income:**

```csharp
public class BudgetMonth : AuditableEntity                    // one per user per calendar month
{
    public int BudgetMonthId { get; set; }
    public int UserId { get; set; }
    public int Year { get; set; }
    public int Month { get; set; }                            // unique (UserId, Year, Month)
    public decimal? IncomeOverride { get; set; }              // manual income for the month
    public ICollection<BudgetTarget> Targets { get; set; }
}

public class BudgetTarget
{
    public int BudgetTargetId { get; set; }
    public int BudgetMonthId { get; set; }
    public int CategoryId { get; set; }
    public decimal Amount { get; set; }
    public bool Rollover { get; set; }
}

public enum PayFrequency { Weekly, Biweekly, Semimonthly, Monthly }

public class IncomeStream : AuditableEntity                   // paychecks; separate from receivables
{
    public int IncomeStreamId { get; set; }
    public int UserId { get; set; }
    public string Name { get; set; }                          // "Acme payroll"
    public string MerchantKey { get; set; }                   // matches deposits
    public int? FinancialAccountId { get; set; }
    public PayFrequency Frequency { get; set; }
    public DateOnly AnchorDate { get; set; }                  // a known payday
    public decimal ExpectedAmount { get; set; }               // median net paycheck
    public bool IsActive { get; set; }
}
```

The existing `Budget`, `BudgetCategory`, `TransactionCategory` and `BudgetExcludedTransaction` tables stay read-only during migration. A one-off job converts each old budget into a `BudgetMonth` and copies tags and exclusions onto stored `Transaction` rows. The `IncomeSource` / `IncomePayment` receivables feature is retired (D6).

**Debt:**

```csharp
public enum DebtStrategy { Avalanche, Snowball, Custom }

public class Debt : AuditableEntity
{
    public int DebtId { get; set; }
    public int UserId { get; set; }
    public int? FinancialAccountId { get; set; }              // null = manual entry
    public string Name { get; set; }
    public decimal Balance { get; set; }
    public decimal Apr { get; set; }                          // percent, e.g. 24.49
    public decimal MinimumPayment { get; set; }
    public int? DueDay { get; set; }
    public DateOnly BalanceAsOf { get; set; }
    public decimal? PromoApr { get; set; }                    // D9: e.g. 0% balance transfer
    public DateOnly? PromoEndsOn { get; set; }
    public bool IsDeferredInterest { get; set; }
    public DebtDataSource Source { get; set; }               // LinkedBalance (balance from /accounts/get, rest by hand) | Manual
    public bool IsActive { get; set; }
}

public class DebtPlan : AuditableEntity
{
    public int DebtPlanId { get; set; }
    public int UserId { get; set; }
    public decimal MonthlyAmount { get; set; }                // your fixed amount, a committed outflow
    public DebtStrategy Strategy { get; set; }
    public string? CustomOrderJson { get; set; }
    public DateOnly StartDate { get; set; }
    public string BaselineScheduleJson { get; set; }          // schedule frozen at start, for on-track checks
}
```

**Savings goals:**

```csharp
public enum GoalCycle { OneTime, Annual, Semiannual, Quarterly }
public enum GoalCycleEnd { Reset, RollOverSurplus }

public class SavingsGoal : AuditableEntity
{
    public int SavingsGoalId { get; set; }
    public int UserId { get; set; }
    public string Name { get; set; }
    public string Icon { get; set; }
    public decimal TargetAmount { get; set; }
    public DateOnly DueDate { get; set; }
    public DateOnly CycleStart { get; set; }
    public GoalCycle Cycle { get; set; }
    public GoalCycleEnd CycleEnd { get; set; }
    public int? LinkedAccountId { get; set; }
    public GoalFundingMode FundingMode { get; set; }          // D10: Shared (saved = contributions) | Dedicated (saved = account balance)
    public decimal StartingBalance { get; set; }
    public bool IsArchived { get; set; }
    public ICollection<GoalContribution> Contributions { get; set; }
}

public class GoalContribution
{
    public int GoalContributionId { get; set; }
    public int SavingsGoalId { get; set; }
    public DateOnly Date { get; set; }
    public decimal Amount { get; set; }                       // negative = withdrawal (paid the bill)
    public long? TransactionId { get; set; }
    public ContributionSource Source { get; set; }           // Manual | Transfer | LinkedBalance
}
```

**Plumbing:**

```csharp
public class PlaidWebhookEvent        // audit + idempotency
{
    public long PlaidWebhookEventId { get; set; }
    public string BodySha256 { get; set; }                    // unique
    public string WebhookType { get; set; }
    public string WebhookCode { get; set; }
    public string? ItemId { get; set; }
    public string PayloadJson { get; set; }
    public DateTime ReceivedAt { get; set; }
    public DateTime? ProcessedAt { get; set; }
    public string? Error { get; set; }
}

public class SyncRun                  // one per sync attempt, for the "last synced" UI and debugging
{
    public long SyncRunId { get; set; }
    public int InstitutionAccessItemId { get; set; }
    public SyncTrigger Trigger { get; set; }                  // Initial | Webhook | Manual | Nightly
    public DateTime StartedAt { get; set; }
    public DateTime? FinishedAt { get; set; }
    public int Added { get; set; } public int Modified { get; set; } public int Removed { get; set; }
    public string? ErrorCode { get; set; }
}
```

### 4.3 DB schema (SQL Server, key parts)

EF migrations generate the full DDL; these are the constraints that matter:

```sql
-- Connections
ALTER TABLE InstitutionAccessItem ADD
  InstitutionName nvarchar(200) NULL, InstitutionLogo nvarchar(max) NULL, InstitutionColor char(7) NULL,
  AccessTokenCiphertext nvarchar(1000) NULL, Status nvarchar(24) NOT NULL DEFAULT 'Healthy',
  ErrorCode nvarchar(100) NULL, ConsentExpiresAt datetime2 NULL, TransactionsCursor nvarchar(max) NULL,
  LastSyncedAt datetime2 NULL, LastSyncRequestedAt datetime2 NULL, RemovedAt datetime2 NULL, OwnerUserId int NULL;
CREATE UNIQUE INDEX UX_InstitutionAccessItem_ItemId ON InstitutionAccessItem (TenantId, ItemId);
-- after backfill: copy AccessToken → AccessTokenCiphertext (encrypted), then DROP COLUMN AccessToken

CREATE TABLE FinancialAccount (
  FinancialAccountId int IDENTITY PRIMARY KEY,
  InstitutionAccessItemId int NOT NULL REFERENCES InstitutionAccessItem ON DELETE CASCADE,
  PlaidAccountId nvarchar(200) NOT NULL, Name nvarchar(200) NOT NULL, OfficialName nvarchar(200) NULL,
  Mask nvarchar(10) NULL, Type nvarchar(40) NOT NULL, Subtype nvarchar(60) NULL,
  CurrentBalance decimal(18,2) NULL, AvailableBalance decimal(18,2) NULL, CreditLimit decimal(18,2) NULL,
  IsoCurrencyCode nvarchar(10) NULL, BalanceAsOf datetime2 NULL, BudgetRole nvarchar(16) NOT NULL,
  TenantId nvarchar(64) NOT NULL, /* + audit columns */
  CONSTRAINT UX_FinancialAccount_Plaid UNIQUE (TenantId, PlaidAccountId));

-- Transactions
CREATE TABLE [Transaction] (
  TransactionId bigint IDENTITY PRIMARY KEY,
  FinancialAccountId int NOT NULL REFERENCES FinancialAccount ON DELETE CASCADE,
  PlaidTransactionId nvarchar(200) NOT NULL, PendingTransactionId nvarchar(200) NULL,
  Amount decimal(18,2) NOT NULL, [Date] date NOT NULL, AuthorizedDate date NULL, BudgetDate date NOT NULL,
  Name nvarchar(500) NOT NULL, MerchantName nvarchar(200) NULL, MerchantEntityId nvarchar(100) NULL,
  MerchantKey nvarchar(200) NOT NULL, PfcPrimary nvarchar(100) NULL, PfcDetailed nvarchar(100) NULL,
  PfcConfidence nvarchar(20) NULL, PaymentChannel nvarchar(20) NULL, Pending bit NOT NULL,
  RemovedAt datetime2 NULL, CategoryId int NULL REFERENCES Category, CategorySource nvarchar(8) NOT NULL,
  Treatment nvarchar(20) NOT NULL, TreatmentSource nvarchar(8) NOT NULL,
  SavingsGoalId int NULL, DebtId int NULL, Notes nvarchar(1000) NULL, TenantId nvarchar(64) NOT NULL,
  CONSTRAINT UX_Transaction_Plaid UNIQUE (TenantId, PlaidTransactionId));
CREATE INDEX IX_Transaction_Month ON [Transaction] (TenantId, BudgetDate) INCLUDE (Amount, CategoryId, Treatment, RemovedAt);
CREATE INDEX IX_Transaction_Merchant ON [Transaction] (TenantId, MerchantKey, BudgetDate);

-- Budget months
CREATE UNIQUE INDEX UX_BudgetMonth ON BudgetMonth (TenantId, UserId, [Year], [Month]);
CREATE UNIQUE INDEX UX_BudgetTarget ON BudgetTarget (BudgetMonthId, CategoryId);
CREATE UNIQUE INDEX UX_Category_Name ON Category (TenantId, UserId, Name);

-- Webhooks
CREATE UNIQUE INDEX UX_PlaidWebhookEvent_Body ON PlaidWebhookEvent (BodySha256);
```

### 4.4 Core rules

**Treatment, in order** (first match wins; a `User` choice is never overwritten by sync):

1. User's explicit choice on this transaction (or carried over from its pending version).
2. User `CategoryRule`s, by priority.
3. Matched transfer pair: equal and opposite amounts on two of your own accounts within 3 days → `Transfer` (or `CardPayment` when one leg is a credit account).
4. PFC map: `LOAN_PAYMENTS_CREDIT_CARD_PAYMENT` → `CardPayment`; `TRANSFER_IN_*`/`TRANSFER_OUT_*` → `Transfer`; `INCOME_*` → `Income`; detailed codes → category.
5. Money in on a spending account from a merchant you've bought from → `Refund` in that merchant's last category.
6. Otherwise `Spending`, category from the PFC map, or Uncategorized.

**Spending for a month** = Σ `Amount` where `Treatment ∈ {Spending, Refund}`, `RemovedAt IS NULL`, account `BudgetRole = Spending`, `BudgetDate` in the month. Refunds are negative, so they net against their category. Splits replace the parent's category amounts.

**Income for a month** = Σ received paychecks (`Treatment = Income`, matched to an `IncomeStream`) + expected paychecks still to come this month (stream schedule × `ExpectedAmount`), unless `IncomeOverride` is set. A biweekly stream yields 2 or 3 paydays depending on the month; the dashboard shows which.

**Safe to spend** (your formula):

```
safeToSpend = income − debtPlan.MonthlyAmount − Σ goal.RequiredThisMonth − spendingSoFar
perDay      = safeToSpend ÷ daysLeftInMonth (including today)
unassigned  = income − debtPlan.MonthlyAmount − Σ goal.RequiredThisMonth − Σ targets
```

**Pace** for flexible categories: `expected = target × dayOfMonth ÷ daysInMonth`. Over pace when `spent > expected + 10% × target`; over budget when `spent > target`. Fixed categories are only "over" above their target (rent paid on the 1st isn't "over pace"). This mirrors thejourneyfi's rule (`thejourneyfi.com/src/planning/budget/budget.ts:106-117`).

**Debt payoff simulation** (pure `DebtPayoffCalculator`, month by month):

```
each month:
  for each debt: interest = balance × APR ÷ 12; balance += interest
  pay every debt its minimum (or its balance if smaller)
  extra = MonthlyAmount − Σ minimums paid
  target order: Avalanche = highest APR first; Snowball = smallest balance first
  apply extra to the first unpaid debt in order, then the next (freed minimums roll forward)
stop when all balances = 0, or after 600 months (flag "never pays off")
warn when MonthlyAmount < Σ minimums, or a debt's minimum < its monthly interest
```

Output per strategy: schedule rows (month, per-debt balance, interest, payment), payoff date per debt, total interest, debt-free date. "What if +$X" reruns with `MonthlyAmount + X`.

**On track:** compare the current actual balance per debt (from the linked card, or entered by hand) with the frozen baseline schedule for this month. Also compare detected `CardPayment` transactions this month against `MonthlyAmount`. Because you keep spending on the cards, **progress is measured by balance, not by payments** (D8).

**Savings goal math** (pure `GoalCalculator`):

```
saved          = LinkedAccount.CurrentBalance (if linked) else StartingBalance + Σ contributions this cycle
monthsLeft     = months from this month through the due month, inclusive (Nov → Mar = 5), min 1
requiredMonthly= max(0, Target − saved) ÷ monthsLeft
expectedByNow  = StartingBalance + (Target − StartingBalance) × fullMonthsElapsedInCycle ÷ monthsInCycle
status         = Ahead if saved ≥ expectedByNow + 5% × Target; Behind if saved < expectedByNow − 5% × Target; else On track
on due date    = Reset: new cycle (+12 months for Annual), saved = 0; RollOverSurplus: carry saved − Target
```

### 4.5 Endpoints (Azure Functions)

All HTTP endpoints keep the current style (`[Function("Name")]`, MediatR, `[Authorize(Policy=…)]`). **No endpoint accepts or returns an access token.** Ownership validators on every command and query that takes an id.

| Area | Function | Method | Body / query → result |
|---|---|---|---|
| Connections | `CreatePlaidLinkToken` | POST | `{ mode: "add" \| "reconnect" \| "accounts", itemId? }` → `{ linkToken, expiration }` |
| | `ExchangePlaidPublicToken` | POST | `{ publicToken, institutionId, accounts:[{name,mask,subtype}] }` → `{ itemId }`; 409 `duplicate_item` |
| | `GetConnections` | GET | → items with status, error, consent expiry, last synced, accounts + balances |
| | `SyncConnection` | POST | `{ itemId }` → 202 `{ queued: true }` or 429 `{ retryAfterSeconds }` |
| | `CompleteReconnect` | POST | `{ itemId }` → clears status after update mode, queues a sync |
| | `RemoveConnection` | POST | `{ itemId, keepHistory: bool }` → `/item/remove`, then delete or soft-delete |
| | `UpdateAccountSettings` | POST | `{ accountId, budgetRole }` |
| | `PlaidWebhook` | POST | Plaid → 200 fast; verify, store, enqueue |
| | `SyncItem` | Queue | `plaid-sync` messages `{ tenant, itemId, trigger }` |
| | `NightlySync` | Timer | `0 0 9 * * *` UTC: enqueue every Healthy Item not synced in 24 h; flag consent expiring within 14 days |
| Transactions | `GetTransactions` | GET | `?month=2026-11&q=&accountId=&categoryId=&treatment=&status=pending\|posted&page=` |
| | `UpdateTransaction` | POST | `{ id, categoryId?, treatment?, notes?, createRule?: { field, value } }` |
| | `BulkUpdateTransactions` | POST | `{ ids[], categoryId?, treatment? }` |
| | `SplitTransaction` | POST | `{ id, splits:[{categoryId, amount, notes}] }` (sum must equal amount) |
| Categories | `GetCategories` / `SaveCategory` / `ArchiveCategory` | | `ArchiveCategory` takes `mergeIntoCategoryId` |
| | `GetCategoryRules` / `SaveCategoryRule` / `DeleteCategoryRule` | | `SaveCategoryRule` takes `applyToPast: bool` |
| Budget | `GetBudgetMonth` | GET | `?year&month` → income (received/expected/paydays), committed, targets vs. actual with pace, safe-to-spend, unassigned |
| | `SaveBudgetTargets` | POST | `{ year, month, targets:[{categoryId, amount, rollover}] }` |
| | `CopyBudgetTargets` | POST | `{ fromYear, fromMonth, toYear, toMonth }` (or "average of last 3") |
| | `GetSpendingTrends` | GET | `?months=6` → per-month totals by category |
| | `GetRecurring` | GET | detected streams, next date, last amount, price change |
| Income | `GetIncomeStreams` / `SaveIncomeStream` / `DetectIncomeStreams` | | detection proposes streams from deposits |
| Debt | `GetDebts` / `SaveDebt` | | Balances refresh from linked card accounts on every sync (D4) |
| Settings | `GetNotificationSettings` / `SaveNotificationSettings` | | D11: email off by default |
| | `GetDebtPlan` | GET | `?extra=0` → both strategies' schedules + comparison + on-track status |
| | `SaveDebtPlan` | POST | `{ monthlyAmount, strategy, customOrder? }` → freezes a new baseline |
| Goals | `GetGoals` / `SaveGoal` / `ArchiveGoal` / `AddGoalContribution` | | |

Old endpoints are removed once the new pages replace them, at the end of Phase 3 (D1).

### 4.6 Sync and webhook design

**Sync loop** (`TransactionSyncService.SyncAsync(itemId, trigger)`), safe to run twice:

```csharp
var cursorAtStart = item.TransactionsCursor;
var cursor = cursorAtStart;
var added = new List<PlaidTxn>(); var modified = new List<PlaidTxn>(); var removed = new List<string>();
for (var attempt = 0; ; )
{
    try
    {
        do
        {
            var page = await plaid.TransactionsSyncAsync(token, cursor, count: 500);
            added.AddRange(page.Added); modified.AddRange(page.Modified); removed.AddRange(page.Removed.Select(r => r.TransactionId));
            cursor = page.NextCursor;
            if (!page.HasMore) break;
        } while (true);
        break;
    }
    catch (PlaidException e) when (e.Code == "TRANSACTIONS_SYNC_MUTATION_DURING_PAGINATION" && attempt++ < 3)
    {
        cursor = cursorAtStart; added.Clear(); modified.Clear(); removed.Clear();   // restart the whole pass
    }
}
// one DB transaction:
//  1. upsert added + modified by PlaidTransactionId (never overwrite *Source = User fields)
//  2. for each added with PendingTransactionId: copy category, treatment, notes, splits and goal/debt links from the pending row
//  3. soft-delete removed (RemovedAt = now)
//  4. classify new rows (rules → transfer pairs → PFC → refunds)
//  5. item.TransactionsCursor = cursor; item.LastSyncedAt = now; item.Status = Healthy; write SyncRun
```

Accounts and balances refresh in the same run (`/accounts/get`, included with Transactions, unlike the paid `/accounts/balance/get`). Linked debts take their new balance from this (D4).

**Retries:** Polly policy on the Plaid `HttpClient`: exponential backoff with jitter (1 s, 4 s, 16 s) for HTTP 429, 5xx, `RATE_LIMIT_EXCEEDED`, `INSTITUTION_DOWN`, `INSTITUTION_NOT_RESPONDING`, `PLANNED_MAINTENANCE`. Queue messages that still fail go back on the queue with visibility delay; after 5 dequeues, poison queue + `Status = Error`.

**"Sync now" rate limit:** at most once per Item per 10 minutes (`LastSyncRequestedAt`), and 6 per user per hour. It never calls `/transactions/refresh`, a paid add-on (D4).

**Webhook endpoint:** `POST https://robsmitha.com/api/PlaidWebhook?tenant=robsmitha`, through the Static Web App to the linked Function App (D12).

1. **Tenant:** Plaid won't send the `___tenant___` header that `FunctionsWorkerHeaderStrategy` needs (`robsmitha.com/server/Middleware/MuliTenantFunctionsWorkerMiddleware.cs:40-50`). Read the tenant from the `tenant` query string, with a query-string strategy for this one function.
2. **Verify** the `Plaid-Verification` JWT: header `alg` must be `ES256`; fetch the key for `kid` from `/webhook_verification_key/get` (cache by `kid`); verify the signature; reject if `iat` is older than 5 minutes; compare `request_body_sha256` with SHA-256 of the raw body.
3. **Store** a `PlaidWebhookEvent` (unique on body hash, so a retried delivery is a no-op) and return 200 within Plaid's timeout.
4. **Route** by `webhook_type` / `webhook_code`:

| Webhook | Action |
|---|---|
| `TRANSACTIONS` / `SYNC_UPDATES_AVAILABLE` | Enqueue `SyncItem(trigger: Webhook)` |
| `TRANSACTIONS` / `INITIAL_UPDATE`, `HISTORICAL_UPDATE`, `DEFAULT_UPDATE` | Ignore (sync covers them) |
| `ITEM` / `ERROR` | `Status = LoginRequired` for login-type codes (`ITEM_LOGIN_REQUIRED`, `ACCESS_NOT_GRANTED`, `NO_ACCOUNTS`, `INSUFFICIENT_CREDENTIALS`), else `Error`; save `ErrorCode` |
| `ITEM` / `LOGIN_REPAIRED` | `Status = Healthy`, enqueue sync |
| `ITEM` / `PENDING_EXPIRATION`, `PENDING_DISCONNECT` | `Status = PendingExpiration`, save `consent_expiration_time` |
| `ITEM` / `USER_PERMISSION_REVOKED`, `USER_ACCOUNT_REVOKED` | `Status = Disconnected`; stop syncing |
| `ITEM` / `NEW_ACCOUNTS_AVAILABLE` | Flag the Item so the UI offers "Add new accounts" (update mode with account selection) |
| `ITEM` / `WEBHOOK_UPDATE_ACKNOWLEDGED` | Log |

Existing Items get the webhook URL through `/item/webhook/update` during migration (Phase 1).

**Link tokens** (server only): `add` mode sends `products: ["transactions"]`, `transactions.days_requested: 365` (D13), `webhook`, `redirect_uri`, and `account_filters` for credit cards, checking and savings. `reconnect` mode looks up the token server-side by `itemId`. `accounts` mode adds `update.account_selection_enabled: true`.

---

## 5. Patterns borrowed from thejourneyfi

Each is a pattern to port to C#; no code is copied as-is.

| Pattern | Source | How it lands here |
|---|---|---|
| Token never leaves the server; encrypted at rest; read only by a server-side helper; deleted when the Item is deleted | `thejourneyfi.com/supabase/migrations/20261023000001_plaid.sql:3-8, 142, 160-171, 197-211` | `IAccessTokenProtector` (ASP.NET Data Protection, keys in Blob + Key Vault); only `PlaidService` decrypts; cascade delete |
| Link token modes `add` / `reconnect` / `accounts`; update mode looks up the token by item id | `thejourneyfi.com/supabase/functions/plaid-link-token/index.ts:1-58` | `CreatePlaidLinkToken` (§4.5) |
| `account_filters`, `days_requested`, OAuth `redirect_uri` per origin (Liabilities left out, D4) | `plaid-link-token/index.ts:14-19, 40-47`; `_shared/rules.ts:167-187` | Same request shape |
| Duplicate bank check by institution + account name/mask, before exchange | `plaid-exchange/index.ts:26-30`; `_shared/rules.ts:46-65` | `DuplicateItemDetector` in `ExchangePlaidPublicToken` |
| Remove the Plaid Item if saving fails after exchange (no orphaned, billed Items) | `plaid-exchange/index.ts:53-56` | Same try/catch in the exchange handler |
| Save item + accounts in one transaction | `20261023000001_plaid.sql:121-157` | One EF transaction |
| Remove at Plaid first; treat `ITEM_NOT_FOUND` as already removed | `plaid-remove/index.ts:13-26` | `RemoveConnection` |
| "Needs login" is a status, not a failure; refresh returns `login_required` | `plaid-refresh/index.ts:28-35` | Sync writes `Status`; UI shows Reconnect |
| Error classification: login codes vs. temporary vs. other; Plaid's message stays in logs | `_shared/rules.ts:10-31` | `PlaidErrorClassifier` |
| Pin `Plaid-Version`; typed client; one `PlaidError` with type, code, status | `_shared/plaid.ts:15-16, 35-41, 84-107` | `PlaidService` sends `Plaid-Version: 2020-09-14` |
| Institution logo and color via `include_optional_metadata`, validated | `_shared/plaid.ts:113-118`; `_shared/rules.ts:155-165` | Cached on the Item (fixes B12) |
| Paginated `/transactions/get` with a cap | `plaid-transactions/index.ts:37-46` | Stopgap fix for B15 in Phase 0 |
| One bank failing doesn't block the rest; return `unavailable` list | `plaid-transactions/index.ts:48-61` | `GetBudgetMonth` reports stale banks alongside numbers |
| Plaid script loaded once, never removed; token fetched on click, not on mount; pending Link saved for OAuth resume | `thejourneyfi.com/src/composables/usePlaidLink.ts:1-35, 88-124` | New `usePlaidLink` composable (fixes B10) |
| Plaid PFC → app categories map, both v1 and v2 codes; card payments, transfers, loan disbursements, tax refunds skipped | `thejourneyfi.com/src/services/bankFill/categoryMap.ts:15-133` | Seed `PlaidCategoryMap` |
| Merchant key normalization ("TRADER JOE S #552" = "Trader Joe's #103") | `src/planning/transactions/place.ts:7-13` | `MerchantKey` column, rules, recurring detection |
| Transfer pairing: equal and opposite legs on two accounts within N days, only for transfer-like categories | `src/planning/transactions/place.ts:27-57` | Classifier step 3 |
| Refund only from a merchant you bought from; nets against the category | `src/planning/transactions/place.ts:223-226` | Classifier step 5 |
| Paycheck detection: median gap → weekly / biweekly / semimonthly / monthly; biweekly spotted by 3-paycheck months | `src/planning/bankFill/income.ts:11-27` | `DetectIncomeStreams` |
| Bonus split from regular pay (amount > k × median) | `src/planning/bankFill/income.ts:33-61` | Extra paychecks / bonuses shown separately |
| Pace by day of month; fixed vs. flexible vs. uneven category kinds | `src/planning/budget/budget.ts:99-117`; `src/services/budget/categories.ts:17-41` | `CategoryGroup`, pace rule (§4.4) |
| "Just this one" vs. "always for this store" choices | `src/services/budget/watch.ts:103-134` | Recategorize dialog with "Create rule" checkbox |
| Pure rules files, unit-tested without network | `_shared/rules.ts:1-6` | Calculators in `Elysian` with tests in `Elysian.Tests` |
| Avalanche ordering and "payment below interest" warning | `src/planning/engines/debt/debt.ts:80-109` | `DebtPayoffCalculator` (extended to full multi-debt schedule + snowball) |
| Status chips + consent-ending-soon label + Reconnect button per bank | `src/components/console/LinkedBank.vue:20, 60-64, 142-144` | Accounts & connections mockup |

Not borrowed: thejourneyfi deliberately **doesn't store transactions** (`plaid-transactions/index.ts:5-7`). That suits a planning tool, but a budget tracker needs stored rows to keep your edits, run rules and show trends, so this plan stores them.

---

## 6. UI direction and mockups

**Stack recommendation: keep Vue 3 + Vuetify 3 + Pinia.** Everything in the mockups maps to Vuetify components (`v-progress-linear`, `v-data-table-server`, `v-chip`, `v-dialog`, `v-slider`). Add:

- **site-wide light and dark mode through Vuetify's theme system** (§6.1), built once in the app shell rather than per page;
- **`vue-chartjs` + Chart.js** (or ApexCharts) for the trend and payoff charts, with series colors read from the theme;
- `date-fns` instead of `moment` (deprecated) as pages are touched.

The mockups use Tailwind only because they're throwaway static files. Their color variables stand in for the Vuetify theme keys in §6.1, and the toggle in their top bar stands in for the one site-wide toggle in `AppBar.vue`.

### 6.1 Site-wide theming (Vuetify)

**Goal:** one light/dark setting for the whole site, owned by Vuetify. Components never pick colors themselves; they ask the theme. Adding or changing a theme happens in one file.

**Where things stand** (`clientapp`, Vuetify 3.5.8):

- One dark-only theme, `portfolio`, in `src/plugins/vuetify.ts:22-61`.
- Most components already read the theme: there are 386 uses of `rgb(var(--v-theme-…))`, `text-*`/`bg-*` theme classes and `color="…"` props. These adapt automatically once a light theme exists.
- About 200 hardcoded hex/rgb colors. Most are decorative: `components/HelloWorld.vue` (57, landing page) and `components/Home/GradientArt.vue` (43). The rest are scattered in small numbers: `PageHero.vue` (4), `account.vue` (6), `SearchField.vue` (5), `CtaPanel.vue` (5), and others.
- About 30 `color="white"` / `text-white` / `bg-white` and 34 `rgba(255,255,255,…)` / `rgba(0,0,0,…)` uses. Most sit on the dark hero band, which is fine as long as the band stays dark.
- The custom theme keys are named after literal colors (`navy`, `light-navy`, `lightest-navy`, `slate`, `light-slate`, `lightest-slate`). In a light theme, "navy" would be near-white, which is confusing.

**Design:**

1. **Two theme definitions with the same keys** in `plugins/vuetify.ts`: `portfolioDark` (today's values, unchanged) and `portfolioLight`. Each theme also sets its own `variables` (border and emphasis opacities).
2. **Semantic keys added alongside the old ones.** The old keys stay in both themes so nothing breaks, and get migrated gradually:

   | New semantic key | Replaces | Dark | Light |
   |---|---|---|---|
   | `background` | `navy` | `#0a0a0c` | `#f6f6f8` |
   | `surface` | `light-navy` | `#151517` | `#ffffff` |
   | `surface-raised` | `surface-light` | `#1c1c1f` | `#f1f1f4` |
   | `border` | `lightest-navy` | `#2a2a2e` | `#e2e2e7` |
   | `text-high-emphasis` (Vuetify built-in, reads `on-background`) | `lightest-slate` | `#eaeaef` | `#18181b` |
   | `muted` | `light-slate` | `#aeaeb6` | `#3f3f46` |
   | `subtle` | `slate` | `#8a8a93` | `#62626c` |
   | `primary` | – | `#CF8E6D` | `#A65A34` |
   | `success` / `warning` / `error` / `info` | `green` / `amber` / `error` / `info` | `#6AAB73` / `#f6c177` / `#ff6b6b` / `#56A8F5` | `#28783A` / `#966200` / `#C42626` / `#1F67B8` |
   | `chart-1` / `chart-2` / `chart-3` | – | `#3F8FDB` / `#CC7340` / `#A86BC4` | `#2F6FB8` / `#B0663F` / `#8C4A9E` |
   | `hero-ink` / `hero-shade` | white/black literals on the hero band | `#ffffff` / `#07090c` | same (the hero band stays dark in both themes; its three gradients stay in `PageHero.vue` as decorative art) |

   Vuetify 3.5 generates only a bare class (`.on-surface`) for color names that start with `on-`, never `text-on-*` or `bg-on-*`, so new text colors use plain names (`muted`, `subtle`, `hero-ink`). The light values are the ones in the mockups. The chart colors passed a colorblind-safety and contrast check against each theme's surface.
3. **One preference: System, Light or Dark.** It lives in a small Pinia store (`store/theme.ts`, with plain helpers in `plugins/theme.ts`), is saved to `localStorage`, and is applied through Vuetify's `theme.global.name`. "System" listens to `matchMedia('(prefers-color-scheme: dark)')` and switches live. Vuetify 3.5 has no built-in "system" theme. If you upgrade Vuetify later, check whether its built-in option can replace this listener.
4. **No flash on load:** `plugins/vuetify.ts` reads the saved preference (and the OS setting) synchronously and passes it as `defaultTheme`, so the first paint is already in the right theme.
5. **One toggle,** in `layouts/default/AppBar.vue`: a three-option menu (System / Light / Dark). No page has its own toggle.
   **Default for visitors who haven't chosen: Dark** (the site's current look). The landing page hero (`HelloWorld.vue`) isn't light-ready yet: in light mode its pastel background loses the white title. Switch `DEFAULT_PREFERENCE` in `plugins/theme.ts` to `system` once that page gets its light pass.
6. **Component rules (for new budget pages, and for old ones as they're touched):**
   - Colors come only from Vuetify props (`color="primary"`, `bg-color="surface"`), theme classes (`bg-surface`, `text-muted`, `text-high-emphasis`, `border-border`), or `rgb(var(--v-theme-<key>))` in scoped CSS.
   - No hex, `rgb()` or named colors in component files. Decorative art (`GradientArt.vue`, the landing page) is exempt but moves its colors into theme keys when it's next edited.
   - Status always uses `success`/`warning`/`error` with an icon and label, never color alone.
   - Charts read `chart-1…3`, `subtle` (axes) and `border` (grid) from `useTheme().current.value.colors`, and redraw when the theme changes.
   - Defaults for shared components (chip variant, card border, button rounding) go in `createVuetify({ defaults })` instead of being repeated on each page.
7. **Guardrail:** `npm run lint:theme` (`clientapp/scripts/check-theme-colors.mjs`, no new dependencies) fails on hex, numeric `rgb()`/`rgba()`, and white/black props or classes in the finance components and pages. New budget pages get added to its list.

| # | File | Shows |
|---|---|---|
| 1 | [`mockups/dashboard.html`](mockups/dashboard.html) | Connection banner, safe-to-spend, income (2 of 2 paychecks), committed outflows, month pace, top categories, upcoming bills |
| 2 | [`mockups/budget.html`](mockups/budget.html) | Month picker, income vs. assigned, categories grouped Fixed / Flexible / Non-monthly with pace markers, trend chart |
| 3 | [`mockups/transactions.html`](mockups/transactions.html) | Search and filters, pending badges, treatment chips (card payment, transfer, refund), recategorize with "always" rule, split dialog |
| 4 | [`mockups/accounts.html`](mockups/accounts.html) | Per-bank status (Healthy / Needs attention / Expiring), last sync, Sync now with cooldown, Reconnect, Remove with keep-history choice |
| 5 | [`mockups/debt.html`](mockups/debt.html) | Debts with source badges, avalanche vs. snowball comparison, balance chart, what-if slider, plan vs. actual |
| 6 | [`mockups/goals.html`](mockups/goals.html) | Sinking funds with required monthly, pace status, linked account, annual reset |

All six share one fake data set (November 6, 2026, biweekly pay on Nov 6 and Nov 20) so the numbers agree across screens.

---

## 7. Implementation plan

Order: stop the bleeding, then connection reliability, then the budget redesign, then debt, then goals. Each phase ships on its own, behind the existing routes until the new pages are ready. Every Elysian change means a NuGet version bump and a package update in `robsmitha.com/server` (aspensmitha.com stays pinned, D1).

Size: S ≈ ½ day, M ≈ 1–2 days, L ≈ 3–5 days.

### Phase 0: Hotfixes and security (no schema changes)

| Task | Size | Done when |
|---|---|---|
| 0.1 Stop returning access tokens: drop `AccessToken` from `ExpiredAccessItem`; return `institutionAccessItemId` instead (B1) | S | No response body contains `access-` (automated test greps responses) |
| 0.2 `CreateFinancialLinkToken` takes `institutionAccessItemId`, looks up the token server-side with an ownership check (B2) | S | Calling it with another user's id → 403 |
| 0.3 Paginate `/transactions/get` (`count: 500`, loop on `offset` until `total_transactions`) (B15) | S | Unit test with a fake 1,250-transaction response returns 1,250 rows |
| 0.4 Fix `BudgetService` bugs: scope removal by `BudgetId` (B21), null checks (B25), idempotent exclude (B24) | S | Tests: editing budget A leaves budget B's categories intact; excluding twice → 200 |
| 0.5 Budget dialog: don't drop expired banks; fix `.value` on Pinia state (B22, B23) | S | Saving a budget with an expired bank keeps its `BudgetAccessItem` |
| 0.6 Accounts page resilience: `Item` never null in the model; institution lookup inside `try`; UI guards (B6, B7, B13) | S | A bank returning `INSTITUTION_DOWN` shows a "Temporarily unavailable" card; the rest render |
| 0.7 Ownership checks on all budget queries and commands (B26) | M | Tests: another user's `budgetId` → 404 (not found, so ids don't reveal that a budget exists); adding someone else's bank to a budget → 403 |
| 0.8 `FinancialServiceException` null-safety; `Plaid-Version` header; map `balances`, logo, color (B12, B14) | S | Balances and logos visible on `/accounts` |
| 0.9 Upgrade `robsmitha.com/server` to the current Elysian version (B32) | S | Builds and runs against the latest package |
| 0.10 **Site-wide theme foundation** (§6.1): `portfolioDark` + `portfolioLight` with semantic keys, System/Light/Dark preference in `store/theme.ts`, one toggle in `AppBar.vue`, no-flash startup | M | Switching in the app bar re-themes every page with no reload; "System" follows an OS change live; preference survives reload; no flash of the wrong theme |
| 0.11 Theme cleanup of existing finance pages: replace literals in `account.vue`, `budget.vue`, `AccountList.vue`, `PageHero.vue` (hero keys) with theme keys; add the `lint:theme` guardrail for finance folders | S | `grep` finds no hex or `white` literals under `components/Financial/` and the finance pages; both themes pass a contrast check on each page |

### Phase 1: Connection reliability and stored transactions

| Task | Size | Done when |
|---|---|---|
| 1.1 Encrypt tokens: `IAccessTokenProtector`, migration to `AccessTokenCiphertext`, drop plaintext column (B3) | M | DB column holds ciphertext; tokens decrypt only inside `PlaidService` |
| 1.2 Schema: new columns on `InstitutionAccessItem`; `FinancialAccount`, `Transaction`, `TransactionSplit`, `SyncRun`, `PlaidWebhookEvent` | M | Migration applies cleanly to a copy of prod |
| 1.3 `TransactionSyncService` with cursor, pagination restart, upsert, pending→posted carry-over, soft-delete of `removed` | L | Tests with recorded Plaid sandbox fixtures: running sync twice yields identical rows; a pending→posted pair keeps its category; `removed` rows drop out of totals |
| 1.4 Storage queue `plaid-sync` + `SyncItem` QueueTrigger + `NightlySync` timer (reuse the `AzurePlacementPublishQueue` and `CongressRefreshFunctions` patterns) | M | A queued message syncs an Item; poison messages set `Status = Error` |
| 1.5 Polly retry/backoff for transient Plaid errors | S | Fake 429 then 200 → one successful sync, three log lines |
| 1.6 `PlaidWebhook` endpoint: tenant route, JWT verification, event store, routing table (§4.6) | L | Sandbox `/sandbox/item/fire_webhook` for `SYNC_UPDATES_AVAILABLE` and `ITEM_LOGIN_REQUIRED` updates the Item within a minute; a tampered body → 401 |
| 1.7 `/item/webhook/update` for existing Items; link tokens include `webhook`, `redirect_uri`, `days_requested: 365` | S | `/item/get` shows the webhook URL for every Item |
| 1.8 Connection endpoints: `CreatePlaidLinkToken` (modes), `ExchangePlaidPublicToken` (duplicate check, cleanup on failure), `GetConnections`, `SyncConnection` (rate-limited), `CompleteReconnect`, `RemoveConnection` (keep-history option), `UpdateAccountSettings` | L | Sandbox walkthrough: link, duplicate rejected, `reset_login` → Needs attention → Reconnect → Healthy, Sync now twice → second is 429, Remove → Item gone at Plaid |
| 1.9 Front end: `usePlaidLink` composable (load once, token on click, OAuth resume page), new Accounts & connections page per mockup 4 | L | Manual test on sandbox and one real OAuth bank |
| 1.10 Backfill: sync every existing Item (initial 2-year pull), migrate `TransactionCategory`/`BudgetExcludedTransaction` onto stored rows by `transaction_id` | M | Old budgets show the same totals as before (minus the B15/B17 corrections), with a diff report |
| 1.11 Switch existing budget pages to read from SQL instead of Plaid (B18) | M | `/spending` loads in under 1 s with 12 months of budgets |
| 1.12 Retire receivables (D6): remove the account income pages, components, store, service and 8 endpoints | S | `/account/:id/*` routes are gone; the build has no references to `IncomeSource` outside Elysian's entities |

### Phase 2: Transactions and categorization

| Task | Size | Done when |
|---|---|---|
| 2.1 User-scoped `Category` (migrate global names per user), default set, archive/merge (B27, B28) | M | Each tenant/user sees only their categories |
| 2.2 Seed `PlaidCategoryMap` from thejourneyfi's map (v1 + v2 codes), with treatments for card payments, transfers, income, loan disbursements | S | Every `LOAN_PAYMENTS_CREDIT_CARD_PAYMENT` in your history is `CardPayment` |
| 2.3 `TransactionClassifier`: rules → transfer pairs → PFC → refunds → default (§4.4), run on sync and on demand | L | Table-driven tests: AMEX payment on both legs, Amazon refund, Zelle transfer, paycheck |
| 2.4 `CategoryRule` CRUD + "apply to past" + preview count | M | Creating "Publix → Groceries" recategorizes 40 past rows and every new one |
| 2.5 Split, notes, hide; bulk edit | M | Split total must equal the amount; totals reflect splits |
| 2.6 `GetTransactions` with search, filters and server paging | M | Search "amazon" across 2 years returns in under 300 ms |
| 2.7 Transactions page per mockup 3 | L | Recategorize with "always" creates a rule; pending rows show a badge and keep edits after posting |
| 2.8 Account budget roles (Spending / Income only / Savings / Ignore) | S | Checking deposits stop counting as negative spending |

### Phase 3: Budget redesign

| Task | Size | Done when |
|---|---|---|
| 3.1 `BudgetMonth` + `BudgetTarget`, auto-create the current month from last month's targets; migrate old `Budget` rows | M | Opening December creates it with November's targets |
| 3.2 `IncomeStream` + `DetectIncomeStreams` (median gap, biweekly 3-paycheck detection) + manual override | M | Your payroll is detected as biweekly; January 2027 shows 3 expected paychecks |
| 3.3 `BudgetCalculator`: spending, income received/expected, committed, safe-to-spend, unassigned, pace per category | M | Unit tests with the mockup data set reproduce every number on mockups 1 and 2 |
| 3.4 `GetBudgetMonth`, `SaveBudgetTargets`, `CopyBudgetTargets`, `GetSpendingTrends` | M | |
| 3.5 Optional rollover per category | S | Unspent $50 in Dining adds $50 to next month's target when enabled |
| 3.6 Recurring detection (`MerchantKey` cadence, amount tolerance) + upcoming list | M | Netflix, Spotify, Xfinity, Duke Energy detected with next dates |
| 3.7 Dashboard (mockup 1) and Monthly budget (mockup 2) pages, built only from theme keys (§6.1) | L | Both pages look right in both themes with no page-level theme code |
| 3.8 Over-budget / over-pace alerts (in-app first; email via the existing Resend service later) | S | |

### Phase 4: Debt payoff roadmap

| Task | Size | Done when |
|---|---|---|
| 4.1 `Debt` entity with promo APR fields (D9); balance from the linked card account on each sync; APR, minimum and due day entered by hand (D4) | M | AMEX and BofA balances update after a sync; hand-entered APRs survive it |
| 4.2 Promo APR handling in the calculator (D9) | S | Test: a 0% promo ending in month 4 switches to the regular APR in month 5; deferred-interest warning fires when the balance won't clear in time |
| 4.3 `DebtPayoffCalculator` (§4.4), avalanche + snowball + custom, what-if, warnings | M | Tests: single debt matches the standard amortization formula; known 3-card case matches a spreadsheet to the cent; payment < interest → "never" |
| 4.4 `DebtPlan` with frozen baseline; `GetDebtPlan`, `SaveDebtPlan` | S | |
| 4.5 Plan vs. actual: link `CardPayment` transactions to debts; balance vs. baseline; on-track/behind | M | A month with a $900 payment against a $1,200 plan shows "Behind by $300" |
| 4.6 Debt page (mockup 5); `MonthlyAmount` feeds safe-to-spend | L | |

### Phase 5: Savings goals

| Task | Size | Done when |
|---|---|---|
| 5.1 `SavingsGoal` + `GoalContribution`; `GoalCalculator` (§4.4) | M | Property taxes: $6,000 due Mar 31 with $3,550 saved → $490/month, "On track" |
| 5.2 Contributions from linked account balance, from transfers (`GoalContribution` treatment), or manual | M | A $490 transfer to Ally tagged to the goal counts once |
| 5.3 Cycle end: reset or roll over; history kept | S | On Apr 1 the property-tax goal starts a new year at $0 (or with the surplus) |
| 5.4 Goals page (mockup 6); goal contributions feed safe-to-spend | M | |

### Testing approach

- **Unit (Elysian.Tests, xUnit):** classifier, calculators, webhook verifier, merchant key, pay frequency detection. Pure functions, no network, as thejourneyfi does with `rules.ts`.
- **Integration:** Plaid **sandbox** (`user_good`, `/sandbox/item/reset_login`, `/sandbox/item/fire_webhook`, `/sandbox/transactions/create` for custom transactions) against a local SQL database.
- **Regression:** for one past month, export your Excel total and assert the app's spend total matches it after Phase 2.

---

## 8. Decisions (answered 2026-11-06)

These override anything earlier in this document that disagrees.

| # | Question | Decision | What changes |
|---|---|---|---|
| D1 | aspensmitha.com's budget feature | Not in use | No backward-compatibility constraint. Old endpoints are removed once the new pages replace them (end of Phase 3). aspensmitha.com stays pinned to Elysian 0.0.50. |
| D2 | Which accounts count | Link **BofA checking**; bills paid from checking **count** as spending | Checking gets the `Spending` role (it also feeds paycheck detection). Card payments made from checking are excluded by the card-payment category and transfer pairing, so nothing is counted twice. The Excel regression test (§7) compares only the card accounts, since your sheet never included checking. |
| D3 | Paychecks per month | Count the paychecks that actually arrive. Hold one back only if a month would otherwise get just 1. | Biweekly pay always gives every calendar month at least 2 paydays, so the third paycheck counts as income in its month (and the dashboard calls it out). The one risk is an **early deposit**: a payday on a weekend or holiday can post on the last day of the previous month, leaving that month with 1. Rule: a paycheck counts in the month of its **scheduled payday** (from the income stream's schedule), not the day it posts. That way no month can drop to 1. |
| D4 | Plaid products and sync | No Liabilities. Automatic sync, as cheaply as the free trial plan allows | Only the Transactions product. Sync is driven by webhooks (`SYNC_UPDATES_AVAILABLE`), with a nightly catch-up and a rate-limited "Sync now" that calls `/transactions/sync`. `/transactions/refresh` (a paid add-on) is never called. Link tokens drop `optional_products: ["liabilities"]`; the `LIABILITIES` webhook row and `RefreshLiabilities` are dropped. **Debts:** the balance comes from the linked card's balance in `/accounts/get` (included with Transactions); APR, minimum and due day are entered by you. Check your Plaid dashboard for the trial plan's Item limit before linking more banks. |
| D5 | Removing a bank | Keep history by default | `RemoveConnection` defaults to `keepHistory: true` (soft delete). |
| D6 | Receivables ("Income sources") | Retire | New task 1.12: remove the `/account/:id/income` and `/account/:id/transactions` pages, `IncomeSources.vue`, `IncomeTransactions.vue`, `SaveIncomeSourceDialog.vue`, `store/income.ts`, `income.service.ts`, the "Open dashboard" button in `AccountList.vue`, and the 8 income endpoints. The `IncomeSource`/`IncomePayment` tables stay, unused, until a cleanup migration after Phase 3. Bugs B29–B31 become won't-fix. |
| D7 | Pending charges in totals | Count them | "Spent so far" includes pending. When a pending charge posts, it replaces itself, so nothing is double-counted (§4.6). |
| D8 | Debt progress | Net balance reduction | As designed in §4.4: compare actual balances to the plan's frozen baseline. |
| D9 | Promotional APRs | None today; support them | `Debt` gets `PromoApr` (nullable), `PromoEndsOn` (nullable) and `IsDeferredInterest`. The simulation uses the promo rate until its end date, then the regular APR. Avalanche order uses each month's current rate. If deferred interest is set, the plan warns when the balance won't be paid by the promo end date. |
| D10 | Where goal money lives | One shared savings account; also support one account per goal | `SavingsGoal.FundingMode`: `Shared` (saved = tracked contributions; the account page shows "unallocated = balance − sum of goals" and warns if that goes negative) or `Dedicated` (saved = the account's balance). Your goals start as `Shared` on Ally Online Savings. |
| D11 | Notifications | In-app, with an email option that can be turned off | New `NotificationSettings` per user: in-app always on; `EmailEnabled` defaults to **off**, plus per-type switches (bank needs attention, over budget, goal behind). Email goes through the existing Resend service only when `EmailEnabled` is on and Resend is configured; otherwise it's skipped quietly and logged. |
| D12 | Webhook URL | Through the site: `robsmitha.com/api/...` | Webhook URL: `https://robsmitha.com/api/PlaidWebhook?tenant=robsmitha`. `/api/*` isn't behind a login in `clientapp/staticwebapp.config.json`, so Plaid can reach the linked Function App. Requests from Plaid don't carry the `___tenant___` header, so the tenant comes from the query string. The function is named `PlaidWebhook` rather than a generic `WebHook` so other webhooks can be added later. Local development can't receive webhooks: use `/sandbox/item/fire_webhook` with a dev tunnel, or trigger `SyncItem` by hand. New pages (`/dashboard`, `/transactions`, `/debt`, `/goals`) must be added to `staticwebapp.config.json` with `allowedRoles: ["authenticated"]`. |
| D13 | History on first link | 1 year | `transactions.days_requested: 365`. |

## 9. Working agreements (answered 2026-11-06)

| # | Topic | Agreement |
|---|---|---|
| N1 | Plaid environments | **Sandbox** for local development, **production** for deployed environments. |
| N2 | Git | Work happens on `main` in each repo. Claude makes no commits; changes are left in the working tree for review. |
| N3 | Elysian releases | You push the `v*` tags. Each phase ends with the version to tag (Phase 0: **v0.0.51**) and the matching `PackageReference` bump in `robsmitha.com/server/ElysianFunctions.csproj`. |
| N4 | Database migrations | You run them. Each phase that changes the schema lists its migrations. |
| N5 | Encryption keys | **No Key Vault.** The access-token encryption key lives in the Function App's application settings (and local user secrets for development). Phase 1.1 uses AES-GCM with that key, with a key id stored next to each ciphertext so the key can be rotated later. |

## 10. Progress

### Phase 0: done in the working tree (2026-11-06), not committed

| Task | Status |
|---|---|
| 0.1 No access tokens in responses | Done. `ExpiredAccessItem` carries the bank id; test checks serialized output has no token. |
| 0.2 Link token by bank id | Done. `CreateFinancialLinkToken?institutionAccessItemId=` looks the token up for the signed-in user (404 otherwise). |
| 0.3 Paginate `/transactions/get` | Done. 500 per page up to `total_transactions` (cap 10,000), duplicates dropped; tested with 1,250. |
| 0.4 BudgetService bugs (B21, B24, B25) | Done, with tests. Adding an existing category now updates its estimate instead of duplicating it. |
| 0.5 Expired banks kept on save (B22, B23) | Done server-side: budgets list every bank with a status. B23 couldn't trigger (no "All" option exists), fixed anyway. |
| 0.6 Accounts page resilience (B6, B7, B13) | Done. Shared `AccessItemLoader` returns every bank with `status` (`healthy`, `login_required`, `unavailable`, `error`) and a message; the card shows it. Also fixed two crashes found while testing: the accounts page broke when the link-token or accounts request failed. |
| 0.7 Ownership checks (B26) | Done in `BudgetService`, with tests. |
| 0.8 Error null-safety, `Plaid-Version`, balances, logo, color (B12, B14) | Done, with tests. |
| 0.9 Function App on current Elysian | `PackageReference` set to 0.0.51; builds against a local 0.0.51 package. Needs your v0.0.51 tag to restore normally. |
| 0.10 Theme foundation | Done. Verified in the browser: switching re-themes pages instantly, the choice persists, the app bar stays readable on the home hero. |
| 0.11 Finance page cleanup + guardrail | Done. `npm run lint:theme` passes. |
| Also | Removed the dead `LoadTransactionsCommand` (B20). |

Not covered yet: no real Plaid sandbox call has been made (the Function App wasn't run against sandbox); see the testing checklist in the hand-off.

### Phase 1: done in the working tree (2026-11-06), not committed

Elysian **v0.0.52** (148 tests pass, 39 new), migration `AddPlaidSync` (SQL: `docs/migrations/phase-1-AddPlaidSync.sql`).

| Task | Status |
|---|---|
| 1.1 Encrypted tokens | Done. AES-GCM with `PlaidSettings:TokenEncryptionKey` (32 bytes, base64) and a key id for rotation. Plaintext tokens are encrypted the first time each bank is read after deploy, then the plaintext column is emptied. A later migration drops the `AccessToken` column. |
| 1.2 Schema | Done: new `InstitutionAccessItem` columns, `FinancialAccount`, `BankTransaction`, `SyncRun`, `PlaidWebhookEvent`. `TransactionSplit` moves to Phase 2 with categories. Existing banks start as `Healthy`. |
| 1.3 Sync engine | Done (`TransactionSyncService`): cursor per bank, full pass read before writing, restart on `TRANSACTIONS_SYNC_MUTATION_DURING_PAGINATION`, removed rows soft-deleted, categories and exclusions follow a pending charge to its posted id. |
| 1.4 Queue and timer | Done: `plaid-sync` queue on the Function App's own storage (`AzureWebJobsStorage`), `SyncPlaidItem` queue trigger (5 tries, then poison), `NightlyPlaidSync` at 09:00 UTC (also flags consent ending within 14 days). |
| 1.5 Retries | Done: `PlaidRetryHandler` retries 429/5xx and temporary Plaid error types (1s, 4s, 16s); never the one-time token exchange. |
| 1.6 Webhooks | Done: `POST /api/PlaidWebhook?tenant=robsmitha`, ES256 signature + body hash + 5-minute age check, stored once per body, routing per §4.6 (no Liabilities rows, D4). |
| 1.7 Webhook URL on existing banks | Done: each bank is pointed at `PlaidSettings:WebhookUrl` on its next sync. Link tokens carry `webhook`, optional `redirect_uri`, `days_requested: 365`, account filters. |
| 1.8 Connection endpoints | Done: `GetConnections`, `ExchangePlaidPublicToken` (duplicate check, Plaid cleanup on failure), `SyncConnection` (10-minute cooldown per bank, 6 per hour per person), `CompleteReconnect`, `RemoveConnection` (keep history by default), `UpdateAccountSettings`. |
| 1.9 Front end | Done: `usePlaidLink` (script once, token on click, OAuth resume at `/plaid-oauth`), new Accounts & connections page (status, Reconnect / Renew, Sync now with cooldown, choose accounts, remove dialog, account roles, sync activity). |
| 1.10 Backfill | Done without a script: opening the accounts page queues a first sync for any bank that has never synced, and the nightly job catches the rest. Existing categories and exclusions keep matching because posted transaction ids don't change. |
| 1.11 Pages read SQL | Done: budgets, budget list, transactions and bank lists read stored data; no page load calls Plaid. |
| 1.12 Receivables retired | Done: income pages, components, store, service and 8 endpoints removed. Tables stay. |

**Settings to add** (Function App application settings; user secrets locally):

| Setting | Production | Local |
|---|---|---|
| `PlaidSettings:TokenEncryptionKey` | new random 32-byte key, base64 | a different random key |
| `PlaidSettings:TokenEncryptionKeyId` | `k1` | `k1` |
| `PlaidSettings:WebhookUrl` | `https://robsmitha.com/api/PlaidWebhook?tenant=robsmitha` | leave empty (Plaid can't reach localhost) |
| `PlaidSettings:RedirectUri` | optional: `https://robsmitha.com/plaid-oauth`, also registered in the Plaid dashboard | leave empty |
| `AzureWebJobsStorage` | already set; if it uses managed identity, the identity needs **Storage Queue Data Contributor** | `UseDevelopmentStorage=true` with Azurite running |

### Phase 2: done in the working tree (2026-11-06), not committed

Elysian **v0.0.53** (182 tests pass, 34 new), migration `AddCategoriesAndRules` (SQL: `docs/migrations/phase-2-AddCategoriesAndRules.sql`, dry-run against the local DB inside a rolled-back transaction).

| Task | Status |
|---|---|
| 2.1 Per-person categories (B27, B28) | Done. `FinancialCategory` gains an owner, tenant, `SystemKey`, icon, group, order and archive flag. The migration gives each category to the people whose budgets use it (copying it when several did); unused ones go to everyone who has linked a bank. On first use each person's categories are matched to the defaults by name (Grocery → groceries, Rent → housing), and missing defaults are added once. Archive with optional merge (transactions, splits, rules and budget lines move). |
| 2.2 Plaid category map | Done, **in code** (`CategoryCatalog`) rather than the table §4.2 proposed: v1 and v2 codes by longest prefix, with treatments for card payments, transfers, income and loan disbursements. Per-person overrides are rules on the Plaid category. |
| 2.3 Classifier | Done (`TransactionClassifier`): your choice → rules → transfer pairs (card payment when a credit card is involved) → Plaid category → refunds from merchants you bought from → defaults. Choices made on the older budget pages (tags and exclusions) are adopted as your own. Runs after each sync and before pages read. |
| 2.4 Rules | Done: create from a transaction ("Always do this for …") or the API, preview count, apply to past, delete (hands those transactions back to the automatic rules). |
| 2.5 Splits, notes, hide, bulk | Done. Splits must add up to the amount; counted in each category. |
| 2.6 Search | Done: text (also amounts), month, account, category ("no category"), views with counts, counted total, paging. |
| 2.7 Transactions page | Done: `/transactions` per mockup 3, detail panel (bottom sheet on phones), bulk category/hide, Rules & categories dialog. |
| 2.8 Account roles applied | Done: only accounts set to "Spending" count toward budgets. |
| Older budget pages | Now read each transaction's own category and treatment: card payments and transfers move to Exemptions automatically; "exempt" hides a transaction everywhere; "restore" counts it as spending. |

Not changed: `TransactionCategory` and `BudgetExcludedTransaction` are no longer written; they're read once per transaction (adopted as your choices) and can be dropped after Phase 3.

### Phase 3: done in the working tree (2026-11-06), not committed

Elysian **v0.0.54** (213 tests pass, 31 new), migration `AddBudgetMonths` (SQL: `docs/migrations/phase-3-AddBudgetMonths.sql`; only new tables; dry-run against the local DB inside a rolled-back transaction).

| Task | Status |
|---|---|
| 3.1 `BudgetMonth` + `BudgetTarget` | Done. Opening this month or one up to a year ahead copies the latest earlier month's targets; past months without a budget stay empty. Old budgets become months once (each in the month it started; the latest wins), on first use, so there's no data migration step. Merging a category moves its targets. |
| 3.2 Paychecks | Done. Detection by median gap; biweekly told from semimonthly by 3-paycheck months and mid/end-of-month dates. When someone has no paychecks set up, steady ones (4+ deposits) are added automatically; removing one keeps it from coming back. Paychecks count by scheduled payday (D3); a deposit within 4 days is that paycheck; a payday 4+ days past with no deposit isn't counted. Other money treated as income counts when it arrives. Income can be typed in per month instead. |
| 3.3 `BudgetCalculator` | Done, pure, in `Budgeting/BudgetMath.cs`. Tests reproduce every number on mockups 1 and 2. **One difference:** spending with no category counts toward "spent" (the mockup left Venmo's $60 out); safe to spend is lower but honest. |
| 3.4 Endpoints | `GetBudgetMonth`, `SaveBudgetTargets`, `CopyBudgetTargets` (from a month, or the 3-month average rounded up to $5), `SetIncomeOverride`, `GetSpendingTrends`, `GetRecurring`, `GetIncomeStreams`, `SaveIncomeStream`, `RemoveIncomeStream`, `Get/SaveNotificationSettings`. The browser sends its date so "today" matches the time zone. |
| 3.5 Rollover | Done: target + carried − spent passes to the next month; overspending carries as a negative; a gap in saved months starts over. |
| 3.6 Recurring | Done: weekly to yearly cadences, steady vs. variable amounts (~), price changes, stopped charges drop off. Feeds "Coming up" and "will end over target". |
| 3.7 Pages | `/dashboard` (mockup 1) and `/budget` (mockup 2, `?month=2026-11`), theme keys only. Connection banner on the dashboard. `/spending` and `/budget/:id/*` redirect. Old budget pages, components, services and the 9 old budget endpoints are removed (D1). |
| 3.8 Alerts | In-app: over budget, over pace, will end over target, needs a category. `NotificationSettings` exists with email **off**; nothing sends email yet. |

Debt plan and goals are $0 "committed" until Phases 4 and 5, so safe to spend is currently income − spent.

Still in Elysian, unused by the site: the old budget commands and `BudgetViewModel`, and the `Budget`, `BudgetCategory`, `TransactionCategory`, `BudgetExcludedTransaction`, `IncomeSource`, `IncomePayment` tables. Candidates for a cleanup release once Phase 3 has run for a while.

### Phase 4: done in the working tree (2026-11-06), not committed

Elysian **v0.0.55** (228 tests pass, 15 new), migration `AddDebts` (SQL: `docs/migrations/phase-4-AddDebts.sql`; two new tables; dry-run against the local DB inside a rolled-back transaction).

| Task | Status |
|---|---|
| 4.1 `Debt` | Done. Every linked credit card and loan becomes a debt once; its balance is read from the account each time (so it follows every sync). APR, minimum, due day and promo terms are entered by hand and survive syncs; until they are, the plan uses 0% and a 2% (min $25) minimum, and the page asks for them. Manual debts can be added and deleted; linked ones can be left out of the plan. |
| 4.2 Promo APR (D9) | Done: the promo rate applies to months that start before the end date; avalanche re-sorts by each month's rate; deferred-interest warning when a balance is still owed in the month the promo ends. |
| 4.3 `DebtPayoffCalculator` | Done (`Budgeting/DebtMath.cs`): interest rounded to the cent each month, minimums first, extra in avalanche / snowball / custom order, freed minimums roll forward, 600-month cap. Warnings: plan below minimums, a minimum below its interest, never pays off. Tests: amortization formula ($5,000 at 18%, $249.62 → 24 months), the mockup's 3 cards' first month to the cent (hand-checked), promo switch, deferred interest, never. |
| 4.4 `DebtPlan` | Done: `GetDebtPlan?extra=`, `SaveDebtPlan` (freezes a new baseline from today's balances), `SaveDebt`, `RemoveDebt`. |
| 4.5 Plan vs. actual | Done, by balance (D8). **Deviation:** no balance-history table; a linked card's balance at a past month start is today's balance minus its posted transactions since then. Manual debts have no history, so past months use their planned balance. Card payments found = money into the debt's account treated as a card payment or transfer; a finished month that got less than the plan shows "$300 short of $1,200". Payments to manual debts can't be seen. |
| 4.6 Debt page | `/debt` (mockup 5): debts table, monthly amount, strategy cards (incl. custom order), what-if slider, balance-by-debt chart (3 categorical hues validated in both themes; more debts fold into "Other"), schedule table, plan vs. actual. The plan's monthly amount is now **committed** in the budget and dashboard from the month it started; the dashboard has a Debt plan card. |

### Phase 5: done in the working tree (2026-11-06), not committed

Elysian **v0.0.56** (243 tests pass, 15 new), migration `AddSavingsGoals` (SQL: `docs/migrations/phase-5-AddSavingsGoals.sql`; two new tables; starts with `SET QUOTED_IDENTIFIER ON` because of a filtered unique index, which `sqlcmd` otherwise rejects; dry-run against the local DB inside a rolled-back transaction).

| Task | Status |
|---|---|
| 5.1 `SavingsGoal`, `GoalContribution`, `GoalCalculator` | Done. Each month's amount = (target − saved at the start of the month) ÷ months left including this one, rounded up to the cent, so money added mid-month doesn't shrink it. Even pace is a straight line from the cycle's start to the due month; on track within 5% of the target. Test: $6,000 due Mar 31 with $3,550 saved → $490/month, on track (+$50). |
| 5.2 Contributions | Done: typed in (negative takes money out), or picked from transfers into savings accounts in the last 60 days. A transfer counts once even when both sides are tagged, and only toward one goal. Dedicated goals follow the account balance. **Deviation:** no `GoalContribution` treatment or `SavingsGoalId` on transactions; the contribution row points at the transaction instead, and the transfer stays a Transfer. |
| 5.3 Cycle end | Done: after the due date a repeating goal records the finished cycle in its history and starts the next one at $0 (Reset) or with the surplus (keep the extra); month-end due dates stay at month end. One-time goals show Funded or Past due. |
| 5.4 Page | `/goals` (mockup 6) with new/edit and add-money dialogs. D10: a warning when shared goals claim more than their account holds. Goals' monthly amounts are **committed** in the budget and dashboard (safe to spend now = income − debt plan − goals − spent); the dashboard has a Goals card. |

All five phases are now in the working tree. Cleanup left for later: the old budget commands and tables in Elysian (see Phase 3).
