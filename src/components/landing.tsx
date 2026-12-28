import Link from "next/link";
import brief from "@/assets/brief.png";
import client from "@/assets/client.png";
import estimate from "@/assets/estimate.png";
import evidence from "@/assets/evidence.png";
import overview from "@/assets/overview.png";
import scopeChanges from "@/assets/scope-changes.png";
import { basicCompare, CLASSIFICATION_LABELS, scopeFromFindings, verifyChanges } from "@/lib/compare";
import { segment } from "@/lib/evidence";
import { MARK, rangesOf, TONE_ORDER } from "@/lib/highlight";
import { clarificationMessage } from "@/lib/messages";
import { EXAMPLE_CHANGE, exampleReview } from "@/lib/project";
import { openDecisions } from "@/lib/review";
import { scoreScope } from "@/lib/score";
import { Explorer, Steps, Tilt } from "./home-motion";
import { SiteHeader } from "./site-header";

// Everything shown as an example below comes from the real scan and comparison, not from written samples.
const { originalRequest, review } = exampleReview();
const { score, label } = scoreScope(review.findings);
const scope = scopeFromFindings(review.findings);
const { changes } = verifyChanges(basicCompare(EXAMPLE_CHANGE, scope), scope, EXAMPLE_CHANGE, "basic");

const PARTS = [
  { name: "Overview", image: overview, alt: "Overview with a clarity score of 50 out of 100 and the first decision to settle.", text: "See how clear the project is, and what to settle first.", points: ["A score from 0 to 100 with its full working", "Why each gap matters and what to ask", "Whether you are ready to quote, and what to do next"] },
  { name: "Evidence", image: evidence, alt: "Evidence with the client's message highlighted beside the findings.", text: "The client’s exact words, highlighted beside every finding.", points: ["Tells “we need login” from “we might need login”", "Notices “only if” and “no login”", "Shows when a client contradicts themselves"] },
  { name: "Brief", image: brief, alt: "The editable draft brief, with open lines marked To be confirmed.", text: "A project brief built only from confirmed points.", points: ["Every line can be edited, and open points say “To be confirmed”", "Assumptions, exclusions and dependencies to confirm", "A checklist that says when each item is done"] },
  { name: "Client", image: client, alt: "Questions for the client beside a message ready to copy.", text: "Open questions, turned into one message.", points: ["Professional, friendly or concise", "Critical questions come first", "A link for the client to approve or question the brief"] },
  { name: "Scope changes", image: scopeChanges, alt: "Three new requests marked New beside a drafted reply.", text: "Every new message, compared with what you agreed.", points: ["New, modified, removed or already covered", "Extra hours, days and cost, from your own numbers", "A reply and a change proposal to send"] },
  { name: "Estimate", image: estimate, alt: "The estimate, with hours for confirmed work and a list of work left out.", text: "Your own hours and rate, added up.", points: ["Buffer and expenses included", "Unsettled work is listed, never priced", "Ready to copy"] },
];

const CHECKS = [
  { title: "Word for word", text: "Every quote must be in the client’s message. If it is not, the point is left out." },
  { title: "Maybe is not yes", text: "A “maybe”, an “if” or a “not” near the quote stops it from counting as confirmed." },
  { title: "Orders are ignored", text: "Text that tries to tell the AI what to do is left out and flagged." },
  { title: "Honest when AI is off", text: "A simpler keyword scan answers instead, and the page says so." },
];

const FACTS = [
  { q: "What does it cost?", a: "Nothing. You do not need an account either." },
  { q: "Where are my projects kept?", a: "In your browser, unencrypted, on this device only. You can download a project file as a backup, and delete a project at any time." },
  { q: "Who sees the client’s message?", a: "Analysing sends it to our server and to an AI provider. BriefReady does not store or log it there, but the provider may keep it for a limited time. Remove confidential details first." },
  { q: "Does it contact my client?", a: "No. You copy the message or link and send it yourself. A recorded approval is not a legal signature." },
  { q: "Can it be wrong?", a: "Yes. A real quote can still be misunderstood, so read every draft before you share it. It works best in English." },
];

const H2 = "scroll-mt-28 font-serif text-[clamp(2rem,1.4rem+2.6vw,3.5rem)] leading-[1.1] text-balance";
const SHEET = "rounded-2xl border border-line bg-paper p-5 shadow-float sm:p-7";

function MarkedRequest({ sweep }: { sweep?: boolean }) {
  return (
    <p className="font-serif text-[clamp(1.15rem,1rem+0.6vw,1.45rem)] leading-relaxed">
      {segment(originalRequest, rangesOf(review.findings), TONE_ORDER).map((s, i) =>
        s.tone ? <mark key={i} className={`${MARK[s.tone]} text-ink ${sweep ? "sweep" : ""}`} style={sweep ? { animationDelay: `${0.3 + i * 0.18}s` } : undefined}>{s.text}</mark> : s.text)}
    </p>
  );
}

function Score() {
  return (
    <>
      <p><strong className="font-serif text-4xl font-normal">{score}</strong> <span className="text-soft">out of 100.</span> {label}.</p>
      <div aria-hidden className="mt-3 h-2.5 rounded-sm bg-line"><div className="h-full rounded-sm bg-unclear" style={{ width: `${score}%` }} /></div>
    </>
  );
}

const Chip = ({ className, icon, title, note }: { className: string; icon: string; title: string; note: string }) => (
  <div className={`chip absolute flex items-center gap-3 rounded-xl border border-line bg-paper p-3 pr-4 shadow-float max-sm:hidden ${className}`}>
    <span aria-hidden className="grid size-9 place-items-center rounded-lg bg-ink font-semibold text-white">{icon}</span>
    <span className="text-sm leading-snug"><span className="block font-semibold">{title}</span><span className="text-soft">{note}</span></span>
  </div>
);

const STEPS = [
  {
    name: "Understand the scope",
    text: "Paste an email, chat message or call notes. Every point is marked confirmed, unclear or missing, and a score shows how much is still open.",
    visual: (
      <div className={SHEET}>
        <p className="text-sm text-soft">What the client wrote. Green is confirmed, amber is unclear.</p>
        <div className="mt-3"><MarkedRequest /></div>
        <div className="mt-5 border-t border-line pt-4"><Score /></div>
      </div>
    ),
  },
  {
    name: "Agree on the scope",
    text: "Send the open questions as one message. Then share the edited brief, with what you assume and when each item is done, and record whether the client approves it or asks for changes.",
    visual: (
      <div className={SHEET}>
        <p className="text-sm text-soft">The message BriefReady drafts for you to edit</p>
        <p className="mt-3 leading-relaxed whitespace-pre-line">{clarificationMessage("concise", openDecisions(review.findings).slice(0, 5).map(([f], i) => ({ id: String(i), priority: f.impact, category: f.category, question: f.question!, reason: "", relatedFindingIds: [] })), [])}</p>
      </div>
    ),
  },
  {
    name: "Protect the scope",
    text: "Save what you agreed as a version that never changes. Paste each new client message to see what is new, changed or already covered.",
    visual: (
      <div className={SHEET}>
        <p className="text-sm text-soft">Two weeks later, the client writes</p>
        <p className="mt-2 font-serif text-xl leading-relaxed">“{EXAMPLE_CHANGE}”</p>
        <ul className="mt-5 space-y-3">
          {changes.map((c) => (
            <li key={c.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-lg border border-line border-l-4 border-l-risk p-3">
              <span><span className="block font-semibold">{c.requirement}</span><span className="text-sm text-soft">{c.originalState}</span></span>
              <span className="rounded-md bg-risk-mark px-2 py-1 text-sm font-medium text-risk">{CLASSIFICATION_LABELS[c.classification]}</span>
            </li>
          ))}
        </ul>
      </div>
    ),
  },
];

const OpenApp = ({ className = "" }) => <Link href="/app" className={`btn btn-primary ${className}`}>Open app</Link>;

export function Home() {
  return (
    <div className="overflow-x-clip">
      <div className="mx-auto max-w-7xl px-4 pb-12 sm:px-6 lg:px-8">
        <SiteHeader>
          <a href="#how-it-works" className="nav-link max-md:hidden">How it works</a>
          <a href="#inside" className="nav-link max-md:hidden">What’s inside</a>
          <a href="#trust" className="nav-link max-md:hidden">Why trust it</a>
          <a href="#questions" className="nav-link max-md:hidden">Questions</a>
          <OpenApp />
        </SiteHeader>

        <main className="space-y-[clamp(5rem,3rem+7vw,10rem)]">
          <div className="grid items-center gap-x-14 gap-y-10 pt-10 lg:min-h-[calc(100svh-6rem)] lg:grid-cols-[1.05fr_1fr] lg:pt-0">
            <div>
              <h1 className="font-serif text-[clamp(2.6rem,1.6rem+4.4vw,5.25rem)] leading-[1.03] tracking-tight text-balance">
                Turn <span className="marked bg-unclear-mark">vague</span> client requests into <span className="marked bg-confirmed-mark">clear</span> project scopes.
              </h1>
              <p className="mt-6 max-w-xl text-[clamp(1.1rem,1rem+0.4vw,1.3rem)] leading-relaxed text-soft">
                BriefReady is for freelancers and small teams. It shows what a client really asked for, helps you agree on it, and catches new requests that were never part of the deal.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <OpenApp className="btn-lg" />
                <a href="#how-it-works" className="btn btn-lg">See how it works</a>
              </div>
            </div>
            <Tilt>
              <figure className="stack relative sm:mx-6 sm:my-12">
                <div className={`${SHEET} relative`}>
                  <figcaption className="text-sm text-soft">Example: a clothing shop owner writes to a freelancer</figcaption>
                  <div className="mt-3"><MarkedRequest sweep /></div>
                  <div className="mt-5 border-t border-line pt-4"><Score /></div>
                </div>
                <Chip className="-top-9 -right-6" icon="?" title="Online payments" note="Being considered, not agreed" />
                <Chip className="-bottom-10 -left-8 [animation-delay:-2.5s]" icon="!" title="Delivery date" note="“quickly” is not a date" />
              </figure>
            </Tilt>
          </div>

          <section aria-labelledby="problem" className="reveal mx-auto max-w-4xl text-center">
            <h2 id="problem" className={H2}>“Build a modern website quickly.” What would you quote?</h2>
            <p className="mx-auto mt-6 max-w-2xl text-xl leading-relaxed text-soft">How many pages, by what date, who writes the text, who decides it is finished? Quote now and you have guessed all four. Each wrong guess turns into unpaid work or an argument.</p>
          </section>

          <section aria-labelledby="how-it-works">
            <h2 id="how-it-works" className={`${H2} reveal`}>Three steps, from first message to last change</h2>
            <div className="mt-6 lg:mt-0"><Steps steps={STEPS} /></div>
          </section>

          <section aria-labelledby="inside">
            <h2 id="inside" className={`${H2} reveal`}>What’s inside each project</h2>
            <div className="mt-8"><Explorer parts={PARTS} /></div>
            <p className="mt-4 text-soft">Screens from the example project. Projects save as you work, and you can copy, print or download everything.</p>
          </section>

          <section aria-labelledby="trust">
            <div className="reveal max-w-3xl">
              <h2 id="trust" className={H2}>Why not just ask a chatbot?</h2>
              <p className="mt-5 text-xl leading-relaxed text-soft">A chatbot fills gaps with sensible guesses, and a sensible guess becomes work you never agreed to. BriefReady leaves the gap visible, and code checks the AI’s answers.</p>
            </div>
            <ul className="mt-10 grid gap-x-10 gap-y-8 sm:grid-cols-2 xl:grid-cols-4">
              {CHECKS.map((c) => (
                <li key={c.title} className="reveal border-t-2 border-ink pt-4">
                  <h3 className="text-xl font-semibold">{c.title}</h3>
                  <p className="mt-2 leading-relaxed text-soft">{c.text}</p>
                </li>
              ))}
            </ul>
          </section>

          <section aria-labelledby="questions" className="grid gap-x-14 gap-y-6 lg:grid-cols-[1fr_1.6fr]">
            <h2 id="questions" className={`${H2} reveal`}>Good to know</h2>
            <div className="space-y-3">
              {FACTS.map((f, i) => (
                <details key={f.q} name="questions" open={i === 0} className="accordion rounded-xl border border-line bg-paper transition-shadow open:shadow-float hover:shadow-card">
                  <summary className="flex cursor-pointer items-center justify-between gap-4 rounded-xl p-5 text-lg font-semibold">{f.q}<span aria-hidden className="sign text-2xl font-normal text-soft">+</span></summary>
                  <p className="px-5 pb-5 text-lg leading-relaxed text-soft">{f.a}</p>
                </details>
              ))}
            </div>
          </section>

          <section aria-labelledby="start" className="reveal rounded-3xl bg-ink px-6 py-[clamp(3rem,2rem+5vw,6rem)] text-center text-white sm:px-10">
            <h2 id="start" className={H2}>Try it on your last client message.</h2>
            <p className="mx-auto mt-4 max-w-xl text-xl">Nothing to hand? The app has a finished example project to look around.</p>
            <Link href="/app" className="btn btn-lg mt-8 text-ink">Open app</Link>
          </section>
        </main>

        <footer className="mt-10 text-sm text-soft">
          <a href="https://github.com/Yash-kitcoek/BriefReady" className="underline underline-offset-2">Source code on GitHub</a>
        </footer>
      </div>
    </div>
  );
}
