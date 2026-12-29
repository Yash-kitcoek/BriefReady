# Architecture

```mermaid
flowchart TD
  UI[App pages in the browser] -->|request text| A[POST /api/analyze]
  UI -->|new message + agreed scope| C[POST /api/compare]
  A & C --> V[api.ts: type, size, shape, rate limit]
  V --> P{Usable AI account?}
  P -->|yes| M[Groq or Claude, structured output]
  P -->|no| B[Keyword rules]
  M & B --> E[Quote check, context check, grouping]
  E --> UI
  UI <--> S[(Browser storage)]
  UI -->|brief inside the link| R[/review page for the client/]
  R -->|response code| UI
```

## Frontend

| Address | Page |
| --- | --- |
| `/` | Home, rendered on the server |
| `/app` | Dashboard: every project, its status and scope alerts |
| `/app/new` | Paste a request and analyse it |
| `/app/project?id=...&tab=...` | One project, with its sections in the sidebar |
| `/app/scopes`, `/app/settings` | Agreed scopes, and defaults for new projects |
| `/review` | What the client sees |

`Shell` is the frame around the app pages. Project ids are only known in the browser, so the pages are static and read them there. All rules live in `src/lib`; components only display and edit. Colours are tokens in `globals.css`, with one set for light and one for dark.

Next.js keeps a page alive after you leave it. `ProjectPage` therefore saves inside each edit, starting from the saved copy of that project, and never from an effect: an effect that runs again could bring back a deleted project.

The example on the home page is produced by the real basic scan at build time.

## Analysis

1. `api.ts` checks content type, size and shape, then the rate limit.
2. `provider.ts` sends the text to the AI inside a randomly named marker, with a Zod schema for the reply. It uses an Anthropic key if set, then a Groq key (`groq.ts`), then Vercel AI Gateway. A reply that does not fit is retried once. All attempts share a 200-second limit.
3. The model gives each point a **decision**: required, excluded, tentative, conditional, ambiguous, conflicting or unanswered. Code derives the status from it, so the two cannot disagree.
4. `review.ts` checks the evidence, then builds the brief, checklist and questions. The model writes none of those three.

## Evidence checks

| Check | Result if it fails |
| --- | --- |
| The quote is an exact, whole-word part of the request | The client's own clause is used if it asks for exactly the named point. Otherwise it is left out and listed for human review |
| The words around it do not say "maybe", "if" or "not" | Changed from confirmed to unclear, with the reason shown |
| A confirmed deadline contains a date or duration | Changed to unclear |
| Both quotes of a contradiction are real | Changed to ambiguous |

Every position of a repeated quote is highlighted and the page says how often it appears. The context check applies to the model's answers. The basic scan reads the same clause rules (`language.ts`) while it scans.

## Grouping

Each topic in `topics.ts` is either single-answer (deadline, budget, design) or not (deliverables, features). Open findings on a single-answer topic are one decision, so "ASAP" and a missing date cost points once and produce one question. The same item required in one place and excluded in another becomes one conflict.

## Score

`score.ts` starts at 100 and subtracts once per open decision.

| | High | Medium | Low |
| --- | --- | --- | --- |
| Missing | 12 | 7 | 3 |
| Unclear | 5 | 3 | 1 |

Exclusions cost nothing. If nothing is confirmed, the score cannot go above 39; otherwise a message with no requirements could score well. The bands start at 85, 65 and 40.

## Conversations

`conversation.ts` splits a pasted WhatsApp export, email thread or list of dated messages, oldest first. Text that does not start with a message header stays one message. The user says which sender they are, because the freelancer's "do you need a blog?" must never count as a request.

The request text is the messages joined together, and each message is a range in it, so quotes and highlights work as before. `applyLaterMessages` in `review.ts` decides what is still true: a later message replaces an earlier one about the same point, and the earlier words are kept in `replaces` and shown struck through. The model may name the words a point replaces, but code checks that they are real, the client's, and earlier. Two statements in one message are still a contradiction.

A single message uses exactly the prompt it was measured with.

## Corrections

`correct.ts` changes, adds or removes one finding, rebuilds everything that follows from the findings, and puts the user's edits back on top: it compares the draft with what the old findings produced, and keeps whatever differs. If an edit has no place any more, the user is asked first. The analysis' own version is kept in `was`, so every correction can be undone. A point without the client's words says it was added by the freelancer, everywhere.

"Ask the AI to look again" (`/api/reconsider`) sends one finding and a remark. Its answer passes the same quote and wording checks and only fills in the form.

## Live review links

```
freelancer's browser: brief + new random key -> AES-256-GCM -> POST /links -> Redis, 14 days
link: /review?id=<id>#<key>        the part after # is never sent to a server
client's browser:     GET /links/<id> -> decrypt -> answer -> encrypt -> POST /links/<id>
freelancer's browser: GET /links?ids=... every 20 seconds while visible -> decrypt -> saved with the project
```

Each answer carries the hash of the brief it was given for, and is dropped if that is not the brief of this link. The server adds the time. Cancelling needs a token that only the freelancer's browser has; it deletes the brief at once and leaves an empty record, so the client is told the link was cancelled.

The routes are not under `/api/` on purpose: the firewall allows 40 calls there per ten minutes to protect the AI, and checking for answers would use them up. They have their own limit, counted in Redis. Without a database, the older link with the brief inside it is used.

## Suggestions

`suggest.ts` proposes checks for each deliverable, and assumptions, exclusions and dependencies. `templates.ts` adds questions for a chosen project type. Both are written rules, not AI: they cost no AI call, which matters on a free plan, and give the same result every time.

- A line quoting the client starts as confirmed. Everything else starts as not confirmed, and says so in the app, the export and the client's page.
- A phone check is suggested only if the client asked for phones.
- A template question is skipped if the request already mentions the subject. It is always `unanswered`, so it can never confirm anything.
- Confirmed exclusions go into the first scope version, so a later request for them is recognised.

Projects saved before these fields existed get suggestions when they are opened (`withSuggestions`), and keep the user's edits.

## Readiness

`score.ts` rates the client's message and never moves. `readiness.ts` follows the freelancer's progress: which open decisions are ticked as settled, whether the answers are in the brief, and whether suggestions were checked. Any open critical decision means "Not ready to quote".

## History and fingerprints

`history.ts` builds the timeline from what the project already stores, so there is no second log that could disagree with it. The printed report and the Markdown export use the same text.

`fingerprint.ts` works out a SHA-256 over each scope version and the fingerprint before it. The value is stored when the version is saved and worked out again when History opens. A difference is shown as "Changed after it was saved".

This has a limit. Everything is in the user's own browser, so someone who edits a version could also store a new fingerprint. It only proves something to the other side if they hold a copy, which is why the fingerprint goes into the agreed scope and the change proposal the client receives. "Check a fingerprint" accepts such an old message and names the version.

## Scope changes

A version is a list of included, excluded and undecided items. Undecided items matter: "we may need payments later" is remembered, so a later request for payments is shown as raised earlier but never agreed.

`compare.ts` checks the quote and the scope link of every proposed change, and corrects labels the scope disproves. An item that was never agreed cannot be "already in scope", and an agreed item cannot be "new". Doubtful cases are labelled for the freelancer to decide. `changeImpact` in `estimate.ts` adds up the freelancer's own hours, rate and buffer for new and modified items; nothing is guessed. Accepted changes create a new version; `nextBaseline` never alters the earlier one.

## Saving

`storage.ts` keeps each project under its own browser storage key and checks it with Zod when it is read. If the browser refuses to save, the project is kept in memory so moving between pages does not lose it. The analysis (`review`) is never edited. Edits live in `draft`. Replace this one file to add a database.

## Client review

The brief is compressed into the part of the link after `#`, which browsers do not send to servers. The client's answer is a code that carries a fingerprint of the brief they saw, so it cannot be recorded against another draft. This needs no database or accounts, but see the limits in [SECURITY.md](SECURITY.md).

## Failures

| Cause | What the user gets |
| --- | --- |
| No AI credentials, the account is refused, or a Groq limit is used up | Basic result, labelled |
| Provider down or too slow | Error with retry; the text stays |
| Reply does not fit the schema twice | Error with retry |
| Browser cannot save | Warning to download the project file |
