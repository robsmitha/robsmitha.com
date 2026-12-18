# The payday budget

Status: **built on `feature/payday` in all three repos, not released** (2026-12-13). Release steps are at the end.

A simple, mostly manual budget built around payday. It replaces the Dashboard, the payoff page and Build a plan. The
assistant is only in the Ask drawer.

## The pages

| Page | What it answers |
|---|---|
| `/payday` | What do I do with this paycheck, and is checking going to be OK? |
| `/budget` | What did I plan, what have I spent, and what's over? By card or by type |
| `/transactions` | What needs a category, or went on the wrong card? |
| `/debt` | When is each debt gone, and does the 0% balance clear in time? |
| `/months` | Did I come out ahead, and is it getting better? |
| `/plan` | Plan settings: amounts, the account each category is paid from, due days, limits, debts, cards, cushion |

Old links redirect: `/dashboard`, `/spending` and `/views` to `/payday`; `/payoff` and `/cards` to `/debt`;
`/plan/debt` and `/plan/budget` to `/plan`.

## How a paycheck is split

`PaydayCalculator` in Elysian (`Budgeting/PaydayMath.cs`) does the math. The page only shows it. In order:

1. **Bills.** The month's bills paid from checking, split over the month's regular paydays.
2. **Spending cards.** Each card set to "Pay to $0 each payday", in full. When money is short the smaller card is
   cleared first and the rest is shown as short.
3. **Debts.** Each debt's regular monthly payment, split the same way.
4. **What's left** goes to the debt charging the most interest, then to savings. Some stays in checking when paying it
   all would take checking below the cushion.

A month with one more payday than usual has an **extra paycheck**: the last one only pays the cards, and the rest is extra.

Rules worth keeping:

- **Checking off a step saves the amount shown**, so a late charge can't change what was already paid. Pending charges
  wait for the next payday.
- A hand-entered debt's balance goes down when its step is checked off, and back up when it's unchecked. A linked
  debt's balance only ever comes from the bank.
- **"Lowest before…" shows its parts**: the balance, less payments checked off that haven't left, less steps still to
  pay, less bills due. `PaydayCheckingModel` returns each one.
- Savings goals pause while a debt charges interest, unless the goal says to keep going.
- The payday plan starts when `PaydaySettings` is created, the first time `/payday` or `/plan` loads. From then on
  `GetDebtPlan` uses each debt's own payment, and the old shared monthly amount is ignored.

## Endpoints

`GetPayday`, `SetPaydayStep`, `GetPaydaySettings`, `SavePaydaySettings`, `SaveCategoryPlan`, `LinkDebt`, `GetMoneyMonths`.
`GetDebtPlan` takes `tryDebtId` and `tryPayment` for a what-if that saves nothing. `SaveBudgetTargets` takes `andLater`.

## The assistant

Prompt `budget-assistant-v3`. New read-only tools: `get_payday` and `get_money_months`; `get_debt_plan` takes a what-if
payment. It can't check off a payday step or change a debt. `get_payday` creates nothing when the plan isn't set up.
The review set has **not** been run on v3; it calls Claude and costs money, so it needs the owner's go-ahead.

The old planner's endpoints are still on the host with no page using them. Remove them in a later release.

## Known limits

- A payment to a hand-entered loan that the bank labels a personal loan payment counts as spending until the loan is
  linked or a rule says otherwise.
- Interest isn't added to a hand-entered balance. Update it from the statement, or link the bank.

## Release

1. Elysian: merge, tag `v0.0.130`.
2. The owner runs `elysian-platform/scripts/elysian-0.0.130-migrations.sql` on production. It only adds tables and columns.
3. elysian-platform: move to 0.0.130, test, push. Check `/api/health`, and that `GetPayday` answers 401 signed out.
4. robsmitha.com: push.
5. The owner signs in and works through "Finish setting up" on `/payday`.
