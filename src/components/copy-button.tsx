"use client";

import { useState } from "react";

export function CopyButton({ text, label }: { text: string; label: string }) {
  const [result, setResult] = useState<"copied" | "blocked" | null>(null);

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setResult("copied");
      setTimeout(() => setResult(null), 2500);
    } catch {
      setResult("blocked");
    }
  }

  return (
    <span className="no-print inline-flex flex-wrap items-center gap-2">
      <button type="button" className="btn" onClick={copy}>{label}</button>
      <span role="status" className="text-sm text-soft">
        {result === "copied" && "Copied to clipboard."}
        {result === "blocked" && "Clipboard access was blocked. Select and copy the text manually."}
      </span>
    </span>
  );
}
