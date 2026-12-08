// Confirmarea ștergerii unui agent AI
export default function DeleteAgentDialog({ agent, onCancel, onConfirm }) {
  return (
    <div className="ai-overlay" role="presentation">
      <section
        className="ai-confirm"
        role="dialog"
        aria-modal="true"
        aria-labelledby="delete-agent-title">
        <p className="ai-kicker">Șterge agentul</p>
        <h2 id="delete-agent-title">Ștergi „{agent.name}”?</h2>
        <p>Agentul nu va mai participa la scanări.</p>
        <div>
          <button
            type="button"
            className="ai-ghost"
            onClick={onCancel}>
            Anulează
          </button>
          <button type="button" className="ai-danger" onClick={onConfirm}>
            Șterge
          </button>
        </div>
      </section>
    </div>
  );
}
