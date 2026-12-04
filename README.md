# Cognivra AIX — Invoice Intake Service

AI-native invoice intake: an LLM extracts structured fields from plain-text invoices, and
deterministic application code validates and decides. Built with NestJS + PostgreSQL (Drizzle)
+ Zod + the OpenAI SDK.

> Status: under construction, milestone by milestone. See `spec.md` for the brief.

## Principles

- Backend owns correctness; LLM output is untrusted input.
- Fail explicitly — never silently invent, correct, or discard extracted values.
- Keep provider/SDK types behind a common interface.
- Modular monolith, simple and testable.

## Getting started

```bash
cp .env.example .env          # then set OPENAI_API_KEY / DATABASE_URL
npm install
npm run build
npm run test                  # unit
npm run test:int              # integration (Testcontainers PostgreSQL)
npm run test:e2e              # e2e
```

## Layout

```
src/
  domain/         provider-agnostic contracts, validation, business rules
  invoices/       HTTP API, orchestration, persistence
  ai/             provider abstraction, prompts, normalization
  evaluation/     dataset loading, accuracy + cost reporting
```

## Trade-offs (current)

- **No retry / back-off yet.** Provider failures are classified and surfaced as technical
  failures; retry with exponential back-off + jitter is deferred.
- **Plain-text input only** (matches the supplied samples). No PDF/image OCR in this scope.
- **Requires PostgreSQL 13+** (built-in `gen_random_uuid()`); tests use a recent Postgres image.
- **NestJS 11 (CommonJS)**, pinned deliberately: NestJS 12 ships ESM-only packages, which the
  Jest (CJS) test runner cannot load. Node runs either, but the spec mandates Jest.
- **Idempotency** keys on `(input_hash, model, prompt_version)` for *completed* outcomes
  (accepted/rejected). The unique index is partial (`status <> 'failed'`), so technical
  failures are recorded for observability but never block reprocessing the same input.
