import { segment } from "@/lib/evidence";
import { exampleReview } from "@/lib/project";
import { openDecisions } from "@/lib/review";
import { scoreScope } from "@/lib/score";
import { MARK, rangesOf, TONE_ORDER } from "@/lib/highlight";

/** Rendered on the server from the real scan, so it always shows what the app would show. */
export function Preview() {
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
      <p className="mt-5 border-t border-line pt-4"><strong className="text-2xl">{score}</strong> <span className="text-soft">out of 100 for scope clarity.</span> {label}.</p>
      <p className="mt-3 font-medium">Settle these before you quote</p>
      <ul className="mt-1 space-y-1">
        {gaps.map(([f]) => <li key={f.id} className="flex gap-2"><span aria-hidden className="text-risk">!</span>{f.question}</li>)}
      </ul>
    </figure>
  );
}

const STAGES = [
  { name: "Understand the scope", text: "Every point is marked confirmed, unclear or missing. Confirmed and unclear points link to the client’s exact words. A score shows how much is still open, and why." },
  { name: "Agree on the scope", text: "Open points become one message to the client, in the tone you choose. Then share the edited brief and record whether the client approves it or asks for changes." },
  { name: "Protect the scope", text: "Save what you agreed as a version that never changes. Paste each new client message to see what is new, what changed and what was already covered, with a reply ready to edit." },
];

export function Sections() {
  return (
    <>
      <section aria-labelledby="how" className="scroll-mt-6 border-t border-line pt-10" id="how-it-works">
        <h2 id="how" className="font-serif text-3xl">How it works</h2>
        <ol className="mt-6 grid gap-8 md:grid-cols-3">
          {STAGES.map((s, i) => (
            <li key={s.name}>
              <h3 className="text-lg font-semibold">{i + 1}. {s.name}</h3>
              <p className="mt-2 leading-relaxed text-soft">{s.text}</p>
            </li>
          ))}
        </ol>
      </section>
      <section aria-labelledby="why" className="grid gap-6 border-t border-line pt-10 md:grid-cols-[1fr_1.4fr]">
        <h2 id="why" className="font-serif text-3xl text-balance">Why not just ask a chatbot?</h2>
        <div className="space-y-4 leading-relaxed">
          <p>A chatbot fills gaps with sensible guesses. In a project scope, a sensible guess becomes work you never agreed to.</p>
          <p>BriefReady checks every quote against the client’s message in code. A point whose quote is not there is left out of the brief. Whatever the client did not say stays “To be confirmed”.</p>
        </div>
      </section>
    </>
  );
}
