import { NextResponse } from 'next/server';
import { headers } from 'next/headers';
import { getTranslations } from 'next-intl/server';
import { randomBytes } from 'node:crypto';
import sharp from 'sharp';
import { auth } from '@/utils/auth';
import { BUCKET, ensureBucket, getMinioClient, getPublicUrl } from '@/utils/minio';
import { UPLOAD_FOLDERS } from '@/utils/storage';
import { LIMITS, rateLimit } from '@/utils/rateLimit';
import { AppError, rateLimited, unauthenticated, validationError, withApiHandler } from '@/utils/errors';

const MAX_SIZE = 10 * 1024 * 1024; // 10MB la intrare; după procesare rămân câteva sute de KB
const MAX_DIMENSION = 2000;

export const POST = withApiHandler('upload', async (request) => {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user) throw unauthenticated();
  // Mesajele ajung în toast-ul formularului, deci în limba utilizatorului
  const t = await getTranslations('errors');
  const tv = await getTranslations('validation');

  const limited = rateLimit(`upload:${session.user.id}`, LIMITS.upload);
  if (!limited.ok) throw rateLimited(t('tooManyRequests', { minutes: Math.ceil(limited.retryAfter / 60) }), limited.retryAfter);

  // Câmpul „file” e verificat mai jos (arrayBuffer), ca să respingem orice altceva decât un fișier
  let file: File | null = null;
  let folder = '';
  try {
    const formData = await request.formData();
    file = formData.get('file') as File | null;
    folder = formData.get('folder')?.toString() || 'wines/labels';
  } catch {
    throw validationError(undefined, tv('invalidData'));
  }

  if (!file || typeof file.arrayBuffer !== 'function') throw validationError(undefined, t('noFile'));
  if (!UPLOAD_FOLDERS.includes(folder)) throw validationError(undefined, t('invalidUploadFolder'));
  if (file.size > MAX_SIZE) throw validationError(undefined, t('uploadTooLarge', { mb: MAX_SIZE / 1024 / 1024 }));

  // sharp verifică tipul real (nu doar extensia/MIME-ul declarat), elimină EXIF/GPS și normalizează la WebP
  let output;
  try {
    const input = Buffer.from(await file.arrayBuffer());
    output = await sharp(input, { limitInputPixels: 50_000_000 })
      .rotate()
      .resize({ width: MAX_DIMENSION, height: MAX_DIMENSION, fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 82 })
      .toBuffer();
  } catch {
    throw validationError(undefined, t('notAnImage'));
  }

  const objectName = `${folder}/${session.user.id}_${Date.now()}_${randomBytes(6).toString('hex')}.webp`;

  try {
    await ensureBucket();
    await getMinioClient().putObject(BUCKET, objectName, output, output.length, { 'Content-Type': 'image/webp' });
  } catch (error) {
    throw new AppError('STORAGE_FAILED', { message: 'minio putObject failed', userMessage: 'Eroare la salvarea imaginii', cause: error });
  }

  return NextResponse.json({
    success: true,
    url: getPublicUrl(objectName),
    objectName,
    size: output.length,
    type: 'image/webp',
  });
});
