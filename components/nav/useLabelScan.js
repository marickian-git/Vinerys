'use client';

import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import { appPath } from '@/utils/appPath';

const MAX_IMAGE_BYTES = 10 * 1024 * 1024;

function readBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result.split(',')[1]);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

// Poză de etichetă → /api/ai-scan → formularul de adăugare precompletat
export function useLabelScan() {
  const router = useRouter();
  const [scanning, setScanning] = useState(false);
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
      const response = await fetch(appPath('/api/ai-scan'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imageBase64: await readBase64(file), mimeType: file.type, createWine: false }),
      });
      const result = await response.json();
      if (!response.ok || result.error) {
        throw new Error(
          result.error?.includes('IDENTIFICATION_FAILED')
            ? 'Nu am putut identifica suficient vinul din această fotografie. Încearcă o fotografie mai clară sau completează manual.'
            : result.error || 'Eroare la analiză',
        );
      }

      toast.success('Etichetă analizată! Verifică câmpurile.', { id: toastId });
      const params = new URLSearchParams();
      Object.entries(result.data).forEach(([key, value]) => {
        if (value) params.set(key, value);
      });
      router.push(`/wines/add?${params.toString()}&fromScan=1`);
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
    </>
  );

  return {
    scanning,
    inputs,
    openCamera: () => cameraRef.current?.click(),
    openGallery: () => galleryRef.current?.click(),
  };
}
