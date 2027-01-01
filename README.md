# SUVAI

SUVAI is the online shop for a family grocery shop in Arni, Tamil Nadu. Customers pick vegetarian Indian dishes and the number of people, get one combined grocery list mapped to the shop's real products, and order with pay on delivery. The owner runs orders, stock, products and recipes from the admin panel at `/admin`.

This is V1. The requirements live in the project documents (PRD v1.3.2, architecture v1.2, database v1.0, API v1.0, Stage 7 screens); see [`docs/README.md`](docs/README.md).

## Stack

Next.js (App Router) · TypeScript (strict) · Tailwind CSS + shadcn/ui · Zod · MongoDB Atlas + Mongoose · JWT with rotating refresh tokens · Cloudinary · Gemini (admin recipe drafts only) · Netlify. Every service runs on a free plan.

## Requirements

- Node.js 22.13 or newer (see `.nvmrc`)
- npm 10

## Getting started

1. Create a free MongoDB Atlas cluster named `suvai-dev`. In Atlas, add a database user and allow your own IP address.
2. Copy `.env.example` to `.env.local` and fill in the values. Never commit `.env.local` or paste its contents in a chat.
3. Run:

```bash
npm install
npm run db:indexes   # creates the collections and indexes
npm run admin:create -- --login owner --name "Owner"   # prints a temporary password
npm run demo:seed    # loads the demo shop: products, dishes, areas and settings
npm run dev          # http://localhost:3000
```

If a setting is missing or wrong, the server says which one and answers no requests.

## Scripts

| Script                            | What it does                                                                    |
| --------------------------------- | ------------------------------------------------------------------------------- |
| `npm run dev`                     | Start the development server                                                    |
| `npm run build` / `npm start`     | Production build and server                                                     |
| `npm run lint`                    | ESLint, fails on any warning                                                    |
| `npm run format` / `format:check` | Prettier                                                                        |
| `npm run typecheck`               | Generate route types, then `tsc --noEmit`                                       |
| `npm test` / `test:coverage`      | Vitest unit and API tests (coverage: 70 % overall, 90 % for `src/domain`)       |
| `npm run test:unit`               | Only the quick tests that need no database                                      |
| `npm run test:e2e`                | Playwright on a 360 px phone viewport, against the production build             |
| `npm run db:indexes`              | Create the collections and bring their indexes up to date                       |
| `npm run db:backup`               | Save the database to `backups/` (personal data: keep it private)                |
| `npm run db:restore`              | `-- <file> --target <database>`: replace a database with a backup               |
| `npm run db:init-settings`        | Create the shop settings with starting values (`demo:seed` does this too)       |
| `npm run demo:seed`               | Load the demo shop: about 100 pack sizes and 15 dishes with recipes             |
| `npm run demo:remove`             | Show the demo data; add `-- --confirm <database>` to remove all of it           |
| `npm run admin:create`            | `-- --login <id> --name <name>`: add an admin; prints a temporary password once |
| `npm run admin:reset-password`    | `-- --login <id>`: new temporary password, for when no other admin can help     |
| `npm run check`                   | Everything CI runs except end-to-end tests                                      |

The API and end-to-end tests start a temporary MongoDB. The first run downloads it (about 100 MB); no Atlas data is touched. Backups need the free [MongoDB Database Tools](https://www.mongodb.com/try/download/database-tools).

To run end-to-end tests with a Chromium you already have, set `PLAYWRIGHT_CHROMIUM_PATH` to its executable; otherwise run `npx playwright install chromium` once.

A pre-commit hook (Husky + lint-staged) formats and lints staged files and type-checks the project.

## Folder structure

```
app/            Next.js routes: (shop) pages, admin/, api/
src/domain/     Pure business logic (no framework or database imports), fully unit-tested
src/server/     Database, repositories, services, auth, AI, images, import, jobs
src/shared/     Zod schemas and helpers used by the browser and the server
src/ui/         components/ (base controls), shop/ and admin/ (page frames), fonts/, lib/
scripts/        Seed and remove demo data, admin setup, database backup and restore
tests/          unit/, api/, e2e/
docs/           Project documents
```

Folders are added as their tasks need them (see `docs/08-dev-plan.md`). Lint rules stop `src/domain` from importing framework, database or UI code, and stop `src/ui` from importing server code.

## Server

- Every endpoint is wrapped in `route()` (`src/server/http/route.ts`): request ID, origin check, rate limit, Zod validation, standard errors and one log line.
- Expected failures are thrown as `AppError` with a code from `src/shared/errors.ts`. Anything else is logged and shown as a general message.
- The 18 collections are in `src/server/db/models`. Use `inTransaction()` when several writes belong together.
- `next.config.ts` sends the security headers with every page. Browsers may load and send only to this site, so add an address to the Content-Security-Policy when a task needs another one.
- Log IDs, codes and counts only. Errors go in as `{ err }`, which removes the values they quote.

## Sign-in

`src/server/auth` holds one system for customers and admins, with separate accounts and cookies (architecture §6).

- A signed access token works for 15 minutes. A refresh token, of which only the hash is saved, gets a new pair and is then retired. A retired token that comes back ends every session of the account.
- Endpoints call `requireCustomer(request)` or `requireAdmin(request)`. `proxy.ts` only sends signed-out visitors of `/checkout`, `/account` and `/admin` to the log-in page.
- Admin pages put their content in `AdminPage`, which shows it only to a signed-in admin. Call `currentAdmin()` before reading data for a page.
- In the browser, call the API with `callApi()`: it renews an expired token once and lets open tabs take turns.
- Check passwords with `verifyPassword()`, which also counts the wrong ones and locks the account.
- To change the signing key, put a new one first in `JWT_SIGNING_KEYS` and keep the old one behind it for 15 minutes.
- The cookies need HTTPS or `http://localhost`. Safari doesn't accept them on `localhost`, so use Chrome, Edge or Firefox for development.

## Demo data

The demo shop is written in `scripts/demo` and every record carries `isDemo: true`. It includes two customers, 90000 00001 and 90000 00002; `demo:seed` makes a new password for them each time and shows it once. Loading and removing are all-or-nothing. Removal also takes out what belongs to demo records, such as test orders, and stops without changing anything while your own records still depend on them (for example, a real product in a demo category).

## Design system

The SUVAI tokens (colours, type styles, radii, shadows, breakpoints) live in `app/globals.css`. Tailwind's default colours and type sizes are switched off, so only approved values work, e.g. `bg-brand-700`, `text-h2`, `rounded-lg`. Base controls in `src/ui/components` follow the shadcn/ui pattern on Radix primitives.

- Loading: give each `<Suspense>` a skeleton with the shape of the real content (`page-skeletons.tsx` in `src/ui/shop` and `src/ui/admin`), so nothing jumps. Use `<Button busy>` while a button works, `useRefresh()` with `<Refreshing>` after a change, and `openFresh()` for a full page load. `error.tsx` shows a Retry when a page can't be read.
- Customer pages wrap their content in `ShopPage` (phone header, shop status). Which pages show the bottom navigation, cart bar, category bar and footer is set in one table: `src/ui/shop/shell-rules.ts`.
- Admin pages wrap their content in `AdminPage` (title bar) inside `app/admin/(panel)`.

## Definition of done (every task)

1. Code meets the engineering standards in architecture §14.
2. Lint, type-check, tests and production build pass, locally and in CI.
3. New behaviour has tests that trace to FR / BR IDs.
4. Checked at 360 px, with loading, empty and error states.
5. No personal data in logs and no secrets in code.
6. Docs updated when a decision changes.
7. Committed with a conventional-commit message, e.g. `feat(cart): merge duplicate variants`.
