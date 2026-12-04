# AI Engineering Workflow & Principles
## Cognivra · Invoice Intake Service

### 1. Core principles

1. **Backend owns correctness.** LLMs extract information; deterministic application code validates and decides.
2. **Treat LLM output as untrusted input.** Always parse, validate, and normalize before using or persisting it.
3. **Fail explicitly.** Never silently invent, correct, or discard extracted values.
4. **Keep boundaries clear.** Domain logic must not depend on a specific LLM provider or database implementation.
5. **Prefer simplicity.** Build a modular monolith. No premature abstractions, microservices, queues, or unnecessary infrastructure.
6. **Make everything testable.** Inject external dependencies and keep business logic deterministic.
7. **Measure AI quality.** Use ground-truth datasets, field-level accuracy, and cost tracking.
8. **Make failures observable.** Track error categories, model, prompt version, token usage, and processing outcomes.

### 2. Technology stack

- TypeScript + NestJS
- PostgreSQL
- Drizzle ORM (lightweight, SQL-first)
- Zod (runtime schema validation)
- OpenAI SDK (initial provider)
- Jest + Supertest
- Testcontainers (real PostgreSQL in tests)
- Docker + Docker Compose
- GitHub Actions

### 3. Architecture

Modular monolith with three main modules:

- **Invoices:** API, orchestration, domain validation, persistence.
- **AI:** provider interface, provider implementations, prompts, response normalization.
- **Evaluation:** dataset loading, ground-truth comparison, accuracy and cost reporting.

Keep provider-specific SDK types isolated behind a common interface.

### 4. Error classification and handling

Never treat every failure as the same error.

**A. Request errors**
- Invalid payload, missing text, oversized input.
- Return appropriate HTTP 4xx.

**B. Provider errors**
- Network failures, timeouts, rate limits, provider outages.
- Retry transient failures with bounded exponential backoff and jitter.
- Respect provider retry-after instructions.
- Do not retry authentication or configuration errors.

**C. Extraction/output errors**
- Empty response, incomplete response, refusal, malformed JSON, schema mismatch.
- Validate every response using Zod.
- Allow at most one controlled correction attempt when appropriate.
- If unsuccessful, record a technical extraction failure.

**D. Business validation errors**
- Missing required fields, invalid dates, arithmetic inconsistencies.
- Preserve extracted data and rejection reasons.
- Mark the invoice as rejected, not technically failed.

**E. Persistence errors**
- Database unavailable, transaction failure, constraint violations.
- Roll back incomplete transactions and report technical failures.

Business rejection and technical failure are different outcomes.

### 5. Validation principles

Use three layers:

1. Structural: Zod validates types, required properties, and output shape.
2. Business: deterministic rules validate dates, required fields, and financial calculations.
3. Semantic: evaluate whether extracted values faithfully represent the original document.

Never ask the LLM to decide whether its own extraction is correct.

Use decimal arithmetic for financial calculations and PostgreSQL NUMERIC for monetary values.

Never silently modify invoice totals to make calculations match.

### 6. Idempotency and input hashing

Calculate a SHA-256 hash of the original invoice input.

Use it to:
- Identify identical submissions.
- Skip processing when a completed result already exists.
- Associate repeated requests with an existing result.
- Support traceability and debugging.

Store the hash in PostgreSQL and enforce the appropriate uniqueness constraint.

Important: distinguish an input fingerprint from a processing identity. Include the model and prompt version when deciding whether an existing extraction can be reused. The same document may legitimately need reprocessing after a prompt or model change.

Use a database constraint to enforce one completed result per processing identity. Save a completed invoice and its line items in one transaction.

### 7. Testing strategy

**Unit tests**
- Business rules, date validation, decimal calculations, error classification, evaluation metrics.

**Integration tests**
- Real PostgreSQL using Testcontainers.
- Repositories, migrations, transactions, constraints, idempotency.

**E2E tests**
- HTTP request through extraction orchestration to persistence.
- Supertest + deterministic fake LLM provider.

**AI evaluations**
- Real LLM against the 10 supplied invoices.
- Compare against expected.json.
- Report accuracy per field, rejection accuracy, token usage, and cost.

Tests verify application correctness. Evaluations measure model quality.

### 8. AI evaluation principles

- Never expose expected.json to the extraction model.
- Use the same extraction pipeline as the API.
- Compare every required field.
- Count line items as correct only when all their fields match.
- Track model and prompt versions.
- Record cost for every attempt, including retries and corrections.
- Use evaluation results to guide prompt and model improvements.

### 9. Development workflow

Work incrementally. One milestone at a time.

1. Initialize project and architecture.
2. Define domain contracts and database schema.
3. Implement provider abstraction and structured extraction.
4. Implement output validation and error classification.
5. Implement persistence and idempotency.
6. Add unit, integration, and E2E tests.
7. Implement AI evaluation runner.
8. Add Docker, CI, documentation, and final review.

For every milestone:
- Review the design before implementation.
- Ask the coding agent to implement only the current scope.
- Review the actual code and architectural decisions.
- Run relevant tests.
- Fix issues before proceeding.
- Commit working milestones.

### 10. Definition of done

- Correct extraction contract and structured LLM output.
- Explicit error classification and bounded retries.
- Deterministic business validation.
- Accepted, rejected, and technical failure outcomes handled separately.
- PostgreSQL persistence and input hashing.
- Unit, integration, and E2E tests passing.
- Evaluation command reporting accuracy and cost.
- One-command Docker startup.
- GitHub Actions CI.
- Clear README and documented trade-offs.

**Golden rule:** Use AI where probabilistic reasoning adds value. Use conventional software engineering everywhere correctness, consistency, and reliability matter.