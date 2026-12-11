import { describe, expect, it } from 'vitest';
import { createTranslator } from 'next-intl';
import en from '@/messages/en.json';
import ro from '@/messages/ro.json';
import { progressMessage } from '@/utils/scanClient';
import { scanDetails, scanSummary } from '@/utils/scanResult';

const roT = createTranslator({ locale: 'ro', messages: ro, namespace: 'scan' });
const enT = createTranslator({ locale: 'en', messages: en, namespace: 'scan' });
const typeRo = createTranslator({ locale: 'ro', messages: ro, namespace: 'wineType' });

// I18N: în română, textele traduse ale scanării sunt identice cu cele de până acum
describe('scanarea în ambele limbi', () => {
  it('etapele progresului', () => {
    const events = [
      [{ stage: 'upload' }],
      [{ stage: 'identify', providers: ['gemini'] }],
      [{ stage: 'identify', providers: ['gemini', 'groq'] }],
      [{ stage: 'agent', provider: 'gemini', ok: false }],
      [{ stage: 'agent', provider: 'gemini', ok: true, name: 'Flamboyant' }, { done: 1 }],
      [{ stage: 'agent', provider: 'gemini', ok: true }, { done: 1 }],
      [{ stage: 'agent', provider: 'groq', ok: true, name: 'Flamboyant' }, { done: 2 }],
      [{ stage: 'agent', provider: 'groq', ok: true }, { done: 2 }],
      [{ stage: 'consensus', agents: 2, confidence: 0.8 }],
      [{ stage: 'consensus', agents: 1, confidence: 0.8 }],
      [{ stage: 'enrich' }],
    ];
    const romanian = [
      'Încarc poza…', 'Gemini citește eticheta…', 'Citesc eticheta cu 2 agenți AI…', 'Gemini nu a reușit, aștept ceilalți agenți…',
      'Gemini a identificat Flamboyant…', 'Gemini a identificat vinul…', 'Groq confirmă: Flamboyant…', 'Groq confirmă…',
      'Consens între 2 agenți (80%)…', 'Verific identificarea…', 'Caut fereastra de consum și asocierile…',
    ];
    events.forEach(([event, state], index) => {
      const message = progressMessage(event, state);
      expect(roT(`progress.${message.key}`, message.values)).toBe(romanian[index]);
      expect(enT(`progress.${message.key}`, message.values)).not.toBe('');
    });
    expect(progressMessage({ stage: 'other' })).toBeNull();
  });

  it('plăcile, acordul și detaliile', () => {
    const data = { name: 'X', producer: 'Y', type: 'WHITE', vintage: 2022, drinkUntil: 2029, servingTemperature: '8°C', aromaProfile: ['mere'], foodPairing: ['pește'] };
    for (const body of [
      { data, providers: ['a', 'b'], providerErrors: [] },
      { data, providers: ['a'], providerErrors: [{}] },
      { data, providers: ['a'], providerErrors: [] },
      { data, cached: true },
    ]) {
      const summary = scanSummary(body);
      expect(roT(`agreement.${summary.agreementMessage.key}`, summary.agreementMessage.values)).toBe(summary.agreement);
      for (const fact of summary.facts) {
        expect(roT(`fact.${fact.id}`)).toBe(fact.label);
        if (fact.valueMessage) expect(roT(fact.valueMessage.key, fact.valueMessage.values)).toBe(fact.value);
      }
    }
    for (const detail of scanDetails({ ...data, drinkFrom: 2024 })) {
      expect(roT(`detail.${detail.id}`)).toBe(detail.label);
      if (detail.valueMessage?.key === 'type') expect(typeRo(detail.valueMessage.values.type)).toBe(detail.value);
      else if (detail.valueMessage) expect(roT(detail.valueMessage.key, detail.valueMessage.values)).toBe(detail.value);
    }
  });

  it('pluralele din panou', () => {
    expect(roT('add', { count: 1 })).toBe('Adaugă 1 sticlă');
    expect(roT('addTo', { count: 3 })).toBe('Adaugă 3 sticle la el');
    expect(enT('add', { count: 2 })).toBe('Add 2 bottles');
    expect(roT('existing', { zone: 'Lada', count: 2 })).toBe('Îl ai deja în pivniță, în Lada (2 sticle). Adaug sticlele la el.');
    expect(roT('existing', { zone: 'none', count: 1 })).toBe('Îl ai deja în pivniță (1 sticlă). Adaug sticlele la el.');
  });
});
