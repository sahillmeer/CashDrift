# Feature Modules

Primary destinations and core workflows in CashDrift live in dedicated folders under `src/`:

- `src/screens/HomeScreen.tsx` — Safe-to-Spend Today hero, financial overview, and recent activity
- `src/screens/ActivityScreen.tsx` — Date-grouped transactions, search/filters, and Value Score editing
- `src/screens/GoalsScreen.tsx` — Savings goals and multiple contribution tracking
- `src/screens/InsightsScreen.tsx` — Local SVG charts, category breakdowns, budget comparison, and Value Score summary
- `src/screens/YouScreen.tsx` — Financial profile, mode switching, backup/restore, and navigation to sub-screens
- `src/shell/` — App shell, `QuickAddSheet` (manual entry + offline screenshot review), `TransactionDetailSheet`, and `WeeklyReviewSheet`
- `src/onboarding/` — Local first-launch financial setup (Income Mode & Student / Budget Mode)
- `src/studio/` — Customization Studio (live preview, palettes, fonts, density, presets, and Home layout)
- `src/bills/` — Recurring bills manager (weekly, monthly, yearly)
- `src/categories/` — Custom categories and optional category budgets
- `src/reminders/` — Bill-linked and custom local reminders (with optional Android notifications)
- `src/capture/` — Pure offline payment screenshot parser (`parseScreenshot.ts`)
- `src/preview/` — Development-only design system preview (`#/design-system`, excluded from production builds)

This directory is retained as a high-level feature map.
