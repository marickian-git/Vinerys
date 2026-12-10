// Tipurile din Setări → AI, luate din acțiunile care le produc (doar tipuri: nimic din server nu ajunge în client)
import type { getAIAgents, getAIProviderCatalog } from '@/utils/actions';

/** Un agent AI salvat, cum îl primește interfața (fără cheie); după un test local, lastCheckedAt devine text ISO */
export type AIAgentView = Omit<Awaited<ReturnType<typeof getAIAgents>>[number], 'lastCheckedAt'> & { lastCheckedAt: Date | string | null };
/** Un furnizor din catalog (registry + adaptor) */
export type AIProviderView = Awaited<ReturnType<typeof getAIProviderCatalog>>[number];
