"use client";

import { useState, useRef } from "react";
import toast from "react-hot-toast";
import { useTranslations } from "next-intl";
import { clientErrorKey, scanLabel } from "@/utils/scanClient";
import { Camera } from "lucide-react";
import Button from "@/components/ui/Button";

// onScan primește datele vinului citite de pe etichetă (rezultatul analizei, JSON)
export default function ScanLabelButton({ onScan }: { onScan: (data: any) => void }) {
  const t = useTranslations("wineForm.scan");
  const ts = useTranslations("scan");
  const [scanning, setScanning] = useState(false);
  const [stage, setStage] = useState<string | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error(ts("pickImage"));
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      toast.error(ts("tooLarge"));
      return;
    }

    // Preview
    const reader = new FileReader();
    reader.onload = () => setPreview(reader.result as string | null);
    reader.readAsDataURL(file);

    setScanning(true);
    const toastId = toast.loading(t("starting"));

    try {
      // Convertește la base64
      const base64 = await new Promise<string>((res, rej) => {
        const r = new FileReader();
        r.onload = () => res(String(r.result).split(",")[1]);
        r.onerror = rej;
        r.readAsDataURL(file);
      });

      const { ok, result } = await scanLabel({ imageBase64: base64, mimeType: file.type }, (label, _data, message) => {
        const text = message ? ts(`progress.${message.key}`, message.values) : label;
        setStage(text);
        toast.loading(text, { id: toastId });
      });

      if (!ok) {
        const providerDetails = (result.providerErrors || [])
          .map(
            (item: { provider?: string; model?: string; error?: string; resultStatus?: string; providerStatus?: string }) =>
              `${item.provider}${item.model ? ` (${item.model})` : ""}: ${item.error || item.resultStatus || item.providerStatus || "failed"}`,
          )
          .join(" | ");
        const clientKey = clientErrorKey(result);
        const message = clientKey
          ? ts(clientKey)
          : result.error?.includes("IDENTIFICATION_FAILED")
          ? ts("notIdentified")
          : providerDetails || result.error || ts("analysisError");
        throw new Error(message);
      }

      toast.dismiss(toastId);
      toast.success(t("done"));
      onScan(result.data);
      setPreview(null);
    } catch (err: any) {
      toast.dismiss(toastId);
      toast.error(err.message || ts("scanError"));
      setPreview(null);
    } finally {
      setScanning(false);
      setStage(null);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  return (
    <div className="flex flex-col gap-2">
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        capture="environment"
        aria-label={t("photo")}
        hidden
        onChange={(e) => handleFile(e.target.files?.[0])}
      />
      <Button
        type="button" variant="secondary" className="w-full" loading={scanning}
        icon={<Camera size={18} aria-hidden="true" />} onClick={() => inputRef.current?.click()} disabled={scanning}
      >
        {scanning ? t("analyzing") : t("button")}
      </Button>
      <p className="text-center text-xs text-muted">{t("hint")}</p>

      {preview && (
        <div className="relative flex max-h-44 items-center justify-center overflow-hidden rounded-control border border-border bg-inset">
          <img src={preview} alt={t("preview")} className="max-h-44 max-w-full object-contain" />
          {scanning && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-[color-mix(in_srgb,var(--bg)_75%,transparent)]">
              <span aria-hidden="true" className="size-7 animate-spin rounded-full border-2 border-accent border-t-transparent" />
              <span className="text-xs font-semibold text-accent" role="status">{stage ?? t("analyzing")}</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
