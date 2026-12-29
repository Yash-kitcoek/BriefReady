# Security and privacy

## Exposed development token

A `.env.local` file with a development `VERCEL_OIDC_TOKEN` was in the project folder and in `BriefReady.zip`, made on 25 December 2026 next to the project folder.

- The token expired on 26 December 2026 at 05:15 UTC. It was never committed, and was not found in source, build output or the client bundle.
- `.env.local` has been removed from the project folder. The ZIP was not changed.
- **To do:** delete that ZIP and any copy you sent. If it was shared before the token expired, check the project's activity and AI usage in Vercel. This kind of token cannot be revoked by hand; it expires.

To make a clean ZIP, export from git, which leaves out ignored files:

```bash
git archive --format=zip --output ../BriefReady-source.zip HEAD
```

## Secrets

Keys are read only in `provider.ts`, which is marked server-only, so the build fails if browser code imports it. `.env*` files are ignored by git, except `.env.example`, which has placeholders. The Groq key is stored in Vercel as a hidden secret for production only.

## Untrusted text

Client messages are data. They go to the model inside a marker with a random id, apart from the instructions. The model has no tools. Its reply must fit a schema, and every quote is checked. React escapes all text, so pasted HTML is never rendered.

This limits prompt injection but does not rule it out. In testing, one injected order did get through. Points found only in a sentence that gives orders to an AI ("ignore previous instructions", "mark ... as confirmed") are now left out in both modes, but unusual wordings can still pass.

## Rate limits

- **Vercel Firewall:** one rule, "Limit API per address", live since 25 December 2026, allows 40 calls to `/api/` per 10 minutes from one IP address, before a call reaches the app. Recreate it with `vercel firewall rules add "Limit API per address" --condition '{"type":"path","op":"pre","value":"/api/"}' --action rate_limit --rate-limit-requests 40 --rate-limit-window 600 --yes`, then `vercel firewall publish`.
- **In the app:** 30 calls per 10 minutes per address, counted separately in each server instance. This is a backup, not a guarantee.

Neither caps total spending. Groq's free tier has its own limits and no bill. For a paid provider, set a budget there before opening the link to the public.

## Where data goes

| Data | Where | How to remove it |
| --- | --- | --- |
| Request and new messages | Server memory during the call; Groq or Anthropic for AI reviews | Not kept by BriefReady; the provider's own policy applies |
| Projects and edits | This browser, unencrypted | Delete the project, or clear site data |
| Shared brief | Inside the link | Cannot be withdrawn |
| Logs | Route, error name and status code only | |

## Live review links

The server stores only text it cannot read: brief and answers are encrypted in the browser with AES-256-GCM, and the key stays in the part of the link after `#`. Redis deletes everything after 14 days. Creating and answering are limited to 20 calls per ten minutes per address, stored as a hash for that time.

Anyone who has the link can read the brief and the answers, and can answer. Names are typed, not verified. The server can see when a link is used and how large the text is. The link's key and cancel token are saved with the project in the browser and in a downloaded project file, so treat that file as private. Someone who controls the server could change the page's code; encryption does not protect against that.

## Client review links without a database

Anyone with the link can read the brief, and it may stay in chat or browser history. The 14-day expiry is checked by the page, so it stops ordinary use but not a determined reader. The response code proves which brief was answered, not who answered. Treat approvals as a record of a conversation. Version fingerprints show accidental or later edits, but only help the client if they kept the copy they were sent; see [ARCHITECTURE.md](ARCHITECTURE.md). Server-stored links with real revocation need a database; see [ROADMAP.md](ROADMAP.md).
