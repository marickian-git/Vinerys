import { useState } from "react";
import { useTranslations } from "next-intl";
import { billingFor, glyphFor } from "./aiCopy";
import type { AIProviderView } from "./types";

/** Un model găsit la furnizor (discoverAIModels / testAIModelConfiguration) */
type ModelOption = { id: string; name?: string; imageInput?: boolean; structuredOutput?: boolean; billingType?: string; [field: string]: any };

const MODEL_FILTERS = ["image", "structured", "free"];

// Formularul unui agent AI (adăugare / editare / duplicare). Se montează la fiecare deschidere, așa că
// căutările, filtrele, „arată cheia” și setările avansate pornesc mereu de la zero.
export default function AgentFormModal({
  providers, editingId, form, update, onSelectProvider, models, manualModel, setManualModel,
  discoveryState, discoveryMessage, refreshModels, testForm, testingForm, saving, saveForm, onClose,
}: {
  providers: AIProviderView[];
  editingId: string | null;
  /** Formularul agentului (câmpurile salvate + cheia API) */
  form: Record<string, any>;
  update: (key: string, value: unknown) => void;
  onSelectProvider: (providerId: string) => void;
  models: ModelOption[];
  manualModel: boolean;
  setManualModel: React.Dispatch<React.SetStateAction<boolean>>;
  discoveryState: string;
  discoveryMessage: string;
  refreshModels: () => void;
  testForm: () => void;
  testingForm: boolean;
  saving: boolean;
  saveForm: (event: React.FormEvent) => void;
  onClose: () => void;
}) {
  const t = useTranslations("aiAgents.form");
  const ta = useTranslations("aiAgents");
  const [providerSearch, setProviderSearch] = useState("");
  const [modelSearch, setModelSearch] = useState("");
  const [modelFilters, setModelFilters] = useState<Record<string, boolean>>({ image: true, structured: false, free: false });
  const [showKey, setShowKey] = useState(false);
  const [advancedOpen, setAdvancedOpen] = useState(false);

  const filteredProviders = providers.filter((provider) => provider.name.toLowerCase().includes(providerSearch.trim().toLowerCase()));
  const recommendedProviders = providers.filter((provider) => provider.capabilities?.imageInput !== false).slice(0, 3);
  const visibleModels = models.filter((model) => {
    if (modelSearch && !`${model.name} ${model.id}`.toLowerCase().includes(modelSearch.toLowerCase())) return false;
    if (modelFilters.image && model.imageInput === false) return false;
    if (modelFilters.structured && model.structuredOutput === false) return false;
    if (modelFilters.free && !["FREE", "FREE_TIER"].includes(model.billingType ?? "")) return false;
    return true;
  });
  const selectProvider = (providerId: string) => {
    onSelectProvider(providerId);
    setModelSearch("");
  };

  return (
    <div
      className="ai-overlay"
      role="presentation"
      onMouseDown={(event) =>
        event.target === event.currentTarget && onClose()
      }>
      <section
        className="ai-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="ai-modal-title">
        <div className="ai-modal-head">
          <div>
            <p className="ai-kicker">
              {editingId ? t("editKicker") : t("newKicker")}
            </p>
            <h2 id="ai-modal-title">
              {editingId ? t("editTitle") : t("addTitle")}
            </h2>
          </div>
          <button
            type="button"
            className="ai-close"
            aria-label={t("close")}
            onClick={() => onClose()}>
            ×
          </button>
        </div>
        <form onSubmit={saveForm}>
          <fieldset className="ai-form-section">
            <legend>{t("setup")}</legend>
            <label className="ai-field">
              <span>{t("name")}</span>
              <input
                required
                maxLength={80}
                value={form.name}
                onChange={(event) => update("name", event.target.value)}
                placeholder={t("namePlaceholder")}
              />
            </label>
            <div className="ai-field">
              <span>{t("provider")}</span>
              <input
                className="ai-search"
                value={providerSearch}
                onChange={(event) => setProviderSearch(event.target.value)}
                placeholder={t("providerSearch")}
                aria-label={t("providerSearchLabel")}
              />
              <div className="ai-provider-picker">
                {(providerSearch
                  ? filteredProviders
                  : recommendedProviders
                ).map((provider) => (
                  <button
                    type="button"
                    key={provider.id}
                    className={`ai-provider-option ${form.provider === provider.id ? "selected" : ""}`}
                    onClick={() => selectProvider(provider.id)}>
                    <b>{glyphFor(provider.id)}</b>
                    <span>
                      <strong>{provider.name}</strong>
                      <small>
                        {ta(`billing.${billingFor(provider.billingType)}`)} ·{" "}
                        {provider.capabilities?.imageInput === false
                          ? t("textOnly")
                          : t("acceptsImages")}
                      </small>
                    </span>
                  </button>
                ))}
              </div>
              {!providerSearch && (
                <button
                  type="button"
                  className="ai-show-all"
                  onClick={() => setProviderSearch(" ")}>
                  {t("showAll")}
                </button>
              )}
            </div>
            {(form.provider === "openai-compatible" ||
              form.providerType === "custom") && (
              <label className="ai-field">
                <span>{t("baseUrl")}</span>
                <input
                  required
                  type="url"
                  value={form.baseUrl}
                  onChange={(event) =>
                    update("baseUrl", event.target.value)
                  }
                  placeholder="https://provider.example/v1"
                />
              </label>
            )}
          </fieldset>
          <fieldset className="ai-form-section">
            <legend>{t("model")}</legend>
            <label className="ai-field">
              <span>{t("model")}</span>
              {!manualModel && models.length > 0 && (
                <>
                  <input
                    className="ai-search"
                    value={modelSearch}
                    onChange={(event) => setModelSearch(event.target.value)}
                    placeholder={t("modelSearch")}
                    list="ai-model-options"
                    aria-label={t("modelSearchLabel")}
                  />
                  <select
                    value={form.model}
                    onChange={(event) =>
                      update("model", event.target.value)
                    }
                    aria-label={t("pickModel")}>
                    <option value="">{t("pickModel")}</option>
                    {visibleModels.map((model) => (
                      <option key={model.id} value={model.id}>
                        {model.name || model.id}
                        {model.imageInput === false
                          ? t("modelTextOnly")
                          : model.imageInput === true
                            ? t("modelImages")
                            : t("modelImagesUnknown")}
                      </option>
                    ))}
                    {form.model &&
                      !models.some((model) => model.id === form.model) && (
                        <option value={form.model}>
                          {t("currentModel", { model: form.model })}
                        </option>
                      )}
                  </select>
                  <datalist id="ai-model-options">
                    {models.map((model) => (
                      <option key={model.id} value={model.id}>
                        {model.name || model.id}
                      </option>
                    ))}
                  </datalist>
                </>
              )}
              {(manualModel || models.length === 0) && (
                <input
                  required
                  value={form.model}
                  onChange={(event) => update("model", event.target.value)}
                  placeholder={t("modelIdPlaceholder")}
                  aria-label={t("modelId")}
                />
              )}
              <div className="ai-model-controls">
                <button
                  type="button"
                  className="ai-ghost ai-small-button"
                  onClick={refreshModels}
                  disabled={discoveryState === "loading"}>
                  {discoveryState === "loading"
                    ? t("loadingModels")
                    : t("reloadModels")}
                </button>
                <button
                  type="button"
                  className="ai-show-all"
                  onClick={() => setManualModel((current) => !current)}>
                  {manualModel
                    ? t("pickFromList")
                    : t("typeModel")}
                </button>
              </div>
            </label>
            <div className="ai-filter-row">
              {MODEL_FILTERS.map((key) => (
                <label key={key}>
                  <input
                    type="checkbox"
                    checked={modelFilters[key]}
                    onChange={(event) =>
                      setModelFilters((current) => ({
                        ...current,
                        [key]: event.target.checked,
                      }))
                    }
                  />{" "}
                  {t(`filters.${key}`)}
                </label>
              ))}
            </div>
            {models.length === 0 && (
              <p className="ai-help">
                {discoveryMessage || t("noModels")}{" "}
                {t("typeManually")}
              </p>
            )}
            {models.length > 0 && discoveryMessage && (
              <p className="ai-help">{discoveryMessage}</p>
            )}
            {form.model &&
              models.find((model) => model.id === form.model)
                ?.imageInput === false && (
                <p className="ai-warning">
                  {t("textOnlyWarning")}
                </p>
              )}
          </fieldset>
          <fieldset className="ai-form-section">
            <legend>{t("access")}</legend>
            <label className="ai-field">
              <span>{t("apiKey")}</span>
              <div className="ai-secret-wrap">
                <input
                  type={showKey ? "text" : "password"}
                  required={!editingId}
                  value={form.apiKey}
                  onChange={(event) => update("apiKey", event.target.value)}
                  placeholder={
                    editingId
                      ? t("keyConfigured")
                      : t("pasteKey")
                  }
                  autoComplete="off"
                />
                <button
                  type="button"
                  onClick={() => setShowKey((current) => !current)}>
                  {showKey ? t("hide") : t("show")}
                </button>
              </div>
              <small className="ai-help">
                {t("keyHint")}
              </small>
            </label>
          </fieldset>
          <fieldset className="ai-form-section">
            <legend>{t("capabilities")}</legend>
            <label className="ai-check">
              <input
                type="checkbox"
                checked={form.capabilities?.imageInput !== false}
                onChange={(event) =>
                  update("capabilities", {
                    ...form.capabilities,
                    imageInput: event.target.checked,
                  })
                }
              />{" "}
              <span>
                <strong>{t("imageInput")}</strong>
                <small>{t("imageInputHint")}</small>
              </span>
            </label>
            <label className="ai-check">
              <input
                type="checkbox"
                checked={form.capabilities?.structuredOutput !== false}
                onChange={(event) =>
                  update("capabilities", {
                    ...form.capabilities,
                    structuredOutput: event.target.checked,
                  })
                }
              />{" "}
              <span>
                <strong>{t("structured")}</strong>
                <small>{t("structuredHint")}</small>
              </span>
            </label>
          </fieldset>
          <div className="ai-advanced">
            <button
              type="button"
              className="ai-advanced-toggle"
              onClick={() => setAdvancedOpen((current) => !current)}
              aria-expanded={advancedOpen}>
              {t("advanced")} <span>{advancedOpen ? "⌃" : "⌄"}</span>
            </button>
            {advancedOpen && (
              <div className="ai-advanced-grid">
                <label>
                  {t("priority")}
                  <input
                    type="number"
                    min="0"
                    value={form.priority}
                    onChange={(event) =>
                      update("priority", event.target.value)
                    }
                  />
                  <small>{t("priorityHint")}</small>
                </label>
                <label>
                  {t("weight")}
                  <input
                    type="number"
                    min="0.1"
                    max="10"
                    step="0.1"
                    value={form.weight}
                    onChange={(event) =>
                      update("weight", event.target.value)
                    }
                  />
                  <small>{t("weightHint")}</small>
                </label>
                <label>
                  {t("timeout")}
                  <input
                    type="number"
                    min="3000"
                    max="60000"
                    value={form.timeoutMs}
                    onChange={(event) =>
                      update("timeoutMs", event.target.value)
                    }
                  />
                  <small>{t("timeoutHint")}</small>
                </label>
                <label>
                  {t("retries")}
                  <input
                    type="number"
                    min="0"
                    max="3"
                    value={form.maxRetries}
                    onChange={(event) =>
                      update("maxRetries", event.target.value)
                    }
                  />
                  <small>{t("retriesHint")}</small>
                </label>
              </div>
            )}
          </div>
          <fieldset className="ai-participation">
            <label className="ai-check">
              <input
                type="checkbox"
                checked={form.enabled}
                onChange={(event) =>
                  update("enabled", event.target.checked)
                }
              />{" "}
              <span>
                <strong>{t("use")}</strong>
                <small>{t("useHint")}</small>
              </span>
            </label>
          </fieldset>
          <div className="ai-modal-actions">
            <button
              type="button"
              className="ai-ghost"
              onClick={testForm}
              disabled={testingForm}>
              {testingForm ? t("testing") : t("test")}
            </button>
            <button
              type="submit"
              className="ai-primary"
              disabled={
                saving ||
                !form.name ||
                !form.model ||
                (!editingId && !form.apiKey)
              }>
              {saving ? t("saving") : t("save")}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
