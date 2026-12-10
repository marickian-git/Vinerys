import { useTranslations } from "next-intl";

// Confirmarea ștergerii unui agent AI
export default function DeleteAgentDialog({ agent, onCancel, onConfirm }: { agent: { name: string }; onCancel: () => void; onConfirm: () => void }) {
  const t = useTranslations("aiAgents.delete");
  return (
    <div className="ai-overlay" role="presentation">
      <section
        className="ai-confirm"
        role="dialog"
        aria-modal="true"
        aria-labelledby="delete-agent-title">
        <p className="ai-kicker">{t("kicker")}</p>
        <h2 id="delete-agent-title">{t("title", { name: agent.name })}</h2>
        <p>{t("text")}</p>
        <div>
          <button
            type="button"
            className="ai-ghost"
            onClick={onCancel}>
            {t("cancel")}
          </button>
          <button type="button" className="ai-danger" onClick={onConfirm}>
            {t("confirm")}
          </button>
        </div>
      </section>
    </div>
  );
}
