import { billingFor, formatChecked, glyphFor, statusFor } from "./aiCopy";

// Cardul unui agent AI: model, capabilități, facturare, status, test, editare, pornit/oprit, duplicare, ștergere
export default function AgentCard({ agent, provider, testing, toggling, onTest, onEdit, onToggle, onDuplicate, onDelete }) {
  const status = statusFor(agent);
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
          aria-label={`Editează ${agent.name}`}
          onClick={() => onEdit(agent)}>
          •••
        </button>
      </div>
      <div className="ai-model-label">Model</div>
      <div className="ai-model-name">
        {agent.model || "Modelul implicit"}
      </div>
      <div className="ai-card-tags">
        <span>✓ Analiză imagine</span>
        {agent.capabilities?.structuredOutput !== false && (
          <span>✓ Răspuns JSON</span>
        )}
      </div>
      <div className="ai-card-info">
        <span
          className={`ai-billing billing-${(agent.billingType || "UNKNOWN").toLowerCase()}`}>
          {billingFor(agent.billingType)}
        </span>
        <span className={`ai-status ${status.tone}`}>
          <b>{status.icon}</b> {status.label}
        </span>
      </div>
      <div className="ai-card-checked">
        {formatChecked(agent.lastCheckedAt)}
      </div>
      <div className="ai-card-footer">
        <button
          type="button"
          className="ai-test"
          onClick={() => onTest(agent.id)}
          disabled={testing}>
          {testing ? "Se testează..." : "Testează"}
        </button>
        <button
          type="button"
          className="ai-text-button"
          onClick={() => onEdit(agent)}>
          Editează
        </button>
        <label className="ai-switch-label">
          <span>{agent.enabled === false ? "Oprit" : "Activ"}</span>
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
          aria-label={`Șterge ${agent.name}`}
          onClick={() => onDelete(agent)}>
          ⋯
        </button>
      </div>
      <div className="ai-card-actions">
        <button type="button" onClick={() => onDuplicate(agent)}>
          Duplică
        </button>
        <button type="button" onClick={() => onDelete(agent)}>
          Șterge
        </button>
      </div>
    </article>
  );
}
