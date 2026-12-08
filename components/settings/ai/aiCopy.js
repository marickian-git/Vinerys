// Textele și simbolurile secțiunii de agenți AI (Setări), separate de componentă (#74)
export const statusCopy = {
  Healthy: { label: "Funcțional", icon: "●", tone: "healthy" },
  "Needs attention": { label: "Necesită atenție", icon: "▲", tone: "attention" },
  "Model unavailable": {
    label: "Model indisponibil",
    icon: "!",
    tone: "danger",
  },
  "Invalid credentials": {
    label: "Cheie invalidă",
    icon: "!",
    tone: "danger",
  },
  "Rate limited": { label: "Limită de cereri atinsă", icon: "◷", tone: "attention" },
  "Provider unavailable": {
    label: "Furnizor indisponibil",
    icon: "!",
    tone: "danger",
  },
  "Invalid result": {
    label: "Răspuns invalid",
    icon: "!",
    tone: "danger",
  },
  "Model availability unknown": {
    label: "Disponibilitate necunoscută",
    icon: "?",
    tone: "attention",
  },
  Disabled: { label: "Dezactivat", icon: "●", tone: "muted" },
  Configured: { label: "Netestat", icon: "○", tone: "muted" },
};

export const billingCopy = {
  FREE: "Gratuit",
  FREE_TIER: "Plan gratuit",
  PAID: "Cu plată",
  UNKNOWN: "Necunoscut",
};
export const providerGlyphs = {
  gemini: "✦",
  groq: "ϟ",
  openrouter: "◇",
  claude: "◈",
  deepseek: "◌",
  zai: "◉",
  openai: "○",
};

export function formatChecked(date) {
  if (!date) return "Netestat încă";
  const minutes = Math.max(
    0,
    Math.round((Date.now() - new Date(date).getTime()) / 60000),
  );
  if (minutes < 1) return "Testat acum";
  if (minutes < 60) return `Testat acum ${minutes} min`;
  if (minutes < 1440) return `Testat acum ${Math.round(minutes / 60)} h`;
  return `Testat acum ${Math.round(minutes / 1440)} zile`;
}

export const billingFor = (value) => billingCopy[value] || "Necunoscut";

export const statusFor = (agent) =>
  statusCopy[agent.enabled === false ? "Disabled" : agent.lastStatus || "Configured"] || statusCopy.Configured;

export const glyphFor = (providerId) => providerGlyphs[providerId] || "◇";
