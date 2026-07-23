/**
 * Turns a raw provider error into a user-facing message + HTTP status. Shared
 * by the tailor and resume-parse routes so a fix here never has to be
 * remembered twice.
 *
 * The "too large" and "temporarily throttled" cases both surface as 429s from
 * most providers, but they need different advice: a too-large request will
 * fail again immediately on retry (only switching provider or shortening the
 * input helps), while a temporal rate limit genuinely clears on its own.
 * Telling a user to "wait a minute" for the former is actively wrong — it
 * looks like a retry will work, and it won't.
 */
export function translateProviderError(error: unknown): {
  message: string;
  status: number;
} {
  const raw = error instanceof Error ? error.message : "Unknown error.";

  if (/too large|reduce your message size|tokens per minute|context length|maximum context/i.test(raw)) {
    return {
      message:
        "This request is too large for the selected model's free-tier limit. Switch to a different provider in the picker (Gemini generally allows more), or shorten the job description / resume text and try again.",
      status: 413,
    };
  }

  if (/rate limit|quota|RESOURCE_EXHAUSTED|429|too many requests/i.test(raw)) {
    return {
      message:
        "Hit this provider's rate limit. Wait a minute and retry, or switch to another provider in the picker.",
      status: 429,
    };
  }

  if (/credit balance|api key|API_KEY_INVALID|unauthorized|401|403/i.test(raw)) {
    return {
      message: `Provider rejected the key or account: ${raw}`,
      status: 401,
    };
  }

  return { message: raw, status: 502 };
}
