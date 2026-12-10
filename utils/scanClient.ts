// AI-009: scanarea etichetei cu progres live (SSE). Dacă serverul răspunde cu JSON (cache, erori de
// validare/cotă), rezultatul e același; `onProgress` primește doar textul etapei curente.
import { appPath } from './appPath';
import { parseEventChunk } from './sse';
import { AI_PROVIDER_REGISTRY } from './aiProviderRegistry';

// Evenimentele de progres vin ca JSON de la /api/ai-scan (de aici `any`)
export interface ProgressMessage {
  key: string;
  values?: Record<string, string | number>;
}

const providerName = (id: string): string => AI_PROVIDER_REGISTRY[id]?.name?.replace(/^(Google|Anthropic)\s+/, '') ?? id;

export function progressLabel(event: any, state = { done: 0 }): string | null {
  switch (event.stage) {
    case 'upload': return 'Încarc poza…';
    case 'identify': return event.providers.length > 1 ? `Citesc eticheta cu ${event.providers.length} agenți AI…` : `${providerName(event.providers[0])} citește eticheta…`;
    case 'agent':
      if (!event.ok) return `${providerName(event.provider)} nu a reușit, aștept ceilalți agenți…`;
      return state.done > 1 ? `${providerName(event.provider)} confirmă${event.name ? `: ${event.name}` : ''}…` : `${providerName(event.provider)} a identificat${event.name ? ` ${event.name}` : ' vinul'}…`;
    case 'consensus': return event.agents > 1 ? `Consens între ${event.agents} agenți (${Math.round(event.confidence * 100)}%)…` : 'Verific identificarea…';
    case 'enrich': return 'Caut fereastra de consum și asocierile…';
    default: return null;
  }
}

// Același text ca progressLabel, pentru traduceri („scan.progress.*”)
export function progressMessage(event: any, state = { done: 0 }): ProgressMessage | null {
  switch (event.stage) {
    case 'upload': return { key: 'upload' };
    case 'identify': return event.providers.length > 1
      ? { key: 'identifyMany', values: { count: event.providers.length } }
      : { key: 'identifyOne', values: { provider: providerName(event.providers[0]) } };
    case 'agent': {
      const values = { provider: providerName(event.provider), name: event.name ?? '' };
      if (!event.ok) return { key: 'agentFailed', values };
      if (state.done > 1) return { key: event.name ? 'agentConfirmsName' : 'agentConfirms', values };
      return { key: event.name ? 'agentFoundName' : 'agentFound', values };
    }
    case 'consensus': return event.agents > 1
      ? { key: 'consensus', values: { agents: event.agents, percent: Math.round(event.confidence * 100) } }
      : { key: 'verifying' };
    case 'enrich': return { key: 'enrich' };
    default: return null;
  }
}

/** Cheia (scan.*) pentru erorile apărute în browser, fără răspuns de la server: răspuns ilizibil sau conexiune întreruptă */
export function clientErrorKey(result: { code?: string } | null | undefined): 'badResponse' | 'interrupted' | null {
  if (result?.code === 'BAD_RESPONSE') return 'badResponse';
  if (result?.code === 'INTERRUPTED') return 'interrupted';
  return null;
}

export async function scanLabel(
  { imageBase64, mimeType }: { imageBase64: string; mimeType: string },
  onProgress: (label: string, data: any, message: ProgressMessage | null) => void = () => {},
): Promise<{ ok: boolean; result: any }> {
  const response = await fetch(appPath('/api/ai-scan'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'text/event-stream, application/json' },
    body: JSON.stringify({ imageBase64, mimeType }),
  });
  if (!response.headers.get('content-type')?.includes('text/event-stream') || !response.body) {
    const result = await response.json().catch(() => ({ code: 'BAD_RESPONSE' }));
    return { ok: response.ok && !result.error, result };
  }

  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  const state = { done: 0 };
  let buffer = '';
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    const { events, rest } = parseEventChunk(buffer + value);
    buffer = rest;
    for (const { event, data } of events) {
      if (event === 'result') {
        const { status, ...result } = data as any;
        return { ok: status < 400 && !result.error, result };
      }
      const progress = data as any;
      if (progress.stage === 'agent' && progress.ok) state.done += 1;
      const label = progressLabel(progress, state);
      if (label) onProgress(label, progress, progressMessage(progress, state));
    }
  }
  return { ok: false, result: { code: 'INTERRUPTED' } };
}
