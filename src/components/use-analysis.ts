"use client";

import { useState } from "react";
import { errorMessage } from "@/lib/errors";
import type { Template } from "@/lib/templates";
import { AnalyzeResponseSchema, type AnalyzeResponse } from "@/lib/types";

const OFFLINE = "We couldn't reach BriefReady. Your text is still here, so please try again.";

export function useAnalysis() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function analyse(requestText: string, template: Template | undefined, onDone: (r: AnalyzeResponse) => void) {
    if (loading) return;
    setLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ requestText, template }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) return setError(errorMessage(response.status, data, OFFLINE));
      onDone(AnalyzeResponseSchema.parse(data));
    } catch {
      setError(OFFLINE);
    } finally {
      setLoading(false);
    }
  }
  return { loading, error, analyse };
}
