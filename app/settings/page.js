import { headers } from 'next/headers';
import { auth } from '@/utils/auth';
import prisma from '@/utils/db';
import { getAIAgents, getAIProviderCatalog, getAIUsageSummary } from '@/utils/actions';
import SettingsClient from '@/components/SettingsClient';
import Page from '@/components/ui/Page';
import { shareUrlFor } from '@/utils/share';

export const metadata = { title: 'Setări — Vinerys' };

export default async function SettingsPage() {
  const session = await auth.api.getSession({ headers: await headers() });
  const user = session?.user ? await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { shareId: true, shareEnabled: true, aiProvider: true, theme: true, currency: true, cellarName: true },
  }) : null;

  const shareUrl = shareUrlFor(user?.shareId);
  const shareEnabled = Boolean(user?.shareEnabled);
  const aiProvider = user?.aiProvider || 'gemini';
  const aiAgents = await getAIAgents();
  const aiProviders = await getAIProviderCatalog();
  const aiUsage = await getAIUsageSummary().catch(() => null);

  return (
    <Page title="Setări" subtitle="Aspectul, agenții AI, moneda, partajarea și contul tău.">
      <SettingsClient email={session?.user?.email} emailVerified={Boolean(session?.user?.emailVerified)} shareUrl={shareUrl} shareEnabled={shareEnabled} aiProvider={aiProvider} aiAgents={aiAgents} aiProviders={aiProviders} aiUsage={aiUsage} currency={user?.currency ?? 'EUR'} theme={user?.theme} cellarName={user?.cellarName ?? ''} />
    </Page>
  );
}