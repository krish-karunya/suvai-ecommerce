# 08 — Development Plan (V1)

|                |                                                                                                                                         |
| -------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| **Product**    | SUVAI — V1                                                                                                                              |
| **Version**    | 1.0 — **approved** 1 Jan 2027 (DEC-64)                                                                                                  |
| **Date**       | 1 Jan 2027                                                                                                                              |
| **Built from** | `03-prd.md` v1.3.1 · `04-architecture.md` v1.2.2 · `05-database.md` v1.0.1 · `06-api.md` v1.0 · Stage 7 screens (DEC-63) — all approved |

## 1. How we build

- **One task at a time, in the order below.** The next task starts only after the current one meets the Definition of Done (architecture §14.6).
- **Order:** project setup → auth → core modules as vertical slices (database → API → screen for each feature) → integrations.
- **Rules for every task:**
  - Follow the architecture, folder structure (§5), API contract and design tokens exactly. Add nothing outside the PRD.
  - Config comes from environment variables, and secrets are never hardcoded.
  - Lint, type-check, tests and build must pass after each task.
  - Mark the task done here and suggest a conventional-commit message.
- **If a document is wrong or missing something,** stop, ask the owner, then apply the change ripple (log it in PROJECT_STATUS).
- **Screens:** rebuild the approved Stage 7 designs in Tailwind + shadcn/ui, using the SUVAI design tokens. Every screen needs loading, empty and error states and is checked at 360 px.
- **Demo data first** (FR-045), so every screen has realistic content from the start.
- **Where the code is written (DEC-65):** Claude writes and tests each task in its workspace and pushes it to the owner's private GitHub repository https://github.com/krish-karunya/suvai-ecommerce (branch `main`); the owner pulls it into VS Code.
- **Versions at TASK-001:** Next.js 16.5.3, React 19.3, TypeScript 5.9, Tailwind CSS 4.3, ESLint 10, Vitest 5, Playwright 1.66.

**Status values:** To do · In progress · Done.

## 2. Tasks

### Phase 0 — Project setup

| Task     | What                                                                                                                                                                                                                                                                                                                         | Traces                                                                          | Status                                   |
| -------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- | ---------------------------------------- |
| TASK-001 | **Repository and tooling:** Next.js (App Router) + TypeScript strict; ESLint, Prettier, Husky + lint-staged; Vitest and Playwright; the folder structure from architecture §5; CI workflow `ci.yml` (lint → type-check → tests → build); `npm audit` and a secret scanner in CI                                              | ADR-001, ADR-013, ADR-014, ADR-016, §14                                         | Done 1 Jan 2027 (commit df06c2c, pushed) |
| TASK-002 | **Design tokens and app shells:** Tailwind theme from the SUVAI design system (colours, Fraunces + Plus Jakarta Sans, radii, spacing); shadcn/ui base components; shop shell (header with search, shop status strip, footer, mobile bottom nav, cart bar); admin shell (sidebar, top bar with status chip, phone bottom bar) | DD-04 to DD-06, DD-17, DD-18 · NFR-001, NFR-012 · C01, A02 shells               | Done 1 Jan 2027                          |
| TASK-003 | **Server foundation:** `env.ts` (Zod, fails at start-up), MongoDB connection with reuse, Mongoose models and indexes for all collections, `AppError` and the standard error body, pino logger with request ID, Origin/CSRF guard, MongoDB rate-limit counters                                                                | Architecture §6.3, §7, §10, §14.3 · `05-database.md` · API §1.3, §1.8 · SPIKE-3 | Done 1 Jan 2027                          |
| TASK-004 | **Domain logic (pure TypeScript):** `scaling`, `merge`, `pack-choice`, `pricing`, `availability`, `order-machine`, `stock`, with unit tests for every worked example in the PRD (≥ 90 % coverage)                                                                                                                            | BR-002, BR-023 to BR-027, BR-034, BR-035 · PRD §7.2                             | Done 1 Jan 2027                          |
| TASK-005 | **Demo data:** `scripts/seed-demo` (about 100 variants, 15 veg dishes with recipes, steps and placeholder images, delivery areas, settings) and `scripts/remove-demo` (by the demo flag)                                                                                                                                     | FR-045 · BR-039 · DEC-34                                                        | Done 1 Jan 2027                          |

### Phase 1 — Sign-in and accounts

| Task     | What                                                                                                                                                                                                                                                            | Traces                                                | Status          |
| -------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------- | --------------- |
| TASK-006 | **Auth core:** JWT access tokens with key IDs, rotating hashed refresh tokens with reuse detection, argon2id passwords with the common-password list, lockout, cookies, `requireCustomer` / `requireAdmin` with the live-session check, and `proxy.ts` (DEC-66) | BR-040, BR-043 · ADR-017, ADR-019 · NFR-007, NFR-013  | Done 1 Jan 2027 |
| TASK-007 | **Admin sign-in and admin accounts,** plus `scripts/create-admin` and `reset-admin-password`                                                                                                                                                                    | FR-021, FR-022 · API-035 to API-043 · A01, A17        | Done 1 Jan 2027 |
| TASK-008 | **Customer sign-up, log-in, log-out and `me`**; adds the 2 demo customers to `demo:seed` (moved from TASK-005: they need passwords)                                                                                                                             | FR-046, FR-048 · API-012 to API-016 · C09, C10        | Done 1 Jan 2027 |
| TASK-009 | **Continue with Google** (PKCE, ID-token check, first-time mobile step, linking an existing account)                                                                                                                                                            | FR-047 · API-017 to API-019 · ADR-018 · C11 · SPIKE-5 | Done 1 Jan 2027 |
| TASK-010 | **Account:** profile, saved addresses (up to 5), change password, log out of all devices, delete account                                                                                                                                                        | FR-049, FR-051 · API-020 to API-027 · C18             | Done 1 Jan 2027 |

### Phase 2 — Shop settings and catalogue (admin)

| Task     | What                                                                                                                                                               | Traces                                                                              | Status          |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------- | --------------- |
| TASK-011 | **Shop settings:** profile and compliance, hours, holidays, cut-off, pause, delivery areas and charges, order rules, policy pages; public shop data and info pages | FR-020, FR-023 to FR-026 · BR-027 · API-001, API-002, API-044 to API-049 · A16, C19 | Done 1 Jan 2027 |
| TASK-012 | **Categories** (product and dish)                                                                                                                                  | FR-027 · API-004, API-050 to API-053 · A09                                          | Done 1 Jan 2027 |
| TASK-013 | **Products, variants and images** (Cloudinary signed uploads)                                                                                                      | FR-028 · API-054 to API-061, API-065 · ADR-006 · A06, A07                           | To do           |
| TASK-014 | **Stock and movement history**                                                                                                                                     | FR-029 · BR-023 · API-062 to API-064 · A08 (laptop + phone)                         | To do           |
| TASK-015 | **Excel / CSV import** (template, preview, commit), and the demo products as a filled-in template (FR-045 AC-3, moved from TASK-005: it needs the template)        | FR-030 · API-066 to API-068 · ADR-012 · A10                                         | To do           |

### Phase 3 — Ingredients, dishes and recipes (admin)

| Task     | What                                                           | Traces                                                     | Status |
| -------- | -------------------------------------------------------------- | ---------------------------------------------------------- | ------ |
| TASK-016 | **Ingredients, aliases, unit conversions and product mapping** | FR-031, FR-032 · API-069 to API-072 · A11                  | To do  |
| TASK-017 | **Dishes**                                                     | FR-033 · API-073 to API-077 · A12, A13                     | To do  |
| TASK-018 | **Recipe editor, versions, approval and publishing**           | FR-035, FR-036 · BR-016, BR-025 · API-079 to API-084 · A14 | To do  |

### Phase 4 — Shop discovery (customer)

| Task     | What                                                                                   | Traces                                                                                 | Status |
| -------- | -------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- | ------ |
| TASK-019 | **Home, dish catalogue and dish detail** as pre-built pages refreshed on admin changes | FR-001, FR-003, FR-004 · BR-026 · API-005, API-006 · ADR-008 · C01, C03, C04 · SPIKE-2 | To do  |
| TASK-020 | **Search** (English, Tamil script, Tamil in English letters)                           | FR-002 · API-003 · C02                                                                 | To do  |
| TASK-021 | **Grocery shop and product detail**                                                    | FR-010 · API-004, API-008, API-009 · C06, C07                                          | To do  |

### Phase 5 — Meal plan to order (customer)

| Task     | What                                                                                                                        | Traces                                                                                                  | Status |
| -------- | --------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- | ------ |
| TASK-022 | **Meal plan and grocery list** (scale, merge, map, pre-select packs, customise, add to cart)                                | FR-005 to FR-008 · BR-002 to BR-006, BR-024 · API-010 · C05                                             | To do  |
| TASK-023 | **Cooking guide** (from a meal plan and from an order)                                                                      | FR-009 · BR-005, BR-016 · API-007, API-034 · C16                                                        | To do  |
| TASK-024 | **Cart** with refresh from the server                                                                                       | FR-011 · BR-006, BR-007 · API-011 · C08                                                                 | To do  |
| TASK-025 | **Checkout review and COD order placement** (one transaction, idempotency key, stock reservation) and the order-placed page | FR-012 to FR-015 · BR-008, BR-010, BR-012, BR-014, BR-029, BR-030, BR-042 · API-028, API-029 · C13, C14 | To do  |
| TASK-026 | **Tracking link, My Orders, customer cancel, Call / WhatsApp links**                                                        | FR-016 to FR-019 · BR-021, BR-032 · API-030 to API-033 · C15, C17                                       | To do  |

### Phase 6 — Orders and insight (admin)

| Task     | What                                                                                | Traces                                                                | Status |
| -------- | ----------------------------------------------------------------------------------- | --------------------------------------------------------------------- | ------ |
| TASK-027 | **Order inbox and new-order alerts** (30-second check, sound, browser notification) | FR-037 · ADR-010 · API-085, API-086 · A03 (laptop + phone)            | To do  |
| TASK-028 | **Order detail, status workflow, payment, edit items, WhatsApp update**             | FR-038 to FR-041 · BR-018 · API-087 to API-090 · A04 (laptop + phone) | To do  |
| TASK-029 | **Printable bill / packing slip** (A5, no tax lines)                                | FR-042 · DEC-26 · A05                                                 | To do  |
| TASK-030 | **Customers, blocklist and shop-assisted password reset**                           | FR-043, FR-050 · API-091 to API-098 · A15, C12                        | To do  |
| TASK-031 | **Dashboard**                                                                       | FR-044 · API-099 · A02                                                | To do  |

### Phase 7 — Integrations, jobs and finish

| Task     | What                                                                                                                                                                                                                            | Traces                                                          | Status |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------- | ------ |
| TASK-032 | **AI recipe draft with Gemini** (strict JSON schema, daily limit, no customer data in prompts)                                                                                                                                  | FR-034 · BR-001, BR-031 · API-078 · ADR-007 · NFR-015 · SPIKE-1 | To do  |
| TASK-033 | **Scheduled jobs:** retention clean-up, nightly popularity / availability / storage check, `jobs.yml`                                                                                                                           | API-102, API-103 · ADR-009 · NFR-006                            | To do  |
| TASK-034 | **Phone push alerts for new orders** (Should)                                                                                                                                                                                   | FR-037 · P-29 · API-101                                         | To do  |
| TASK-035 | **Shared states and release readiness:** closed, paused, empty, "Waking up the shop…", error and offline states everywhere; demo-data removal from admin; Playwright end-to-end flows from architecture §14.4; check credit use | C20 · API-100 · NFR-004 · FR-045 · SPIKE-4                      | To do  |

## 3. What the owner provides, and when

Secrets go straight into `.env.local` or the hosting settings. **Never paste them in chat.**

| Needed by | Item                                                               |
| --------- | ------------------------------------------------------------------ |
| TASK-001  | A private GitHub repository                                        |
| TASK-003  | A free MongoDB Atlas cluster "suvai-dev" and its connection string |
| TASK-009  | A Google sign-in client for local development (PL-06)              |
| TASK-013  | A free Cloudinary account                                          |
| TASK-032  | A Gemini API key (free tier)                                       |

## 4. Exit checklist (Stage 8)

- [ ] Every MVP task is done
- [ ] The app builds and runs
- [ ] Every FR can be demonstrated
