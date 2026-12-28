/** The printed project: the same text as the Markdown export, with headings and bullets instead of signs. */
export function Report({ text }: { text: string }) {
  return (
    <div className="hidden text-sm leading-relaxed print:block">
      <p className="text-xs">BriefReady project report</p>
      {text.split("\n").map((line, i) => {
        const [, sign = "", rest = line] = line.match(/^(# |## |- \[[ x]\] |- | {2}- )(.*)$/) ?? [];
        if (sign === "# ") return i ? <h2 key={i} className="mt-6 break-after-avoid border-b pb-1 text-lg font-bold">{rest}</h2> : <h1 key={i} className="text-2xl font-bold">{rest}</h1>;
        if (sign === "## ") return <h3 key={i} className="mt-3 break-after-avoid font-semibold">{rest}</h3>;
        const mark = { "- ": "•", "  - ": "–", "- [x] ": "☑", "- [ ] ": "☐" }[sign];
        return <p key={i} className={`flex gap-2 wrap-anywhere ${sign === "  - " ? "pl-10" : mark ? "pl-4" : ""}`}>{mark && <span>{mark}</span>}<span>{rest || " "}</span></p>;
      })}
    </div>
  );
}
