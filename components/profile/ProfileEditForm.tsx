'use client';

import { useState } from 'react';
import { updateProfile } from '@/utils/actions';
import ImageUpload from '@/components/wines/ImageUpload';
import toast from 'react-hot-toast';
import { useTranslations } from 'next-intl';
import Button from '@/components/ui/Button';
import TextField from '@/components/ui/TextField';

export default function ProfileEditForm({ profile }: { profile: { name?: string | null; image?: string | null; email?: string | null } }) {
  const t = useTranslations('profile.form');
  const [name, setName]   = useState(profile.name || '');
  const [image, setImage] = useState(profile.image || '');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    const fd = new FormData();
    fd.append('name', name);
    if (image) fd.append('image', image);

    try {
      const result = await updateProfile(fd);
      if (result?.error) {
        Object.values(result.error).flat().forEach((msg) => toast.error(String(msg)));
      } else {
        toast.success(t('saved'));
      }
    } catch {
      toast.error(t('error'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4 font-body">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <TextField label={t('name')} id="pef-name" value={name} onChange={(e) => setName(e.target.value)} placeholder={t('namePlaceholder')} required minLength={2} />
        <TextField label={t('email')} id="pef-email" value={profile.email} disabled hint={t('emailHint')} />
        <div className="sm:col-span-2">
          <ImageUpload label={t('photo')} value={image} onChange={(url: string | null) => setImage(url || '')} folder="avatars" />
        </div>
      </div>
      <Button type="submit" className="self-start" loading={loading}>{loading ? t('saving') : t('save')}</Button>
    </form>
  );
}
