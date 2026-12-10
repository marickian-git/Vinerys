'use client';

import toast from 'react-hot-toast';
import { useTranslations } from 'next-intl';
import Button from '@/components/ui/Button';

// Distribuie rezumatul: meniul nativ de share pe telefon, altfel copiere în clipboard
export default function WrappedShare({ text }: { text: string }) {
  const t = useTranslations('wrapped');
  const share = async () => {
    try {
      if (navigator.share) await navigator.share({ title: 'Vinerys Wrapped', text });
      else {
        await navigator.clipboard.writeText(text);
        toast.success(t('copied'));
      }
    } catch (error: any) {
      if (error?.name !== 'AbortError') toast.error(t('shareError'));
    }
  };
  return (
    <Button size="lg" onClick={share} className="mt-2">{t('shareButton')}</Button>
  );
}
