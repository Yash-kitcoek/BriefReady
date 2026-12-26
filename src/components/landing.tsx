import Image from "next/image";
import Link from "next/link";
import overviewShot from "@/assets/overview.png";
import scopeShot from "@/assets/scope-changes.png";
import { segment } from "@/lib/evidence";
import { MARK, rangesOf, TONE_ORDER } from "@/lib/highlight";
import { exampleReview } from "@/lib/project";
import { openDecisions } from "@/lib/review";
import { scoreScope } from "@/lib/score";
import { Logo } from "./logo";

const STAGES = [
  { name: "Understand the scope", text: "Paste an email, chat message or call notes. Every point is marked confirmed, unclear or missing, and a score shows how much is still open." },
  { name: "Agree on the scope", text: "Send the open questions as one message. Then share the edited brief and record whether the client approves it or asks for changes." },
  { name: "Protect the scope", text: "Save what you agreed as a version that never changes. Paste each new client message to see what is new, changed or already covered." },
];

const PARTS = [
  { name: "Overview", text: "A clarity score from 0 to 100 with its full working, and the decisions to settle first. Each one says why it matters, what could go wrong and what to ask." },
  { name: "Evidence", text: "The original message with the client’s exact words highlighted beside every finding. It tells “we need login” from “we might need login”, “only if” and “no login”." },
  { name: "Brief", text: "An editable project brief and checklist, built only from confirmed points. Whatever the client did not settle says “To be confirmed”." },
  { name: "Client", text: "Questions sorted into critical, important and optional, turned into one message in a professional, friendly or concise tone. You can also share the brief for the client to approve or question." },
  { name: "Scope changes", text: "A new message compared with the agreed scope, with evidence, possible impact and a polite reply to edit. Every agreed version stays in the history." },
  { name: "Estimate", text: "Your own hours, rate, buffer and expenses, added up. Unsettled work is listed separately and never priced." },
];

const CHECKS = [
  "Every quote must be in the client’s message, word for word. If it is not, the point is left out.",
  "A “maybe”, an “if” or a “not” near the quote stops it from counting as confirmed.",
  "Text that tries to give orders to the AI is left out and flagged.",
  "If the AI is unavailable, a simpler keyword scan answers, and the page says so.",
];

const FACTS = [
  { q: "What does it cost?", a: "Nothing. You do not need an account either." },
  { q: "Where are my projects kept?", a: "In your browser, unencrypted, on this device only. You can download a project file as a backup, and delete a project at any time." },
  { q: "Who sees the client’s message?", a: "Analysing sends it to our server and to an AI provider. BriefReady does not store or log it there, but the provider may keep it for a limited time. Remove confidential details first." },
  { q: "Does it contact my client?", a: "No. You copy the message or link and send it yourself. A recorded approval is not a legal signature." },
  { q: "Can it be wrong?", a: "Yes. A real quote can still be misunderstood, so read every draft before you share it. It works best in English." },
];

/** Rendered on the server from the real scan, so it always shows what the app would show. */
function Preview() {
  const { originalRequest, review } = exampleReview();
  const { score, label } = scoreScope(review.findings);
  const gaps = openDecisions(review.findings).slice(0, 3);
  return (
    <figure className="card">
      <figcaption className="text-sm text-soft">Example: a clothing shop owner writes to a freelancer</figcaption>
      <p className="mt-3 font-serif text-xl leading-relaxed">
        {segment(originalRequest, rangesOf(review.findings), TONE_ORDER).map((s, i) =>
          s.tone ? <mark key={i} className={`${MARK[s.tone]} text-ink`}>{s.text}</mark> : s.text)}
      </p>
      <p className="mt-2 text-sm text-soft">Green is confirmed, amber is unclear.</p>
      <p className="mt-5 border-t border-line pt-4"><strong className="text-2xl">{score}</strong> <span className="text-soft">out of 100 for scope clarity.</span> {label}.</p>
      <p className="mt-3 font-medium">Settle these before you quote</p>
      <ul className="mt-1 space-y-1">
        {gaps.map(([f]) => <li key={f.id} className="flex gap-2"><span aria-hidden className="text-risk">!</span>{f.question}</li>)}
      </ul>
    </figure>
  );
}

const OpenApp = () => <Link href="/app" className="btn btn-primary">Open app</Link>;

export function Home() {
  return (
    <div className="mx-auto max-w-6xl px-4 pb-12 sm:px-6">
      <header className="flex min-h-16 flex-wrap items-center justify-between gap-3 py-3">
        <Logo />
        <nav aria-label="Main" className="flex items-center gap-5 text-sm">
          <a href="#how-it-works" className="underline underline-offset-2 max-sm:hidden">How it works</a>
          <a href="#inside" className="underline underline-offset-2 max-sm:hidden">What’s inside</a>
          <a href="#questions" className="underline underline-offset-2 max-sm:hidden">Questions</a>
          <OpenApp />
        </nav>
      </header>

      <main className="space-y-16 sm:space-y-24">
        <div className="grid items-center gap-x-12 gap-y-8 pt-6 lg:grid-cols-[1.1fr_1fr] lg:pt-14">
          <div>
            <h1 className="font-serif text-4xl leading-tight text-balance sm:text-6xl sm:leading-[1.1]">Turn vague client requests into clear project scopes.</h1>
            <p className="mt-5 max-w-xl text-lg leading-relaxed text-soft">
              BriefReady is for freelancers and small teams. It shows what a client really asked for, helps you agree on it, and warns you when the project starts to grow.
            </p>
            <div className="mt-7"><OpenApp /></div>
          </div>
          <Preview />
        </div>

        <section aria-labelledby="problem" className="grid gap-6 md:grid-cols-2 md:gap-12">
          <h2 id="problem" className="font-serif text-3xl leading-snug text-balance sm:text-4xl">“Build a modern website quickly.” What would you quote?</h2>
          <div className="space-y-4 text-lg leading-relaxed">
            <p>The message does not say how many pages, by what date, who writes the text or who decides the work is finished.</p>
            <p>Quote on it and you have guessed all four. Each wrong guess turns into unpaid work or an argument.</p>
          </div>
        </section>

        <section aria-labelledby="how-it-works">
          <h2 id="how-it-works" className="scroll-mt-6 font-serif text-3xl sm:text-4xl">How it works</h2>
          <ol className="mt-6 grid gap-8 md:grid-cols-3">
            {STAGES.map((s, i) => (
              <li key={s.name} className="border-t-2 border-ink pt-4">
                <h3 className="text-lg font-semibold">{i + 1}. {s.name}</h3>
                <p className="mt-2 leading-relaxed text-soft">{s.text}</p>
              </li>
            ))}
          </ol>
          <figure className="mt-10">
            <Image src={scopeShot} alt="The Scope changes screen: a client asks for a dashboard, inventory and payments, each is marked new, and a reply is drafted beside them." sizes="(min-width: 1152px) 1104px, 100vw" className="rounded-lg border border-line shadow-card" />
            <figcaption className="mt-2 text-sm text-soft">Three requests in one friendly message, none of them in the agreed scope. From the example project.</figcaption>
          </figure>
        </section>

        <section aria-labelledby="inside">
          <h2 id="inside" className="scroll-mt-6 font-serif text-3xl sm:text-4xl">What’s inside each project</h2>
          <div className="mt-4 divide-y divide-line">
            {PARTS.map((p) => (
              <div key={p.name} className="grid gap-1 py-5 md:grid-cols-[14rem_1fr] md:gap-8">
                <h3 className="text-lg font-semibold">{p.name}</h3>
                <p className="max-w-3xl leading-relaxed">{p.text}</p>
              </div>
            ))}
          </div>
          <p className="max-w-3xl leading-relaxed text-soft">Projects save as you work. Copy everything, download it as Markdown, print it or save it as a PDF.</p>
          <figure className="mt-8">
            <Image src={overviewShot} alt="The Overview screen: a scope clarity score of 50 out of 100, counts of confirmed, unclear and missing points, and the first decision to settle." sizes="(min-width: 1152px) 1104px, 100vw" className="rounded-lg border border-line shadow-card" />
            <figcaption className="mt-2 text-sm text-soft">The Overview of the example project.</figcaption>
          </figure>
        </section>

        <section aria-labelledby="trust" className="grid gap-6 md:grid-cols-2 md:gap-12">
          <div>
            <h2 id="trust" className="font-serif text-3xl leading-snug text-balance sm:text-4xl">Why not just ask a chatbot?</h2>
            <p className="mt-4 text-lg leading-relaxed">A chatbot fills gaps with sensible guesses. In a project scope, a sensible guess becomes work you never agreed to. BriefReady leaves the gap visible, and code checks the AI’s answers.</p>
          </div>
          <ul className="space-y-4">
            {CHECKS.map((c) => <li key={c} className="flex gap-3 leading-relaxed"><span aria-hidden className="font-semibold text-confirmed">✓</span>{c}</li>)}
          </ul>
        </section>

        <section aria-labelledby="questions">
          <h2 id="questions" className="scroll-mt-6 font-serif text-3xl sm:text-4xl">Good to know</h2>
          <dl className="mt-4 divide-y divide-line">
            {FACTS.map((f) => (
              <div key={f.q} className="grid gap-1 py-5 md:grid-cols-[14rem_1fr] md:gap-8">
                <dt className="font-semibold">{f.q}</dt>
                <dd className="max-w-3xl leading-relaxed">{f.a}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section aria-labelledby="start" className="rounded-lg bg-ink px-6 py-10 text-white sm:px-10">
          <h2 id="start" className="font-serif text-3xl sm:text-4xl">Try it on your last client message.</h2>
          <p className="mt-2 text-lg">Nothing to hand? The app has a finished example project to look around.</p>
          <Link href="/app" className="btn mt-6 px-5 text-ink">Open app</Link>
        </section>
      </main>

      <footer className="mt-10 text-sm text-soft">
        <a href="https://github.com/Yash-kitcoek/BriefReady" className="underline underline-offset-2">Source code on GitHub</a>
      </footer>
    </div>
  );
}
