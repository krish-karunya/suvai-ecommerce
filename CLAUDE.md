@AGENTS.md

# Working on SUVAI

- Build only what the approved documents describe (see `docs/README.md`). If a document is wrong or missing something, stop and ask the owner before changing course.
- Work one task from `docs/08-dev-plan.md` at a time. A task is done only when `npm run check` and `npm run test:e2e` pass.
- Money is integer paise (BR-034). Business times are Asia/Kolkata (NFR-011).
- Validate every form, API input and output, environment variable, AI response and Excel row with the shared Zod schemas in `src/shared/schemas` (ADR-013).
- `src/domain` stays pure TypeScript with unit tests. UI code never imports server code.
- Never log names, mobile numbers, addresses, emails, passwords or tokens (NFR-008). Never hardcode secrets.
- Customers never trigger an AI call. Gemini is used only in `src/server/ai` for admin recipe drafts (DEC-03, DEC-08).
