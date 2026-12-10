"use client";

import { useId, useState } from "react";
import { useTranslations } from "next-intl";
import { useDropzone } from "react-dropzone";
import { ImagePlus, X } from "lucide-react";
import { cx, focusRing } from "@/components/ui/cx";
import toast from "react-hot-toast";
import { appPath } from "@/utils/appPath";
import { getDisplayImageUrl } from "@/utils/mediaUrl";
import WinePourLoader from "@/components/wines/WinePourLoader";

const ALLOWED = ["image/jpeg", "image/png", "image/webp", "image/gif"];
const MAX_MB = 10;

export default function ImageUpload({
  label,
  value,
  onChange,
  folder = "wines",
}: {
  label: string;
  value: string | null | undefined;
  onChange: (url: string | null) => void;
  folder?: string;
}) {
  const t = useTranslations("wineForm.upload");
  const [uploading, setUploading] = useState(false);
  const [preview, setPreview] = useState(getDisplayImageUrl(value) || null);
  const [progress, setProgress] = useState(0);
  const labelId = useId();

  const uploadFile = async (file: File) => {
    if (!ALLOWED.includes(file.type)) {
      toast.error(t("badType"));
      return;
    }
    if (file.size > MAX_MB * 1024 * 1024) {
      toast.error(t("tooLarge", { mb: MAX_MB }));
      return;
    }

    setUploading(true);
    setProgress(0);

    const localUrl = URL.createObjectURL(file);
    setPreview(localUrl);

    const interval = setInterval(() => {
      setProgress((p) => Math.min(p + 12, 85));
    }, 150);

    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("folder", folder);

      const res = await fetch(appPath("/api/upload"), {
        method: "POST",
        body: fd,
      });
      const data = await res.json();

      clearInterval(interval);

      if (!res.ok || !data.success) {
        toast.error(data.error || t("uploadError"));
        setPreview(value || null);
        return;
      }

      setProgress(100);
      setPreview(getDisplayImageUrl(data.url));
      onChange?.(data.url);
      toast.success(t("done"));
    } catch (err) {
      clearInterval(interval);
      toast.error(t("networkError"));
      setPreview(value || null);
    } finally {
      setUploading(false);
      setTimeout(() => setProgress(0), 800);
    }
  };

  // Funcție nouă la fiecare randare: folosește mereu value / onChange curente (useDropzone o acceptă)
  const onDrop = (acceptedFiles: File[]) => {
    if (acceptedFiles[0]) uploadFile(acceptedFiles[0]);
  };

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    multiple: false,
    accept: { "image/*": [".jpg", ".jpeg", ".png", ".webp", ".gif"] },
  });

  const handleRemove = (e: React.MouseEvent) => {
    e.stopPropagation();
    setPreview(null);
    onChange?.(null);
  };

  return (
    <div className="flex flex-col gap-1.5 font-body">
      <span id={labelId} className="text-[13px] font-semibold text-fg">{label}</span>
      <div
        {...getRootProps()}
        className={cx(
          'group relative flex min-h-40 cursor-pointer items-center justify-center overflow-hidden rounded-control border bg-inset transition',
          isDragActive ? 'border-solid border-accent bg-chip' : preview ? 'border-solid border-border' : 'border-dashed border-[var(--field-border)] hover:bg-chip',
          focusRing,
        )}
      >
        <input {...getInputProps({ 'aria-labelledby': labelId })} />

        {preview ? (
          <>
            <img src={preview} alt="" className="block h-44 w-full object-cover" />
            <div className="absolute inset-0 flex items-center justify-center bg-[color-mix(in_srgb,var(--bg)_65%,transparent)] text-center text-xs font-semibold opacity-0 transition group-hover:opacity-100">
              <span>{t("change")}<br /><span className="font-normal text-muted">{t("changeHint")}</span></span>
            </div>
            {!uploading && (
              <button
                type="button" onClick={handleRemove} aria-label={t("remove")}
                className={cx('absolute right-2 top-2 flex size-11 items-center justify-center rounded-pill bg-urgent text-white', focusRing)}
              >
                <X size={16} aria-hidden="true" />
              </button>
            )}
          </>
        ) : (
          <div className="pointer-events-none flex flex-col items-center gap-1.5 px-6 py-7 text-center">
            <ImagePlus size={28} aria-hidden="true" className="text-accent" />
            {isDragActive ? (
              <p className="font-display text-lg text-accent">{t("drop")}</p>
            ) : (
              <>
                <p className="text-sm text-muted">{t("empty")}</p>
                <p className="text-xs text-muted">{t("formats", { mb: MAX_MB })}</p>
              </>
            )}
          </div>
        )}

        {uploading && (
          <>
            <WinePourLoader label={t("loading")} />
            <div className="absolute inset-x-0 bottom-0 z-[5] h-1 bg-track">
              <div className="h-full bg-accent transition-[width]" style={{ width: `${progress}%` }} />
            </div>
          </>
        )}
      </div>
      <p className="text-xs text-muted">{t("private")}</p>
    </div>
  );
}
