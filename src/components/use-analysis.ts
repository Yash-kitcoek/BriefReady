"use client";

import { useState } from "react";
import { errorMessage } from "@/lib/errors";
import { AnalyzeResponseSchema, type AnalyzeResponse, type Project } from "@/lib/types";

const OFFLINE = "We couldn't reach BriefReady. Your text is still here, so please try again.";

export function useAnalysis() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function analyse({ originalRequest: requestText, template, messages }: Pick<Project, "originalRequest" | "template" | "messages">, onDone: (r: AnalyzeResponse) => void) {
    if (loading) return;
    setLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ requestText, template, messages }),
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
