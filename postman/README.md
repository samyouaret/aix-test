# Postman

Executable API checks for the Invoice Intake service.

- `Cognivra Invoice Intake.postman_collection.json` — 7 requests, 27 `pm.test` checks.
- `Cognivra Invoice Intake.postman_environment.json` — sets `baseUrl`.

## Use in Postman

1. Import the collection and the environment.
2. Select the environment (top-right) and make sure the API is running.
3. Run the **Invoices** folder **in order** (top to bottom).

The first request stores the created `invoiceId` in a collection variable that later requests
use (idempotency replay and `GET`).

## Headless (Newman)

```bash
docker compose up --build -d
npx newman run "postman/Cognivra Invoice Intake.postman_collection.json" \
  -e "postman/Cognivra Invoice Intake.postman_environment.json"
docker compose down -v
```

## What is checked

| Request | Checks |
|---|---|
| Create invoice (accepted) | 201; `idempotent` present; status `accepted`; SAR; total 1842.30; 3 line items; UUID id; SHA-256 input hash |
| Create invoice again | 201; `idempotent: true`; same invoice id |
| Create invoice (rejected) | 201; status `rejected`; cause `arithmetic_mismatch`; reason present; total preserved |
| Get invoice by id | 200; returns the requested id; status `accepted` |
| Get unknown invoice | 404; category `request`; code `not_found` |
| Get malformed id | 404; code `not_found` |
| Create invalid payload | 400; category `request`; code `invalid_request` |

Prerequisites: Postgres + the app running and the AI provider key configured (the accepted
and rejected requests make real extraction calls).
