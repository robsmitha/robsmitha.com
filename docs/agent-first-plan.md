# Agent-first budgeting: plan

Status: **built, not yet released** (2026-12-01). Progress and release steps are in §13. Builds on [`assistant-plan.md`](assistant-plan.md) (questions, shipped)
and [`assistant-actions-plan.md`](assistant-actions-plan.md) (one proposal with a confirm step, shipped). The ideas and
mockups are on the "Agent-First Budgeting" artifact page.

You say what you want in plain words. The agent fills in a page as a **draft**: every change listed, each with a
reason, nothing saved until you tap Apply. It handles requests the current forms can't express, such as a balance
transfer, payments on specific paydays, a card you keep using while paying it down, and "how much a month to finish
before the 0% ends".

Two rules for this work, from you:

1. **Everything new is on new pages.** Budget, Debt, Goals, Transactions, Dashboard and the Ask drawer keep working
   as they do today.
2. **One budget everywhere.** The new pages read and write the same tables as the old ones. A draft applied on a new
   page shows up on the old pages, and the other way round.

Category assignment doesn't change at all: Plaid's automatic category, your rules, and the ones you set by hand or
by confirming an assistant proposal keep the order they have today (`ClassificationSource`: `Auto`, `Rule`, `User`).
Nothing here touches `TransactionClassifier`. The new tools reuse `propose_recategorize` and `propose_rule` as they
are.

Repos: `Elysian` holds the logic (NuGet package; you push the tag). `elysian-platform/functions` adds the thin
endpoints. `robsmitha.com/clientapp` adds the pages.

---

## 0. Decisions

All decided 2026-12-01.

| # | Question | Decision |
|---|---|---|
| C1 | May the agent explain trade-offs? Today's prompt rules out credit advice | **Decided: yes**, in your own numbers only: interest paid, payoff dates, promo deadlines, losing the grace period. Still no recommending cards, lenders or products |
| C2 | Does the drawer change? | **Decided: no.** The drawer keeps prompt `budget-assistant-v2` and one proposal per answer. The new pages use a new prompt, `budget-planner-v1`, that can build a draft. Two prompts to maintain, but the drawer behaves exactly as it does now and its 21-question review set stays valid |
| C3 | How long a draft lasts | **Decided: 24 hours** (a single proposal stays at 15 minutes). The "did anything move" check still runs on Apply |
| C4 | What counts toward limits | **Decided:** building a draft is one question, applying it is one confirmed change. Sliders and toggles on a draft call the simulator directly and cost nothing |
| C5 | The plan-vs-actual shortfall on the old Debt page counts every payment, including the part that only covered new charges | **Decided: new pages only.** Leave the old field as it is, add net paydown as new fields and use them on the new pages. Switch the old page later if you want; that's a one-line change there |
| C6 | Do dated one-off payments count in the budget's set-aside for their month? | **Decided: yes.** The money is leaving that month. A range ("$2,500–3,000") counts at its low end |
| C7 | Where new card charges in a simulation come from | **Decided:** the card's recurring charges (already detected), unless you state an amount ("about $900 for health insurance") |
| C8 | A high limit for the owner's account | **Decided: 500 questions a day for your account**, through per-person limits (§11). Everyone else keeps the defaults |
| C9 | Keep a history of questions and answers | **Decided: yes**, stored on the server, for you to read back (§12) |
| C10 | Who can use the new pages | **Decided: the same as the drawer.** `BudgetRead` opens the pages and builds drafts; `BudgetWrite` applies one. No new permission |
| C11 | Model for the planner | **Decided: `claude-opus-5-5` at `medium` effort to start**, as its own settings (`Planner__Model`, `Planner__Effort`). Measure cost and quality with the review set before settling. The drawer keeps its setting |

---

## 1. Does "new pages, same budget" complicate anything?

Mostly no. The new work is additive: new tables, new nullable columns, new endpoints, new pages. **There is no
breaking change**, and nothing needs to be migrated or re-entered. Four places need care, because one set of data
now has two editors.

| # | Where | What happens | How it's handled |
|---|---|---|---|
| 1 | The old Debt page showing a plan that uses new features (a dated payment, a start month, a pay-off-by date) | Its schedule and dates are correct, because the server calculates them. But its form only knows "monthly amount + strategy", so it can't show or edit the extra parts | Its saves leave the new fields alone (rule in §3). One small addition to the old page: a line saying "This plan has scheduled payments and deadlines. Edit them on Plan" with a link. This is the only edit to an existing page |
| 2 | The Budget page's "committed" number | Today it's the plan's monthly amount. With start months and dated payments, the amount differs by month (December's lump sums, $705 from January) | It becomes that month's planned payments from the schedule. For every plan that exists today the number is identical. It only differs once a plan uses the new features, and then it's the right number |
| 3 | Saving a debt from the old dialog | The old client doesn't send the new fields | A missing field means "unchanged", never "cleared". Covered by a test |
| 4 | The shortfall check (C5) | A fix would change a number on an existing page | New fields next to the old one; the old page is untouched until you decide |

Everything else can't collide: drafts apply through the same services the pages use (`SaveTargetsAsync`,
`SaveDebt`, `SaveDebtPlan`, `BulkUpdateAsync`), so the stores on the old pages refresh the way they do after an
assistant action today.

---

## 2. The new pages

| Route | Page | What it's for |
|---|---|---|
| `/plan` | Plan | The agent's home. One input ("What do you want to plan?"), your open drafts, recent applied drafts with Undo, and notices from things being watched (§7) |
| `/plan/debt` | Payoff planner | The debt plan as a timeline: dated payments, new charges, each debt's start month and deadline, the 0% end marked. A draft renders here. Sliders and a compare view call the simulator |
| `/plan/budget` | Budget builder | A month's targets as a draft, each with a one-line reason ("3-month average $612"). "Build December from my last 3 months, dining under $400" |
| `/cards` | Cards | Each card's job (pay in full / paying down) and the monthly line: new charges, interest, payments, real change. "You paid $4,500; the debt went down $175" |
| `/views`, `/views/:id` | Views (later) | Dashboards built on request from a fixed set of blocks, saved and pinned |

Navigation: "Plan" and "Cards" join the budget links in `AppBar.vue`. The Ask button and drawer stay. When the
drawer gets a request that needs a draft ("set up my balance transfer plan"), it answers with a link to `/plan` with
the request filled in.

How a request flows on the new pages:

```mermaid
sequenceDiagram
  participant P as /plan page
  participant F as Functions
  participant E as Elysian
  participant C as Claude
  participant D as SQL

  P->>F: AskPlanner "…pay off the transfer before the 0% ends"
  F->>E: AskPlannerCommand [BudgetRead]
  E->>C: budget-planner-v1 + read tools + simulate + propose_*
  C->>E: simulate_debt_plan {…} (as many tries as it needs)
  C->>E: propose_debt, propose_debt_payment ×3, propose_debt_plan, propose_watch
  E->>D: save AssistantDraft + its AssistantActions (Proposed)
  E-->>P: answer, what it understood, questions, draft id
  Note over P: Page shows the draft. Sliders call SimulateDebtPlan (no model)
  P->>F: ConfirmAssistantDraft {draftId, without: [actionIds]}
  F->>E: [BudgetWrite] stale check, apply all in one transaction
  E-->>P: done + Undo (24 h) + pages to refresh
```

The safety model is unchanged: Claude can only propose, every number comes from a tool, the answer check rejects
numbers no tool returned, and only your tap on Apply writes anything.

---

## 3. Data changes (all additive)

One migration per phase, each with an idempotent script in `docs/migrations/`, as before.

**Debt plan: per-debt settings and dated payments**

| Change | Notes |
|---|---|
| `Debt.StartMonth` (date, null) | Payments to this debt start this month. Before it, only the minimum. Null = now (today's behavior) |
| `Debt.PayoffBy` (date, null) | The deadline, for example the day a 0% rate ends. The schedule warns when the plan misses it |
| `Debt.PlannedPayment` (money, null) | A fixed monthly payment to this debt from `StartMonth`, outside the strategy. Null = the debt shares `DebtPlan.MonthlyAmount` by strategy, as today |
| `Debt.ExpectedMonthlyCharges` (money, null) | New spending expected on this card each month while it's in the plan. Null = none (today's behavior) |
| New table `DebtPlanPayment` | A dated one-off payment: `DebtId`, `Date`, `Amount`, `AmountHigh` (null unless a range), `Note`. Multi-tenant, by user |

There's no "phase" table. A phase is what the schedule shows when one debt's start month follows another's payoff.

**Rule for old saves:** `SaveDebt` and `SaveDebtPlan` treat a new field that's missing from the request as
unchanged. The old Debt page keeps working on a plan that has them.

**Engine:** `DebtPayoffCalculator.Simulate` (in `Budgeting/DebtMath.cs`) gains an options argument carrying the
above. The existing signature stays as an overload. A parity test pins it: with every new field null and no dated
payments, the result equals today's to the cent. A new `Solve` returns the monthly payment that clears a debt by a
date, with or without a buffer month.

**Cards**

| Change | Notes |
|---|---|
| `FinancialAccount.CardJob` (null, `PayInFull`, `PayingDown`) | Credit accounts only. Null = not set, and nothing is flagged |
| No new table for the monthly line | It's calculated from posted transactions: charges (`Spending` + `Refund`), interest (the "Fees & interest" category), payments (`CardPayment`), and the change |
| `PlanVsActualModel` gains `NewCharges`, `Interest`, `NetPaydown`, `NetShortfall` | The existing `PaymentShortfall` is left alone (C5) |

**Drafts**

| Change | Notes |
|---|---|
| New table `AssistantDraft` | `AssistantDraftId` (Guid), `UserId`, `TenantId`, `Status`, `Summary`, `RequestJson`, `UnderstoodJson` (the chips: "Thursday = Dec 3"), `CreatedAt`, `ExpiresAt` (24 h), `ConfirmedAt`, `UndoUntil` |
| `AssistantAction.DraftId` (Guid, null) | Null for the drawer's single proposals, which work as today |
| New `AssistantAction.Kind` values | `Debt`, `DebtPayment`, `DebtPlan`, `CardJob`, `Watch`, and later `Goal`, `View` |

**Later:** `AssistantWatch` (§7) and `SavedView` (§8).

---

## 4. The planner: tools and prompt

A second entry point, `AskPlannerCommand`, next to `AskAssistantCommand`. It shares the loop, the limiter, the
answer checks and the usage table. It differs in the prompt, in allowing several proposals, and in a larger step
budget (8 rounds; check the Worker-to-Functions timeout before settling the seconds).

New tools, in `AssistantTools.Planning.cs`:

| Tool | What it does | Built on |
|---|---|---|
| `simulate_debt_plan` | Read-only what-if. Takes balances (defaults to current), order, monthly amount, per-debt start month, deadline and planned payment, dated payments, expected charges. Returns the schedule, payoff dates, interest, deadline misses, and the solved payment when asked | `DebtPayoffCalculator` |
| `get_pay_schedule` | Upcoming paydays for the next 90 days, so "next biweekly Thursday" becomes a date | `PaySchedule.Paydays`, income streams |
| `get_card_flow` | Per card and month: charges, interest, payments, change, and what the card is used for (top merchants and categories, charges a month) | The monthly line in §3 |
| `propose_debt` | Add or update a debt: balance, APR, minimum, promo rate and end date, start month, deadline, planned payment, expected charges | `DebtService.SaveDebt` |
| `propose_debt_payment` | Add, change or remove a dated payment (amount or range) | New, in `DebtService` |
| `propose_debt_plan` | Monthly amount, strategy, order | `DebtService.SavePlan` |
| `propose_card_job` | Set a card to pay in full or paying down | New, small |
| `propose_targets` | Many targets for one month in one action, each with its reason | `SaveTargetsAsync` |
| `propose_watch` | Something to check after each sync (§7) | `AssistantWatch` |

The five existing `propose_*` tools are available too, so a draft can include "make a Health insurance category"
or "always put Costco in Groceries".

Prompt `budget-planner-v1.md`: the data section from v2, then:

- Build one draft that does what was asked. List every change; propose nothing that wasn't asked for, except a
  watch or a warning that protects the plan.
- Try options with `simulate_debt_plan`. Never do payoff math yourself.
- Resolve dates with `get_pay_schedule` and say what each resolved to. Keep a range as a range.
- Ask at most two questions, only when the answer changes the draft (a transfer fee, an unknown APR). Otherwise
  state the assumption on the draft.
- Raise conflicts in the request plainly ("21 months after Bank of America clears runs past the 0% end").
- The advice rule from C1.

Reply schema adds `draft_id`, `understood` (label and value pairs), `questions` (each with up to four answer chips)
and `options` (for compare: two or three simulated options, each a `simulate_debt_plan` call id, like charts today).

Endpoints in `elysian-platform/functions/AssistantFunctions.cs`: `AskPlanner`, `GetAssistantDraft`,
`ListAssistantDrafts`, `ConfirmAssistantDraft`, `CancelAssistantDraft`, `UndoAssistantDraft`, and
`SimulateDebtPlan` (pure math, `[BudgetRead]`, no model call).

Applying a draft: one database transaction for every ticked action, in a fixed order (categories, rules,
transactions, debts, dated payments, plan, card jobs, targets, watches). The plan's baseline is frozen again, as a
manual save does. Undo restores the whole draft and skips rows you've changed since, as single actions do.

---

## 5. Phases

Each phase ships on its own and leaves everything before it working.

| Phase | Work | Done when |
|---|---|---|
| **P1. Engine** | The `Debt` columns and `DebtPlanPayment`; `Simulate` options and `Solve`; `GetDebtPlan` and the budget's committed number use the schedule; the missing-means-unchanged rule; `SimulateDebtPlan` endpoint; the notice on the old Debt page | Parity test passes; your December and January scenario matches a hand calculation; old Debt and Budget pages show the same numbers as before on today's data |
| **P2. Cards** | `CardJob`; the monthly line; net paydown fields; `/cards` page; flags (charges on a paying-down card, a pay-in-full card not back to $0) | `/cards` matches the statements for one real month; the old pages are unchanged |
| **P3. Drafts** | `AssistantDraft`, `DraftId`, the new kinds; confirm, cancel, undo, get, list; fake-model drafts | A scripted draft with six actions applies, shows on the old pages, and undoes as one, offline |
| **P4. Planner** | `AskPlanner`, the tools in §4, prompt v1, answer checks for `understood` and `options`; the review set (with your approval) | The three prompts from 2026-12-01 produce the right drafts (§9) |
| **P5. Pages** | `/plan` and `/plan/debt`: input, understood chips, questions, timeline, sliders, compare, Apply and Undo; the drawer's hand-off link | The balance transfer plan can be built, adjusted and applied without touching a form |
| **P6. Budget builder** | `/plan/budget` on `propose_targets`, with reasons per line | "Build December from my last 3 months, dining under $400" applies and shows on `/budget` |
| **P7. Follow-through** | §7 | "Your transfer posted" appears on `/plan` the morning after it does |
| **P8. Views** | §8 | A requested view can be saved and pinned |

P1 and P2 need no model and are useful by themselves: the Cards page answers "did my debt go down?" the day it ships.

Release order per phase: Elysian tag (you push), migration script (you run), `elysian-platform` functions, then
`robsmitha.com`. The API is always deployed before the pages that call it, and every API change is additive, so an
older page never sees a response it can't read.

---

## 6. Code layout

**Elysian**

| Path | What |
|---|---|
| `Domain/Data/Debt.cs` | New columns; `DebtPlanPayment` |
| `Domain/Data/AssistantDraft.cs` | §3 |
| `Application/Features/Financial/Budgeting/DebtMath.cs` | `Simulate` options, `Solve` |
| `Application/Features/Financial/Budgeting/CardMath.cs` | Pure: the monthly line and net paydown |
| `Infrastructure/Services/DebtService.cs`, `BudgetMonthService.cs` | Schedule-based committed amount; dated payments; net fields |
| `Infrastructure/Assistant/AssistantTools.Planning.cs` | §4 tools |
| `Infrastructure/Assistant/AssistantDrafts.cs` | Build, apply, undo |
| `Infrastructure/Assistant/Prompts/budget-planner-v1.md` | §4 |
| `tests/Elysian.Tests/…` | Parity, engine, card math, drafts, planner review set |

**elysian-platform:** endpoints in `functions/AssistantFunctions.cs` and the debt and card functions. No logic.

**robsmitha.com/clientapp**

| Path | What |
|---|---|
| `pages/plan/index.vue`, `pages/plan/debt.vue`, `pages/plan/budget.vue`, `pages/cards.vue` | §2 |
| `components/Plan/PlanInput.vue`, `DraftChanges.vue`, `DraftBar.vue`, `UnderstoodChips.vue`, `PlanQuestions.vue`, `PayoffTimeline.vue`, `CompareOptions.vue` | Shared by the plan pages |
| `components/Cards/CardFlowTable.vue`, `PaymentSplitBar.vue` | The monthly line and "where your payments went" |
| `services/planner.service.ts`, `store/planner.ts`, `services/cards.service.ts`, `store/cards.ts` | New. The planner store refreshes the budget, debt and transactions stores after Apply, as `store/assistant.ts` does |
| `layouts/default/AppBar.vue` | The two links |
| `pages/debt.vue` | The one-line notice (§1, row 1) |

---

## 7. Follow-through (P7)

`AssistantWatch`: `Kind`, the target (an account, a debt, a bill), `StateJson`, `LastCheckedAt`, `ResolvedAt`.
Checked by rules in the nightly sync, with no model call:

- A transfer posting (the balances moved by about the expected amounts)
- A 0% rate ending within 90 days with a balance still projected
- A dated payment that's due, or that passed with no matching payment
- A pay-in-full card that carried a balance; charges on a paying-down card
- The plan behind by net paydown two months running

Each produces a notice on `/plan` with one button that opens the planner with the request filled in ("The transfer
posted. Update the plan from the real balances"). Nothing changes by itself.

## 8. Views (P8)

A view is a saved spec: an ordered list of blocks from a fixed set (number tile, trend, breakdown, transaction list,
payoff timeline, card flow), each with filters. `compose_view` returns the spec. The server fills every block from
the existing tools, so the model chooses what to show and never supplies a number. `SavedView` stores the spec and
a title; pinned views appear on `/views` and as links on the dashboard.

---

## 9. Testing

- **Unit:** engine parity with today; dated payments, start months, deadlines, expected charges, `Solve`; card
  math against a hand-built month; old-style saves leave new fields alone; a draft applies exactly its ticked
  actions in one transaction; undo skips rows changed since; another user's draft is a 404.
- **Fake model:** a scripted balance-transfer draft, so P3 and P5 work offline with no key.
- **Review set (live, with your approval):** the 21 existing questions rerun unchanged against the drawer, plus
  planner questions on synthetic data, including the three from 2026-12-01:
  1. The transfer split and "21 months after Bank of America clears": raises the deadline conflict, asks about a fee.
  2. Payday payments with a range, card charges and a January start: resolves the three dates, keeps the range,
     answers with the solved payment and the buffer-month option.
  3. "Did my debt go down this month?": the three-part split from `get_card_flow`.

## 10. Risks

| Risk | Mitigation |
|---|---|
| The two Debt pages disagree | One engine and one set of tables; the old page's numbers come from the server. The parity test and the notice cover the rest |
| An old save wipes a new field | Missing means unchanged, with a test |
| A long plan times out | Sliders and compare don't call the model; 8 rounds; step labels shown while it works; the fallback answer keeps the request so it can be retried |
| A wrong payoff number | The simulator does all the math; the answer check applies to drafts too; the draft lists its assumptions (APR, minimum, fee) |
| A large draft changes too much | Every action is listed and can be unticked; one transaction; undo as one for 24 hours |
| Cost | A plan takes more steps than a question. Measure in the review set before choosing the model and effort for the planner |

---

## 11. Per-person limits (C8)

Today every limit is one setting for everybody (`AssistantLimiter`, and `MaxConfirmsPerDay` in `AssistantActions`).
Raising only "questions a day" to 500 wouldn't work, because other limits would stop you first:

| Limit | Default | For your account (decided) |
|---|---|---|
| Questions a day, per person | 30 | 500 |
| Questions a day, whole tenant | 300 | Must sit above your own limit: 600 |
| Tokens a month, per person | 2,000,000 | One heavy day would use it up. Set it to 100,000,000 |
| Confirmed changes a day | 20 (a constant in code) | Becomes a setting; 100 for you |
| Questions a minute | 5 | 10 |

How: a small `AssistantLimitOverride` table (`UserId`, `PerMinute`, `PerDay`, `MonthlyTokens`, `ConfirmsPerDay`, each
nullable; null means the default). The limiter reads the person's row first and falls back to the settings. Your row
is set with a script in `docs/migrations/`; there's no page for it. The tenant ceiling stays a setting.

Cost: the earlier estimate was about $0.05 to $0.10 a question on Opus 5.5, and a planner request takes more steps
than a question. A full 500 in one day would be roughly $25 to $50 at the question price, more for plans. The limit
is a ceiling, not a bill: you pay for what you ask. The monthly token limit is what protects you if something loops,
so it's raised deliberately, not removed.

Phase: with P3, or earlier by itself. It doesn't depend on anything else here.

## 12. History (C9)

Today a conversation lives in browser memory and is gone on refresh, and the server stores no question or answer
text by design. Keeping history is not much work. The trade-offs are about what gets stored, not effort.

| | Today | With history |
|---|---|---|
| Refresh, another device, next week | Gone | Still there |
| What's stored on the server | Counts and tokens only | Your questions and the answers, which contain merchants, amounts and balances, in the same database that already holds the transactions themselves |
| Old answers | n/a | Each is a snapshot: an answer from November gives November's numbers. Each shows its date, and proposal cards show how they ended (applied, undone, expired) without working buttons |
| Cost per question | The last 6 exchanges are sent to Claude | Unchanged. History is for you to read. Claude still gets only the last 6 exchanges of the open conversation, so a long history doesn't make questions cost more |
| Logs | No text | Still no text. The text goes in one table, never in logs or `AssistantUsage` |

Recommended shape:

- `AssistantConversation` (`Id`, `UserId`, `TenantId`, `Surface` drawer or planner, `Title` from the first question,
  `StartedAt`, `LastAt`) and `AssistantMessage` (`ConversationId`, `Role`, `Text`, and for an answer `ReplyJson`: the
  highlights, chart data, links, steps, and the action or draft id).
- Only the person who asked can read it. Every query filters by user as well as tenant.
- **Delete** on one conversation and "Delete all history", both real deletes.
- A per-person switch, "Keep my history": on for the owner, off by default for anyone else, who can turn it on. Off means today's behavior.
- Kept for 12 months, then removed by the nightly timer (decided).
- The drawer gains a history list and "continue this conversation". This is a second small edit to an existing
  surface; the drawer's answers and prompt don't change.

The cheaper alternative is keeping history in the browser (`localStorage`): nothing new on the server, but it's one
device only and it goes when site data is cleared. Since the point is to look things up later, the server version is
the one worth building.

Phase: after P3, so history can show drafts as well as single proposals.

---

## 13. Progress

**Built (2026-12-01), uncommitted on `feature/agent-first-budgeting` in all three repos.** Elysian: 1,345 tests pass.

| Phase | State |
|---|---|
| P1. Engine | Done. `Debt.StartMonth`, `PayoffBy`, `PlannedPayment`, `ExpectedMonthlyCharges`; `DebtPlanPayment`; `Simulate` takes dated payments and the new settings (parity test: a plan using none of them is unchanged to the cent); `Solve`; the budget's committed amount follows the schedule; `SaveDebt` leaves the new fields alone; `SaveDebtPayoffSettings`, `SaveDebtPayment`, `RemoveDebtPayment`, `SimulateDebtPlan`; the note on the old Debt page |
| P2. Cards | Done. `FinancialAccount.CardJob`; `CardMath` (charges, interest, payments, balances moved between cards, paydown); `GetCardFlow`, `SetCardJob`; net paydown fields on plan vs actual (the old shortfall field is unchanged, C5); `/cards` |
| P3. Drafts | Done. `AssistantDraft`, `AssistantAction.DraftId`/`Sequence`/`TargetKey`; apply in one transaction in a fixed order, stale check, undo as one, edit a change in place (`ReviseAssistantDraft`); a draft counts as one confirmed change |
| P4. Planner | Done. `AskPlanner`, prompt `budget-planner-v1`, tools `get_payoff_plan`, `simulate_debt_plan`, `get_pay_schedule`, `get_card_flow`, `propose_debt`, `propose_debt_payment`, `propose_debt_plan`, `propose_card_job`, `propose_targets`, `propose_watch`; reply with understood, questions and options; fake-model scripts for offline use. Live review set written (`PlannerReviewSet.cs`), not run |
| P5. Pages | Done. `/plan`, `/plan/debt`; the drawer's "Plan something bigger" link |
| P6. Budget builder | Done. `/plan/budget`, with the draft's targets shown in the month |
| P7. Follow-through | Done. `AssistantWatch`; notices on `/plan` for a watched balance moving, a new card linked, a promo ending with money owed, a dated payment due or missed, a card not doing its job, a plan behind two months. Worked out when `/plan` loads, not by the nightly timer, so they're as fresh as the last sync |
| P8. Views | Done. `compose_view`, `SavedView`, `/views`, `/views/:id`, pinned views on the dashboard |
| §11 Limits | Done. `AssistantUserSetting` (per person: per minute, per day, monthly tokens, confirms per day); script `elysian-platform/scripts/elysian-robsmitha-assistant-owner-settings.sql` |
| §12 History | Done. `AssistantConversation`, `AssistantMessage`; history list, delete and "Keep my history" in the drawer; kept 12 months (the existing nightly assistant cleanup job removes older ones) |

Differences from the plan above:

- Notices are rules evaluated when the Plan page asks for them, instead of in the nightly sync. Same rules, no new timer, and nothing stored per notice except a dismissal.
- The Worker gives `/api/AskPlanner` 95 seconds (`worker/src/index.ts`); every other call keeps the shared 60. The planner's own budget is 85 (`Planner__TotalSeconds`).
- A `new_card` watch remembers the newest card's account id when it's made, and fires for any card linked after.

**Release order (needs you):**

1. Commit and push the three branches; tag Elysian `v0.0.107`.
2. Run `elysian-platform/scripts/elysian-0.0.107-migrations.sql` (additive; idempotent).
3. Set `Assistant__TenantPerDay` to `600` in the Function App settings. Optional: `Planner__Model`, `Planner__Effort` (defaults `claude-opus-5-5`, `medium`).
4. Run `elysian-platform/scripts/elysian-robsmitha-assistant-owner-settings.sql` with your sign-in address.
5. Deploy `elysian-platform` functions (they reference Elysian 0.0.107), then robsmitha.com (Worker and client).
6. With your approval (it costs money): `ANTHROPIC_API_KEY=… dotnet test --filter "FullyQualifiedName~PlannerReviewSet"`, and rerun the drawer's review set to confirm it's unchanged.
