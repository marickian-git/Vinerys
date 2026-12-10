// Simbolurile și cheile de text ale secțiunii de agenți AI (Setări), separate de componentă (#74).
// Textele sunt în messages/*.json, sub aiAgents.
export const statusCopy: Record<string, { id: string; icon: string; tone: string }> = {
  Healthy: { id: "healthy", icon: "●", tone: "healthy" },
  "Needs attention": { id: "attention", icon: "▲", tone: "attention" },
  "Model unavailable": { id: "modelUnavailable", icon: "!", tone: "danger" },
  "Invalid credentials": { id: "invalidKey", icon: "!", tone: "danger" },
  "Rate limited": { id: "rateLimited", icon: "◷", tone: "attention" },
  "Provider unavailable": { id: "providerUnavailable", icon: "!", tone: "danger" },
  "Invalid result": { id: "invalidResult", icon: "!", tone: "danger" },
  "Model availability unknown": { id: "availabilityUnknown", icon: "?", tone: "attention" },
  Disabled: { id: "disabled", icon: "●", tone: "muted" },
  Configured: { id: "configured", icon: "○", tone: "muted" },
};

const BILLING = ["FREE", "FREE_TIER", "PAID", "UNKNOWN"];
export const providerGlyphs: Record<string, string> = {
  gemini: "✦",
  groq: "ϟ",
  openrouter: "◇",
  claude: "◈",
  deepseek: "◌",
  zai: "◉",
  openai: "○",
};

/** Cheia (aiAgents.checked.*) și valorile pentru „testat acum …”. */
export function checkedMessage(date: Date | string | null | undefined): { key: string; values?: Record<string, number> } {
  if (!date) return { key: "never" };
  const minutes = Math.max(
    0,
    Math.round((Date.now() - new Date(date).getTime()) / 60000),
  );
  if (minutes < 1) return { key: "now" };
  if (minutes < 60) return { key: "min", values: { n: minutes } };
  if (minutes < 1440) return { key: "h", values: { n: Math.round(minutes / 60) } };
  return { key: "days", values: { n: Math.round(minutes / 1440) } };
}

/** Cheia de facturare (aiAgents.billing.*). */
export const billingFor = (value: string) => (BILLING.includes(value) ? value : "UNKNOWN");

export const statusFor = (agent: { enabled?: boolean; lastStatus?: string | null }) =>
  statusCopy[agent.enabled === false ? "Disabled" : agent.lastStatus || "Configured"] || statusCopy.Configured;

export const glyphFor = (providerId: string) => providerGlyphs[providerId] || "◇";
