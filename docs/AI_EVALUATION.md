# Evaluation

## Status

**Only the basic keyword scan has been measured.** AI reviews have not run against a real model, because the Vercel account has no AI credit yet. No accuracy claim is made for them.

## Dataset

`evals/dataset.ts` has 18 short requests: vague, complete, excluded, tentative, conditional, contradictory, polite questions, open questions, exclusion lists, chat style, background information, repeated phrases, prompt injection and a message with no request.

Each lists every explicit point with its expected decision, and the main topics left unanswered. The labels were written by Claude Code, not by an independent person. **A team member should review them before you quote these numbers.**

## Method

`npm run eval` compares findings with labels by title, one to one. A finding with no label counts as a false positive.

## Results, basic scan, 25 December 2026

| Measure | First run | After fixes |
| --- | --- | --- |
| Recall: labelled points found | 44/56 (79%) | 54/56 (96%) |
| Precision: findings that match a label | 44/48 (92%) | 54/55 (98%) |
| Decision correct, of points found | 43/44 (98%) | 54/54 (100%) |
| False positives / false negatives | 4 / 12 | 1 / 2 |
| Quotes really in the text | 48/48 | 55/55 |
| Missing topics flagged | 75/75 | 75/75 |
| Missing topics flagged wrongly | 2 | 0 |
| Duplicate questions | 0 | 0 |

The first run was made before any tuning. The scanner was then improved using these same requests, so **the second column is optimistic**; expect results on new requests to be closer to the first. Two label patterns that were too strict ("store" for a finding titled "Online shop", and a one-page site) were also corrected between the runs.

## Known misses

- "The contact form should email our office": the email part is not found.
- "A one-page site with our opening hours": the opening hours are not found.
- "Add a newsletter to our WordPress site": the existing site is listed as a requirement.
- Anything outside the word list in `basic-scan.ts`.

## Measuring the AI

Once AI is on, run `EVAL_URL=https://briefready-psi-two.vercel.app npm run eval`. The first line of the report shows whether the answers came from `ai` or `basic`.
