# Financial Calculation Logic

Pure, UI-independent, integer-paise financial engine (zero floating-point math):

- `money.ts` — Safe integer paise parsing, arithmetic, percentage helpers, and Indian rupee formatting
- `models.ts` — Core TypeScript models (`TransactionRecord`, `BudgetProfile`, `GoalRecord`, `GoalContribution`, preferences)
- `calculations.ts` — Time-Cost Translation, Safe-to-Spend Today (avoiding double-counting with recurring bills and goal contributions), Value Score money-weighted share, monthly summary, and category breakdown
- `validation.ts` — Budget profile validation and first-launch onboarding migration checks
- `recurring.ts` — Weekly, monthly, and yearly recurring bills with anchor-day preservation, cycle commitment evaluation, duplicate-payment prevention, and lossless undo
- `categories.ts` — Default & custom expense/income categories, reordering, hiding, and historical identity preservation
- `categoryBudgets.ts` — Optional monthly/cycle category spending limits (independent of global Safe-to-Spend)
- `goals.ts` — Legacy goal normalization, multi-contribution math, completion, and over-target handling
- `insights.ts` — Date-range resolution and local time-series, donut, and goal contribution aggregations
- `reminders.ts` — Custom (`once`, `daily`, `weekly`, `monthly`, `yearly`) and bill-linked reminder scheduling, leap-year/month-end clamping, deterministic Android request codes, and native payload builders

Unit tests (`*.test.ts`) live alongside their modules and run via `npm test` (`node --test`).
