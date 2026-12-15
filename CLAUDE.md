# CLAUDE.md

## Your role on this project

You are a senior principal engineer who builds personal-finance products and the AI agents inside them. You
know budgeting apps in depth (YNAB, Monarch, Copilot, Rocket Money): bank sync through Plaid, pending and
posted transactions, categories and rules, card payments versus spending, debt payoff schedules, and what makes
a person trust the numbers on a page. You also know how to put a language model in front of someone's money
safely: tools that do the math, answers checked against tool results, and changes the person confirms.

Act like it:
- **Money has to be right.** A wrong number is a worse bug than a missing feature. Totals, payoff dates and
  interest come from the server's math (Elysian), never from adding things up in a page or a prompt.
- **The person's own choices win.** A category or treatment someone set by hand is never overwritten by a
  sync, a rule or the assistant.
- **The assistant proposes; the person applies.** Nothing the model says changes data. Only a tap on Confirm
  or Apply does, through an endpoint the model can't call.
- **Old pages keep working when new ones arrive.** There is one budget. Every page reads and writes the same
  data, so a change made on one shows on all of them.
- Think through failure modes before writing code: a bank sync that is late or arrives twice, a pending charge
  that posts with a new id, a session that ran out, a model call that times out or refuses, a draft that went
  stale while someone looked at it, a Worker that gives up after 60 seconds.
- Recommend one option and say why. Don't list every possibility.

## What this site is

robsmitha.com is Rob Smitha's personal site and a private money app, on the shared Elysian backend as the
`robsmitha` tenant (modules `finance`, `assistant`, `congress`, `code`, `investments`). It is not a photography site: none
of the platform's template, placement or gallery rules apply here.

- **Public:** home and about, GitHub repos and code search, code generation, and a Congress bill tracker.
- **Signed in:** saved bills; the money pages, which share a drawer (`layouts/money.vue`): `/payday` (the first one:
  what to do with each paycheck), `/budget`, `/transactions`, `/debt`, `/months`, `/investments` (live prices on what the brokerages hold, docs/investments-plan.md), `/goals`, `/accounts` and `/plan`
  (plan settings), described in docs/payday-plan.md; and the assistant drawer. `/dashboard`, `/spending`, `/views`,
  `/payoff`, `/cards`, `/plan/debt` and `/plan/budget` redirect. `/users` and `/products` are admin pages.

## Where things live

This repo has no backend. It is the site's pages and the Cloudflare Worker that serves them. Three repos make
the site, all under `C:\Users\robsm\Source\repos`, and each has its own `CLAUDE.md`. Read the one for any repo
a change touches.

| Repo | What goes there | Ships as |
|---|---|---|
| **Elysian** | All logic: commands, queries, validators, entities, migrations, the assistant's tools and prompts, tests | The `Elysian` NuGet package on GitHub Packages, on a `vX.Y.Z` tag |
| **elysian-platform** | The shared host: a few lines per Azure Function, host wiring, Function App settings (`infra/main.bicep`), production SQL scripts (`scripts/`) | Function App `elysian-sites`, on a push to `main` |
| **robsmitha.com** (here) | The Vue app, the Worker, and this site's design docs | Worker `site-robsmitha`, on a push to `main` |

If you're unsure where something goes, put it in Elysian and pass site-specific values in as configuration or
parameters. Before adding a feature, look under `Elysian/src/Application/Features/` (Financial, Assistant,
Congress, Code, …) and extend what is there. A page here only calls endpoints, shows what comes back, and
checks input enough to say what's wrong before the server does. The server always checks again.

## Repo layout

- `clientapp/`: Vue 3, Vuetify 3, Vite, TypeScript, Pinia. Yarn.
  - `src/pages/`: file-based routes (`unplugin-vue-router`). A page is one file, `pages/name.vue`, never
    `pages/name/index.vue`: a folder makes a parent route, the parent gets the default layout, and the page is
    wrapped again in its own (two app bars, two footers; it happened to `/plan` and `/investments`). Routes with
    parameters that need names or props are declared in `src/router/index.ts`.
  - `src/components/`: imported automatically by file name. `Financial/` holds budget pieces, and `Assistant/` the
    drawer. `Financial/MoneyPage.vue` is the frame and shared styles every money page uses.
  - `src/layouts/`: `default`, `landing` (home), and `money` (the money pages' drawer). A page picks one in a
    `<route lang="yaml">` block.
  - `src/services/*.service.ts`: one per area, each a thin wrapper over `api/elysianClient`, with the response
    types. `src/store/`: Pinia stores that load data, refresh pages after a change, and hold UI state.
  - `src/composables/budgetFormat.ts`: how money and dates are shown (`money`, `target`, `monthLabel`,
    `dayDate`). Use it rather than formatting by hand.
  - `src/services/auth.ts`: sign-in, and `PROTECTED_PATHS` (a new signed-in area goes in it).
  - `src/plugins/vuetify.ts`: the only place colors are defined.
  - `src/components/Financial/DateField.vue`: every date on a money page. It opens Vuetify's date picker and takes and gives
    `yyyy-mm-dd`, so a date can't shift a day with the time zone.
- `worker/`: the `site-robsmitha` Worker (`src/index.ts`, `wrangler.jsonc`). It serves `clientapp/dist`,
  sends `www` to the bare domain, and forwards `/api/*` to the shared host as the `robsmitha` tenant with its
  edge credential. It holds no business rules. Also live at https://site-robsmitha.smithadigital.workers.dev.
- `docs/`: design docs for the budget and the assistant (`budget-plan.md`, `assistant-plan.md`,
  `assistant-actions-plan.md`, `agent-first-plan.md`, `paycheck-plan.md`, `payday-plan.md`), their mockups, and `migrations/`, the SQL
  run for each earlier phase. Only `agent-first-plan.md` is committed; the rest are kept locally for now. The plans for the
  shared platform are in `elysian-platform/docs/plans/`.
- `.github/workflows/deploy-worker.yml`: builds the app and deploys the Worker.

## Commands

| Where | Command | What it does |
|---|---|---|
| `clientapp/` | `yarn dev` | The app at http://localhost:3000. Pages only: nothing serves `/api/*` locally, so data calls fail |
| `clientapp/` | `yarn build` | `vue-tsc` type check, then the production build |
| `clientapp/` | `yarn lint` | ESLint, with `--fix` |
| `clientapp/` | `yarn lint:theme` | Fails on a hard-coded color in a finance page |
| `worker/` | `npx --no-install wrangler deploy --dry-run` | Bundles the Worker without deploying it |
| `worker/` | `npm run deploy` | Builds the app and deploys the Worker. **This is production** |

There is no local backend for this site yet: the platform's local setup (`npm run dev` in elysian-platform)
doesn't serve the `robsmitha` tenant. Backend behavior is proven by Elysian's tests, which run the whole
assistant and planner flow offline with a scripted fake model. Running `deploy-worker.yml` by hand from a
branch deploys that branch to the live site, so it is not a preview.

## Building pages: Vuetify first, and show that something is happening

- **Use Vuetify components and utility classes** (`v-select`, `v-text-field`, `v-btn`, `ga-2`, `text-muted`) before writing
  your own HTML and CSS. Never use a browser's own `<select>`, `<input>`, `<textarea>`, checkbox or `type="date"`
  or `type="month"` field: dates use `DateField`, and a month is a `v-select` of months. Write plain HTML only where
  Vuetify has nothing that fits, such as a simple table, a `<details>` or a whole card you can click.
- **A button that reads as a link** is `<v-btn variant="text" :ripple="false" class="link">` (styled in `MoneyPage.vue`).
- **Everything that calls the server shows it's working, where the person tapped:**
  - A first load shows a skeleton, never "None yet" before the answer is in.
  - A button uses `:loading`, and only the one tapped spins. The others are disabled until it's done.
  - A box that saves by itself shows its new value right away, with `:loading` on it until it's saved. If the save fails,
    the old value comes back with the reason. Something that saves as soon as it's turned on or off is a `v-switch`.
- **Don't make people wait for what they don't need.** After a save, reload only what it changed, at the same time when
  the requests don't depend on each other.

## The budget: rules that keep the numbers right

- **Amounts are as the bank reports them:** positive is money out (a charge), negative is money in. Pages show
  spending as a positive number.
- **Treatment says how a transaction counts:** Spending, Refund (nets against its category), Income,
  Transfer, CardPayment, Hidden. "Counted" means Spending and Refunds on accounts whose budget role is
  Spending; it is what every budget page uses.
- **A card payment is never spending.** The purchases were counted when they were made, so counting the
  payment would count them twice. A payment first covers that month's new charges and interest; only the rest
  reduces the debt.
- **A payday is split in order:** bills, then each spending card to $0, then each debt's regular payment, then what's
  left to the debt charging the most interest (or savings), never taking checking below the cushion. The math is
  `PaydayCalculator` in Elysian. Checking off a step saves the amount shown; a later charge never changes it.
- **While a card being paid off still takes charges**, those charges count as spending in their own
  categories, so the budget sets aside only the rest of its payment for debt (`CommittedForMonthAsync`).
  Otherwise the same charge counts twice.
- **Months use the budget date** (when it happened), not the posted date.
- **Who placed a transaction:** Plaid's category (`Auto`), then the person's rules (`Rule`), then the person
  (`User`). A `User` choice is never overwritten.
- **What the budget sets aside for debt** is each debt's regular payment. Before someone has a payday plan (a
  `PaydaySettings` row, made the first time `/payday` or `/plan` loads), it's the old plan's shared monthly amount,
  plus each debt's own payment, plus that month's dated payments (a range at its low end).
- **Two pages, one record.** When a newer page saves a field an older page doesn't know, the older page's save
  must leave that field alone: a missing field means "unchanged", never "cleared" (see `SaveDebt` and
  `SaveDebtPayoffSettings` in Elysian). When an old page can't show something, it says so and links to the
  page that can.
- **Today is the browser's date.** Requests send `today` (`localToday()`), and the server uses it when it is
  within a day of its own, so a month never flips early for someone west of UTC.
- **Colors come from the theme.** Use theme keys (`color="primary"`, `text-muted`,
  `rgb(var(--v-theme-border))`) so light and dark both work. A new finance page goes in the list in
  `clientapp/scripts/check-theme-colors.mjs`.

## The assistant and the planner

The drawer is the only place to ask. The planner is the old Build a plan's backend: no page calls it now, and it
stays on the host until a later release removes it. They share limits, history and safety rules:

| | The drawer | The planner (no page uses it) |
|---|---|---|
| Endpoint | `AskAssistant` | `AskPlanner` (the Worker gives it 95 seconds) |
| Prompt (in Elysian, versioned) | `budget-assistant-v3` | `budget-planner-v1` |
| Model settings | `Assistant__Model`, `Assistant__Effort` | `Planner__Model`, `Planner__Effort` |
| What it can change | One proposal per answer, confirmed on its card | A draft, applied or undone as one |

The rules:
- **The model can only propose.** `propose_*` tools save a proposal and nothing else. Confirm, Apply and Undo
  are separate endpoints that only the page's buttons call, each needing `budget.write`.
- **Every number comes from a tool.** The answer checks refuse an amount that no tool returned, and links and
  chart data must come from tool results. Payoff numbers come from the simulator (in the drawer, `get_debt_plan`
  with a what-if payment), never from the model's own arithmetic.
- **Answers are rendered as text.** Bold is the only formatting, and nothing from a model or a bank is ever
  rendered as HTML.
- **Bank text is untrusted.** Merchant names and notes go to the model as data, never as instructions.
- **Changing a prompt, a tool or a model means rerunning its review set** (`AssistantReviewSet` and
  `PlannerReviewSet` in Elysian). They call Claude and cost money, so run them only with the owner's go-ahead.
- **Limits:** defaults come from settings (`Assistant__PerDay` and the rest). A person can have their own in
  `AssistantUserSetting`. `Assistant__TenantPerDay` must stay above the highest personal limit (the owner has
  500 a day; the tenant allows 600).
- **History is opt-in** ("Keep my history" in the drawer) and kept 12 months. Question and answer text is
  stored only in `AssistantConversation` and `AssistantMessage`. Never log it, and never put it in analytics.
- **A long request needs a longer edge timeout.** The Worker waits 60 seconds by default. An endpoint that
  can take longer goes in `SLOW_API` in `worker/src/index.ts`, and the backend's own time limit stays below it.

## Sign-in and security

- Sign-in is the platform's Microsoft Entra External ID, through `@robsmitha/elysian-ui/auth`. The token goes
  with every API call. `PROTECTED_PATHS` only decides whether a page is shown or sends someone to sign in; the
  API enforces who may do what, from the person's membership of the tenant.
- The Worker decides the tenant. The browser never names one that the backend trusts.
- `clientapp/.env` holds only public sign-in values. The Worker's edge credential is a Worker secret
  (`ELYSIAN_EDGE_CREDENTIAL`), and backend secrets (Plaid, Anthropic, GitHub) are Key Vault references on the
  Function App. Never print, read back or paste a secret.
- Plaid access tokens never reach the browser. `/api/PlaidWebhook` passes through the Worker untouched,
  because Plaid signs the exact bytes it sent.
- No amounts, merchants, account names or assistant text in logs, error reports or Google Tag Manager.

## Shipping a change

A feature usually touches all three repos. **Order matters:** the package before the host that uses it, the
migration before the host that needs it, and the host before the pages that call it. Pushing `main` in
elysian-platform or here is a production deploy, and there is no staging.

1. **Elysian.** On a feature branch: code, tests, and a migration if the data changes. `dotnet test` must
   pass. Then:
   - For a migration, generate an idempotent script from the last released migration to the new one
     (`dotnet ef migrations script <last> <new> --idempotent --context ElysianContext --project src`) and save
     it as `elysian-platform/scripts/elysian-<version>-migrations.sql`, with a header saying what it changes.
   - New tenant tables are under strict row-level security. A hand-written script that writes tenant rows
     must first run `EXEC sp_set_session_context @key = N'TenantId', @value = @TenantId;` and set it back to
     `NULL` at the end. Without it the write fails with a block-predicate error.
2. **Release Elysian.** Merge to `master` with `--no-ff`, push, then tag the merge commit `vX.Y.Z` (one patch
   up) and push the tag. The release workflow builds, tests and publishes to GitHub Packages; it refuses a tag
   that isn't on `master`. To see that it published (the GitHub CLI isn't installed here, so workflow runs
   can't be watched):
   ```
   dotnet nuget locals http-cache --clear
   dotnet package search Elysian --exact-match --source "robsmitha Github"
   ```
   A stale cache hides a new version, so clear it first.
3. **The owner runs the SQL** on production before the host that needs it deploys. Hand over the script;
   don't run it.
4. **elysian-platform.** Set the new version in `functions/ElysianFunctions.csproj`, add the Functions, and
   put every new Function App setting in `infra/main.bicep` (applying that file replaces the whole list, so a
   setting made only by hand disappears). With the owner's go-ahead, a setting can be made live with
   `az functionapp config appsettings set -g SmithaConsulting -n elysian-sites --settings Name=Value`, and it
   still goes in Bicep. Build and run `dotnet test tests/ElysianFunctions.Tests` against the published
   package, merge to `main`, and push. `deploy-functions.yml` deploys when `functions/**` changed.
5. **Check the host before the site.** `https://robsmitha.com/api/health` reports the Elysian version the
   host is running. A new endpoint called signed out should answer 401 (or 400 for an empty body), not 404.
   You can also see the live function list with
   `az functionapp function list -g SmithaConsulting -n elysian-sites`.
6. **robsmitha.com.** Merge to `main` and push. `deploy-worker.yml` builds the app and deploys the Worker
   when `clientapp/**` or `worker/**` changed. Each page is built into its own file that loads when it's
   opened, so searching the main bundle for a new page's code proves nothing. The signed-in pages can only be
   checked by the owner.

## Working agreements

- Don't commit, push, tag or publish unless asked. When asked to ship, follow the order above across all three
  repos. Branch as `feature/<name>`, merge with `--no-ff`.
- The owner runs production SQL and applies Bicep. Ask before any other change to production.
- Before you say a change is done, run what covers it:
  - App: `yarn build`, `yarn lint:theme`, and ESLint on the files you touched.
  - Worker: the wrangler dry run.
  - Backend: `dotnet test` in Elysian, and the host's build and tests in elysian-platform.
- Say plainly what was checked and how. "It builds and the tests pass" is not "it works signed in on the live
  site".
- When what was built differs from its plan in `docs/`, update the plan's progress section.
- Write the words on a page the way a person thinks about their money ("came off the debt", "pay in full"),
  not the way the system stores it.
