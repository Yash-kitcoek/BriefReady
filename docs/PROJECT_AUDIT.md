# Project audit

State of the repository at the first git commit, before the scope-intelligence upgrade. Each issue was seen in the code or reproduced; nothing is listed for show. The last column says what the upgrade did.

## 1. Architecture

One Next.js 16 page and one API route. No database, no accounts.

```
page.tsx -> Workspace (client state) -> POST /api/analyze
  route.ts -> provider.ts (Claude, Zod-structured output) or basic-scan.ts (keyword rules)
           -> review.ts (quote check, brief, checklist, questions)
```

## 2. User workflow

Paste a request, press Analyse, read findings beside the highlighted request, edit brief, checklist and questions, then copy, download Markdown or print. A refresh loses everything.

## 3 and 4. Existing features that work

Structured extraction with one retry; exact-substring quote check; findings in three groups with filters; brief built only from confirmed findings; editable brief, checklist and questions; copy, Markdown and print; retry that keeps the text; labelled keyword fallback. 31 unit and API tests and 6 browser tests passed.

## 5. Incomplete

- AI reviews have never run against a real model. The Vercel account has no card on AI Gateway and no provider key is set.
- Questions can be edited but not turned into a message.

## 6. Bugs and technical weaknesses

| # | Issue | Outcome |
| --- | --- | --- |
| 1 | "We need login if users register" is confirmed by the basic scan, same as "We need login" | Fixed: `decision` field and clause rules |
| 2 | "Can you add a login?" is treated as tentative because of the question mark | Fixed |
| 3 | An excluded feature is only a generic "Stated limit"; the data model cannot express exclusion | Fixed |
| 4 | Nothing checks that a real quote supports its status. A model could confirm a "maybe" | Fixed: context checks in `review.ts` |
| 5 | A quote inside another word ("form" in "platform") passes as evidence | Fixed: word boundaries |
| 6 | Only the first occurrence of a repeated quote is highlighted, without saying so | Fixed |
| 7 | "ASAP" and a missing delivery date produce two questions about one decision | Fixed: grouping by topic |
| 8 | Contradictions are not detected | Fixed |
| 9 | Model retries have no overall deadline and could outlast the function limit | Fixed |

## 7. UI and UX

Everything sits on one long page (about 4,700 px on desktop, 7,000 px on mobile). Work is lost on refresh. The landing page does not show what the result looks like.

## 8. Security

| # | Issue | Outcome |
| --- | --- | --- |
| 1 | `.env.local` held a development `VERCEL_OIDC_TOKEN` and a ZIP of the folder was made | File removed; see [SECURITY.md](SECURITY.md) |
| 2 | Rate limit is counted per server instance | See [SECURITY.md](SECURITY.md) |
| 3 | The whole request body is read before its size is checked | Fixed |
| 4 | The prompt delimiter is a fixed tag that a pasted request could close | Fixed: random tag per request |
| 5 | No security headers | Fixed |

No key or token was found in source, build output or the client bundle. The folder was not a git repository, so nothing had been committed.

## 9. Performance

No real problem found. Client JavaScript is small and the basic path answers in about 1 to 2 seconds.

## 10. Testing gaps

No tests for conditional or conflicting language or repeated quotes, and no measured accuracy.

## 11. Hackathon requirements

The only project material is the build guide PDF. It lists round evidence and a definition of done but no scoring rubric. **Compare this project with the organiser's official rubric.** Missing at audit time: repository, screenshots, demo script, benchmark. The guide also says code must be written inside the official build window and AI help must be disclosed.

## 12. Order of work

Security, then extraction and verification, scope score, client messages, scope changes, interface and saved projects, estimate, tests and benchmark, documents, deployment.
