/** Vercel's firewall answers 429 with an object in `error`; our own routes send a string. */
export function errorMessage(status: number, data: unknown, fallback: string): string {
  if (status === 429) return "Too many reviews in a short time. Your text is still here. Please wait up to 10 minutes and try again.";
  const error = (data as { error?: unknown } | null)?.error;
  return typeof error === "string" ? error : fallback;
}
