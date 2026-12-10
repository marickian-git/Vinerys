const VALID_TYPES = ['RED', 'WHITE', 'ROSE', 'SPARKLING', 'DESSERT', 'FORTIFIED'];
import { AI_PROVIDER_REGISTRY, getProviderDefinition } from './aiProviderRegistry';
import { validateProviderBaseUrl } from './aiUrlSecurity';
import { createLogger, serializeError } from './logger';

const logger = createLogger('ai');

// Furnizorii AI întorc JSON eterogen, iar agenții vin din DB sau din env: la marginea lor lucrăm cu `any`
type Json = any;
/** Agent AI: din DB (AIAgent, cu cheia decriptată) sau al platformei (PLATFORM_AI_AGENTS) */
export type AgentConfig = Json;
/** Eroare de la furnizor, cu statusul HTTP / al furnizorului și consumul încercărilor */
export type ProviderError = Error & { status?: number; providerStatus?: string; providerErrors?: unknown[]; usage?: unknown };
const CURRENT_YEAR = new Date().getFullYear();
const IDENTIFICATION_PROMPT = `You are identifying a wine from a label image. Return only valid JSON.
Focus on what is visible or strongly supported by the label. Do not guess missing facts.
Return exactly these keys: name, producer, country, region, subregion, appellation, vintage, type, color, grapeVarieties, alcoholPercentage, bottleSize, labelText, confidence, evidence.
confidence must contain identity (0..1) and per-field confidence values. evidence must contain short label evidence for important fields.
Use null for unknown scalar values and [] for unknown arrays. vintage must be null unless a year is readable. type must be RED, WHITE, ROSE, SPARKLING, DESSERT, or FORTIFIED; color must be RED, WHITE, ROSE, or ORANGE. Do not invent text or enrichment.`;

const LANGUAGE_NAMES: Record<string, string> = { ro: 'Romanian', en: 'English' };
export const PDF_MIME = 'application/pdf';
export const PDF_PROVIDERS = ['gemini', 'claude'];
const ENRICHMENT_PROMPT = (identity: Json, language = 'ro') => `You are enriching a wine record after label identification. Use only the identity below and reliable general wine knowledge. Clearly distinguish specific knowledge from an estimate.
Identity: ${JSON.stringify(identity)}
Return only valid JSON with exactly these keys: tastingNotes, aromaProfile, foodPairing, servingTemperature, agingPotential, estimatedValue, drinkFrom, drinkUntil, drinkWindowConfidence, drinkWindowBasis, enrichmentConfidence, enrichmentBasis.
Prioritize drinkFrom and drinkUntil. They are calendar years, not ages. Consider exact wine, producer, cuvee, vintage, region/appellation, grapes, style, structure, tannin, acidity, residual sugar, winemaking and reputation in that order. Do not use a generic grape rule when more specific information is available.
If vintage is null, drinkFrom and drinkUntil must be null. If a specific value is not supported, return null instead of inventing it. estimatedValue must be null unless producer, wine, vintage and market level support a defensible estimate.
agingPotential is distinct from the drinking window. tastingNotes must say whether they are SPECIFIC or INFERRED in the text. aromaProfile must contain at most 8 concise aromas. foodPairing must be a short array. drinkWindowBasis must be one of EXACT_WINE, PRODUCER_AND_VINTAGE, REGION_AND_STYLE, GRAPE_AND_STYLE, GENERIC_ESTIMATE, or UNKNOWN.
Write the free text (tastingNotes, foodPairing items, servingTemperature, agingPotential) in ${LANGUAGE_NAMES[language] ?? 'Romanian'}.`;

export const AI_PROVIDERS = AI_PROVIDER_REGISTRY;

export const ENSEMBLE_DEFAULT_PROVIDERS = ['gemini', 'groq', 'openrouter'];

export function parseJson(raw: string): Json {
    const text = typeof raw === 'string' ? raw.replace(/```json|```/gi, '').trim() : JSON.stringify(raw);
    const match = text.match(/\{[\s\S]*\}/);
    if (!match) throw new Error('Răspunsul AI nu conține JSON');
    return JSON.parse(match[0]);
}

function asNumber(value: unknown): number | null {
    if (value === null || value === undefined || value === '' || Number.isNaN(Number(value))) return null;
    return Number(value);
}

export function normalizeIdentification(raw: Json): Json {
    const vintage = Number.parseInt(raw.vintage, 10);
    const year = Number.isInteger(vintage) && vintage >= 1800 && vintage <= CURRENT_YEAR ? vintage : null;
    return {
        name: raw.name?.toString().trim() || null, producer: raw.producer?.toString().trim() || null, country: raw.country?.toString().trim() || null,
        region: raw.region?.toString().trim() || null, subregion: raw.subregion?.toString().trim() || null, appellation: raw.appellation?.toString().trim() || null,
        vintage: year, type: VALID_TYPES.includes(raw.type) ? raw.type : null, color: ['RED', 'WHITE', 'ROSE', 'ORANGE'].includes(raw.color) ? raw.color : null,
        alcoholPercentage: asNumber(raw.alcoholPercentage), bottleSize: raw.bottleSize?.toString().trim() || null,
        grapeVarieties: Array.isArray(raw.grapeVarieties) ? raw.grapeVarieties.filter(Boolean).slice(0, 8) : [],
        labelText: raw.labelText?.toString().trim() || null, confidence: raw.confidence || {}, evidence: raw.evidence || {},
    };
}

function hasUsefulIdentity(result: Json): boolean {
    return Boolean(result?.name || result?.producer);
}

export function identityResultStatus(result: Json): string {
    if (!result || !hasUsefulIdentity(result)) return 'EMPTY';
    if (result.name && result.producer) return 'USEFUL';
    return 'PARTIAL';
}

export function normalizeEnrichment(raw: Json, identity: Json): Json {
    const vintage = identity.vintage;
    const drinkFrom = vintage ? asNumber(raw.drinkFrom) : null;
    const drinkUntil = vintage ? asNumber(raw.drinkUntil) : null;
    const validYear = (value: number | null) => value != null && Number.isInteger(value) && value >= 1800 && value <= CURRENT_YEAR + 80 ? value : null;
    const from = validYear(drinkFrom);
    const until = validYear(drinkUntil);
    return {
        tastingNotes: raw.tastingNotes?.toString().trim() || null,
        aromaProfile: Array.isArray(raw.aromaProfile) ? raw.aromaProfile.filter(Boolean).slice(0, 8) : [],
        foodPairing: Array.isArray(raw.foodPairing) ? raw.foodPairing.filter(Boolean).slice(0, 8) : [],
        servingTemperature: raw.servingTemperature?.toString().trim() || null,
        agingPotential: raw.agingPotential?.toString().trim() || null,
        estimatedValue: asNumber(raw.estimatedValue),
        drinkFrom: from && (!until || from <= until) ? from : null,
        drinkUntil: until && (!from || until >= from) ? until : null,
        drinkWindowConfidence: Math.max(0, Math.min(1, asNumber(raw.drinkWindowConfidence) || 0)),
        drinkWindowBasis: ['EXACT_WINE', 'PRODUCER_AND_VINTAGE', 'REGION_AND_STYLE', 'GRAPE_AND_STYLE', 'GENERIC_ESTIMATE'].includes(raw.drinkWindowBasis) ? raw.drinkWindowBasis : 'UNKNOWN',
        enrichmentConfidence: Math.max(0, Math.min(1, asNumber(raw.enrichmentConfidence) || 0)),
        enrichmentBasis: raw.enrichmentBasis?.toString().trim() || null,
    };
}

// Tokenii raportați de provider (Gemini, Anthropic, OpenAI-compatibil); null când lipsesc
export function readUsage(data: Json): { inputTokens: number | null; outputTokens: number | null } {
    const gemini = data?.usageMetadata;
    if (gemini) return { inputTokens: gemini.promptTokenCount ?? null, outputTokens: gemini.candidatesTokenCount ?? null };
    const usage = data?.usage;
    if (usage) return { inputTokens: usage.input_tokens ?? usage.prompt_tokens ?? null, outputTokens: usage.output_tokens ?? usage.completion_tokens ?? null };
    return { inputTokens: null, outputTokens: null };
}

async function requestJson(url: string, headers: Record<string, string>, body: unknown, timeoutMs: number, method = 'POST'): Promise<Json> {
    const response = await fetch(url, {
        method,
        headers,
        ...(method === 'GET' ? {} : { body: JSON.stringify(body) }),
        redirect: 'manual',
        signal: AbortSignal.timeout(timeoutMs),
    });
    if (!response.ok) {
        const responseText = await response.text().catch(() => '');
        let errorMessage = '';
        try {
            const error = JSON.parse(responseText);
            errorMessage = error.error?.message || error.message || '';
        } catch {
            errorMessage = responseText.replace(/\s+/g, ' ').trim();
        }
        const error: ProviderError = new Error(`${response.status}: ${errorMessage || 'răspuns invalid de la provider'}`);
        error.status = response.status;
        error.providerStatus = response.status === 429 ? 'RATE_LIMITED' : response.status === 408 ? 'TIMEOUT' : 'ERROR';
        throw error;
    }
    return response.json();
}

export async function listProviderModels(agent: AgentConfig): Promise<Json[]> {
    const headers = { 'Content-Type': 'application/json' };
    if (agent.provider === 'gemini') {
        const data = await requestJson(
            'https://generativelanguage.googleapis.com/v1beta/models?pageSize=1000',
            { ...headers, 'x-goog-api-key': agent.apiKey },
            null,
            agent.timeoutMs || 20000,
            'GET',
        );
        return (data.models || []).map((model: Json) => ({
            id: model.name?.replace(/^models\//, ''),
            name: model.displayName || model.name,
            imageInput: model.supportedGenerationMethods?.includes('generateContent') && /flash|pro|vision/i.test(model.name || ''),
            structuredOutput: true,
            textInput: true,
            availability: 'AVAILABLE',
        })).filter((model: Json) => model.id);
    }

    const definition = getProviderDefinition(agent.provider);
    const baseUrl = agent.baseUrl || definition.baseUrl;
    if (agent.provider === 'openai-compatible' || agent.providerType === 'custom') await validateProviderBaseUrl(baseUrl);
    const url = `${baseUrl.replace(/\/$/, '')}/models`;
    const requestHeaders = agent.provider === 'claude'
        ? { ...headers, 'x-api-key': agent.apiKey, 'anthropic-version': '2023-06-01' }
        : { ...headers, Authorization: `Bearer ${agent.apiKey}` };
    const data = await requestJson(url, requestHeaders, null, agent.timeoutMs || 20000, 'GET');
    const catalog = Array.isArray(data) ? data : data.data || data.models || data.results || [];
    return catalog.map((model: Json) => {
        const modalities = model.architecture?.input_modalities || model.input_modalities || [];
        const inputModalities = Array.isArray(modalities) ? modalities : [];
        const imageInput = inputModalities.includes('image') || model.capabilities?.vision === true || (agent.capabilities?.imageInput !== false && /vision|scout|pixtral|gemma-3|llama-4|qwen.*vl|maverick/i.test(model.id || ''));
        return {
            id: model.id || model.model || model.name,
            name: model.name || model.display_name || model.id || model.model,
            imageInput,
            structuredOutput: model.capabilities?.structured_output ?? model.supports_structured_output ?? true,
            textInput: inputModalities.includes('text') ? true : undefined,
            billingType: model.pricing ? 'PAID' : model.pricing === null ? 'FREE_TIER' : 'UNKNOWN',
            availability: model.active === false ? 'UNAVAILABLE' : 'AVAILABLE',
        };
    }).filter((model: Json) => model.id);
}

async function discoverVisionModel(agent: AgentConfig): Promise<string | undefined> {
    const models = await listProviderModels(agent);
    return models
        .filter((model) => model.imageInput)
        .sort((a, b) => a.id.localeCompare(b.id))
        .map((model: Json) => model.id)
        .find(Boolean);
}

// Modul JSON nativ: furnizorul garantează un răspuns JSON valid (toate prompturile cer un obiect JSON).
// Gemini: responseMimeType; OpenAI-compatibile: response_format json_object; Claude nu are mod JSON (rămâne promptul).
// Un model care refuză parametrul (400) se reîncearcă fără el și e ținut minte până la repornirea procesului.
const jsonModeRejected = new Set<string>();

export function usesJsonMode(agent: AgentConfig, model: string): boolean {
    if (agent.provider === 'claude') return false;
    const capabilities = agent.capabilities ?? getProviderDefinition(agent.provider).capabilities;
    return capabilities?.structuredOutput !== false && !jsonModeRejected.has(`${agent.provider}:${model}`);
}

/** Cererea cu modul JSON; la 400, aceeași cerere fără el (iar modelul e notat doar dacă a doua reușește). */
async function requestJsonMode(agent: AgentConfig, model: string, url: string, headers: Record<string, string>, body: Json, jsonBody: Json, timeoutMs: number): Promise<Json> {
    if (!usesJsonMode(agent, model)) return requestJson(url, headers, body, timeoutMs);
    try {
        return await requestJson(url, headers, jsonBody, timeoutMs);
    } catch (error: any) {
        if (error.status !== 400) throw error;
        const data = await requestJson(url, headers, body, timeoutMs);
        jsonModeRejected.add(`${agent.provider}:${model}`);
        logger.warn('json mode rejected, using the prompt only', { provider: agent.provider, model, error: serializeError(error) });
        return data;
    }
}

async function callProviderWithModel(agent: AgentConfig, prompt: string, imageBase64: string | null = null, mimeType: string | null = null, modelOverride?: string): Promise<{ text: string; model: string; usage: ReturnType<typeof readUsage> }> {
    const options = { model: agent.model, timeoutMs: agent.timeoutMs || 20000 };
    logger.debug('request', { provider: agent.provider, model: modelOverride || options.model || null, vision: Boolean(imageBase64), mimeType: mimeType || null, imageBytes: imageBase64?.length || 0, prompt: prompt.slice(0, 180) });
    if (agent.provider === 'gemini') {
        const model = modelOverride || options.model || 'gemini-3.6-flash';
        const parts: Json[] = [{ text: prompt }];
        if (imageBase64) parts.push({ inline_data: { mime_type: mimeType, data: imageBase64 } });
        const body = { contents: [{ parts }], generationConfig: { temperature: 0.1, maxOutputTokens: 1800 } };
        const jsonBody = { ...body, generationConfig: { ...body.generationConfig, responseMimeType: 'application/json' } };
        const data = await requestJsonMode(agent, model, `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, { 'Content-Type': 'application/json', 'x-goog-api-key': agent.apiKey }, body, jsonBody, options.timeoutMs);
        return { text: data.candidates?.[0]?.content?.parts?.[0]?.text || '', model, usage: readUsage(data) };
    }
    if (agent.provider === 'claude') {
        // Un PDF (factură, 4.7) e un „document”, nu o imagine
        const attachment = mimeType === PDF_MIME ? 'document' : 'image';
        const content = imageBase64 ? [{ type: attachment, source: { type: 'base64', media_type: mimeType, data: imageBase64 } }, { type: 'text', text: prompt }] : [{ type: 'text', text: prompt }];
        const data = await requestJson('https://api.anthropic.com/v1/messages', { 'Content-Type': 'application/json', 'x-api-key': agent.apiKey, 'anthropic-version': '2023-06-01' }, { model: options.model || 'claude-3-5-sonnet-20241022', max_tokens: 1800, messages: [{ role: 'user', content }] }, options.timeoutMs);
        return { text: data.content?.[0]?.text || '', model: options.model || 'claude-3-5-sonnet-20241022', usage: readUsage(data) };
    }
    const definition = getProviderDefinition(agent.provider);
    const baseUrl = agent.baseUrl || definition.baseUrl;
    if (agent.provider === 'openai-compatible' || agent.providerType === 'custom') await validateProviderBaseUrl(baseUrl);
    const url = `${baseUrl.replace(/\/$/, '')}/chat/completions`;
    const model = modelOverride || options.model || '';
    if (!model) throw new Error('Modelul este obligatoriu pentru provider');
    if (!modelOverride && agent.provider !== 'openai-compatible' && getProviderDefinition(agent.provider).supportsModelDiscovery) {
        const discovered = await listProviderModels(agent);
        const selected = discovered.find((item) => item.id === model);
        // Verificarea de imagini contează doar când trimitem o imagine (pairing/Sommelier sunt doar text)
        if (imageBase64 && selected && selected.imageInput === false) {
            const error: ProviderError = new Error(`Modelul ${model} nu acceptă imagini`);
            error.status = 422;
            error.providerStatus = 'MODEL_UNAVAILABLE';
            throw error;
        }
        if (!selected && discovered.length) {
            const error: ProviderError = new Error(`Modelul ${model} nu a fost găsit în discovery`);
            error.status = 404;
            error.providerStatus = 'MODEL_UNAVAILABLE';
            throw error;
        }
    }
    const content: Json[] = [{ type: 'text', text: prompt }];
    if (imageBase64) content.push({ type: 'image_url', image_url: { url: `data:${mimeType};base64,${imageBase64}` } });
    const body = { model, max_tokens: 1800, messages: [{ role: 'user', content }] };
    const data = await requestJsonMode(agent, model, url, { 'Content-Type': 'application/json', Authorization: `Bearer ${agent.apiKey}` }, body, { ...body, response_format: { type: 'json_object' } }, options.timeoutMs);
    return { text: data.choices?.[0]?.message?.content || '', model, usage: readUsage(data) };
}

async function callProvider(agent: AgentConfig, prompt: string, imageBase64: string | null, mimeType: string | null) {
    try {
        return await callProviderWithModel(agent, prompt, imageBase64, mimeType);
    } catch (error: any) {
        if (error.status !== 404) throw error;
        try {
            const discoveredModel = await discoverVisionModel(agent);
            if (!discoveredModel || discoveredModel === agent.model) throw error;
            return await callProviderWithModel(agent, prompt, imageBase64, mimeType, discoveredModel);
        } catch (discoveryError) {
            throw error;
        }
    }
}

async function withRetry(agent: AgentConfig, prompt: string, imageBase64: string | null, mimeType: string | null, normalizeResult: (raw: Json) => Json): Promise<Json> {
    let lastError;
    const startedAt = Date.now();
    for (let attempt = 0; attempt <= (agent.maxRetries ?? 1); attempt += 1) {
        try {
            const { text: raw, usage, model } = await callProvider(agent, prompt, imageBase64, mimeType);
            const parsed = parseJson(raw);
            const result = normalizeResult(parsed);
            const latencyMs = Date.now() - startedAt;
            logger.info('agent call ok', { provider: agent.provider, model, latencyMs, attempts: attempt + 1, ...usage });
            return { raw, parsed, result, latencyMs, usage, model, resultStatus: normalizeResult === normalizeIdentification ? identityResultStatus(result) : 'USEFUL' };
        } catch (error: any) {
            lastError = error;
            logger.warn('agent call failed', { provider: agent.provider, model: agent.model || null, latencyMs: Date.now() - startedAt, attempt: attempt + 1, error: serializeError(error) });
            if (error.status === 429 || error.providerStatus === 'RATE_LIMITED') break;
            if (attempt < (agent.maxRetries ?? 1)) await new Promise((resolve) => setTimeout(resolve, 500 * 2 ** attempt));
        }
    }
    throw lastError;
}

const keyOf = (value: unknown): string => value?.toString().trim().toLocaleLowerCase('ro-RO').normalize('NFD').replace(/[\u0300-\u036f]/g, '') || '';
export function consensus(items: Json[], fields: string[]): Json {
    const result: Record<string, Json> = {};
    const fieldConfidence: Record<string, number> = {};
    for (const field of fields) {
        const groups = new Map();
        for (const item of items) {
            const value = item.result[field];
            if (!value && value !== 0 && (!Array.isArray(value) || !value.length)) continue;
            const key = keyOf(Array.isArray(value) ? value.join('|') : value);
            const group = groups.get(key) || { value, score: 0, votes: 0 };
            group.score += item.weight;
            group.votes += 1;
            groups.set(key, group);
        }
        const winner = [...groups.values()].sort((a, b) => b.score - a.score || b.votes - a.votes)[0];
        if (winner) {
            result[field] = winner.value;
            fieldConfidence[field] = Math.min(1, winner.score / items.reduce((sum, item) => sum + item.weight, 0));
        } else {
            result[field] = Array.isArray(items[0]?.result[field]) ? [] : null;
            fieldConfidence[field] = 0;
        }
    }
    return { result, fieldConfidence };
}

export function chooseEnrichment(items: Json[]): Json {
    const basisRank: Record<string, number> = { EXACT_WINE: 5, PRODUCER_AND_VINTAGE: 4, REGION_AND_STYLE: 3, GRAPE_AND_STYLE: 2, GENERIC_ESTIMATE: 1, UNKNOWN: 0 };
    const ordered = [...items].sort((a, b) => (basisRank[b.result.drinkWindowBasis] - basisRank[a.result.drinkWindowBasis]) || (b.result.drinkWindowConfidence - a.result.drinkWindowConfidence) || (b.weight - a.weight));
    const best = ordered[0]?.result || {};
    const result = { ...best };
    const confidence = Math.max(0, Math.min(1, best.drinkWindowConfidence || 0));
    return {
        ...result,
        drinkWindowConfidence: result.drinkFrom && result.drinkUntil ? confidence : 0,
        enrichmentConfidence: Math.max(0, Math.min(1, best.enrichmentConfidence || 0)),
        enrichmentProvider: ordered[0]?.provider || null,
    };
}

export async function analyzeWineLabel(imageBase64: string, mimeType: string, provider: string, apiKey: string, options: Json = {}) {
    if (!imageBase64 || imageBase64.length < 100 || !mimeType?.startsWith('image/')) throw new Error('Imagine invalidă');
    const response = await withRetry({ provider, apiKey, maxRetries: options.maxRetries ?? 2, timeoutMs: options.timeoutMs || 20000 }, IDENTIFICATION_PROMPT, imageBase64, mimeType, normalizeIdentification);
    return response.result;
}

// Un singur răspuns: agenții se încearcă pe rând, după prioritate, până reușește unul.
// Folosit de pairing (HOME-003). Cu `image` ({ base64, mimeType }) rămân doar agenții care acceptă imagini (AI-003).
// Întoarce rezultatul normalizat și consumul fiecărei încercări.
export async function generateWithAgents(
    agents: AgentConfig[],
    prompt: string,
    normalize: (raw: Json) => Json,
    { operation = 'text', image = null }: { operation?: string; image?: { base64: string; mimeType: string } | null } = {},
): Promise<{ result: Json; provider: string; usage: Json[] }> {
    const pdf = image?.mimeType === PDF_MIME;
    const usable = agents
        .filter((agent) => agent.enabled !== false && agent.apiKey?.trim() && AI_PROVIDERS[agent.provider] && !['Invalid credentials'].includes(agent.lastStatus))
        .filter((agent) => !image || (agent.capabilities || getProviderDefinition(agent.provider).capabilities || {}).imageInput !== false)
        // Un PDF îl citesc direct doar Gemini și Claude; pentru ei, ceva mai mult timp
        .filter((agent) => !pdf || PDF_PROVIDERS.includes(agent.provider))
        .map((agent) => (pdf ? { ...agent, timeoutMs: Math.max(agent.timeoutMs || 20000, 45000) } : agent))
        .sort((a, b) => (a.priority || 0) - (b.priority || 0));
    if (!usable.length && pdf) throw Object.assign(new Error('Niciun agent care citește PDF'), { providerStatus: 'PDF_UNSUPPORTED' });
    if (!usable.length) throw new Error('Niciun agent AI activ și configurat');
    const usage = [];
    let lastError;
    for (const agent of usable) {
        try {
            const response = await withRetry({ ...agent, maxRetries: Math.min(agent.maxRetries ?? 1, 1) }, prompt, image?.base64 ?? null, image?.mimeType ?? null, normalize);
            usage.push(usageEntry(operation, agent, { status: 'fulfilled', value: response }));
            return { result: response.result, provider: agent.provider, usage };
        } catch (error: any) {
            usage.push(usageEntry(operation, agent, { status: 'rejected', reason: error }));
            lastError = error;
        }
    }
    throw Object.assign(lastError ?? new Error('AI indisponibil'), { usage });
}

// O linie de consum per apel de agent (AI-013), reușit sau nu
function usageEntry(operation: string, agent: AgentConfig, settledItem: Json) {
    const value = settledItem.status === 'fulfilled' ? settledItem.value : null;
    return {
        operation,
        agentId: agent.id || null,
        provider: agent.provider,
        model: value?.model || agent.model || null,
        billingType: agent.billingType || null,
        pricing: agent.metadata?.pricing || null,
        inputTokens: value?.usage?.inputTokens ?? null,
        outputTokens: value?.usage?.outputTokens ?? null,
        latencyMs: value?.latencyMs ?? null,
        success: Boolean(value),
        source: agent.source || 'byo',
    };
}

// AI-009: `onProgress` primește etapele (identify → agent × N → consensus → enrich) pentru progresul live (SSE)
export async function analyzeWineLabelEnsemble(
    imageBase64: string,
    mimeType: string,
    agents: AgentConfig[] | Record<string, string> = [],
    { providers = ENSEMBLE_DEFAULT_PROVIDERS, maxRetries = 1, onProgress = (_event: Json) => {}, language = 'ro' }: { providers?: string[]; maxRetries?: number; onProgress?: (event: Json) => void; language?: string } = {},
): Promise<Json> {
    const progress = (event: Json) => { try { onProgress(event); } catch { /* progresul nu oprește scanarea */ } };
    if (!imageBase64 || imageBase64.length < 100 || !mimeType?.startsWith('image/')) throw new Error('Imagine invalidă');
    const configured = Array.isArray(agents) ? agents : Object.entries(agents).map(([provider, apiKey]) => ({ provider, apiKey }));
    const usable = configured.filter((agent) => {
        const definition = getProviderDefinition(agent.provider);
        const capabilities = agent.capabilities || definition.capabilities || {};
        return agent.enabled !== false && !['Model unavailable', 'Invalid credentials'].includes(agent.lastStatus) && agent.apiKey?.trim() &&
            AI_PROVIDERS[agent.provider] && capabilities.imageInput !== false &&
            (!providers.length || providers.includes(agent.provider));
    }).sort((a, b) => (a.priority || 0) - (b.priority || 0));
    if (!usable.length) throw new Error('Niciun agent AI activ și configurat');
    progress({ stage: 'identify', providers: usable.map((agent) => agent.provider) });
    const settled = await Promise.allSettled(usable.map((agent) => withRetry({ ...agent, maxRetries: agent.maxRetries ?? maxRetries }, IDENTIFICATION_PROMPT, imageBase64, mimeType, normalizeIdentification)
        .then((response) => ({ ...response, agent, provider: agent.provider, weight: Number(agent.weight) > 0 ? Number(agent.weight) : 1 }))
        .then((value) => {
            progress({ stage: 'agent', provider: agent.provider, ok: value.resultStatus !== 'EMPTY', name: value.result?.name || null, latencyMs: value.latencyMs });
            return value;
        }, (error) => {
            progress({ stage: 'agent', provider: agent.provider, ok: false });
            throw error;
        })));
    const responses = settled.filter((item) => item.status === 'fulfilled').map((item) => item.value);
    const successful = responses.filter((item) => item.resultStatus !== 'EMPTY');
    const emptyResults = responses.filter((item) => item.resultStatus === 'EMPTY').map((item) => ({ agentId: item.agent.id || null, provider: item.provider, model: item.agent.model || null, providerStatus: 'SUCCESS', resultStatus: 'EMPTY', raw: item.raw, parsed: item.parsed, normalized: item.result }));
    const errors = settled.map((item, index) => item.status === 'rejected' ? {
        agentId: usable[index].id || null,
        provider: usable[index].provider,
        model: usable[index].model || null,
        httpStatus: item.reason?.status || null,
        providerStatus: item.reason?.providerStatus || (item.reason?.status === 429 ? 'RATE_LIMITED' : item.reason?.name === 'TimeoutError' ? 'TIMEOUT' : 'ERROR'),
        resultStatus: 'INVALID',
        error: item.reason?.message || 'Eroare necunoscută',
    } : null).filter(Boolean);
    const providerDebug = [...responses.map((item) => ({ provider: item.provider, model: item.agent.model || null, httpStatus: 200, providerStatus: 'SUCCESS', resultStatus: item.resultStatus, raw: item.raw, parsed: item.parsed, normalized: item.result })), ...errors];
    if (!successful.length) {
        const error: ProviderError = new Error('IDENTIFICATION_FAILED: niciun provider nu a returnat o identificare utilă');
        error.providerErrors = [...errors, ...emptyResults];
        error.usage = settled.map((item, index) => usageEntry('scan_identify', usable[index], item));
        throw error;
    }

    const identityFields = ['name', 'producer', 'country', 'region', 'subregion', 'vintage', 'type', 'color', 'grapeVarieties', 'alcoholPercentage', 'bottleSize'];
    const identity = consensus(successful, identityFields);
    const identityConfidence = Object.entries(identity.fieldConfidence).filter(([field]) => ['name', 'producer', 'vintage', 'country', 'region'].includes(field)).reduce((sum, [, value]) => sum + Number(value), 0) / 5;
    const hasIdentity = Boolean(identity.result.name || identity.result.producer);
    progress({ stage: 'consensus', agents: successful.length, name: identity.result.name || null, confidence: Number(identityConfidence.toFixed(2)) });
    if (hasIdentity) progress({ stage: 'enrich' });
    const enrichmentSettled = hasIdentity ? await Promise.allSettled(successful.map((item) => withRetry({ ...item.agent, maxRetries: item.agent.maxRetries ?? maxRetries }, ENRICHMENT_PROMPT(identity.result, language), null, null, (raw) => normalizeEnrichment(raw, identity.result)).then((response) => ({ ...response, provider: item.provider, weight: item.weight })))) : [];
    const enrichments = enrichmentSettled.filter((item) => item.status === 'fulfilled').map((item) => item.value);
    const enrichment = chooseEnrichment(enrichments);
    const result = {
        ...identity.result,
        ...enrichment,
        grapeVarieties: identity.result.grapeVarieties || [],
        foodPairing: enrichment.foodPairing || [],
        aromaProfile: enrichment.aromaProfile || [],
        quantity: '1',
        status: 'IN_CELLAR',
        isFavorite: false,
        confidence: { identity: Number(identityConfidence.toFixed(2)), drinkWindow: enrichment.drinkWindowConfidence || 0, overall: Number(((identityConfidence + (enrichment.enrichmentConfidence || 0)) / 2).toFixed(2)) },
        evidence: identity.result.evidence,
        unknown: identityFields.filter((field) => identity.result[field] === null || (Array.isArray(identity.result[field]) && !identity.result[field].length)),
        identification: { confidence: Number(identityConfidence.toFixed(2)), fieldConfidence: identity.fieldConfidence, evidence: identity.result.evidence },
        enrichment: { confidence: enrichment.enrichmentConfidence || 0, basis: enrichment.enrichmentBasis || null, provider: enrichment.enrichmentProvider },
    };
    return {
        result,
        sources: successful.map((item) => item.provider),
        successfulAgentIds: successful.map((item) => item.agent.id).filter(Boolean),
        errors: [...errors, ...emptyResults],
        enrichmentErrors: enrichmentSettled.filter((item) => item.status === 'rejected').map((item, index) => ({ provider: successful[index].provider, providerStatus: item.reason?.providerStatus || 'ERROR', error: item.reason?.message || 'Enrichment failed' })),
        providerDebug,
        usage: [
            ...settled.map((item, index) => usageEntry('scan_identify', usable[index], item)),
            ...enrichmentSettled.map((item, index) => usageEntry('scan_enrich', successful[index].agent, item)),
        ],
        agentTimings: responses.map((item) => ({ provider: item.provider, latencyMs: item.latencyMs })),
        emptyResults,
    };
}
