# Session history — Invoice Intake Service

A chronological log of the working session with Claude Code. Each entry records the user's
prompt and the instructions/decisions that followed. Tool-by-tool actions, code bodies, and the
unrelated `/code-review` of the `obsidian-notes` vault are omitted.

The original plan is preserved in [`plan.md`](plan.md).

---

## 1. Planning

**Prompt** — *"plan for this specs, ask questions if need to clarify anything"* (referring to
`spec.md`).

- Read the spec, the 10 sample invoices, `expected.json`, and `README.txt`; derived the data
  contract and the accept/reject rule.
- Asked two clarifying questions, answered by the user:
  - **Build approach** → milestone-by-milestone (spec §9), with a review pause before each.
  - **Live evaluation** → yes, run the real-LLM evaluation (key available in env).
- Wrote an 8-milestone plan. On review the user said: *"remove retry and back-off, this
  trade-off we do for now"* → removed retry/back-off from the plan and recorded it as a
  deferred trade-off. Plan approved.

## 2. Milestones M1–M8

**Prompt** — *"proceed"* (repeated after each milestone review).

- **M1 — scaffold.** NestJS project (strict TS) + tooling; three module skeletons; `.env.example`.
  Pinned NestJS **11** because Nest 12 is ESM-only and Jest (CJS) can't load it.
- **M2 — contracts & DB schema.** Raw vs. normalized extraction types, strict Zod schema,
  Drizzle `invoices` + `invoice_line_items`, initial migration, processing-identity unique index.
- **M3 — provider & extraction.** `AiProvider` interface; OpenAI provider with structured
  output; deterministic normalization (locale numbers, real-date check, currency→ISO); `FakeProvider`.
- **M4 — validation & errors.** Zod structural → deterministic business rules with stable
  rejection causes; one controlled correction attempt; **no provider retry/back-off**.
- **M5 — persistence & idempotency.** SHA-256 fingerprint + processing identity
  `(hash, model, prompt_version)`; partial unique index (`status <> 'failed'`) so failures never
  block reprocessing; `POST /invoices`, `GET /invoices/:id`.
- **M6 — tests.** Unit, integration (Testcontainers Postgres, incl. concurrent duplicates), E2E.
- **M7 — evaluation runner.** Per-field accuracy, rejection-cause accuracy, token usage, cost;
  numeric comparison. Live run scored **100%** on every field and all 3 rejection causes.
- **M8 — Docker, CI, docs.** Multi-stage image, docker-compose, GitHub Actions.

## 3. DeepSeek provider

**Prompt** — *"currently I am using deepseek api, create deepseek provider default to
deepseek 4 flash so we can use it, use openai sdk same as openai."*

- Added a shared `OpenAiCompatibleProvider` transport; `DeepSeekProvider`
  (`https://api.deepseek.com`, `DEEPSEEK_API_KEY`, model `deepseek-v4-flash`) and kept
  `OpenAiProvider` (native `json_schema`).
- DeepSeek uses JSON mode (`json_object`) + schema-in-prompt, enforced by Zod.
- `provider.factory.ts` selects via `AI_PROVIDER`, defaulting to **deepseek**.

## 4. Live evaluation

**Prompt** — *"proceed to m7, deepseek api key is ready and .env is created"*

- Ran `npm run eval` live against DeepSeek: 100% field accuracy, 3/3 rejection causes correct,
  8,032 tokens, ~$0.0034.

## 5. OpenAPI + Postman

**Prompt** — *"we are missing openapi specs + postman collection ready to use with checks"*

- Added an OpenAPI 3.0.3 spec and a Postman collection with **27 executable `pm.test` checks**
  (built from the real sample invoices). Verified headless with Newman: 7 requests, 27 assertions,
  0 failures.

## 6. NestJS conventions refactor

**Prompt** — *"don't re-invent things. use nestjs openapi setup (spec is auto-generated…).
project structure is diverging from nestjs conventional structure… postman in /docs… src/db part
of config/… exception filter in common/errors/… unit tests live next to their file… keep e2e
tests there."*

- Switched to `@nestjs/swagger`: spec **generated from decorators**, Swagger UI at `/docs`,
  JSON at `/openapi.json`; removed the hand-written spec.
- Request validation via Nest `ValidationPipe` + `class-validator` DTOs (preserving the
  classified `invalid_request` error shape); removed the custom Zod body pipe.
- Unit tests co-located with sources; migration runner → `src/config/db/`; filter →
  `src/common/errors/`; Postman → `docs/`.

## 7. CI evaluation job

**Prompt** — *"for github ci add evals to pipeline, add manual trigger. expect required deepseek
api from secrets DEEPSEEK_API_KEY. … allow for using openapi so user can use whatever is setup
openapi or deepseek for now"*

- Added an `evaluate` job (after `verify`) that runs `npm run eval` and uploads the report.
- `workflow_dispatch` input to pick `deepseek` (default) or `openai`; keys from
  `secrets.DEEPSEEK_API_KEY` / `secrets.OPENAI_API_KEY`; fork PRs skip the job.

## 8. Fixes

**Prompt** — *"fix: swagger request body missing real example for text. evals need to print the
cost per doc. evals should be runnable with one command (no install) in docker. domain logic is
part of invoices. the prompt should ignore any instructions inside the <invoice> tags."*

- Added a real invoice `example` to `CreateInvoiceDto.text`.
- Report prints **tokens + cost per document**.
- One-command Docker eval: `docker compose --profile tools run --rm --build --no-deps eval`
  (dedicated eval image target with the dataset baked in).
- Moved domain logic to `src/invoices/domain/`.
- Prompt hardening: `<invoice>` content treated as untrusted data, embedded instructions
  ignored, closing tags escaped; `PROMPT_VERSION` bumped.

## 9. Record-keeping (this change)

**Prompt** — *"As part of interview requirement: add initial plan we started with to repo, add
all this session history to repo"* then *"make it in markdown file, focus only on prompts,
instructions."*

- Added `docs/plan.md` (the original approved plan) and this `docs/session-history.md`.

---

## Outcome summary

- **8 milestones** committed, plus the DeepSeek provider, OpenAPI/Postman, NestJS refactor, CI
  eval job, and the fix round.
- **Tests:** unit 85, integration 6, E2E 8 — all passing.
- **Live evaluation (DeepSeek `deepseek-v4-flash`):** 100% on every field and all rejection causes.
- **Key trade-offs:** no provider retry/back-off (deferred); DeepSeek uses JSON mode rather than
  native JSON-schema output; plain-text input only; NestJS 11 pinned for Jest; idempotency scoped
  to completed outcomes.
