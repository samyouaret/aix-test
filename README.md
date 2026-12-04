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

## AI providers

Both providers use the same OpenAI SDK transport (`OpenAiCompatibleProvider`); select with
`AI_PROVIDER`.

| `AI_PROVIDER` | Endpoint | Default model | Structured output |
|---|---|---|---|
| `deepseek` (default) | `https://api.deepseek.com` | `deepseek-v4-flash` | JSON mode (`json_object`) + schema in prompt, enforced by Zod |
| `openai` | `https://api.openai.com/v1` | `gpt-4o-mini` | native JSON schema (`json_schema`) |

Config: `DEEPSEEK_API_KEY`, `DEEPSEEK_MODEL`, `DEEPSEEK_BASE_URL`; `OPENAI_API_KEY`,
`OPENAI_MODEL`, `OPENAI_BASE_URL`.

## Evaluation

`npm run eval` runs the production extraction pipeline (same providers, prompts, validation)
over `samples_v0.1/` and compares every invoice against `expected.json`.

It reports, per the brief: accuracy for `supplier_name`, `invoice_number`, `invoice_date`,
`currency`, `total`, `tax_amount`, `line_items` (a line item counts only if every field
matches) and `status`; rejection-cause accuracy; token usage; and estimated cost (pricing is
overridable with `EVAL_INPUT_PRICE_PER_1M` / `EVAL_OUTPUT_PRICE_PER_1M`). Numbers are compared
numerically, never as strings. A full report is written to `evaluation-report.json`.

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
