"use client";

import { useState, useRef } from "react";
import toast from "react-hot-toast";
import { scanLabel } from "@/utils/scanClient";

export default function ScanLabelButton({ onScan }) {
  const [scanning, setScanning] = useState(false);
  const [stage, setStage] = useState("Analizez...");
  const [preview, setPreview] = useState(null);
  const inputRef = useRef(null);

  const handleFile = async (file) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Selectează o imagine");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      toast.error("Imaginea e prea mare (max 10MB)");
      return;
    }

    // Preview
    const reader = new FileReader();
    reader.onload = (e) => setPreview(e.target.result);
    reader.readAsDataURL(file);

    setScanning(true);
    const toastId = toast.loading("🔍 Analizez eticheta...");

    try {
      // Convertește la base64
      const base64 = await new Promise((res, rej) => {
        const r = new FileReader();
        r.onload = () => res(r.result.split(",")[1]);
        r.onerror = rej;
        r.readAsDataURL(file);
      });

      const { ok, result } = await scanLabel({ imageBase64: base64, mimeType: file.type }, (label) => {
        setStage(label);
        toast.loading(label, { id: toastId });
      });

      if (!ok) {
        const providerDetails = (result.providerErrors || [])
          .map(
            (item) =>
              `${item.provider}${item.model ? ` (${item.model})` : ""}: ${item.error || item.resultStatus || item.providerStatus || "failed"}`,
          )
          .join(" | ");
        const message = result.error?.includes("IDENTIFICATION_FAILED")
          ? "Nu am putut identifica suficient vinul din această fotografie. Încearcă o fotografie mai clară sau completează manual."
          : providerDetails || result.error || "Eroare la analiză";
        throw new Error(message);
      }

      toast.dismiss(toastId);
      toast.success("✨ Etichetă analizată! Verifică și corectează câmpurile.");
      onScan(result.data);
      setPreview(null);
    } catch (err) {
      toast.dismiss(toastId);
      toast.error(err.message || "Eroare la analizarea etichetei");
      setPreview(null);
    } finally {
      setScanning(false);
      setStage("Analizez...");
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
          aria-label="Poză cu eticheta"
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
              Analizez...
            </>
          ) : (
            <>📸 Scanează eticheta cu AI</>
          )}
        </button>

        <p className="scan-hint">
          Fotografiază eticheta și AI-ul completează câmpurile automat
        </p>

        {preview && (
          <div className="scan-preview">
            <img src={preview} alt="Previzualizare etichetă" />
            {scanning && (
              <div className="scan-overlay">
                <div className="scan-spinner" />
                <span className="scan-overlay-text" role="status">{stage}</span>
              </div>
            )}
          </div>
        )}
      </div>
    </>
  );
}
