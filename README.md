# Cognivra AIX — Invoice Intake Service

A NestJS service for the Cognivra AI-native engineering interview. An LLM extracts fields from
plain-text invoices. Application code validates them and decides whether to accept the invoice.

## Interview documents

Read these in order:

1. [spec.md](spec.md) — the requirements and engineering principles.
2. [plan.md](docs/plan.md) — the original implementation plan and milestones.
3. [session-history.md](docs/session-history.md) — the prompts, scope decisions, and verification
   results from the original build and follow-up review.

## Environment setup

From the repository root, copy the example file for a fresh checkout:

```bash
cp .env.example .env
```

Edit `.env` and set `OPENAI_API_KEY`. The template selects `AI_PROVIDER=openai` with
`OPENAI_MODEL=gpt-6-luna`. Both the npm commands and Docker Compose read `.env`. Write
literal `KEY=value` entries without surrounding quotes.

To use a different OpenAI model, edit `OPENAI_MODEL`. To use DeepSeek, set
`AI_PROVIDER=deepseek`, enter `DEEPSEEK_API_KEY`, and choose a model with `DEEPSEEK_MODEL`.
The provider endpoints are set by `OPENAI_BASE_URL` and `DEEPSEEK_BASE_URL`. For the bundled
PostgreSQL service, use `DATABASE_URL=postgres://postgres:postgres@db:5432/invoices`.

## Run the evaluation

The evaluator runs the ten supplied invoices against the configured model. It prints accuracy
by field, rejection-cause accuracy, token usage, and estimated cost. Either command can run
before you start the API or PostgreSQL.

### With Docker Compose (recommended)

Use Docker Compose 2.30 or newer:

```bash
docker compose --profile tools run --rm --build --no-deps eval
```

To save the JSON report on your host from Docker, bind-mount the output file:

```bash
touch evaluation-report.json
docker compose --profile tools run --rm --build --no-deps \
  -v "$PWD/evaluation-report.json:/app/evaluation-report.json" eval
```

### With npm (alternative)

Use Node 24. From the repository root, install the dependencies and run the evaluation:

```bash
npm ci
npm run eval
```

The JSON report is saved as `evaluation-report.json` in the repository root.

Set both `EVAL_INPUT_PRICE_PER_1M` and `EVAL_OUTPUT_PRICE_PER_1M` in `.env` to override
the token prices used in the estimate.

In three runs of the ten-invoice dataset, GPT-6 Luna scored 30/30 on invoice number and status.
GPT-4o mini scored 21/30 on invoice number and 27/30 on status with the same prompt. The
[model benchmark](docs/session-history.md#13-model-benchmark-and-ci-default) records the comparison.

## Run the API

### With Docker Compose

```bash
docker compose up --build -d
```

The API waits for PostgreSQL and applies migrations at startup. Open
[Swagger UI](http://localhost:3000/docs), expand `POST /invoices`, and run the prefilled
example. Use the returned ID with `GET /invoices/{id}` to retrieve the stored result.
The [OpenAPI JSON](http://localhost:3000/openapi.json) is generated from the NestJS controllers
and DTOs. The [Postman guide](docs/postman.md) covers the collection and its executable checks.

After changing provider or model settings, run `docker compose up -d --force-recreate app`
to apply them to the API container.

| Method | Path | Result |
|---|---|---|
| `POST` | `/invoices` | Submit `{ "text": "<invoice text>" }`. Returns `{ idempotent, invoice }`. |
| `GET` | `/invoices/:id` | Retrieve a stored invoice, or receive a 404. |

A business rejection returns a normal invoice result with `status: "rejected"` and a cause.
Request, provider, extraction, and persistence errors return a classified `error` object.
Recorded technical failures can be retrieved with `status: "failed"`.

### With npm

Use Node 24 and a running PostgreSQL instance. Set `DATABASE_URL` in `.env` to its address,
for example
`postgres://postgres:postgres@localhost:5432/invoices`.

```bash
npm ci
npm run db:migrate
npm run start:dev
```

## Architecture

The project runs as one NestJS service with a PostgreSQL database. The API and evaluation CLI
share the extraction pipeline and the invoice rules.

```text
POST /invoices ---+--- Evaluation CLI
                  |
                  v
       Extract fields with an LLM
                  |
                  v
       Check JSON with Zod, normalize fields,
       and apply invoice rules
                  |
         +--------+--------+
         v                 v
  API: save result    Eval: compare result
  in PostgreSQL       with expected.json
```

- **AI** (`src/ai/`) uses a versioned prompt to ask OpenAI or DeepSeek for invoice fields as
  written. Both providers use the OpenAI SDK. OpenAI uses Structured Outputs and DeepSeek uses
  JSON mode with the schema in the prompt. Zod checks the returned JSON in either case.
- **Invoices** (`src/invoices/`) owns the API, business rules, and storage. The pipeline uses
  deterministic helpers to normalize dates, currency, and locale-specific numbers. The invoice
  rules check required fields, validate the date and currency, and compare the stated total
  against the sum of the line amounts plus tax using Decimal.js. Drizzle saves a completed
  invoice and its line items in one PostgreSQL transaction.
- **Evaluation** (`src/evaluation/`) runs the same pipeline and rules on the sample invoice
  text, then compares the normalized fields and decision against the local `expected.json`.
  A line-item match requires every field of every line to match. The provider receives the
  invoice text and extraction instructions.

The API checks for a completed result before calling the provider. It uses the SHA-256 hash
of the original text together with the configured model and prompt version. A partial unique
index allows one completed result per identity. Sequential replays reuse that result, and a
technical failure allows a later submission to retry.

### Scope and trade-offs

- The API accepts plain text. OCR and request coordination for simultaneous submissions are
  outside the interview scope.
- Monetary amounts must fit two decimal places. Quantities and unit prices can use four.
  The pipeline reports unsupported precision as an extraction failure before storage.
- The OpenAI SDK handles transport retries. The extraction pipeline allows one correction
  attempt for eligible output failures and records refusals or incomplete responses as
  technical failures.

## Tests and CI

```bash
npm ci
npm run lint
npm run build
npm test
npm run test:int
npm run test:e2e
```

Unit tests cover parsing, business rules, and evaluation scoring. Integration tests use
PostgreSQL through Testcontainers. HTTP end-to-end tests use a deterministic fake provider.
The live evaluation measures how well a real model extracts fields from the supplied invoices.

GitHub Actions runs those checks before the evaluation job. CI evaluation uses
`gpt-6-luna` and the `OPENAI_API_KEY` repository secret by default, then uploads the JSON
report. Use the `OPENAI_MODEL` repository variable to select another OpenAI model. To evaluate
DeepSeek, select it in the manual workflow or set `AI_PROVIDER=deepseek` and configure
`DEEPSEEK_API_KEY`. Fork pull requests skip the evaluation job.
