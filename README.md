# BriefReady

**From vague client requests to clear, agreed project scopes.**

Live demo: https://briefready-psi-two.vercel.app

![Scope overview for the example project](docs/screenshots/overview.png)

## The problem

"Build a modern website quickly." A freelancer who quotes on that message has guessed the pages, the deadline, who writes the content and when the work is finished. Each guess can become unpaid work or a dispute.

A general AI chat makes this worse, because it fills gaps with sensible-sounding details. BriefReady does the opposite: it shows what the client said, in their own words, and keeps everything else visibly open.

## What it does

1. **Understand the scope.** Findings are confirmed, unclear or missing, each linked to the client's exact words. A clarity score from 0 to 100 shows its full working. The biggest gaps come first, with why they matter, what could go wrong and what to ask.
   Paste a whole WhatsApp chat or email thread and later messages win: each point shows which message it came from and what it replaced. If the AI is wrong, correct the finding or add one, and the score, brief, checklist and questions follow while your own edits stay.
2. **Agree on the scope.** Open questions become one editable message in three tones. Each deliverable gets checks that say when it is done, and assumptions, exclusions and dependencies are suggested for you to confirm. The edited brief can be shared as a link. The client approves it or comments on single lines from any device, the answer appears in the project by itself, and you can cancel the link.
3. **Know when to quote.** Tick off points as the client answers them. "Ready to quote?" shows what still blocks a price and the next step to take.
4. **Protect the scope.** Save the agreed scope as a fixed version. Paste a new client message to see what is new, modified, removed or already covered, with evidence and a draft reply. Add your own hours to see the extra time and cost, and copy a change proposal.
5. **Keep the record.** History lists every request, share, answer, version and decision with its time, and saves as a PDF report. Each scope version has a SHA-256 fingerprint. Send it to the client with the scope, and both sides can tell later whether the version was altered.

An optional project type (website, online shop, mobile app or UI/UX design) adds questions that matter for that kind of work. It also has an estimate built from your own hours and rate, Markdown export, print, project files and drafts saved in the browser.

A dashboard lists every project with its status and warns about client requests outside an agreed scope. Saved scopes, default rates and a dark theme are included, and it all works on a phone.

| Dashboard | Evidence |
| --- | --- |
| ![Dashboard](docs/screenshots/dashboard.png) | ![Evidence view](docs/screenshots/evidence.png) |

## Run it

Needs Node.js 22 or newer.

```bash
git clone https://github.com/Yash-kitcoek/BriefReady.git
cd BriefReady
npm install
npm run dev
```

It works without any key, using the basic keyword scan. For AI reviews, use one of:

- **Groq, free tier:** set `GROQ_API_KEY`. The free tier allows 100 requests a day and about one review a minute. Past that, the basic scan answers and says so.
- **Vercel AI Gateway:** on Vercel no key is needed, but the team must have a card on file or gateway credit.
- **Your own Anthropic key:** copy `.env.example` to `.env.local` and set `AI_PROVIDER_API_KEY`.

| Variable | Purpose |
| --- | --- |
| `GROQ_API_KEY` | Optional. Groq API key, used only on the server |
| `AI_PROVIDER_API_KEY` | Optional. Anthropic API key, used only on the server. Wins if both are set |
| `KV_REST_API_URL`, `KV_REST_API_TOKEN` | Optional. A Redis database (Upstash) for live review links. Without it, the brief travels inside the link and the client sends back a code |
| `AI_PROVIDER_MODEL` | Optional. Replaces the default model: `openai/gpt-oss-120b` on Groq, or Claude Opus 5.6, which needs 30-day data retention at the provider |

## Test it

```bash
npm test                           # rules, API and components; the model is mocked
npm run typecheck
npm run build && npm run test:e2e  # browser tests, desktop and mobile; needs Chrome
npm run eval                       # accuracy on 30 requests and 12 scope changes
```

Add `BASE_URL=https://...` to run the browser tests against a deployment, or `EVAL_URL=https://...` for the benchmark. Both use AI credit if AI is on there.

## Deploy it

```bash
vercel link
vercel deploy --prod
```

For a new project, also add the rate-limit rule described in [docs/SECURITY.md](docs/SECURITY.md).

## Built with

Next.js 16, React 19 and TypeScript for one codebase with a server side; Zod so model output, saved projects and shared links are checked against the same schemas; the Anthropic SDK or Groq's API for structured output; Tailwind CSS 4; Vitest, Testing Library and Playwright. See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for how they fit together.

## AI use

- **In the product:** an AI model (gpt-oss-120b on Groq, or Claude) proposes findings and scope changes. Code checks every quote, corrects statuses the wording does not support, and builds the brief, score, questions and messages. Without a usable AI account, keyword rules run instead and the page says so.
- **Not AI:** the checks for each deliverable, the suggested assumptions, exclusions and dependencies, and the project-type questions come from written rules in `suggest.ts` and `templates.ts`. They are labelled as suggestions and never count as the client's words.
- **To build it:** the code, tests, documents and benchmark labels were written with Claude Code.

## Team

Team Cipher is a solo entry by Yash, who did the product idea, features, design direction, AI access, hosting, review and testing. Claude Code wrote the code, tests and documents under that direction.

## Privacy

Analysed text goes to the server and, for AI reviews, to the AI provider. BriefReady does not store or log it. Projects stay in the browser, unencrypted. A live review link stores the shared brief and the answers for 14 days, encrypted with a key that only the link holds. Details: [docs/SECURITY.md](docs/SECURITY.md).

## Limits

- A checked quote proves the words are there, not that they were understood correctly.
- On 30 labelled requests, real AI (gpt-oss-120b) found 94% of the stated points, 93% of its findings matched a label, and none of 22 open points was wrongly confirmed. On 12 follow-up messages it caught all 7 requests for extra work. This is one run on a small set, and its labels need an independent check. See [docs/AI_EVALUATION.md](docs/AI_EVALUATION.md).
- The free AI tier allows about one review a minute, shared by all visitors. Past that, the basic scan answers and says so.
- English only. One request at a time, with no attachments.
- Projects do not sync between devices.
- Client answers travel as a code the client sends back. This is not a legal signature.

## More

[Architecture](docs/ARCHITECTURE.md), [API](docs/API.md), [Evaluation](docs/AI_EVALUATION.md), [Security](docs/SECURITY.md), [Roadmap](docs/ROADMAP.md), [Demo script](docs/DEMO_SCRIPT.md), [Audit](docs/PROJECT_AUDIT.md)
