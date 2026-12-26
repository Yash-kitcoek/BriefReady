"use client";

import { useState } from "react";

export function CopyButton({ text, label, name, disabled }: { text: string; label: string; name?: string; disabled?: boolean }) {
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
    <span className="inline-flex flex-wrap items-center gap-2">
      <button type="button" className="btn" aria-label={name} disabled={disabled} onClick={copy}>{label}</button>
      <span role="status" className="text-sm text-soft empty:absolute">
        {result === "copied" && "Copied to clipboard."}
        {result === "blocked" && "Clipboard access was blocked. Select and copy the text manually."}
      </span>
    </span>
  );
}
