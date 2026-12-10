import { useTranslations } from "next-intl";
import { billingFor, checkedMessage, glyphFor, statusFor } from "./aiCopy";
import type { AIAgentView, AIProviderView } from "./types";

// Cardul unui agent AI: model, capabilități, facturare, status, test, editare, pornit/oprit, duplicare, ștergere
export default function AgentCard({ agent, provider, testing, toggling, onTest, onEdit, onToggle, onDuplicate, onDelete }: {
  agent: AIAgentView;
  provider: AIProviderView | undefined;
  testing: boolean;
  toggling: boolean;
  onTest: (id: string) => void;
  onEdit: (agent: AIAgentView) => void;
  onToggle: (agent: AIAgentView) => void;
  onDuplicate: (agent: AIAgentView) => void;
  onDelete: (agent: AIAgentView) => void;
}) {
  const t = useTranslations("aiAgents");
  const status = statusFor(agent);
  const checked = checkedMessage(agent.lastCheckedAt);
  return (
    <article
      className={`ai-agent-card ${agent.enabled === false ? "is-disabled" : ""}`}>
      <div className="ai-card-top">
        <div className="ai-provider-mark">
          {glyphFor(agent.provider)}
        </div>
        <div className="ai-card-heading">
          <h3>{agent.name}</h3>
          <p>{provider?.name || agent.provider}</p>
        </div>
        <button
          type="button"
          className="ai-more"
          aria-label={t("card.edit", { name: agent.name })}
          onClick={() => onEdit(agent)}>
          •••
        </button>
      </div>
      <div className="ai-model-label">{t("card.model")}</div>
      <div className="ai-model-name">
        {agent.model || t("card.defaultModel")}
      </div>
      <div className="ai-card-tags">
        <span>{t("card.imageAnalysis")}</span>
        {agent.capabilities?.structuredOutput !== false && (
          <span>{t("card.json")}</span>
        )}
      </div>
      <div className="ai-card-info">
        <span
          className={`ai-billing billing-${(agent.billingType || "UNKNOWN").toLowerCase()}`}>
          {t(`billing.${billingFor(agent.billingType)}`)}
        </span>
        <span className={`ai-status ${status.tone}`}>
          <b>{status.icon}</b> {t(`status.${status.id}`)}
        </span>
      </div>
      <div className="ai-card-checked">
        {t(`checked.${checked.key}`, checked.values)}
      </div>
      <div className="ai-card-footer">
        <button
          type="button"
          className="ai-test"
          onClick={() => onTest(agent.id)}
          disabled={testing}>
          {testing ? t("card.testing") : t("card.test")}
        </button>
        <button
          type="button"
          className="ai-text-button"
          onClick={() => onEdit(agent)}>
          {t("card.editShort")}
        </button>
        <label className="ai-switch-label">
          <span>{agent.enabled === false ? t("card.off") : t("card.on")}</span>
          <input
            type="checkbox"
            checked={agent.enabled !== false}
            onChange={() => onToggle(agent)}
            disabled={toggling}
          />
          <span className="ai-switch" aria-hidden="true" />
        </label>
        <button
          type="button"
          className="ai-menu-button"
          aria-label={t("card.delete", { name: agent.name })}
          onClick={() => onDelete(agent)}>
          ⋯
        </button>
      </div>
      <div className="ai-card-actions">
        <button type="button" onClick={() => onDuplicate(agent)}>
          {t("card.duplicate")}
        </button>
        <button type="button" onClick={() => onDelete(agent)}>
          {t("card.deleteShort")}
        </button>
      </div>
    </article>
  );
}
