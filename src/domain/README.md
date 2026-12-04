# Domain

Provider-agnostic domain logic. Populated in Milestone 2:

- `contract.ts` — `InvoiceExtraction` / `LineItem` / `InvoiceResult` types
- `schema.ts` — Zod structural validation
- `business.ts` — deterministic accept/reject rules (decimal arithmetic)
- `currency.ts`, `dates.ts`, `numbers.ts` — normalization helpers
- `errors.ts` — error classes + error classification codes
