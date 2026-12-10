'use client';

import { useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import toast from 'react-hot-toast';
import { clientErrorKey, scanLabel } from '@/utils/scanClient';
import ScanConfirmSheet from './ScanConfirmSheet';

const MAX_IMAGE_BYTES = 10 * 1024 * 1024;

function readBase64(file: Blob): Promise<string> {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve((reader.result as string).split(',')[1]);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

// Miniatura pozei pentru ecranul de confirmare (mică, ca să nu ținem în memorie poza întreagă ca text)
async function thumbnail(file: File, size = 320) {
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, size / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', 0.8);
  } catch {
    return null;
  }
}

// Poză de etichetă → /api/ai-scan (cu progres live) → ecranul de confirmare (DESIGN-007, #95);
// formularul complet se deschide doar din „Editează”
/** O scanare de confirmat: răspunsul analizei (JSON nevalidat), poza și miniatura ei */
export interface LabelScan {
  id: number;
  body: any;
  file: File;
  preview: string | null;
}

export function useLabelScan() {
  const t = useTranslations('scan');
  const [scanning, setScanning] = useState(false);
  const [result, setResult] = useState<LabelScan | null>(null);
  const cameraRef = useRef<HTMLInputElement>(null);
  const galleryRef = useRef<HTMLInputElement>(null);

  const scan = async (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toast.error(t('pickImage'));
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      toast.error(t('tooLarge'));
      return;
    }

    setScanning(true);
    const toastId = toast.loading(t('analyzing'));
    try {
      const { ok, result } = await scanLabel({ imageBase64: await readBase64(file), mimeType: file.type }, (label, _data, message) => {
        toast.loading(message ? t(`progress.${message.key}`, message.values as Record<string, string | number>) : label, { id: toastId });
      });
      if (!ok) {
        const clientKey = clientErrorKey(result);
        throw new Error(
          clientKey
            ? t(clientKey)
            : result.error?.includes('IDENTIFICATION_FAILED')
              ? t('notIdentified')
              : result.error || t('analysisError'),
        );
      }

      toast.dismiss(toastId);
      setResult({ id: Date.now(), body: result, file, preview: await thumbnail(file) });
    } catch (err: any) {
      toast.error(err.message || t('scanError'), { id: toastId });
    } finally {
      setScanning(false);
      if (cameraRef.current) cameraRef.current.value = '';
      if (galleryRef.current) galleryRef.current.value = '';
    }
  };

  const inputs = (
    <>
      <input ref={cameraRef} type="file" accept="image/*" capture="environment" hidden onChange={(e) => scan(e.target.files?.[0])} />
      <input ref={galleryRef} type="file" accept="image/*" hidden onChange={(e) => scan(e.target.files?.[0])} />
      <ScanConfirmSheet key={result?.id ?? 'none'} scan={result} onClose={() => setResult(null)} />
    </>
  );

  return {
    scanning,
    inputs,
    // O poză primită altfel (ex. trimisă din galerie prin Share Target)
    scanFile: scan,
    openCamera: () => cameraRef.current?.click(),
    openGallery: () => galleryRef.current?.click(),
  };
}
