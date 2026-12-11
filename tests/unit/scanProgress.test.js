import { describe, expect, it, vi, afterEach } from 'vitest';
import { eventStreamResponse, formatEvent, parseEventChunk } from '@/utils/sse';
import { clientErrorKey, progressMessage, scanLabel } from '@/utils/scanClient';
import { analyzeWineLabelEnsemble } from '@/utils/aiProviders';

afterEach(() => vi.unstubAllGlobals());

describe('SSE', () => {
  it('parsează evenimente împărțite în bucăți arbitrare', () => {
    const text = formatEvent('progress', { stage: 'upload' }) + formatEvent('result', { status: 200, ok: true });
    const first = parseEventChunk(text.slice(0, 20));
    expect(first.events).toEqual([]);
    const second = parseEventChunk(first.rest + text.slice(20));
    expect(second.events).toEqual([{ event: 'progress', data: { stage: 'upload' } }, { event: 'result', data: { status: 200, ok: true } }]);
    expect(second.rest).toBe('');
  });

  it('eventStreamResponse trimite evenimentele și închide streamul', async () => {
    const response = eventStreamResponse(async (send) => { send('progress', { stage: 'enrich' }); send('result', { status: 200 }); });
    expect(response.headers.get('content-type')).toContain('text/event-stream');
    expect(response.headers.get('x-accel-buffering')).toBe('no');
    const { events } = parseEventChunk(await response.text());
    expect(events.map((e) => e.event)).toEqual(['progress', 'result']);
  });
});

describe('progressMessage', () => {
  it('etapele ca mesaje de tradus, cu numele agentului', () => {
    expect(progressMessage({ stage: 'identify', providers: ['gemini'] })).toEqual({ key: 'identifyOne', values: { provider: 'Gemini' } });
    expect(progressMessage({ stage: 'identify', providers: ['gemini', 'groq'] })).toEqual({ key: 'identifyMany', values: { count: 2 } });
    expect(progressMessage({ stage: 'agent', provider: 'gemini', ok: true, name: 'Flamboyant' }, { done: 1 })).toMatchObject({ key: 'agentFoundName' });
    expect(progressMessage({ stage: 'agent', provider: 'groq', ok: true, name: 'Flamboyant' }, { done: 2 })).toMatchObject({ key: 'agentConfirmsName' });
    expect(progressMessage({ stage: 'consensus', agents: 2, confidence: 0.8 })).toEqual({ key: 'consensus', values: { agents: 2, percent: 80 } });
  });
});

describe('scanLabel', () => {
  it('citește progresul din stream și întoarce rezultatul final', async () => {
    const response = eventStreamResponse(async (send) => {
      send('progress', { stage: 'upload' });
      send('progress', { stage: 'identify', providers: ['gemini'] });
      send('result', { status: 200, success: true, data: { name: 'Flamboyant' } });
    });
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response));
    const keys = [];
    const { ok, result } = await scanLabel({ imageBase64: 'x', mimeType: 'image/jpeg' }, (message) => keys.push(message.key));
    expect(ok).toBe(true);
    expect(result.data.name).toBe('Flamboyant');
    expect(keys).toEqual(['upload', 'identifyOne']);
    expect(fetch.mock.calls[0][1].headers.Accept).toContain('text/event-stream');
  });

  it('acceptă și răspunsul JSON (cache sau eroare înainte de scanare)', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({ error: 'Configurează un agent' }, { status: 400 })));
    const { ok, result } = await scanLabel({ imageBase64: 'x', mimeType: 'image/jpeg' });
    expect(ok).toBe(false);
    expect(result.error).toBe('Configurează un agent');
  });

  it('semnalează conexiunea întreruptă fără rezultat', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(eventStreamResponse(async (send) => send('progress', { stage: 'upload' }))));
    const { ok, result } = await scanLabel({ imageBase64: 'x', mimeType: 'image/jpeg' });
    expect(ok).toBe(false);
    // Cod, tradus de apelant (scan.interrupted), nu text fix în română
    expect(clientErrorKey(result)).toBe('interrupted');
  });

  it('un răspuns care nu e JSON devine scan.badResponse', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('<html>502</html>', { status: 502, headers: { 'Content-Type': 'text/html' } })));
    const { ok, result } = await scanLabel({ imageBase64: 'x', mimeType: 'image/jpeg' });
    expect(ok).toBe(false);
    expect(clientErrorKey(result)).toBe('badResponse');
    // Erorile venite de la server rămân ale serverului
    expect(clientErrorKey({ error: 'Configurează un agent' })).toBeNull();
  });
});

describe('analyzeWineLabelEnsemble onProgress', () => {
  it('raportează identificarea, fiecare agent, consensul și îmbogățirea', async () => {
    const identity = { name: 'Flamboyant', producer: 'Davino', vintage: 2017, country: 'România', region: 'Dealu Mare', type: 'RED' };
    vi.stubGlobal('fetch', vi.fn().mockImplementation(async () => Response.json({ candidates: [{ content: { parts: [{ text: JSON.stringify(identity) }] } }] })));
    const events = [];
    const agents = [
      { id: 'a', provider: 'gemini', apiKey: 'k1', model: 'm1', maxRetries: 0 },
      { id: 'b', provider: 'gemini', apiKey: 'k2', model: 'm2', maxRetries: 0 },
    ];
    await analyzeWineLabelEnsemble('x'.repeat(200), 'image/jpeg', agents, { providers: [], onProgress: (e) => events.push(e) });
    expect(events.map((e) => e.stage)).toEqual(['identify', 'agent', 'agent', 'consensus', 'enrich']);
    expect(events[1]).toMatchObject({ provider: 'gemini', ok: true, name: 'Flamboyant' });
    expect(events[3]).toMatchObject({ agents: 2, name: 'Flamboyant' });
  });
});
