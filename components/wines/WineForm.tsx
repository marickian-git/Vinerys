"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Sparkles } from "lucide-react";
import toast from "react-hot-toast";
import { useTranslations } from "next-intl";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import Select from "@/components/ui/Select";
import TextField from "@/components/ui/TextField";
import { cx } from "@/components/ui/cx";
import ImageUpload from "@/components/wines/ImageUpload";
import ScanLabelButton from "@/components/wines/ScanLabelButton";
import AromaField from "@/components/wines/form/AromaField";
import RatingField from "@/components/wines/form/RatingField";
import { createWine, getCellarLocations, getUserCurrency, updateWine } from "@/utils/actions";
import { TYPES } from "@/utils/cellar";
import { CURRENCIES } from "@/utils/currency";
import { CANONICAL_COUNTRIES } from "@/utils/normalize";

const COLORS = ["", "RED", "WHITE", "ROSE", "ORANGE"];
const STATUSES = ["IN_CELLAR", "CONSUMED", "SOLD", "GIFTED"];
const BOTTLE_SIZES = ["0.187L", "0.375L", "0.5L", "0.75L", "1L", "1.5L", "3L", "6L"].map((size) => ({ value: size, label: size }));
const CURRENCY_OPTIONS = CURRENCIES.map((code) => ({ value: code, label: code }));

// Câmpurile text precompletate din scanare (formularul complet, deschis din „Editează” după scanare)
const SCAN_FIELDS = [
  "name", "producer", "country", "region", "subregion", "vintage", "type", "color", "alcoholPercentage", "grapeVarieties",
  "agingPotential", "servingTemperature", "tastingNotes", "foodPairing", "estimatedValue", "drinkFrom", "drinkUntil",
];

// Starea formularului: text din input-uri, plus isFavorite (bool) și aromaProfile (listă)
const defaultForm: Record<string, any> = {
  name: "", producer: "", country: "", region: "", subregion: "", type: "RED", color: "", vintage: "", alcoholPercentage: "",
  quantity: "1", cellarLocation: "", purchaseDate: "", purchasePrice: "", estimatedValue: "", currency: "", rating: "",
  tastingNotes: "", servingTemperature: "", agingPotential: "", bottleSize: "0.75L", status: "IN_CELLAR", isFavorite: false,
  grapeVarieties: "", foodPairing: "", aromaProfile: [], drinkFrom: "", drinkUntil: "", labelImageUrl: "", bottleImageUrl: "",
};

const text = (value: unknown) => (value === null || value === undefined ? "" : value.toString());

function fromWine(wine: Record<string, any>) {
  return {
    ...defaultForm,
    ...Object.fromEntries(Object.keys(defaultForm).map((key) => [key, typeof defaultForm[key] === "string" ? text(wine[key]) : wine[key] ?? defaultForm[key]])),
    type: wine.type || "RED",
    status: wine.status || "IN_CELLAR",
    bottleSize: wine.bottleSize || "0.75L",
    currency: wine.currency || "EUR",
    quantity: text(wine.quantity ?? 1),
    purchaseDate: wine.purchaseDate ? new Date(wine.purchaseDate).toISOString().split("T")[0] : "",
    grapeVarieties: wine.grapeVarieties?.join(", ") || "",
    foodPairing: wine.foodPairing?.join(", ") || "",
    aromaProfile: wine.aromaProfile || [],
  };
}

function Section({ title, description, children }: { title: string; description?: string; children?: React.ReactNode }) {
  return (
    <Card as="section" className="flex flex-col gap-4">
      <div className="flex flex-col gap-0.5">
        <h2 className="font-display text-[22px] leading-tight [font-weight:var(--display-weight)]">{title}</h2>
        {description && <p className="text-[13px] text-muted">{description}</p>}
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">{children}</div>
    </Card>
  );
}

// Formularul complet al unui vin (adăugare și editare), pe tokeni, pe o singură pagină (REFACTOR-001 #72)
// wine: vinul din Prisma la editare (câmpurile citite după numele din formular)
export default function WineForm({ wine = null }: { wine?: Record<string, any> | null }) {
  const router = useRouter();
  const t = useTranslations("wineForm");
  const tr = useTranslations();
  const searchParams = useSearchParams();
  const isEdit = Boolean(wine);
  const fromScan = searchParams.get("fromScan");

  // Locațiile deja folosite (autocomplete, DATA-010) și moneda implicită = moneda preferată din Setări (DATA-007)
  const [locations, setLocations] = useState<string[]>([]);
  const [defaultCurrency, setDefaultCurrency] = useState("EUR");
  useEffect(() => {
    getCellarLocations().then(setLocations).catch(() => {});
    getUserCurrency().then(setDefaultCurrency).catch(() => {});
  }, []);

  const [form, setForm] = useState<Record<string, any>>(() => {
    if (wine) return fromWine(wine);
    if (!fromScan) return defaultForm;
    const scanned = Object.fromEntries(SCAN_FIELDS.map((key) => [key, searchParams.get(key) || ""]).filter(([, value]) => value));
    return { ...defaultForm, ...scanned, type: scanned.type || "RED" };
  });
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<Record<string, string[]>>({});
  const [aiReport, setAiReport] = useState<Record<string, any> | null>(null);
  const set = (key: string, value: unknown) => setForm((f) => ({ ...f, [key]: value }));
  const field = (key: string) => ({ value: form[key], onChange: (e: React.ChangeEvent<HTMLInputElement & HTMLTextAreaElement & HTMLSelectElement>) => set(key, e.target.value), error: errors[key]?.[0] });
  const currentYear = new Date().getFullYear();

  // Scanarea din formular completează doar câmpurile găsite; restul rămân cum le-ai scris
  // data = rezultatul scanării (JSON din AI)
  const handleAIScan = (data: any) => {
    const joined = (value: unknown) => (Array.isArray(value) ? value.join(", ") : value);
    setForm((f) => ({
      ...f,
      ...Object.fromEntries(SCAN_FIELDS.filter((key) => data[key]).map((key) => [key, text(joined(data[key]))])),
      ...(data.bottleSize && { bottleSize: data.bottleSize }),
      ...(data.aromaProfile?.length > 0 && { aromaProfile: data.aromaProfile }),
    }));
    setAiReport({
      identity: data.confidence?.identity ?? data.identification?.confidence ?? null,
      drinkWindow: data.confidence?.drinkWindow ?? data.drinkWindowConfidence ?? null,
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrors({});
    const fd = new FormData();
    Object.entries(form).forEach(([k, v]) => {
      if (k === "grapeVarieties" || k === "foodPairing") {
        fd.append(k, JSON.stringify(v ? String(v).split(",").map((s) => s.trim()).filter(Boolean) : []));
      } else if (k === "aromaProfile") {
        fd.append(k, JSON.stringify(v));
      } else if (typeof v === "boolean") {
        fd.append(k, v.toString());
      } else if (v !== "" && v !== null && v !== undefined) {
        fd.append(k, String(v));
      }
    });
    if (!form.currency) fd.append("currency", defaultCurrency);

    try {
      const result = wine ? await updateWine(wine.id, fd) : await createWine(fd);
      if (result?.error) {
        setErrors(result.error);
        toast.error(t("checkFields"));
        setLoading(false);
        return;
      }
      toast.success(isEdit ? t("updated") : t("added"));
      router.push(wine ? `/wines/${wine.id}` : "/wines");
    } catch {
      toast.error(t("error"));
      setLoading(false);
    }
  };

  const percent = (value: number | null | undefined) => (value == null ? t("unknown") : `${Math.round(value * 100)}%`);

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4 pb-[calc(96px+env(safe-area-inset-bottom,0px))] font-body lg:pb-0">
      {(fromScan || aiReport) && (
        <Card className="flex items-start gap-3 text-sm" style={{ borderColor: "var(--accent)" }}>
          <Sparkles size={18} aria-hidden="true" className="mt-0.5 shrink-0 text-accent" />
          <div className="flex flex-col gap-1">
            <p>{t.rich("aiRead", { strong: (chunks) => <strong className="font-semibold">{chunks}</strong> })}{form.drinkFrom && form.drinkUntil ? t("aiWindow", { from: form.drinkFrom, until: form.drinkUntil }) : ""}</p>
            {aiReport && <p className="text-xs text-muted">{t("aiConfidence", { identity: percent(aiReport.identity), window: percent(aiReport.drinkWindow) })}</p>}
          </div>
        </Card>
      )}

      <Section title={t("sections.wine")}>
        <div className="sm:col-span-2"><ScanLabelButton onScan={handleAIScan} /></div>
        <TextField label={t("fields.name")} placeholder={t("fields.namePlaceholder")} required className="sm:col-span-2" {...field("name")} />
        <TextField label={t("fields.producer")} placeholder={t("fields.producerPlaceholder")} {...field("producer")} />
        <TextField label={t("fields.vintage")} type="number" placeholder={t("fields.vintagePlaceholder")} min="1800" max={currentYear} {...field("vintage")} />
        <Select label={t("fields.type")} required options={TYPES.map((type) => ({ value: type.id, label: tr(`wineType.${type.id}`) }))} value={form.type} onChange={(e) => set("type", e.target.value)} />
        <Select label={t("fields.color")} options={COLORS.map((value) => ({ value, label: t(`colors.${value || "none"}`) }))} value={form.color} onChange={(e) => set("color", e.target.value)} />
        <Select label={t("fields.status")} options={STATUSES.map((value) => ({ value, label: t(`statuses.${value}`) }))} value={form.status} onChange={(e) => set("status", e.target.value)} />
        <label className="flex min-h-12 cursor-pointer items-center gap-3 self-end rounded-control border border-[var(--field-border)] bg-inset px-4 text-[15px] focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-accent">
          <input type="checkbox" checked={form.isFavorite} onChange={(e) => set("isFavorite", e.target.checked)} className="size-5 accent-[var(--accent)]" />
          {t("fields.favorite")}
        </label>
      </Section>

      <Section title={t("sections.origin")}>
        <TextField label={t("fields.country")} placeholder={t("fields.countryPlaceholder")} list="wf-countries" {...field("country")} />
        <datalist id="wf-countries">{CANONICAL_COUNTRIES.map((country) => <option key={country} value={country} />)}</datalist>
        <TextField label={t("fields.region")} placeholder={t("fields.regionPlaceholder")} {...field("region")} />
        <TextField label={t("fields.subregion")} placeholder={t("fields.subregionPlaceholder")} {...field("subregion")} />
        <TextField label={t("fields.grapes")} placeholder={t("fields.grapesPlaceholder")} hint={t("fields.commaSeparated")} {...field("grapeVarieties")} />
      </Section>

      <Section title={t("sections.window")} description={t("sections.windowHint")}>
        <TextField label={t("fields.drinkFrom")} type="number" placeholder={`${currentYear}`} min="1900" max="2100" {...field("drinkFrom")} />
        <TextField label={t("fields.drinkUntil")} type="number" placeholder={`${currentYear + 10}`} min="1900" max="2100" {...field("drinkUntil")} />
        <TextField label={t("fields.serving")} placeholder={t("fields.servingPlaceholder")} {...field("servingTemperature")} />
        <TextField label={t("fields.aging")} placeholder={t("fields.agingPlaceholder")} {...field("agingPotential")} />
        <TextField label={t("fields.alcohol")} type="number" step="0.1" min="0" max="100" placeholder={t("fields.alcoholPlaceholder")} {...field("alcoholPercentage")} />
      </Section>

      <Section title={t("sections.taste")}>
        <AromaField value={form.aromaProfile} onChange={(value) => set("aromaProfile", value)} />
        <TextField label={t("fields.pairing")} placeholder={t("fields.pairingPlaceholder")} hint={t("fields.commaSeparated")} className="sm:col-span-2" {...field("foodPairing")} />
        <div className="sm:col-span-2"><RatingField value={form.rating} onChange={(value) => set("rating", value)} /></div>
        <TextField label={t("fields.notes")} multiline placeholder={t("fields.notesPlaceholder")} className="sm:col-span-2" {...field("tastingNotes")} />
      </Section>

      <Section title={t("sections.stock")}>
        <TextField label={t("fields.bottles")} type="number" min="0" placeholder="1" {...field("quantity")} />
        <Select label={t("fields.bottleSize")} options={BOTTLE_SIZES} value={form.bottleSize} onChange={(e) => set("bottleSize", e.target.value)} />
        <TextField label={t("fields.location")} placeholder={t("fields.locationPlaceholder")} list="wf-locations" {...field("cellarLocation")} />
        <datalist id="wf-locations">{locations.map((location) => <option key={location} value={location} />)}</datalist>
        <TextField label={t("fields.purchaseDate")} type="date" {...field("purchaseDate")} />
        <TextField label={t("fields.purchasePrice")} type="number" step="0.01" min="0" placeholder={t("fields.pricePlaceholder")} {...field("purchasePrice")} />
        <TextField label={t("fields.estimatedValue")} type="number" step="0.01" min="0" placeholder={t("fields.valuePlaceholder")} {...field("estimatedValue")} />
        <Select label={t("fields.currency")} options={CURRENCY_OPTIONS} value={form.currency || defaultCurrency} onChange={(e) => set("currency", e.target.value)} />
      </Section>

      <Section title={t("sections.images")} description={t("sections.imagesHint")}>
        <ImageUpload label={t("fields.labelImage")} value={form.labelImageUrl} onChange={(url) => set("labelImageUrl", url || "")} folder="wines/labels" />
        <ImageUpload label={t("fields.bottleImage")} value={form.bottleImageUrl} onChange={(url) => set("bottleImageUrl", url || "")} folder="wines/bottles" />
      </Section>

      {/* Pe telefon bara stă fixată jos (meniul plutitor e ascuns pe formular); pe desktop, la finalul formularului */}
      <div className={cx(
        "fixed inset-x-4 bottom-[calc(16px+env(safe-area-inset-bottom,0px))] z-40 flex gap-2 rounded-pill border border-border bg-surface p-2 shadow-[var(--shadow-panel)] [backdrop-filter:var(--blur)]",
        "lg:static lg:justify-end lg:border-0 lg:bg-transparent lg:p-0 lg:shadow-none lg:[backdrop-filter:none]",
      )}>
        <Button type="button" variant="ghost" onClick={() => router.back()}>{t("cancel")}</Button>
        <Button type="submit" loading={loading} className="flex-1 lg:flex-none">
          {loading ? (isEdit ? t("saving") : t("adding")) : isEdit ? t("save") : t("addToCellar")}
        </Button>
      </div>
    </form>
  );
}
