import { afterEach, describe, expect, it, vi } from 'vitest';
import { generateWithAgents } from '@/utils/aiProviders';

// Modul JSON nativ: Gemini (responseMimeType), OpenAI-compatibile (response_format), Claude doar prin prompt.
// Fiecare test folosește alt model: refuzurile (400) sunt ținute minte per provider:model, pentru tot procesul.
const ANSWER = { dish: 'miel la cuptor' };
const normalize = (raw) => raw;
const geminiReply = () => Response.json({ candidates: [{ content: { parts: [{ text: JSON.stringify(ANSWER) }] } }] });
const openaiReply = () => Response.json({ choices: [{ message: { content: JSON.stringify(ANSWER) } }] });
const bodyOf = (call) => JSON.parse(call[1].body);
const posts = (fetchMock) => fetchMock.mock.calls.filter((call) => call[1]?.method === 'POST');

afterEach(() => vi.unstubAllGlobals());

describe('modul JSON nativ', () => {
  it('Gemini cere application/json', async () => {
    const fetchMock = vi.fn(async () => geminiReply());
    vi.stubGlobal('fetch', fetchMock);
    const { result } = await generateWithAgents([{ provider: 'gemini', apiKey: 'k', model: 'gemini-json-1' }], 'Return ONLY JSON', normalize);
    expect(result).toEqual(ANSWER);
    expect(bodyOf(fetchMock.mock.calls[0]).generationConfig).toMatchObject({ responseMimeType: 'application/json', temperature: 0.1 });
  });

  it('OpenAI cere response_format json_object (după verificarea modelului)', async () => {
    const fetchMock = vi.fn(async (_url, init) => (init?.method === 'GET' ? Response.json({ data: [{ id: 'gpt-json-1' }] }) : openaiReply()));
    vi.stubGlobal('fetch', fetchMock);
    await generateWithAgents([{ provider: 'openai', apiKey: 'k', model: 'gpt-json-1' }], 'Return ONLY JSON', normalize);
    expect(bodyOf(posts(fetchMock)[0]).response_format).toEqual({ type: 'json_object' });
  });

  it('Claude rămâne doar pe prompt', async () => {
    const fetchMock = vi.fn(async () => Response.json({ content: [{ text: JSON.stringify(ANSWER) }] }));
    vi.stubGlobal('fetch', fetchMock);
    await generateWithAgents([{ provider: 'claude', apiKey: 'k', model: 'claude-json-1' }], 'Return ONLY JSON', normalize);
    const body = bodyOf(fetchMock.mock.calls[0]);
    expect(body).not.toHaveProperty('response_format');
    expect(body).not.toHaveProperty('generationConfig');
  });

  it('agentul cu structuredOutput: false nu primește parametrul', async () => {
    const fetchMock = vi.fn(async () => geminiReply());
    vi.stubGlobal('fetch', fetchMock);
    await generateWithAgents([{ provider: 'gemini', apiKey: 'k', model: 'gemini-json-2', capabilities: { structuredOutput: false } }], 'Return ONLY JSON', normalize);
    expect(bodyOf(fetchMock.mock.calls[0]).generationConfig).not.toHaveProperty('responseMimeType');
  });

  it('un 400 la modul JSON se reîncearcă fără el, iar modelul e ținut minte', async () => {
    const fetchMock = vi.fn(async (_url, init) => (JSON.parse(init.body).generationConfig.responseMimeType
      ? Response.json({ error: { message: 'responseMimeType not supported' } }, { status: 400 })
      : geminiReply()));
    vi.stubGlobal('fetch', fetchMock);
    const agent = { provider: 'gemini', apiKey: 'k', model: 'gemini-json-3', maxRetries: 0 };
    const { result } = await generateWithAgents([agent], 'Return ONLY JSON', normalize);
    expect(result).toEqual(ANSWER);
    expect(fetchMock).toHaveBeenCalledTimes(2);

    // A doua cerere merge direct fără modul JSON
    await generateWithAgents([agent], 'Return ONLY JSON', normalize);
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(bodyOf(fetchMock.mock.calls[2]).generationConfig).not.toHaveProperty('responseMimeType');
  });

  it('un 400 care nu ține de modul JSON rămâne eroare, iar modelul nu e marcat', async () => {
    // Un răspuns nou la fiecare apel (corpul unui Response se citește o singură dată)
    const fetchMock = vi.fn(async () => Response.json({ error: { message: 'image too large' } }, { status: 400 }));
    vi.stubGlobal('fetch', fetchMock);
    const agent = { provider: 'gemini', apiKey: 'k', model: 'gemini-json-4', maxRetries: 0 };
    await expect(generateWithAgents([agent], 'Return ONLY JSON', normalize)).rejects.toThrow('image too large');

    fetchMock.mockImplementation(async () => geminiReply());
    await generateWithAgents([agent], 'Return ONLY JSON', normalize);
    expect(bodyOf(fetchMock.mock.calls.at(-1)).generationConfig).toHaveProperty('responseMimeType', 'application/json');
  });
});
