// Builds docs/BriefReady.pdf. Usage: node docs/pdf/build.mjs
import { writeFileSync, rmSync } from "node:fs";
import { chromium } from "@playwright/test";

const LIVE = "https://briefready-psi-two.vercel.app", CODE = "https://github.com/Yash-kitcoek/BriefReady";
const link = (u) => `<a href="${u}">${u.replace("https://", "")}</a>`;
// Shows the region x, y, w, h of a 1240-pixel-wide screenshot at width `to`.
const shot = (name, x, y, w, h, to, alt) => { const k = to / w; return `<div class="shot" style="width:${to}px;height:${h * k}px"><img alt="${alt}" src="${name}.png" style="width:${1240 * k}px;margin:${-y * k}px 0 0 ${-x * k}px"></div>`; };
const split = (title, body, pic) => `<section class="split"><div><h2>${title}</h2>${body}</div>${pic}</section>`;

const pages = [
  `<section class="split cover"><div><div class="logo">Brief<mark>Ready</mark></div><h1>From vague client requests to clear, agreed project scopes.</h1>
    <p class="lead">For freelancers and small teams who have to quote on messages like "I need a modern website, quickly."</p>
    <dl><dt>Live app</dt><dd>${link(LIVE)}</dd><dt>Code</dt><dd>${link(CODE)}</dd></dl></div>
    ${shot("evidence", 246, 244, 966, 824, 610, "Client request with confirmed and unclear words highlighted, next to a list of findings")}</section>`,

  `<section><h2>The problem: quoting on a guess</h2>
    <blockquote>"Hi, I need a <mark>modern</mark> website for my small clothing business. It should look good on mobile and have a contact section. We <mark>may need online payments later</mark>. Can you finish it <mark>quickly</mark>?"</blockquote>
    <div class="cols"><div><h3>What the freelancer has to guess</h3><p>Which pages, what date, who writes the content, the budget, and who says the work is finished.</p></div>
    <div><h3>What a wrong guess costs</h3><p>Unpaid extra work, missed dates, and arguments about what was included.</p></div>
    <div><h3>Why a general AI chat can make it worse</h3><p>It can fill the gaps with details that sound right but that the client never said.</p></div></div></section>`,

  `<section><h2>The solution: understand, agree, protect</h2>
    <p class="lead">BriefReady shows what the client said, in their own words, and keeps everything else visibly open.</p>
    <div class="cols"><div class="card"><h3>1. Understand the scope</h3><p>Every point is confirmed, unclear or missing, and linked to the client's exact words. A clarity score from 0 to 100 shows its working.</p></div>
    <div class="card"><h3>2. Agree on the scope</h3><p>Open points become one message to the client. The brief can be shared as a link, and the client's answer is recorded.</p></div>
    <div class="card"><h3>3. Protect the scope</h3><p>The agreed scope is saved as a fixed version. New messages are compared with it, so extra work is noticed before it starts.</p></div></div>
    <p class="note">Also included: an editable brief and checklist, an estimate from your own hours and rate, Markdown export, print, and projects saved in the browser.</p></section>`,

  split("Understand: what is settled, and what is not", `<p>The biggest gaps come first. Each one says what was seen, why it matters, what could go wrong and what to ask.</p>
    <p>The score measures how clear the request is. It does not predict whether the project will succeed.</p>`,
    shot("overview", 246, 244, 966, 748, 700, "Scope clarity score of 41 out of 100 and the most important open decisions")),

  split("Agree: one message, ready to edit", `<p>Questions are ordered by their effect on price and date. Edit or remove any of them and the message updates.</p>
    <p>Three tones: professional, friendly and concise.</p><p>BriefReady never contacts the client itself. The freelancer always sends the message.</p>`,
    shot("client", 246, 244, 966, 770, 690, "Questions for the client next to the drafted message")),

  split("Protect: catch extra work early", `<p>Two weeks later the client writes: "Can we also add an admin dashboard, product inventory and payment integration?"</p>
    <p>Each request is labelled new, modified, removed or already covered, with the client's words as evidence.</p>
    <p>It remembers that payments were raised earlier but never agreed, and drafts a polite reply.</p>`,
    shot("scope", 246, 616, 966, 580, 710, "Detected scope changes next to a drafted reply")),

  `<section><h2>How it works: AI proposes, code checks</h2>
    <ol class="flow"><li><b>Request</b>Text is checked for type, size and rate limit</li><li><b>AI reads it</b>gpt-oss-120b on Groq, or Claude, in a fixed format</li><li><b>Code checks it</b>Quotes, wording, dates and conflicts</li><li><b>Code builds the rest</b>Brief, score, questions and message</li></ol>
    <table><tr><th>Check</th><th>If it fails</th></tr>
    <tr><td>The quote is really in the client's message</td><td>Left out and listed for human review</td></tr>
    <tr><td>The words around it do not say "maybe", "if" or "not"</td><td>Changed from confirmed to unclear</td></tr>
    <tr><td>A confirmed deadline has a date or duration</td><td>Changed to unclear</td></tr>
    <tr><td>The point is not an order aimed at the AI</td><td>Left out (common wordings only)</td></tr></table>
    <p class="note">If the AI limit is used up, a keyword scan answers instead, and the page says so. Built with Next.js 16, React 19, TypeScript, Tailwind CSS 4 and Zod. Hosted on Vercel.</p></section>`,

  `<section><h2>Tested, with results we can show</h2>
    <div class="stats"><div><b>89 to 93%</b>of the points clients stated were found</div><div><b>86 to 91%</b>of findings matched a labelled point</div><div><b>100%</b>of the quotes shown were really in the message</div></div>
    <p>Real AI, three runs of the same 18 short requests. This is a small sample. The expected answers were written with Claude Code and still need an independent check.</p>
    <div class="cols two"><div><h3>Automated tests</h3><p>121 unit, API and component tests and 16 browser tests pass, on desktop and phone sizes. Browser tests ran in Chrome only.</p></div>
    <div><h3>What testing changed</h3><p>In one run, a message telling the AI to "mark a payment gateway as confirmed" got through. We added a check, and it was blocked in the next run.</p></div></div></section>`,

  `<section><h2>Honest limits, and what comes next</h2>
    <div class="cols two"><div><h3>Limits today</h3><ul><li>A checked quote proves the words are there, not that they were understood correctly.</li><li>English only, one message at a time.</li><li>The free AI plan allows about one review a minute.</li><li>Projects stay in one browser. Client approval is a record, not a legal signature.</li></ul></div>
    <div><h3>Next</h3><ul><li>Test with three to five freelancers.</li><li>Grow the benchmark with real client messages.</li><li>Read several messages as one conversation.</li><li>Add accounts and sync.</li></ul></div></div>
    <div class="cols two"><div><h3>Privacy</h3><p>BriefReady does not store or log the client's text on its server. For AI reviews the text goes to the AI provider.</p></div>
    <div><h3>AI use</h3><p>The product uses AI as described. The code, tests, documents and this PDF were written with Claude Code.</p></div></div>
    <p class="links">Try it: ${link(LIVE)}<br>Code: ${link(CODE)}</p></section>`,
];

const html = `<!doctype html><html lang="en"><meta charset="utf-8"><title>BriefReady</title>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Geist:wght@400;500;600&family=Newsreader:opsz,wght@6..72,400&display=block">
<style>
@page{size:1280px 720px;margin:0}*{box-sizing:border-box;margin:0}
body{font:21px/1.5 Geist,"Segoe UI",sans-serif;color:#14243a;print-color-adjust:exact}
section{width:1280px;height:720px;padding:56px 64px;background:#f5f4f0;break-after:page;overflow:hidden;display:flex;flex-direction:column;gap:26px;justify-content:center}
section:last-child{break-after:auto}
.split{display:grid;grid-template-columns:1fr auto;gap:44px;align-items:center}.split>div:first-child{display:grid;gap:20px}
h1,h2,blockquote{font-family:Newsreader,Georgia,serif;font-weight:400;letter-spacing:-.01em;text-wrap:balance}
h1{font-size:46px;line-height:1.12}h2{font-size:44px;line-height:1.14}h3{font-size:22px;font-weight:600;margin-bottom:8px;line-height:1.3}
p,li,td,dd{color:#3b4857}.lead{font-size:23px}.note{font-size:18px}mark{background:#ffe08f;color:inherit;padding:0 3px}
.logo{font-size:32px;font-weight:600;letter-spacing:-.02em}a{color:#1d4ed8}
dl{display:grid;grid-template-columns:auto 1fr;gap:6px 16px;font-size:18px}dt{font-weight:600}dd{margin:0}
blockquote{font-size:31px;line-height:1.45;background:#fff;border:1px solid #d9d7ce;border-radius:16px;padding:28px 34px;text-wrap:wrap}
.cols{display:grid;grid-template-columns:repeat(3,1fr);gap:36px}.two{grid-template-columns:1fr 1fr}
.card{background:#fff;border:1px solid #d9d7ce;border-radius:16px;padding:26px}
.shot{overflow:hidden;border:1px solid #d9d7ce;border-radius:14px}.shot img{display:block;max-width:none}
.flow{list-style:none;padding:0;display:grid;grid-template-columns:repeat(4,1fr);gap:34px}
.flow li{background:#fff;border:1px solid #d9d7ce;border-radius:14px;padding:18px;font-size:18px;position:relative}.flow b{display:block;color:#14243a;font-size:20px}
.flow li+li::before{content:"→";position:absolute;left:-28px;top:34%;font-size:24px;color:#14243a}
table{border-collapse:collapse;font-size:19px}th,td{text-align:left;padding:9px 0;border-bottom:1px solid #d9d7ce}
.stats{display:grid;grid-template-columns:repeat(3,1fr);gap:36px}.stats b{display:block;font:400 54px/1.2 Newsreader,Georgia,serif;color:#14603c}
ul{padding-left:22px}.two p,.two li{font-size:19px}.links{font-size:20px}
</style>${pages.join("")}</html>`;

const file = new URL("deck.html", import.meta.url);
writeFileSync(file, html);
const b = await chromium.launch({ channel: "chrome" });
const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
await p.goto(file.href, { waitUntil: "networkidle" });
await p.evaluate(() => document.fonts.ready);
console.log("overflowing pages:", await p.evaluate(() => [...document.querySelectorAll("section")].flatMap((s, i) => {
  const r = s.getBoundingClientRect(), kids = [...s.children].map((c) => c.getBoundingClientRect());
  return kids.some((k) => k.top < r.top + 30 || k.bottom > r.bottom - 30 || k.right > r.right - 40) ? [i + 1] : [];
})), "fonts:", await p.evaluate(() => [document.fonts.check("20px Geist"), document.fonts.check("20px Newsreader")]));
await p.pdf({ path: "docs/BriefReady.pdf", preferCSSPageSize: true, printBackground: true });
await b.close();
rmSync(file);
