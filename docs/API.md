# API

Both endpoints accept and return JSON. Types are defined as Zod schemas in `src/lib/types.ts`. Errors from the app have the shape `{ "error": "message" }`.

## POST /api/analyze

Request: `{ "requestText": "...", "template": "website" }`. `requestText` has 1 to 12,000 characters after trimming. `template` is optional: `website`, `ecommerce`, `app` or `design`. It adds open questions for that kind of project, always with the decision `unanswered`.

Response 200:

```json
{
  "originalRequest": "We might need login.",
  "review": {
    "mode": "ai",
    "findings": [{
      "id": "f1", "decision": "tentative", "status": "unclear",
      "topic": "authentication", "decisionKey": "authentication", "category": "feature",
      "title": "Login", "detail": "...", "impact": "medium",
      "evidenceQuote": "might need login", "offsets": [3], "conflictQuote": null, "caution": null,
      "whyItMatters": "...", "ifUnresolved": "...", "question": "..."
    }],
    "needsReview": [],
    "brief": [], "checklist": [], "questions": []
  }
}
```

Each `checklist` item has `criteria`: suggested checks that show when it is done. `mode` is `ai` or `basic`. `needsReview` holds titles of findings left out because their quote was not in the text.

## POST /api/compare

Request:

```json
{
  "message": "Can we also add a blog?",
  "scope": [{ "id": "f1", "title": "Website", "topic": "deliverables", "kind": "included" }]
}
```

`message` has the same limit as above. `scope` holds 1 to 100 items; `kind` is `included`, `excluded` or `undecided`.

Response 200: `{ "mode", "changes", "needsReview" }`. Each change has `id`, `classification` (`new`, `modified`, `removed`, `uncertain` or `existing`), `requirement`, `topic`, `scopeItemId`, `originalState`, `evidenceQuote`, `offsets`, `why`, `potentialImpact`, `impact`, `action` and `accepted`, which starts as `false`.

## POST /api/reconsider

Request: `{ "requestText", "messages", "title", "decision", "quote", "note" }`. Response 200: `{ "finding" }`, or `null` if the client's words do not support one. 503 when no AI is available.

`/api/analyze` and this call accept `messages`: `[{ "from", "at", "byClient", "start", "end" }]`, ranges of `requestText` in order. Findings may then have `replaces`: `[{ "quote", "offset" }]`.

## Review links

`data` is always encrypted in the browser.

| Call | Body or header | Response |
| --- | --- | --- |
| `POST /links` | `{ "data" }` | `{ "id", "token", "expiresAt" }` |
| `GET /links?ids=a,b` | | For each id: `{ "state", "answers" }` or `null` |
| `GET /links/<id>` | | `{ "state", "data", "expiresAt", "answers" }` |
| `POST /links/<id>` | `{ "data" }` | `{ "ok": true }` |
| `DELETE /links/<id>` | `Authorization: Bearer <token>` | `{ "ok": true }` |

404 or 410: expired or cancelled. 501: no database is connected.

## Errors

| Status | Meaning |
| --- | --- |
| 400 | Not JSON, or missing or invalid fields |
| 413 | Text over 12,000 characters, or body over 200,000 |
| 429 | Too many calls from one address. The firewall sends its own body: `{ "error": { "code", "message", "id" } }` |
| 502 | The model's reply did not fit the schema, twice |
| 503 | The provider failed or timed out |
