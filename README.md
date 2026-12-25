# BriefReady

Paste a client's project request. BriefReady lists what is **confirmed**, what is **unclear** and what is **missing**, shows the client's exact words behind each point, and drafts an editable brief, a deliverables checklist and a prioritised question list.

For freelancers, small agencies, designers and consultants who need to clarify scope before quoting or starting work.

Live demo: https://briefready-psi-two.vercel.app

## Run it

```bash
npm install
npm run dev
```

It works without any key, using the basic scan described below. For AI reviews, use one of:

- **Your Anthropic key**: copy `.env.example` to `.env.local` and set `AI_PROVIDER_API_KEY`.
- **Vercel AI Gateway**: no key needed on Vercel, since the project's OIDC token is used. The Vercel team needs a card on file or gateway credit. Locally, run `vercel env pull .env.local`.

`AI_PROVIDER_MODEL` overrides the default model, Claude Opus 5.6. Opus 5.6 requires 30-day data retention at the provider.

## How it works

```
Browser -> POST /api/analyze -> input checks and rate limit
        -> Claude (structured output, Zod schema, one retry)
        -> quote verifier -> brief, checklist and questions built in code -> editable workspace
```

- The model only proposes findings. `src/lib/review.ts` checks that every Confirmed and Unclear quote is an exact substring of the request. A finding that fails is left out and listed under "Needs human review".
- Code, not the model, builds the brief and checklist, from Confirmed findings only and with the client's own words. Everything else says "To be confirmed".
- Questions come only from Unclear and Missing findings, ordered by impact, then scope, deadline, functionality, content, acceptance.
- The pasted request is treated as data. It is delimited in the prompt, output is validated, and nothing in it can trigger an action.
- **Basic scan**: with no usable AI account, `src/lib/basic-scan.ts` applies keyword rules and the page says so. It can miss points and misread context.

## API

`POST /api/analyze` with `{ "requestText": "..." }` (1 to 12,000 characters)

| Status | Meaning |
| --- | --- |
| 200 | `{ originalRequest, review }`; types are in `src/lib/types.ts`. `review.mode` is `ai` or `basic` |
| 400 / 413 | Invalid or too-long input |
| 429 | More than 15 reviews in 10 minutes from one address |
| 502 | Model output did not match the schema, twice |
| 503 | Provider failed or timed out |

## Tests

```bash
npm test                         # unit, API and component tests; the model is mocked
npm run build && npm run test:e2e  # browser tests, desktop and mobile; needs Chrome
BASE_URL=https://... npm run test:e2e  # same tests against a deployment (uses AI credit if AI is on)
```

## Privacy

No accounts, database, analytics or request logging. The request lives in browser memory and is sent to the server and, for AI reviews, the AI provider, which may retain it under its own policy.

## Known limits

- A verified quote proves the words are in the request, not that they were interpreted correctly.
- One request at a time; no attachments or threads. Tested in English only.
- The rate limit is counted per server instance.

Next: per-finding corrections, multi-message review, saved versions with consent.

## Disclosure

Built with AI assistance (Claude Code) from the team's build guide. Libraries: Next.js, React, Tailwind CSS, Zod, Anthropic SDK, Vitest, Testing Library, Playwright.
