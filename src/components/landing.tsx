import Link from "next/link";
import type { ReactNode } from "react";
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
import type { Status } from "@/lib/types";
import { Explorer, Steps, Tilt } from "./home-motion";
import { Icon, type IconName } from "./icons";
import { Brand } from "./logo";
import { SiteHeader } from "./site-header";

// Everything shown as an example below comes from the real scan and comparison, not from written samples.
const { originalRequest, review } = exampleReview();
const { score, label } = scoreScope(review.findings);
const scope = scopeFromFindings(review.findings);
const { changes } = verifyChanges(basicCompare(EXAMPLE_CHANGE, scope), scope, EXAMPLE_CHANGE, "basic");

const PARTS = [
  { name: "Overview", image: overview, alt: "Overview with counts of confirmed, unclear and missing points above the client's request.", text: "See how clear the project is, and what to settle first.", points: ["A score from 0 to 100 with its full working", "Why each gap matters and what to ask", "Whether you are ready to quote, and what to do next"] },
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

const H2 = "scroll-mt-28 text-[clamp(1.8rem,1.3rem+2.2vw,3rem)] leading-[1.12] font-extrabold tracking-tight text-balance";
const SHEET = "rounded-2xl border border-line bg-paper p-5 shadow-float sm:p-7";

function MarkedRequest() {
  return (
    <p className="text-[clamp(1.05rem,0.95rem+0.4vw,1.25rem)] leading-loose">
      {segment(originalRequest, rangesOf(review.findings), TONE_ORDER).map((s, i) =>
        s.tone ? <mark key={i} className={`${MARK[s.tone]} text-ink`}>{s.text}</mark> : s.text)}
    </p>
  );
}

function Score() {
  return (
    <>
      <p><strong className="text-4xl font-extrabold">{score}</strong> <span className="text-soft">out of 100.</span> {label}.</p>
      <div aria-hidden className="mt-3 h-2.5 rounded-sm bg-line"><div className="h-full rounded-sm bg-unclear" style={{ width: `${score}%` }} /></div>
    </>
  );
}

const count = (status: Status) => review.findings.filter((f) => f.status === status).length;
const FOUND: { status: Status; label: string; icon: IconName; dot: string }[] = [
  { status: "confirmed", label: "Confirmed", icon: "check", dot: "bg-confirmed" },
  { status: "unclear", label: "Unclear", icon: "question", dot: "bg-unclear" },
  { status: "missing", label: "Missing", icon: "alert", dot: "bg-risk" },
];
const STAGES = ["Analyse", "Clarify", "Finalise"];

const Chip = ({ className, icon, tint, children }: { className: string; icon: IconName; tint: string; children: ReactNode }) => (
  <p className={`chip absolute flex w-40 items-center gap-2.5 rounded-xl border border-line bg-paper p-3 text-sm leading-snug font-semibold shadow-float max-sm:hidden ${className}`}>
    <span className={`grid size-8 shrink-0 place-items-center rounded-lg ${tint}`}><Icon name={icon} /></span>{children}
  </p>
);

/** The numbers are those of the example project the button opens. */
function HeroCard() {
  return (
    <Tilt>
      <div className="stack relative mx-auto max-w-lg sm:px-10 sm:py-16">
        <svg aria-hidden viewBox="0 0 500 460" preserveAspectRatio="none" className="absolute inset-0 size-full fill-pen opacity-15"><path d="M90 60C170-20 270 50 350 20s150 60 130 160 40 160-60 220-170-10-260 40S-20 380 20 270 10 140 90 60z" /></svg>
        <div className={`${SHEET} relative`}>
          <Brand />
          <ol className="mt-6 grid grid-cols-3 text-center text-sm">
            {STAGES.map((name, i) => (
              <li key={name} className="relative">
                {i > 0 && <span aria-hidden className={`absolute top-3.5 right-[calc(50%+1rem)] h-0.5 w-[calc(100%-2rem)] ${i === 1 ? "bg-brand" : "bg-line"}`} />}
                <span aria-hidden className={`relative mx-auto grid size-7 place-items-center rounded-full text-xs font-bold ${i < 2 ? "bg-brand text-white" : "bg-line text-ink"}`}>{i ? i + 1 : <Icon name="check" className="size-4" />}</span>
                <span className={`mt-1.5 block ${i === 1 ? "font-bold" : "text-soft"}`}>{name}</span>
              </li>
            ))}
          </ol>
          <div className="mt-5 rounded-2xl bg-tint p-4 text-center">
            <Icon name="spark" className="mx-auto size-5 text-pen" />
            <p className="mt-1 text-lg font-bold">Requirements analysis complete</p>
            <p className="text-sm text-soft">Here is what we found in the example:</p>
            <ul className="mt-3 grid grid-cols-3 gap-2">
              {FOUND.map((f) => (
                <li key={f.status} className="rounded-xl bg-paper px-1 py-3 text-sm">
                  <span aria-hidden className={`mx-auto grid size-7 place-items-center rounded-full text-paper ${f.dot}`}><Icon name={f.icon} className="size-4" /></span>
                  <strong className="mt-1.5 block">{f.label}</strong>{count(f.status)} items
                </li>
              ))}
            </ul>
          </div>
          <Link href="/app/project?id=example" className="btn btn-primary mt-4 min-h-11 w-full">View details <Icon name="arrow" className="size-4" /></Link>
        </div>
        <Chip className="top-6 -left-4" icon="bolt" tint="bg-unclear-mark text-unclear">Get clarity faster</Chip>
        <Chip className="bottom-8 -left-8 [animation-delay:-1.2s]" icon="shield" tint="bg-confirmed-mark text-confirmed">Prevent scope creep</Chip>
        <Chip className="top-20 -right-6 [animation-delay:-2.5s]" icon="people" tint="bg-tint text-pen">Agree with clients</Chip>
        <Chip className="-right-4 bottom-6 [animation-delay:-3.6s]" icon="check" tint="bg-confirmed-mark text-confirmed">Quote with confidence</Chip>
      </div>
    </Tilt>
  );
}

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
    text: "Save what you agreed as a version with its own fingerprint, so a later edit shows. Paste each new client message to see what is new, changed or already covered.",
    visual: (
      <div className={SHEET}>
        <p className="text-sm text-soft">Two weeks later, the client writes</p>
        <p className="mt-2 text-xl leading-relaxed">“{EXAMPLE_CHANGE}”</p>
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

export function Home() {
  return (
    <div id="top" className="overflow-x-clip">
      <div className="mx-auto max-w-7xl px-4 pb-12 sm:px-6 lg:px-8">
        <SiteHeader>
          <a href="#top" className="nav-link">Home</a>
          <a href="#features" className="nav-link">Features</a>
          <a href="#how-it-works" className="nav-link">How it works</a>
          <a href="#about" className="nav-link">About</a>
        </SiteHeader>

        <main className="space-y-[clamp(5rem,3rem+7vw,9rem)]">
          <div className="grid items-center gap-x-14 gap-y-10 pt-10 lg:min-h-[calc(100svh-6rem)] lg:grid-cols-[1.05fr_1fr] lg:pt-0">
            <div>
              <p className="inline-flex flex-wrap items-center gap-2 rounded-full border border-line bg-tint px-4 py-1.5 text-sm font-semibold text-pen"><Icon name="spark" className="size-4" /> AI-powered · Every quote checked · Free</p>
              <h1 className="mt-6 text-[clamp(2.4rem,1.5rem+3.8vw,4.4rem)] leading-[1.06] font-extrabold tracking-tight text-balance">
                Turn vague client requests into <span className="swoosh text-pen">clear</span> project scopes.
              </h1>
              <p className="mt-6 max-w-xl text-[clamp(1.05rem,0.95rem+0.4vw,1.25rem)] leading-relaxed text-soft">
                BriefReady helps freelancers and small teams understand client requirements, ask the right questions and keep projects on track.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <Link href="/app/new" className="btn btn-primary btn-lg">Start for free <Icon name="arrow" /></Link>
                <a href="#how-it-works" className="btn btn-lg"><Icon name="play" className="size-4 text-pen" /> Learn more</a>
              </div>
              <p className="mt-6 text-sm text-soft">No account and no card. Projects stay in your browser.</p>
            </div>
            <HeroCard />
          </div>

          <section aria-labelledby="problem" className="reveal mx-auto max-w-4xl text-center">
            <h2 id="problem" className={H2}>“Build a modern website quickly.” What would you quote?</h2>
            <p className="mx-auto mt-6 max-w-2xl text-xl leading-relaxed text-soft">How many pages, by what date, who writes the text, who decides it is finished? Quote now and you have guessed all four. Each wrong guess turns into unpaid work or an argument.</p>
          </section>

          <section aria-labelledby="how-it-works">
            <h2 id="how-it-works" className={`${H2} reveal`}>Three steps, from first message to last change</h2>
            <div className="mt-6 lg:mt-0"><Steps steps={STEPS} /></div>
          </section>

          <section aria-labelledby="features">
            <h2 id="features" className={`${H2} reveal`}>What’s inside each project</h2>
            <div className="mt-8"><Explorer parts={PARTS} /></div>
            <p className="mt-4 text-soft">Screens from the example project. Projects save as you work, and you can copy, print or download everything.</p>
          </section>

          <section aria-labelledby="about">
            <div className="reveal max-w-3xl">
              <h2 id="about" className={H2}>Why not just ask a chatbot?</h2>
              <p className="mt-5 text-xl leading-relaxed text-soft">A chatbot fills gaps with sensible guesses, and a sensible guess becomes work you never agreed to. BriefReady leaves the gap visible, and code checks the AI’s answers.</p>
            </div>
            <ul className="mt-10 grid gap-x-10 gap-y-8 sm:grid-cols-2 xl:grid-cols-4">
              {CHECKS.map((c) => (
                <li key={c.title} className="reveal border-t-2 border-pen pt-4">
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

          <section aria-labelledby="start" className="reveal rounded-3xl bg-brand px-6 py-[clamp(3rem,2rem+5vw,6rem)] text-center text-white sm:px-10">
            <h2 id="start" className={H2}>Try it on your last client message.</h2>
            <p className="mx-auto mt-4 max-w-xl text-xl">Nothing to hand? The app has a finished example project to look around.</p>
            <Link href="/app/new" className="btn btn-lg mt-8 text-ink">Start for free <Icon name="arrow" /></Link>
          </section>
        </main>

        <footer className="mt-10 text-sm text-soft">
          <a href="https://github.com/Yash-kitcoek/BriefReady" className="underline underline-offset-2">Source code on GitHub</a>
        </footer>
      </div>
    </div>
  );
}
