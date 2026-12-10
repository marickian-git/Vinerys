"use client";

import { useState, useRef } from "react";
import toast from "react-hot-toast";
import { useTranslations } from "next-intl";
import { scanLabel } from "@/utils/scanClient";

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
        const message = result.error?.includes("IDENTIFICATION_FAILED")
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
    <>
      <style>{`
        .scan-wrap { margin-bottom: 1.5rem; }
        .scan-btn {
          display: inline-flex; align-items: center; gap: 0.5rem;
          padding: 0.65rem 1.25rem;
          background: color-mix(in srgb, var(--accent) 8%, transparent);
          border: 1px solid color-mix(in srgb, var(--accent) 25%, transparent);
          border-radius: 10px; color: var(--accent);
          font-family: var(--body-font); font-size: 0.78rem;
          font-weight: 500; letter-spacing: 0.1em; text-transform: uppercase;
          cursor: pointer; transition: all 0.2s; width: 100%;
          justify-content: center;
        }
        .scan-btn:hover:not(:disabled) {
          background: color-mix(in srgb, var(--accent) 14%, transparent);
          border-color: color-mix(in srgb, var(--accent) 40%, transparent);
          transform: translateY(-1px);
        }
        .scan-btn:disabled { opacity: 0.6; cursor: wait; }

        .scan-hint {
          font-size: 0.68rem; color: var(--muted);
          text-align: center; margin-top: 0.5rem; line-height: 1.5;
        }

        .scan-preview {
          margin-top: 0.75rem;
          border-radius: 10px; overflow: hidden;
          border: 1px solid color-mix(in srgb, var(--accent) 20%, transparent);
          position: relative; max-height: 180px;
          display: flex; align-items: center; justify-content: center;
          background: rgba(0,0,0,0.3);
        }
        .scan-preview img {
          max-height: 180px; max-width: 100%;
          object-fit: contain;
        }
        .scan-overlay {
          position: absolute; inset: 0;
          background: rgba(13,6,8,0.7);
          display: flex; flex-direction: column;
          align-items: center; justify-content: center;
          gap: 0.5rem;
        }
        .scan-spinner {
          width: 28px; height: 28px;
          border: 2px solid color-mix(in srgb, var(--accent) 20%, transparent);
          border-top-color: var(--accent);
          border-radius: 50%;
          animation: scanspin 0.8s linear infinite;
        }
        @keyframes scanspin { to { transform: rotate(360deg); } }
        .scan-overlay-text {
          font-size: 0.72rem; color: var(--accent);
          font-family: var(--body-font); letter-spacing: 0.1em;
        }
      `}</style>

      <div className="scan-wrap">
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          capture="environment"
          aria-label={t("photo")}
          style={{ display: "none" }}
          onChange={(e) => handleFile(e.target.files?.[0])}
        />

        <button
          type="button"
          className="scan-btn"
          onClick={() => inputRef.current?.click()}
          disabled={scanning}>
          {scanning ? (
            <>
              <span
                className="scan-spinner"
                style={{ width: 14, height: 14, borderWidth: 2 }}
              />{" "}
              {t("analyzing")}
            </>
          ) : (
            <>{t("button")}</>
          )}
        </button>

        <p className="scan-hint">
          {t("hint")}
        </p>

        {preview && (
          <div className="scan-preview">
            <img src={preview} alt={t("preview")} />
            {scanning && (
              <div className="scan-overlay">
                <div className="scan-spinner" />
                <span className="scan-overlay-text" role="status">{stage ?? t("analyzing")}</span>
              </div>
            )}
          </div>
        )}
      </div>
    </>
  );
}
