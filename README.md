# Cognivra AIX — Invoice Intake Service

AI-native invoice intake: an LLM extracts structured fields from plain-text invoices, and
deterministic application code validates and decides. Built with NestJS + PostgreSQL (Drizzle)
+ Zod + the OpenAI SDK (OpenAI and DeepSeek). See `spec.md` for the brief.

**Golden rule:** use AI where probabilistic reasoning adds value; use conventional software
engineering everywhere correctness, consistency and reliability matter.

## How it works

```
POST /invoices { text }
  → SHA-256 input fingerprint
  → reuse a completed result for (hash, model, prompt_version)?  (idempotent replay)
  → provider extraction (DeepSeek/OpenAI, structured output)
  → parse + Zod structural validation  (empty/malformed/schema errors → classified)
  → deterministic normalization        (locale numbers, real dates, currency → ISO 4217)
  → deterministic business validation  (exact decimal sum, required fields, valid date)
  → save a completed invoice and its line items atomically, or record a technical failure
  → return the result
```

LLM output is treated as untrusted input. The model never decides `status` or the rejection
reason, and never validates its own extraction.

## Quick start

### Docker

Use Docker Compose 2.30 or newer. Copy the template, then set `OPENAI_API_KEY` in `.env`
before starting the app:

```bash
cp .env.example .env
docker compose up --build
```

Compose loads the same `.env` into the API and evaluation containers. Use literal
`KEY=value` entries without surrounding quotes. The file supplies the provider, API keys,
model names, endpoints, database URL, and optional evaluation pricing. Exported shell values
for these settings have no effect on these Compose commands.

The app waits for Postgres, applies migrations, then serves on `http://localhost:3000`.
For an existing `.env`, set `DATABASE_URL=postgres://postgres:postgres@db:5432/invoices`
to use the bundled database.

To use another model, edit `OPENAI_MODEL` in `.env`. To switch to DeepSeek, set
`AI_PROVIDER=deepseek` and fill in `DEEPSEEK_API_KEY` and `DEEPSEEK_MODEL` in the same file.
Apply the change with `docker compose up -d --force-recreate app`. Each evaluation run
reads the current `.env`.

### Local Node.js

Use a running PostgreSQL instance. In `.env`, set the provider key and set
`DATABASE_URL` to your local database URL, such as
`postgres://postgres:postgres@localhost:5432/invoices`.

```bash
npm install
npm run build
npm run db:migrate
npm run start:dev
```

## API

| Method | Path | Description |
|---|---|---|
| `POST` | `/invoices` | Body `{ "text": "<invoice text>" }`. Returns `{ idempotent, invoice }`. |
| `GET` | `/invoices/:id` | Returns a stored invoice, or 404. |

`invoice` includes `status` (`accepted` / `rejected` / `failed`), `rejectionCause`,
`rejectionReason`, the normalized fields, `lineItems`, `model`, `promptVersion`, `inputHash`.

Errors use a classified body: `{ error: { category, code, message, retryable? } }`
(categories: `request`, `provider`, `extraction`, `persistence`). Business rejections are
**not** errors — they return a normal result with `status: "rejected"`.

## OpenAPI & Postman

The OpenAPI document is generated from the controllers and DTO decorators by `@nestjs/swagger`:

- Swagger UI: `http://localhost:3000/docs`
- Generated spec (JSON): `http://localhost:3000/openapi.json`

[`docs/`](docs/) holds a Postman collection with 27 executable checks plus an environment. Run
the **Invoices** folder in order, or headless:

```bash
docker compose up --build -d
npx newman run "docs/Cognivra Invoice Intake.postman_collection.json" \
  -e "docs/Cognivra Invoice Intake.postman_environment.json"
docker compose down -v
```

## AI providers

Both providers share the OpenAI SDK transport (`OpenAiCompatibleProvider`); select with
`AI_PROVIDER`.

| `AI_PROVIDER` | Endpoint | Default model | Structured output |
|---|---|---|---|
| `openai` (default) | `https://api.openai.com/v1` | `gpt-4o-mini` | native JSON schema (`json_schema`) |
| `deepseek` | `https://api.deepseek.com` | `deepseek-v4-flash` | JSON mode (`json_object`) + schema in prompt, enforced by Zod |

Config: `DEEPSEEK_API_KEY`, `DEEPSEEK_MODEL`, `DEEPSEEK_BASE_URL`; `OPENAI_API_KEY`,
`OPENAI_MODEL`, `OPENAI_BASE_URL`.

## Validation layers

1. **Structural** — Zod validates the raw provider output (types, required keys, no extras).
2. **Business** — deterministic: required fields, real calendar date, ISO 4217 currency, and
   `sum(line item amounts) + tax == total` in exact decimal arithmetic (Decimal.js). Totals are
   never altered to make the check pass.
3. **Semantic** — measured offline by the evaluation runner against ground truth; never asked
   of the model itself.

Invalid dates are returned as `null`. Numbers are compared numerically. Monetary amounts must
fit two decimal places, and quantities and unit prices must fit four. A malformed or
out-of-range value produces a technical extraction failure. For an ambiguous form such as
`1,500` or `1.500`, a single separator followed by a valid three-digit group marks thousands.

## Idempotency

The SHA-256 of the input is a *fingerprint*; the *processing identity* is
`(input_hash, model, prompt_version)` so a document can be reprocessed after a model/prompt
change. Sequential replays reuse a completed result. A **partial unique index**
(`status <> 'failed'`) enforces one completed row and allows retries after technical failures.
Simultaneous submissions can each reach the provider before an outcome is stored.

## Testing

```bash
npm test          # unit (domain helpers, business rules, parser, pipeline, metrics)
npm run test:int  # integration: Testcontainers PostgreSQL (migrations, persistence, idempotency)
npm run test:e2e  # HTTP through the real Nest app with a deterministic fake provider
```

## Evaluation

`npm run eval` runs the production pipeline over `samples_v0.1/` against `expected.json` and
reports per-field accuracy (`supplier_name`, `invoice_number`, `invoice_date`, `currency`,
`total`, `tax_amount`, `line_items` — all fields must match — and `status`), rejection-cause
accuracy, token usage and **cost per document** as well as in total (override prices with
`EVAL_INPUT_PRICE_PER_1M` / `EVAL_OUTPUT_PRICE_PER_1M`). The full report is written to
`evaluation-report.json`.

To run the evaluation in Docker, configure the provider and model in `.env`, then run:

```bash
docker compose --profile tools run --rm --build --no-deps eval
```

## CI

`.github/workflows/ci.yml` has two jobs on Node 24:

- **verify** — lint, build, unit, integration and E2E tests. Integration/E2E use Testcontainers,
  which works on the hosted runner's Docker.
- **evaluate** — runs `npm run eval` and uploads `evaluation-report.json`. It defaults to
  OpenAI with `gpt-6-luna` and requires the `OPENAI_API_KEY` repository secret. Set the
  `OPENAI_MODEL` repository variable to select a different OpenAI model. To use DeepSeek,
  set the repository variable `AI_PROVIDER=deepseek` or select DeepSeek when dispatching the
  workflow manually, and configure `DEEPSEEK_API_KEY`. Fork PRs skip this job.

## Layout

```
src/
  config/         app setup (validation + Swagger) and the DB migration runner
  common/errors/  exception filter
  ai/             provider abstraction (DeepSeek/OpenAI), prompts, parser, pipeline
  invoices/       HTTP API, orchestration, persistence
    domain/       contracts, normalization helpers, business rules, errors
    dto/          request/response DTOs (Swagger + validation)
    db/           Drizzle schema + repository
  evaluation/     dataset loading, metrics, cost, runner, CLI
drizzle/          SQL migrations
test/             integration, e2e, helpers
docs/             Postman collection + environment
```

Unit tests live next to their source files (`*.spec.ts`); integration and end-to-end tests stay
under `test/`.

## Trade-offs / assumptions

- **Provider retries** use the OpenAI SDK defaults. The pipeline makes one correction attempt
  for correctable output errors and records refusals and incomplete responses as technical
  failures.
- **Plain-text input only** (matches the supplied samples). No PDF/image OCR in scope.
- **DeepSeek uses JSON mode**, not native JSON-schema outputs; the schema travels in the prompt
  and is enforced by Zod (+ the correction attempt).
- **NestJS 11 (CommonJS)** pinned deliberately: NestJS 12 ships ESM-only packages that the
  Jest (CJS) runner cannot load, and the spec mandates Jest.
- **Requires PostgreSQL 13+** (built-in `gen_random_uuid()`); tests use PostgreSQL 16.
- **Idempotency is scoped to completed outcomes**; failures are recorded but never reused.
