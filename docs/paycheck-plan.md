# Paycheck plan: build a plan, then live in the budget

Status: **planned** (2026-12-02). All decisions in §0 are made; ready to build. Mockup: the "Payoff-First Budgeting" artifact
(https://claude.ai/artifact/8k2hPt5e8F4rMovzRmcntP). Builds on [`agent-first-plan.md`](agent-first-plan.md), which is
built and released; most of its engine is reused here and some of its pages are replaced.

The plan pages built last round were hard to follow: too many pages, and a draft panel to understand before
anything made sense. This replaces them with two places:

1. **Build a plan**, two steps on one page.
   - **Step 1, payoff plan:** paycheck by paycheck, how much goes to which debt and when each is clear. Typed in
     plain words or edited in place.
   - **Step 2, budget plan:** paycheck by paycheck, what goes to debt, what goes to bills, and what's left to spend,
     with milestones ("Bank of America is under control", "halfway", "debt-free") between the paychecks.
   - **Plan complete** saves it and opens the app.
2. **The app**, with a drawer on the side: **Budget** (today's Budget page), **Transactions** (today's
   Transactions page) and **Payoff plan** (a plain summary of what steps 1 and 2 settled, with progress).

Categorizing doesn't change: Plaid's category, then the person's rules, then the person, whose choice is never
overwritten. One budget everywhere: the plan, Budget and Transactions read and write the same data.

---

## 0. Decisions

All decided 2026-12-02, each as recommended: D1 remove the plan pages and Debt; D2 half per regular paycheck; D3
detected bills, confirmed by the person; D4 a short box in each step; D5 the money pages get their own layout;
D6 card flow folds into the Payoff plan page.

| # | Question | Decision |
|---|---|---|
| D1 | Which pages go away | Remove `/plan/debt`, `/plan/budget`, `/views`, `/views/:id` and `/debt`, each redirecting to its replacement. `/plan` becomes Build a plan. Budget and Transactions keep their pages, reached from the drawer. Saved views stay in the database |
| D2 | How bills are split across paychecks | Each of a month's two regular paychecks covers half the month's bills and half the debt payment; a third paycheck in a month is extra. Steady numbers, easy to read, and repeating paychecks fold into one line |
| D3 | Where step 2's bills come from | The recurring charges the app already detects, mapped to their categories and shown for the person to confirm, change or add to. Confirmed bills become the Fixed targets on the Budget page |
| D4 | Typing changes in plain words | One short box in each step ("make Dec 17 $2,000") that updates that step in place. The assistant drawer stays for questions |
| D5 | How the drawer fits the site | The money pages get their own layout with the drawer. The top menu's six finance links become one "Money" link |
| D6 | "Did my debt go down?" (`/cards`) | Folds into the Payoff plan page as a "This month" section (charges, interest, payments, real paydown). Card jobs are set there. `/cards` redirects |

---

## 1. The flow

```mermaid
flowchart LR
  A[Money, first visit<br/>or Build a new plan] --> S1[Step 1: payoff plan<br/>paycheck by paycheck]
  S1 --> S2[Step 2: budget plan<br/>paycheck by paycheck]
  S2 -->|Plan complete| APP[App: drawer]
  APP --> B[Budget]
  APP --> T[Transactions]
  APP --> P[Payoff plan]
  P -->|Change the plan| S1
```

- Someone with debt and no saved plan lands on Build a plan. Everyone else lands on Budget.
- Build a plan opens filled in from what's saved: debts, dated payments, the transfer's payment, bills. With nothing
  saved, it starts from the linked cards and detected paychecks, and from whatever the person types.
- **Plan complete** applies everything in one transaction, with undo for 24 hours (the draft machinery from the last
  round, §4).

---

## 2. Step 1: payoff plan

- **Rows are paydays**, from the person's income streams (`PaySchedule.Paydays`): date, take-home (the stream's
  usual amount, editable), what goes to each debt, the card charges that land between paydays, what's owed after.
- **First debt:** amounts per paycheck are dated payments (`DebtPlanPayment`, which exists). Ranges stay ranges.
  Charges still landing on that card come from its recurring charges (`ExpectedMonthlyCharges` exists, by date here).
- **Next debt:** a monthly amount from a start month with a deadline (`PlannedPayment`, `StartMonth`, `PayoffBy`
  exist). The slider and "least that finishes on time" use the existing solver.
- **Clear on:** the paycheck where the old balance is gone. A payment past $0 leaves a credit that the next charges
  use; the step says so and offers the lower amount ("Jan 14 only needs $645").
- **New in Elysian:** `PaycheckSchedule`, a pure calculator that walks paydays and dated events (charges, payments,
  daily interest) for the rows. The monthly payoff engine stays the source of payoff months and interest; a test
  holds the two to the same payoff month.

## 3. Step 2: budget plan

- **One row per payday:** to debt, bills, left to spend. Repeating paydays fold into one line ("Mar 11 – Jul 15,
  2027 · 10 paychecks, each"). A third paycheck in a month gets its own row.
- **Milestones between rows**, worked out on the server: a debt cleared, halfway through a debt, the last payment,
  debt-free, and a warning when a promo rate ends with money still owed.
- **Split rule** (D2): half of the month's bills and half of its debt payment per regular paycheck; the dated
  payments of the payoff phase go on their own paydays. A paycheck that comes up short says so and suggests moving
  part of a payment.
- **Bills** (D3): detected recurring charges, mapped to categories, confirmed or changed in a folded list.
- **New in Elysian:** `PaycheckBudget`, pure, producing the rows and milestones from the saved (or drafted) plan,
  the pay schedule and the bills.

### The rule that keeps the budget honest during a payoff

While a card being paid off still takes charges (insurance and Costco on Bank of America), its charges count as
spending in their own categories, as they do today. So **what the budget commits to debt that month is the payment
minus those charges**: only the part that reduces the debt. Otherwise the same $900 counts once as Health insurance
and again inside the $2,500 payment. `CommittedForMonthAsync` changes to this, and step 2's numbers come out the same
either way. Plans that don't use expected charges are unchanged.

## 4. Saving: Plan complete

- Build a plan works on a **draft** (from the last round): opening it starts a draft from what's saved
  (`StartPlanDraft`, new); typing in a step's box sends a planner request that changes that draft; editing a number
  in place revises it (`ReviseAssistantDraft`, exists).
- **Plan complete** applies the draft in one transaction: debts, dated payments, planned payment, start month,
  deadline, and the bills as Fixed targets from the plan's first steady month. Undo for 24 hours.
- The draft panel from last round isn't shown. The steps are the draft.

## 5. The app

- **Layout** (D5): `layouts/money.vue`, a drawer with Budget, Transactions, Payoff plan, and below them Accounts and
  "Build a new plan". On a phone the drawer becomes tabs across the top. The top app bar keeps one "Money" link.
- **Budget:** today's page, with the committed line naming the plan ("$750 to the balance transfer, your payoff
  plan").
- **Transactions:** today's page, unchanged.
- **Payoff plan** (new page): "Debt-free in August 2028" and one paragraph; the phases as a short timeline with
  progress; the paycheck equation (take-home − debt − bills = left to spend); and, per D6, this month's card flow.
  "Change the plan" opens Build a plan.

## 6. Data

Additive, one migration:

| Change | Why |
|---|---|
| `PaycheckPlanSettings` (per person): bill split rule, the plan's first steady month, made-on date | What step 2 needs that nothing else holds |
| `PlannedBill`: category, amount, day of month, from month, source (detected or entered) | The confirmed bills, kept with the plan so step 2 can show them before a month exists |

Everything else is already stored: income streams, debts and their payoff settings, dated payments, the debt plan,
budget targets, card jobs.

## 7. What's reused, removed, kept

| | |
|---|---|
| Reused | Payoff engine and solver, dated payments, payoff settings, card flow and jobs, drafts (apply, revise, undo), the planner (now per step), pay schedule, recurring detection, Budget and Transactions pages |
| Removed from the site (per D1) | `/plan/debt`, `/plan/budget`, `/views`, `/views/:id`, `/debt`, `/cards`, and the draft panel. Their endpoints stay for now |
| Kept | The assistant drawer, Accounts, goals |

## 8. Phases

| Phase | Work | Done when |
|---|---|---|
| P1. Engine | `PaycheckSchedule`, `PaycheckBudget`, the committed-amount rule (§3), `PlannedBill`, settings; endpoints `GetPaycheckPlan`, `StartPlanDraft`; tests | Your December–August numbers match the mockup to the dollar with the same inputs; old plans commit the same as before |
| P2. Build a plan | `/plan` with steps 1 and 2, inline edits, a box per step, Plan complete | The balance transfer plan can be made from your paragraph and applied |
| P3. The app | Money layout and drawer, Payoff plan page, redirects, top menu | Budget, Transactions and Payoff plan are one click apart; old addresses land in the right place |
| P4. Ship | Release in order (CLAUDE.md, "Shipping a change") | Live, and you've used it for a pay cycle |

## 9. Tests

- Engine: payday rows for your scenario (both insurance cases), credits carried forward, ranges, a third paycheck,
  the split rule, milestones, the promo-ends warning, and agreement with the monthly engine on the payoff month.
- The committed-amount rule: a December with $2,500 + $1,000 + $2,500 to a card that takes $1,250 of charges commits
  $4,750, and the budget's left-over equals step 2's.
- Drafts: Plan complete applies everything in one transaction; undo restores it; another person's draft is a 404.
- Client: build, lint, theme check; the redirects.

## 10. Risks

| Risk | Mitigation |
|---|---|
| The paycheck view and the monthly engine disagree | One set of saved inputs; a test holds them to the same payoff month |
| Bills counted twice during a payoff | The committed-amount rule (§3), with a test |
| Removing pages breaks links and bookmarks | Redirects to the replacement; the endpoints stay |
| A paycheck schedule that's wrong (no income stream, irregular pay) | Step 1 asks for paydays when none are detected; amounts are editable |

---

## 11. Progress

**Built 2026-12-02.** Elysian `PaycheckMath.cs` (`PaycheckCalculator`), `PaycheckPlanner`, `GetPaycheckPlan` /
`PreviewPaycheckPlan` / `SavePaycheckPlan`, the committed-amount rule, and 21 tests (1,359 in all pass). The
platform has the three Functions. The site has `/plan` (Build a plan), `/payoff`, `layouts/money.vue`, the redirects
and the one "Money" link.

Where it differs from the plan above:

- **No migration.** Bills are the Fixed-category budget targets, and the paycheck is the main income stream, so
  `PlannedBill` and `PaycheckPlanSettings` weren't needed. A bill taken off the list goes to a $0 target.
- **No `StartPlanDraft`.** The page keeps a working copy and previews it on every edit; Plan complete turns the
  differences into the planner's `propose_*` calls in one new draft and applies it at once. Undo is the draft's undo.
  The paycheck is saved straight to the income stream and isn't part of the undo.
- **Card charges land on the month's first payday**, as the monthly engine adds them, so the paycheck view and the
  engine agree on when a card is clear. A card paid on paydays whose last payment leaves it owing gets a note
  ("still owes $X after this. Add it to a payment").
- **Plain words** reuse `AskPlanner` with `page` `plan-debt` / `plan-budget` (no prompt change). Debt, payment, plan
  and target changes are laid over the working copy and the draft is cancelled; anything else (a new debt, a card's
  job) is offered as "Apply them now", applied on its own. `AssistantDraftModel.Targets` was added for this.
- **Planner notices** moved from the old Plan page to the Payoff plan page.
- **Dashboard and Goals** stay, reached from the money drawer. Saved views stay in the database with no page.
