import { getTranslations } from 'next-intl/server';
import Page from '@/components/ui/Page';
import CellarMap from '@/components/cellar/CellarMap';
import { getCellarMap } from '@/utils/actions';

export async function generateMetadata() {
  const t = await getTranslations('map');
  return { title: t('metaTitle') };
}

// 4.1: harta pivniței; ?wine=<id> evidențiază locașurile unui vin (link din pagina vinului)
export default async function CellarMapPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const [{ racks, wines }, t, sp] = await Promise.all([getCellarMap(), getTranslations('map'), searchParams]);
  return (
    <Page title={t('title')} subtitle={t('subtitle')} width="wide">
      <CellarMap racks={racks} wines={wines} highlightWineId={sp.wine ?? null} />
    </Page>
  );
}
