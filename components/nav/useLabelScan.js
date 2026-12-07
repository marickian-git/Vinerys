'use client';

import { useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { scanLabel } from '@/utils/scanClient';
import ScanConfirmSheet from './ScanConfirmSheet';

const MAX_IMAGE_BYTES = 10 * 1024 * 1024;

function readBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result.split(',')[1]);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

// Miniatura pozei pentru ecranul de confirmare (mică, ca să nu ținem în memorie poza întreagă ca text)
async function thumbnail(file, size = 320) {
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, size / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', 0.8);
  } catch {
    return null;
  }
}

// Poză de etichetă → /api/ai-scan (cu progres live) → ecranul de confirmare (DESIGN-007, #95);
// formularul complet se deschide doar din „Editează”
export function useLabelScan() {
  const [scanning, setScanning] = useState(false);
  const [result, setResult] = useState(null);
  const cameraRef = useRef(null);
  const galleryRef = useRef(null);

  const scan = async (file) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toast.error('Selectează o imagine');
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      toast.error('Imaginea e prea mare (max 10MB)');
      return;
    }

    setScanning(true);
    const toastId = toast.loading('Analizez eticheta...');
    try {
      const { ok, result } = await scanLabel({ imageBase64: await readBase64(file), mimeType: file.type }, (label) => {
        toast.loading(label, { id: toastId });
      });
      if (!ok) {
        throw new Error(
          result.error?.includes('IDENTIFICATION_FAILED')
            ? 'Nu am putut identifica suficient vinul din această fotografie. Încearcă o fotografie mai clară sau completează manual.'
            : result.error || 'Eroare la analiză',
        );
      }

      toast.dismiss(toastId);
      setResult({ id: Date.now(), body: result, file, preview: await thumbnail(file) });
    } catch (err) {
      toast.error(err.message || 'Eroare la analizarea etichetei', { id: toastId });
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
    openCamera: () => cameraRef.current?.click(),
    openGallery: () => galleryRef.current?.click(),
  };
}
