"use client";

import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import AgentCard from "@/components/settings/ai/AgentCard";
import AgentFormModal from "@/components/settings/ai/AgentFormModal";
import DeleteAgentDialog from "@/components/settings/ai/DeleteAgentDialog";
import "@/components/settings/ai/ai-settings.css";
import {
  deleteAIAgent,
  discoverAIModels,
  saveAIAgent,
  testAIModelConfiguration,
  testAIAgent,
} from "@/utils/actions";

// Agenții AI din Setări (AI-005): starea și acțiunile; cardul, formularul și confirmarea sunt în components/settings/ai (#74)
export default function AISettingsSection({
  initialProvider,
  initialAgents = [],
  providers = [],
}) {
  const firstProvider = providers[0]?.id || initialProvider || "gemini";
  const getEmptyAgent = (providerId = firstProvider) => {
    const definition =
      providers.find((provider) => provider.id === providerId) || providers[0];
    return {
      name: "",
      provider: definition?.id || providerId,
      providerType: definition?.type || "preset",
      baseUrl: definition?.baseUrl || "",
      model: "",
      apiKey: "",
      billingType: definition?.billingType || "UNKNOWN",
      capabilities: definition?.capabilities || {
        imageInput: true,
        structuredOutput: true,
      },
      enabled: true,
      priority: 0,
      timeoutMs: 20000,
      maxRetries: 1,
      weight: 1,
    };
  };

  const [agents, setAgents] = useState(initialAgents);
  const [form, setForm] = useState(getEmptyAgent());
  const [editingId, setEditingId] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [models, setModels] = useState([]);
  const [discoveryState, setDiscoveryState] = useState("idle");
  const [discoveryMessage, setDiscoveryMessage] = useState("");
  const [manualModel, setManualModel] = useState(false);
  const [testingId, setTestingId] = useState(null);
  const [testingForm, setTestingForm] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [busyToggle, setBusyToggle] = useState(null);

  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key === "Escape") {
        setModalOpen(false);
        setDeleteTarget(null);
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, []);

  const activeCount = agents.filter((agent) => agent.enabled !== false).length;
  const healthyCount = agents.filter(
    (agent) => agent.lastStatus === "Healthy",
  ).length;
  const attentionCount = agents.filter(
    (agent) => agent.lastStatus && agent.lastStatus !== "Healthy",
  ).length;

  const update = (key, value) =>
    setForm((current) => ({ ...current, [key]: value }));

  const selectProvider = (providerId) => {
    const provider = providers.find((item) => item.id === providerId);
    if (!provider) return;
    setForm((current) => ({
      ...current,
      provider: provider.id,
      providerType: provider.type,
      baseUrl: provider.baseUrl || "",
      billingType: provider.billingType || "UNKNOWN",
      capabilities: provider.capabilities || current.capabilities,
      model: "",
    }));
    setModels([]);
    setDiscoveryState("idle");
    setDiscoveryMessage("");
    setManualModel(false);
  };
  const openAdd = () => {
    setForm(getEmptyAgent());
    setEditingId(null);
    setModels([]);
    setDiscoveryState("idle");
    setDiscoveryMessage("");
    setManualModel(false);
    setModalOpen(true);
  };
  const edit = (agent) => {
    setEditingId(agent.id);
    setForm({ ...getEmptyAgent(agent.provider), ...agent, apiKey: "" });
    setModels([]);
    setDiscoveryState("idle");
    setDiscoveryMessage("");
    setManualModel(false);
    setModalOpen(true);
  };

  const refreshModels = async () => {
    setDiscoveryState("loading");
    setDiscoveryMessage("");
    const result = await discoverAIModels({
      id: editingId,
      provider: form.provider,
      providerType: form.providerType,
      baseUrl: form.baseUrl,
      apiKey: form.apiKey,
      capabilities: form.capabilities,
    });
    if (result.status === "SUCCESS" && result.models?.length) {
      setModels(result.models || []);
      setDiscoveryState("success");
      setDiscoveryMessage(`${result.models?.length || 0} modele disponibile`);
      toast.success(`${result.models?.length || 0} modele disponibile`);
    } else {
      setModels([]);
      setDiscoveryState("error");
      setDiscoveryMessage(
        result.error ||
          "Nu am putut încărca automat modelele acestui furnizor.",
      );
    }
  };

  const saveForm = async (event) => {
    event.preventDefault();
    setSaving(true);
    try {
      const result = await saveAIAgent({ ...form, id: editingId });
      if (result?.error) throw new Error(result.error);
      const saved = {
        ...form,
        id: editingId || `pending-${Date.now()}`,
        lastStatus: editingId ? form.lastStatus : null,
        lastCheckedAt: editingId ? form.lastCheckedAt : null,
      };
      setAgents((current) =>
        editingId
          ? current.map((agent) =>
              agent.id === editingId ? { ...agent, ...saved } : agent,
            )
          : [...current, saved],
      );
      setModalOpen(false);
      toast.success(editingId ? "Agent actualizat" : "Agent adăugat");
    } catch (error) {
      toast.error(error.message || "Nu am putut salva agentul");
    } finally {
      setSaving(false);
    }
  };

  const test = async (id) => {
    setTestingId(id);
    try {
      const result = await testAIAgent(id);
      if (result?.error)
        throw Object.assign(new Error(result.error), { status: result.status });
      setModels(result.models || []);
      setAgents((current) =>
        current.map((agent) =>
          agent.id === id
            ? {
                ...agent,
                lastStatus: result.status,
                lastCheckedAt: new Date().toISOString(),
              }
            : agent,
        ),
      );
      toast.success(
        result.status === "Healthy" ? "Conexiune reușită" : result.status,
      );
    } catch (error) {
      setAgents((current) =>
        current.map((agent) =>
          agent.id === id
            ? {
                ...agent,
                lastStatus: error.status || "Provider unavailable",
                lastCheckedAt: new Date().toISOString(),
              }
            : agent,
        ),
      );
      toast.error(
        "Nu am putut verifica agentul. Verifică cheia API și modelul.",
      );
    } finally {
      setTestingId(null);
    }
  };

  const testForm = async () => {
    if (!editingId) {
      setTestingForm(true);
      const result = await testAIModelConfiguration({ ...form });
      setTestingForm(false);
      if (result.status === "SUCCESS")
        toast.success("Model disponibil · acceptă imagini");
      else if (result.status === "IMAGE_UNKNOWN")
        toast("Model disponibil · nu știm dacă acceptă imagini");
      else toast.error(result.error || "Nu am putut verifica modelul");
      return;
    }
    setTestingForm(true);
    await test(editingId);
    setTestingForm(false);
  };

  const toggle = async (agent) => {
    setBusyToggle(agent.id);
    try {
      const result = await saveAIAgent({
        ...agent,
        apiKey: "",
        enabled: !agent.enabled,
      });
      if (result?.error) throw new Error(result.error);
      setAgents((current) =>
        current.map((item) =>
          item.id === agent.id ? { ...item, enabled: !item.enabled } : item,
        ),
      );
    } catch (error) {
      toast.error(error.message || "Nu am putut actualiza agentul");
    } finally {
      setBusyToggle(null);
    }
  };

  const remove = async () => {
    const result = await deleteAIAgent(deleteTarget.id);
    if (result?.error) toast.error(result.error);
    else {
      setAgents((current) =>
        current.filter((agent) => agent.id !== deleteTarget.id),
      );
      toast.success("Agent șters");
    }
    setDeleteTarget(null);
  };

  const duplicate = (agent) => {
    setEditingId(null);
    setForm({
      ...getEmptyAgent(agent.provider),
      ...agent,
      id: undefined,
      name: `${agent.name} (copie)`,
      apiKey: "",
    });
    setModalOpen(true);
    toast("Introdu cheia API ca să creezi copia.");
  };

  return (
    <div className="ai-manager">
      <div className="ai-manager-head">
        <div>
          <p className="ai-kicker">Configurare AI</p>
          <h2>Agenți AI pentru scanare</h2>
          <p className="ai-description">
            Mai mulți agenți AI pot citi aceeași etichetă în paralel. Rezultatele
            lor se combină, pentru o identificare mai sigură.
          </p>
        </div>
        <button type="button" className="ai-primary" onClick={openAdd}>
          ＋ Adaugă un agent AI
        </button>
      </div>
      <div className="ai-summary" aria-label="Agent summary">
        <div>
          <strong>{agents.length}</strong>
          <span>agenți</span>
        </div>
        <div>
          <strong>{activeCount}</strong>
          <span>activi</span>
        </div>
        <div>
          <strong>{healthyCount}</strong>
          <span>funcționali</span>
        </div>
        <div>
          <strong className={attentionCount ? "ai-number-warn" : ""}>
            {attentionCount}
          </strong>
          <span>necesită atenție</span>
        </div>
      </div>
      <details className="ai-how">
        <summary>Cum funcționează?</summary>
        <p>
          Când scanezi o etichetă, agenții activi analizează aceeași poză în
          paralel. Vinerys compară și combină răspunsurile lor și alege cea mai
          bună estimare.
        </p>
      </details>


      {agents.length ? (
        <div className="ai-agent-grid">
          {agents.map((agent) => (
            <AgentCard
              key={agent.id}
              agent={agent}
              provider={providers.find((item) => item.id === agent.provider)}
              testing={testingId === agent.id}
              toggling={busyToggle === agent.id}
              onTest={test}
              onEdit={edit}
              onToggle={toggle}
              onDuplicate={duplicate}
              onDelete={setDeleteTarget}
            />
          ))}
        </div>
      ) : (
        <div className="ai-empty">
          <div className="ai-empty-icon">✦</div>
          <h3>Niciun agent AI configurat</h3>
          <p>
            Adaugă unul sau mai mulți agenți; îi rulăm în paralel, pentru
            rezultate mai bune.
          </p>
          <button type="button" className="ai-primary" onClick={openAdd}>
            ＋ Adaugă primul agent AI
          </button>
          <div className="ai-recommended-note">
            <strong>Recomandare</strong>
            <span>Începe cu un furnizor care acceptă imagini.</span>
          </div>
        </div>
      )}

      {modalOpen && (
        <AgentFormModal
          providers={providers}
          editingId={editingId}
          form={form}
          update={update}
          onSelectProvider={selectProvider}
          models={models}
          manualModel={manualModel}
          setManualModel={setManualModel}
          discoveryState={discoveryState}
          discoveryMessage={discoveryMessage}
          refreshModels={refreshModels}
          testForm={testForm}
          testingForm={testingForm}
          saving={saving}
          saveForm={saveForm}
          onClose={() => setModalOpen(false)}
        />
      )}
      {deleteTarget && <DeleteAgentDialog agent={deleteTarget} onCancel={() => setDeleteTarget(null)} onConfirm={remove} />}
    </div>
  );
}
