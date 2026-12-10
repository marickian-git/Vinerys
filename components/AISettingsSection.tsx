"use client";

import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { useTranslations } from "next-intl";
import AgentCard from "@/components/settings/ai/AgentCard";
import AgentFormModal from "@/components/settings/ai/AgentFormModal";
import DeleteAgentDialog from "@/components/settings/ai/DeleteAgentDialog";
import { statusCopy } from "@/components/settings/ai/aiCopy";
import "@/components/settings/ai/ai-settings.css";
import type { AIAgentView, AIProviderView } from "@/components/settings/ai/types";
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
}: {
  initialProvider: string;
  initialAgents?: AIAgentView[];
  providers?: AIProviderView[];
}) {
  const t = useTranslations("aiAgents");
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

  const [agents, setAgents] = useState<AIAgentView[]>(initialAgents);
  // Formularul ține și câmpurile agentului editat (lastStatus, lastCheckedAt …), nu doar pe cele goale
  const [form, setForm] = useState<Record<string, any>>(getEmptyAgent());
  const [editingId, setEditingId] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  // Modelele găsite la furnizor (discoverAIModels)
  const [models, setModels] = useState<any[]>([]);
  const [discoveryState, setDiscoveryState] = useState("idle");
  const [discoveryMessage, setDiscoveryMessage] = useState("");
  const [manualModel, setManualModel] = useState(false);
  const [testingId, setTestingId] = useState<string | null>(null);
  const [testingForm, setTestingForm] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<AIAgentView | null>(null);
  const [busyToggle, setBusyToggle] = useState<string | null>(null);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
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

  const update = (key: string, value: unknown) =>
    setForm((current) => ({ ...current, [key]: value }));

  const selectProvider = (providerId: string) => {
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
  const edit = (agent: AIAgentView) => {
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
      setDiscoveryMessage(t("modelsAvailable", { count: result.models?.length || 0 }));
      toast.success(t("modelsAvailable", { count: result.models?.length || 0 }));
    } else {
      setModels([]);
      setDiscoveryState("error");
      setDiscoveryMessage(
        result.error || t("modelsError"),
      );
    }
  };

  const saveForm = async (event: React.FormEvent) => {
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
              agent.id === editingId ? ({ ...agent, ...saved } as AIAgentView) : agent,
            )
          : [...current, saved as AIAgentView],
      );
      setModalOpen(false);
      toast.success(editingId ? t("updated") : t("added"));
    } catch (error: any) {
      toast.error(error.message || t("saveError"));
    } finally {
      setSaving(false);
    }
  };

  const test = async (id: string) => {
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
                lastStatus: result.status ?? null,
                lastCheckedAt: new Date().toISOString(),
              }
            : agent,
        ),
      );
      toast.success(
        result.status === "Healthy" ? t("connected") : statusCopy[result.status ?? ""] ? t(`status.${statusCopy[result.status ?? ""].id}`) : result.status ?? "",
      );
    } catch (error: any) {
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
        t("testError"),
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
        toast.success(t("modelOk"));
      else if (result.status === "IMAGE_UNKNOWN")
        toast(t("modelImageUnknown"));
      else toast.error(result.error || t("modelError"));
      return;
    }
    setTestingForm(true);
    await test(editingId);
    setTestingForm(false);
  };

  const toggle = async (agent: AIAgentView) => {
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
    } catch (error: any) {
      toast.error(error.message || t("updateError"));
    } finally {
      setBusyToggle(null);
    }
  };

  const remove = async () => {
    if (!deleteTarget) return;
    const target = deleteTarget;
    const result: { error?: string; [field: string]: any } = await deleteAIAgent(target.id);
    if (result?.error) toast.error(result.error);
    else {
      setAgents((current) =>
        current.filter((agent) => agent.id !== target.id),
      );
      toast.success(t("deleted"));
    }
    setDeleteTarget(null);
  };

  const duplicate = (agent: AIAgentView) => {
    setEditingId(null);
    setForm({
      ...getEmptyAgent(agent.provider),
      ...agent,
      id: undefined,
      name: t("copySuffix", { name: agent.name }),
      apiKey: "",
    });
    setModalOpen(true);
    toast(t("copyHint"));
  };

  return (
    <div className="ai-manager">
      <div className="ai-manager-head">
        <div>
          <p className="ai-kicker">{t("kicker")}</p>
          <h2>{t("title")}</h2>
          <p className="ai-description">
            {t("description")}
          </p>
        </div>
        <button type="button" className="ai-primary" onClick={openAdd}>
          {t("add")}
        </button>
      </div>
      <div className="ai-summary" aria-label={t("summary")}>
        <div>
          <strong>{agents.length}</strong>
          <span>{t("count")}</span>
        </div>
        <div>
          <strong>{activeCount}</strong>
          <span>{t("active")}</span>
        </div>
        <div>
          <strong>{healthyCount}</strong>
          <span>{t("healthy")}</span>
        </div>
        <div>
          <strong className={attentionCount ? "ai-number-warn" : ""}>
            {attentionCount}
          </strong>
          <span>{t("attention")}</span>
        </div>
      </div>
      <details className="ai-how">
        <summary>{t("howTitle")}</summary>
        <p>
          {t("how")}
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
          <h3>{t("emptyTitle")}</h3>
          <p>
            {t("emptyText")}
          </p>
          <button type="button" className="ai-primary" onClick={openAdd}>
            {t("addFirst")}
          </button>
          <div className="ai-recommended-note">
            <strong>{t("recommendation")}</strong>
            <span>{t("recommendationText")}</span>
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
