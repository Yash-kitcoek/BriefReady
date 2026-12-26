import "server-only";
import { z } from "zod";
import { ProviderUnavailable } from "./provider-errors";
import { TOPICS, type Topic } from "./topics";
import { CATEGORY_LABELS, type Category } from "./types";

const URL = "https://api.groq.com/openai/v1/chat/completions";

/** Reasons and counts only: the reply can contain the client's text. */
const rejected = (reason: string, usage?: unknown) => {
  console.error("groq reply rejected", reason, JSON.stringify(usage ?? {}));
  return null;
};

const TOPIC_ALIASES: Record<string, string> = { timeline: "deadline", content_asset: "content", acceptance: "approval", constraint: "platform", feature: "features", deliverable: "deliverables", responsibility: "maintenance" };

const CATEGORY_OF: Record<Topic, Category> = {
  deliverables: "deliverable", audience: "constraint", design: "constraint", authentication: "feature", payments: "feature", integrations: "feature",
  admin: "feature", features: "feature", content: "content_asset", platform: "constraint", performance: "constraint", budget: "constraint",
  deadline: "timeline", approval: "acceptance", revisions: "acceptance", maintenance: "responsibility", other: "other",
};

/** The model mixes up topic and category names. Both only group findings, so they are safe to correct; anything else still fails. */
function withKnownGroups(value: unknown): unknown {
  const lists = value && typeof value === "object" ? Object.values(value) : [];
  for (const item of lists.flat()) {
    if (!item || typeof item !== "object") continue;
    if (!(String(item.topic) in TOPICS)) item.topic = TOPIC_ALIASES[item.topic] ?? "other";
    if ("category" in item && !(String(item.category) in CATEGORY_LABELS)) item.category = CATEGORY_OF[item.topic as Topic];
  }
  return value;
}

/** One Groq call with a strict schema. Returns null when the reply does not fit, so the caller can retry. */
export async function askGroq<T extends z.ZodObject>(apiKey: string, schema: T, system: string, content: string, signal: AbortSignal): Promise<z.infer<T> | null> {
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
    const error = (await response.json().catch(() => null))?.error;
    if (error?.code === "json_validate_failed") return read(schema, error.failed_generation);
    // Bad key, or over the free limits (413: this text alone is too large for one minute).
    if ([401, 403, 413, 429].includes(response.status)) throw new ProviderUnavailable("Groq refused the call", response.status);
    throw Object.assign(new Error("Groq call failed"), { status: response.status });
  }
  const body = await response.json();
  const choice = body?.choices?.[0];
  if (choice?.finish_reason !== "stop") return rejected(`finish_reason ${choice?.finish_reason}`, body?.usage);
  return read(schema, choice.message?.content);
}

/** The model sometimes returns the bare list, one bare entry, or the list under another name. */
function withWrapper(value: unknown, key: string): unknown {
  if (Array.isArray(value)) return { [key]: value };
  if (!value || typeof value !== "object" || key in value) return value;
  const lists = Object.values(value).filter(Array.isArray);
  if (lists.length === 1) return { [key]: lists[0] };
  return "evidenceQuote" in value ? { [key]: [value] } : value;
}

function read<T extends z.ZodObject>(schema: T, text: unknown): z.infer<T> | null {
  try {
    return schema.parse(withKnownGroups(withWrapper(JSON.parse(String(text)), Object.keys(schema.shape)[0])));
  } catch (error) {
    const fields = error instanceof z.ZodError ? error.issues.map((i) => `${i.path.join(".")} ${i.code}`).slice(0, 5).join(", ") : "not JSON";
    return rejected(`does not match schema: ${fields}`);
  }
}
