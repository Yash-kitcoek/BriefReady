import "server-only";
import { z } from "zod";
import { ProviderUnavailable } from "./provider-errors";

const URL = "https://api.groq.com/openai/v1/chat/completions";

/** One Groq call with a strict schema. Returns null when the reply does not fit, so the caller can retry. */
export async function askGroq<T extends z.ZodType>(apiKey: string, schema: T, system: string, content: string, signal: AbortSignal): Promise<z.infer<T> | null> {
  const response = await fetch(URL, {
    method: "POST",
    signal,
    headers: { authorization: `Bearer ${apiKey}`, "content-type": "application/json" },
    body: JSON.stringify({
      model: process.env.AI_PROVIDER_MODEL || "openai/gpt-oss-120b",
      messages: [{ role: "system", content: system }, { role: "user", content }],
      reasoning_effort: "low",
      // shortcut: the free tier allows 8,000 tokens a minute, prompt included. Raise this on a paid plan.
      max_completion_tokens: 4_500,
      response_format: { type: "json_schema", json_schema: { name: "result", strict: true, schema: z.toJSONSchema(schema) } },
    }),
  });

  if (!response.ok) {
    const code = (await response.json().catch(() => null))?.error?.code;
    if (code === "json_validate_failed") return null;
    // Bad key, or over the free limits (413: this text alone is too large for one minute).
    if ([401, 403, 413, 429].includes(response.status)) throw new ProviderUnavailable("Groq refused the call", response.status);
    throw Object.assign(new Error("Groq call failed"), { status: response.status });
  }
  const choice = (await response.json())?.choices?.[0];
  if (choice?.finish_reason !== "stop") return null;
  try {
    return schema.parse(JSON.parse(choice.message.content));
  } catch {
    return null;
  }
}
