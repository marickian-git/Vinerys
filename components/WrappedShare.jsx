'use client';

import toast from 'react-hot-toast';
import Button from '@/components/ui/Button';

// Distribuie rezumatul: meniul nativ de share pe telefon, altfel copiere în clipboard
export default function WrappedShare({ text }) {
  const share = async () => {
    try {
      if (navigator.share) await navigator.share({ title: 'Vinerys Wrapped', text });
      else {
        await navigator.clipboard.writeText(text);
        toast.success('Rezumatul a fost copiat');
      }
    } catch (error) {
      if (error?.name !== 'AbortError') toast.error('Nu am putut distribui');
    }
  };
  return (
    <Button size="lg" onClick={share} className="mt-2">Distribuie anul tău</Button>
  );
}
