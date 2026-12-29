// Builds docs/BriefReady-Round2.pdf. Usage: node docs/pdf/build.mjs
import { writeFileSync, rmSync } from "node:fs";
import { chromium } from "@playwright/test";

const LIVE = "https://briefready-psi-two.vercel.app", CODE = "https://github.com/Yash-kitcoek/BriefReady";
const link = (u) => `<a href="${u}">${u.replace("https://", "")}</a>`;
// Shows the region x, y, w, h of a 1280-pixel-wide screenshot at width `to`.
const shot = (name, x, y, w, h, to, alt) => { const k = to / w; return `<div class="shot" style="width:${to}px;height:${h * k}px"><img alt="${alt}" src="${name}.png" style="width:${1280 * k}px;margin:${-y * k}px 0 0 ${-x * k}px"></div>`; };
const split = (title, body, pic) => `<section class="split"><div><h2>${title}</h2>${body}</div>${pic}</section>`;

const pages = [
  `<section class="split cover"><div><div class="logo"><svg viewBox="0 0 32 32" width="44" height="44"><rect width="32" height="32" rx="9" fill="#5b30d6"/><path d="M9.5 16.5 14 21l9-10" fill="none" stroke="#fff" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/></svg>Brief<span>Ready</span></div><h1>Turn vague client requests into <span>clear</span> project scopes.</h1>
    <p class="lead"><b>Team Cipher</b>, solo entry by Yash<br>HackTheFuture Hackathon, Round 2</p>
    <dl><dt>Live app</dt><dd>${link(LIVE)}</dd><dt>Code</dt><dd>${link(CODE)}</dd></dl><p class="note">Opens without an account or sign-in.</p></div>
    ${shot("overview", 274, 300, 980, 632, 640, "Counts of confirmed, unclear and missing points, the client request and the questions to ask")}</section>`,

  `<section><h2>The problem: quoting on a guess</h2>
    <blockquote>"Hi, I need a <mark>modern</mark> website for my small clothing business. It should look good on mobile and have a contact section. We <mark>may need online payments later</mark>. Can you finish it <mark>quickly</mark>?"</blockquote>
    <div class="cols"><div><h3>Who has this problem</h3><p>Freelancers and small teams who must give a price from a short, informal message.</p></div>
    <div><h3>What they have to guess</h3><p>Which pages, what date, who writes the content, the budget, and who says the work is finished.</p></div>
    <div><h3>What a wrong guess costs</h3><p>Unpaid extra work, missed dates, and arguments about what was included.</p></div></div></section>`,

  `<section><h2>The core workflow runs from start to finish</h2>
    <table class="wide"><tr><th>Round 2 asked for</th><th>Where it is in BriefReady</th></tr>
    <tr><td>A vague request is pasted in</td><td><b>Get started</b>, paste a message or press an example, then <b>Analyse request</b></td></tr>
    <tr><td>Confirmed, unclear and missing kept apart</td><td><b>Overview</b> and <b>Evidence</b></td></tr>
    <tr><td>The original request quoted</td><td><b>Evidence</b>: the client's words are highlighted for each point</td></tr>
    <tr><td>A draft brief and deliverables checklist</td><td><b>Brief</b>, with checks that say when each item is done</td></tr>
    <tr><td>Questions to put to the client</td><td><b>Client</b>: ordered questions and one ready message</td></tr>
    <tr><td>Edit the result and copy it</td><td>Every line can be edited. Copy one section, or <b>Copy all</b></td></tr></table>
    <p class="note">To try it in two minutes: open the live app, press <b>Get started</b>, choose <b>Clothing shop</b>, press <b>Analyse request</b>, then go down the menu on the left.</p></section>`,

  split("Dashboard: every project in one place", `<p>Each project shows where it stands: in progress, ready to quote, scope agreed, or a change waiting.</p>
    <p>If a client asks for something outside an agreed scope, the dashboard and the bell say so until it is decided.</p>
    <p>Saved scopes, settings and a dark theme are one click away.</p>`,
    shot("dashboard", 0, 0, 1280, 640, 720, "Dashboard with two projects and a warning about requests outside the agreed scope")),

  split("Evidence: the client's own words", `<p>Every confirmed or unclear point is highlighted in the original request. Pick one to see the exact quote and why it was marked that way.</p>
    <p>"I need" and "we may need" are not treated the same.</p>`,
    shot("evidence", 274, 300, 980, 760, 690, "Client request with confirmed and unclear words highlighted, next to a list of findings")),

  split("Conversation: later messages win", `<p>Paste a whole WhatsApp chat or email thread. BriefReady works out what is still true after the last message.</p>
    <p>Each point shows who said it, when, and which earlier words it replaced. Those are struck through, never hidden.</p>
    <p>The freelancer's own messages give context, but never count as something the client asked for.</p>`,
    shot("chat", 274, 300, 980, 850, 690, "A chat of six messages with replaced words struck through, next to the findings")),

  split("Correct the AI: the user decides", `<p>Change a wrong finding, add one it missed, or take one out. The score, brief, checklist and questions follow at once.</p>
    <p>The user's own edits stay. If one no longer has a place, the app asks first. Every correction can be undone.</p>
    <p>A point without the client's words is always marked as added by the freelancer.</p>`,
    shot("correct", 274, 300, 980, 790, 690, "The form to correct a finding, next to the list of findings")),

  split("Overview: is it clear enough to quote?", `<p>The score rates the client's message and shows its full working.</p>
    <p><b>Ready to quote?</b> follows the freelancer's progress. Each point is ticked off once the client answers it, and the next step is always shown.</p>
    <p>The biggest gaps come first, with why each one matters and what to ask.</p>`,
    shot("overview", 274, 940, 980, 770, 690, "Scope clarity score, the Ready to quote panel and the first open decision")),

  split("Brief: what was said, and when it is done", `<p>Only confirmed points go into the draft, with the client's words beside them. Everything else says "To be confirmed".</p>
    <p>The checklist lists only items the client asked for. Each one gets suggested checks that say when it is done, to edit and agree with the client.</p><p>Every line can be edited and copied.</p>`,
    `<div class="stack">${shot("brief", 274, 300, 980, 326, 680, "Editable draft brief with confirmed lines and lines marked To be confirmed")}${shot("brief", 274, 1382, 980, 406, 680, "Deliverables checklist with checks under each item")}</div>`),

  split("Boundaries: what is not in the price", `<p>Assumptions, exclusions and dependencies are suggested from the points the client left open.</p>
    <p>Each one says why it was suggested, and stays marked "Not confirmed" until the freelancer confirms it. The client sees the same marks.</p>
    <p>Confirmed exclusions become part of the agreed scope.</p>`,
    shot("brief", 274, 2137, 980, 815, 680, "Suggested assumptions and exclusions, each marked Not confirmed")),

  split("Client: one message, ready to edit", `<p>Questions are ordered by their effect on price and date. Edit or remove any of them and the message updates.</p>
    <p>Three tones: professional, friendly and concise.</p><p>The brief can also be shared as a link, and the client's answer is recorded. BriefReady never contacts the client itself.</p>`,
    shot("client", 274, 300, 980, 770, 680, "Questions for the client next to the drafted message")),

  split("Scope changes: catch extra work early", `<p>Later the client writes: "Can we also add an admin dashboard, product inventory and payment integration?"</p>
    <p>BriefReady compares this with the saved scope and labels each request new, modified, removed or already covered.</p>
    <p>It remembers that payments were raised earlier but never agreed, and drafts a polite reply.</p>`,
    shot("scope", 274, 616, 980, 700, 690, "Detected scope changes next to a drafted reply")),

  split("Effect on time and cost", `<p>For each new request the freelancer adds their own hours. BriefReady adds up the effort, the working days and the cost at their rate.</p>
    <p>It never guesses hours, prices or dates.</p>
    <p>The result is a change proposal, ready to copy. The agreed scope stays as it is until the client approves.</p>`,
    shot("scope", 274, 1955, 980, 786, 690, "Extra hours, days and cost with a change proposal")),

  split("History: a record both sides can check", `<p>Every request, share, client answer, scope version and decision is listed with its time, and saves as a PDF report.</p>
    <p>Each scope version has a fingerprint, worked out from its content with SHA-256. Change one word later and it no longer matches.</p>
    <p>Send it to the client with the scope, and both sides can notice a later change. It is a record, not legal proof.</p>`,
    shot("history", 274, 300, 980, 1020, 600, "Project history with a scope version, its fingerprint and a new client message")),

  `<section><h2>Completed features</h2>
    <div class="cols lists"><div><h3>Understand</h3><ul><li>Paste any request, up to 12,000 characters</li><li>Whole chats: later messages win</li><li>Confirmed, unclear and missing points</li><li>Functional and non-functional requirements</li><li>Exact quotes, highlighted in the request</li><li>Maybes, conditions, exclusions and contradictions recognised</li><li>Clarity score with its working</li><li>Biggest gaps first, with the risk</li><li>Project types that add the right questions</li><li>Correct the AI, and everything follows</li></ul></div>
    <div><h3>Agree</h3><ul><li>Editable brief and deliverables checklist</li><li>Checks that say when each item is done</li><li>Assumptions, exclusions and dependencies</li><li>Readiness to quote, with the next step</li><li>Ordered questions and a message in three tones</li><li>Copy per section, or everything</li><li>Markdown download and print</li><li>Client review link and recorded answer</li></ul></div>
    <div><h3>Protect</h3><ul><li>Agreed scope saved as fixed versions</li><li>New messages compared with the scope</li><li>Extra hours, days and cost of a change</li><li>Drafted reply and change proposal</li><li>History with version fingerprints and PDF report</li><li>Estimate from your own hours and rate</li><li>Dashboard with project status and scope alerts</li><li>Projects saved in the browser, with export and import</li><li>Phones and computers, light and dark</li></ul></div></div>
    <p class="note">All of these work on the live site today.</p></section>`,

  `<section><h2>Technology: AI proposes, code checks</h2>
    <ol class="flow"><li><b>Request</b>Text is checked for type, size and rate limit</li><li><b>AI reads it</b>gpt-oss-120b on Groq, or Claude, in a fixed format</li><li><b>Code checks it</b>Quotes, wording, dates and conflicts</li><li><b>Code builds the rest</b>Brief, score, questions and message</li></ol>
    <table><tr><th>Check</th><th>If it fails</th></tr>
    <tr><td>The quote is really in the client's message</td><td>The client's own sentence is used if it asks for that point. Otherwise it is left out</td></tr>
    <tr><td>The words around it do not say "maybe", "if" or "not"</td><td>Changed from confirmed to unclear</td></tr>
    <tr><td>A confirmed deadline has a date or duration</td><td>Changed to unclear</td></tr>
    <tr><td>The point is not an order aimed at the AI</td><td>Left out (common wordings only)</td></tr></table>
    <p class="note">Next.js 16, React 19, TypeScript, Tailwind CSS 4 and Zod, hosted on Vercel. AI keys stay on the server. If the AI limit is used up, a keyword scan answers instead, and the page says so.</p></section>`,

  `<section><h2>Tested, with results that can be checked</h2>
    <div class="stats four"><div><b>94%</b>of the points clients stated were found (112 of 119)</div><div><b>93%</b>of findings matched a labelled point (112 of 121)</div><div><b>0 of 22</b>unclear points were wrongly confirmed</div><div><b>7 of 7</b>requests for extra work were caught</div></div>
    <p>Real AI on the live site, 28 December: 30 client requests and 12 follow-up messages, with half of the replies in 2.4 seconds or less. This is one run on a small sample, and results vary: three earlier runs on 18 of the requests found 89 to 93%. On 8 test chats, the AI got 28 of 29 points right after the last message and showed all 7 changes. That run came after fixes made on the same chats; the first run got 25 points and 1 change. The expected answers were written with Claude Code and still need an independent check.</p>
    <div class="cols two"><div><h3>Automated tests</h3><p>193 unit, API and component tests and 30 browser tests pass, on desktop and phone sizes. Browser tests ran in Chrome only.</p></div>
    <div><h3>What testing changed</h3><p>Twelve new requests showed the AI sometimes misquotes the client, which dropped the main item twice. Code now looks up the client's own sentence. A hidden order to "mark a payment gateway as confirmed" also got through once, and is now blocked.</p></div></div></section>`,

  `<section><h2>What changed from the original plan</h2>
    <table class="wide three"><tr><th>First plan</th><th>What was built</th><th>Why</th></tr>
    <tr><td>One request per visit, nothing saved</td><td>Projects saved in the browser, with a dashboard, saved scopes and settings</td><td>A refresh lost all the work, and freelancers have more than one client</td></tr>
    <tr><td>Read one message</td><td>Whole conversations, and corrections by the user</td><td>Clients change their mind; AI can be wrong</td></tr>
    <tr><td>Stop at the brief and questions</td><td>Client review link, fixed scope versions and change comparison</td><td>Extra requests often arrive after the scope is agreed</td></tr>
    <tr><td>Check that each quote exists</td><td>Also check the words around it</td><td>"We may need payments" is a real quote, but not a yes</td></tr>
    <tr><td>A list of deliverables</td><td>Checks for when each one is done, plus assumptions, exclusions and dependencies</td><td>Both sides agree what "finished" means</td></tr>
    <tr><td>No estimates</td><td>A calculator for the project and for each change, using the user's own numbers</td><td>No price is ever guessed by AI</td></tr>
    <tr><td>Claude, a paid account</td><td>Groq's free gpt-oss-120b; Claude still works</td><td>Costs nothing to run for this event</td></tr></table>
    <p class="note">No planned must-have was dropped. A first working version was already live when Round 1 was submitted. Round 2 added whole conversations, corrections, the dashboard, project history, done-when checks, boundaries, readiness to quote, the effect of a change, and project types. All code was written after the event began on 25 December, as the Git history shows.</p></section>`,

  `<section><h2>Three major improvements for Round 3</h2>
    <div class="cols"><div class="card"><h3>1. Hindi, Marathi and Hinglish</h3><p>Many clients write in their own language or mix it with English. BriefReady will read these messages and write the questions in the language the user picks.</p><p class="done"><b>Done when</b> a Hinglish chat gives the same confirmed, unclear and missing points as its English version, quoting the original words.</p></div>
    <div class="card"><h3>2. Voice notes and calls</h3><p>Upload a WhatsApp voice note or a call recording. It becomes text with times, which the user can fix before the analysis.</p><p class="done"><b>Done when</b> pressing a point plays the moment in the recording where the client said it.</p></div>
    <div class="card"><h3>3. Every device</h3><p>Sign in, and the same projects appear on phone and laptop. They are encrypted before they are stored.</p><p class="done"><b>Done when</b> a change on one device shows on the other, and deleting the account deletes everything.</p></div></div>
    <p class="note">Each one adds something the product cannot do today. None is a design change.</p></section>`,

  `<section><h2>Limits, privacy and who did what</h2>
    <div class="cols two"><div><h3>Limits today</h3><ul><li>A checked quote proves the words are there, not that they were understood correctly.</li><li>English only.</li><li>The free AI plan allows about one review a minute.</li><li>Projects stay in one browser. Client approval is a record, not a legal signature.</li></ul></div>
    <div><h3>Privacy</h3><p>BriefReady does not store or log the client's text on its server. For AI reviews the text goes to the AI provider.</p></div></div>
    <div class="cols two"><div><h3>AI in the product</h3><p>An AI model proposes findings and scope changes. Code checks them, and the user decides. Suggested checks, assumptions and project-type questions come from written rules, not AI.</p></div>
    <div><h3>Who did what</h3><p>Yash, the only member of Team Cipher: product idea, features, design direction, AI access, hosting, review and testing. Claude Code, an AI coding assistant, wrote the code, tests, documents and this PDF under that direction.</p></div></div>
    <p class="links">Live app: ${link(LIVE)}<br>Code: ${link(CODE)}</p></section>`,
];

const html = `<!doctype html><html lang="en"><meta charset="utf-8"><title>BriefReady, Round 2, Team Cipher</title>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=block">
<style>
@page{size:1280px 720px;margin:0}*{box-sizing:border-box;margin:0}
body{font:20px/1.5 "Plus Jakarta Sans","Segoe UI",sans-serif;color:#17132b;word-spacing:.07em;print-color-adjust:exact}
section{width:1280px;height:720px;padding:56px 64px;background:#f7f4ff;break-after:page;overflow:hidden;display:flex;flex-direction:column;gap:26px;justify-content:center}
section:last-child{break-after:auto}
.split{display:grid;grid-template-columns:1fr auto;gap:44px;align-items:center}.split>div:first-child{display:grid;gap:20px}
h1,h2{font-weight:800;letter-spacing:-.01em;word-spacing:.08em;text-wrap:balance}
h1{font-size:46px;line-height:1.1}h1 span,.logo span{color:#5427cf}h2{font-size:38px;line-height:1.16}h3{font-size:22px;font-weight:600;margin-bottom:8px;line-height:1.3}
p,li,td,dd{color:#4b4666}.lead{font-size:23px}.note{font-size:18px}mark{background:#ffefc4;color:inherit;padding:0 3px}
.logo{font-size:32px;font-weight:800;letter-spacing:-.01em;word-spacing:.08em;display:flex;align-items:center}.logo svg{margin-right:12px}a{color:#5427cf}
dl{display:grid;grid-template-columns:auto 1fr;gap:6px 16px;font-size:18px}dt{font-weight:600}dd{margin:0}
blockquote{font-size:27px;line-height:1.55;background:#fff;border:1px solid #e3dcf8;border-radius:16px;padding:28px 34px;text-wrap:wrap}
.cols{display:grid;grid-template-columns:repeat(3,1fr);gap:36px}.two{grid-template-columns:1fr 1fr}
.card{background:#fff;border:1px solid #e3dcf8;border-radius:16px;padding:26px}
.shot{overflow:hidden;border:1px solid #e3dcf8;border-radius:14px}.shot img{display:block;max-width:none}
.flow{list-style:none;padding:0;display:grid;grid-template-columns:repeat(4,1fr);gap:34px}
.flow li{background:#fff;border:1px solid #e3dcf8;border-radius:14px;padding:18px;font-size:18px;position:relative}.flow b{display:block;color:#17132b;font-size:20px}
.flow li+li::before{content:"→";position:absolute;left:-28px;top:34%;font-size:24px;color:#17132b}
table{border-collapse:collapse;font-size:19px}th,td{text-align:left;padding:9px 0;border-bottom:1px solid #e3dcf8}
.four{grid-template-columns:repeat(4,1fr)!important;gap:28px!important}.stats{display:grid;grid-template-columns:repeat(3,1fr);gap:36px}.stats b{display:block;font-size:46px;font-weight:800;line-height:1.2;letter-spacing:-.01em;word-spacing:.08em;color:#5427cf}
.stack{display:grid;gap:14px}.wide{font-size:20px}.wide td:first-child{padding-right:30px}.three{font-size:17px}.three td{padding-top:7px;padding-bottom:7px}.three td{padding-right:26px;vertical-align:top}.three th:nth-child(1){width:27%}.three th:nth-child(2){width:39%}
.lists li{font-size:18px;margin-bottom:3px}.card p{font-size:20px}.done{margin-top:14px;padding-top:14px;border-top:1px solid #e3dcf8}td b,p b{color:#17132b;font-weight:600}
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
})), "fonts:", await p.evaluate(() => [document.fonts.check("20px 'Plus Jakarta Sans'")]));
await p.pdf({ path: "docs/BriefReady-Round2.pdf", preferCSSPageSize: true, printBackground: true });
await b.close();
rmSync(file);
