"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Sparkles } from "lucide-react";
import toast from "react-hot-toast";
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

const TYPE_OPTIONS = TYPES.map((type) => ({ value: type.id, label: type.label }));
const COLOR_OPTIONS = [
  { value: "", label: "Nespecificată (din tip și an)" },
  { value: "RED", label: "Roșu" },
  { value: "WHITE", label: "Alb" },
  { value: "ROSE", label: "Rosé" },
  { value: "ORANGE", label: "Orange" },
];
const STATUS_OPTIONS = [
  { value: "IN_CELLAR", label: "În pivniță" },
  { value: "CONSUMED", label: "Consumat" },
  { value: "SOLD", label: "Vândut" },
  { value: "GIFTED", label: "Dăruit" },
];
const BOTTLE_SIZES = ["0.187L", "0.375L", "0.5L", "0.75L", "1L", "1.5L", "3L", "6L"].map((size) => ({ value: size, label: size }));
const CURRENCY_OPTIONS = CURRENCIES.map((code) => ({ value: code, label: code }));

// Câmpurile text precompletate din scanare (formularul complet, deschis din „Editează” după scanare)
const SCAN_FIELDS = [
  "name", "producer", "country", "region", "subregion", "vintage", "type", "color", "alcoholPercentage", "grapeVarieties",
  "agingPotential", "servingTemperature", "tastingNotes", "foodPairing", "estimatedValue", "drinkFrom", "drinkUntil",
];

const defaultForm = {
  name: "", producer: "", country: "", region: "", subregion: "", type: "RED", color: "", vintage: "", alcoholPercentage: "",
  quantity: "1", cellarLocation: "", purchaseDate: "", purchasePrice: "", estimatedValue: "", currency: "", rating: "",
  tastingNotes: "", servingTemperature: "", agingPotential: "", bottleSize: "0.75L", status: "IN_CELLAR", isFavorite: false,
  grapeVarieties: "", foodPairing: "", aromaProfile: [], drinkFrom: "", drinkUntil: "", labelImageUrl: "", bottleImageUrl: "",
};

const text = (value) => (value === null || value === undefined ? "" : value.toString());

function fromWine(wine) {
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

function Section({ title, description, children }) {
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
export default function WineForm({ wine = null }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const isEdit = Boolean(wine);
  const fromScan = searchParams.get("fromScan");

  // Locațiile deja folosite (autocomplete, DATA-010) și moneda implicită = moneda preferată din Setări (DATA-007)
  const [locations, setLocations] = useState([]);
  const [defaultCurrency, setDefaultCurrency] = useState("EUR");
  useEffect(() => {
    getCellarLocations().then(setLocations).catch(() => {});
    getUserCurrency().then(setDefaultCurrency).catch(() => {});
  }, []);

  const [form, setForm] = useState(() => {
    if (wine) return fromWine(wine);
    if (!fromScan) return defaultForm;
    const scanned = Object.fromEntries(SCAN_FIELDS.map((key) => [key, searchParams.get(key) || ""]).filter(([, value]) => value));
    return { ...defaultForm, ...scanned, type: scanned.type || "RED" };
  });
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState({});
  const [aiReport, setAiReport] = useState(null);
  const set = (key, value) => setForm((f) => ({ ...f, [key]: value }));
  const field = (key) => ({ value: form[key], onChange: (e) => set(key, e.target.value), error: errors[key]?.[0] });
  const currentYear = new Date().getFullYear();

  // Scanarea din formular completează doar câmpurile găsite; restul rămân cum le-ai scris
  const handleAIScan = (data) => {
    const joined = (value) => (Array.isArray(value) ? value.join(", ") : value);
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

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setErrors({});
    const fd = new FormData();
    Object.entries(form).forEach(([k, v]) => {
      if (k === "grapeVarieties" || k === "foodPairing") {
        fd.append(k, JSON.stringify(v ? v.split(",").map((s) => s.trim()).filter(Boolean) : []));
      } else if (k === "aromaProfile") {
        fd.append(k, JSON.stringify(v));
      } else if (typeof v === "boolean") {
        fd.append(k, v.toString());
      } else if (v !== "" && v !== null && v !== undefined) {
        fd.append(k, v);
      }
    });
    if (!form.currency) fd.append("currency", defaultCurrency);

    try {
      const result = isEdit ? await updateWine(wine.id, fd) : await createWine(fd);
      if (result?.error) {
        setErrors(result.error);
        toast.error("Verifică câmpurile cu erori");
        setLoading(false);
        return;
      }
      toast.success(isEdit ? "Vin actualizat!" : "Vin adăugat în colecție!");
      router.push(isEdit ? `/wines/${wine.id}` : "/wines");
    } catch {
      toast.error("A apărut o eroare");
      setLoading(false);
    }
  };

  const percent = (value) => (value == null ? "necunoscută" : `${Math.round(value * 100)}%`);

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4 pb-[calc(96px+env(safe-area-inset-bottom,0px))] font-body lg:pb-0">
      {(fromScan || aiReport) && (
        <Card className="flex items-start gap-3 text-sm" style={{ borderColor: "var(--accent)" }}>
          <Sparkles size={18} aria-hidden="true" className="mt-0.5 shrink-0 text-accent" />
          <div className="flex flex-col gap-1">
            <p><strong className="font-semibold">AI-ul a citit eticheta.</strong> Câmpurile sunt sugestii: verifică-le înainte de salvare.{form.drinkFrom && form.drinkUntil ? ` Fereastra de consum estimată: ${form.drinkFrom}–${form.drinkUntil}.` : ""}</p>
            {aiReport && <p className="text-xs text-muted">Încredere în identificare: {percent(aiReport.identity)} · în fereastra de consum: {percent(aiReport.drinkWindow)}</p>}
          </div>
        </Card>
      )}

      <Section title="Vinul">
        <div className="sm:col-span-2"><ScanLabelButton onScan={handleAIScan} /></div>
        <TextField label="Nume vin" placeholder="ex. Château Margaux" required className="sm:col-span-2" {...field("name")} />
        <TextField label="Producător" placeholder="ex. Domaine Leflaive" {...field("producer")} />
        <TextField label="An recoltă" type="number" placeholder="ex. 2018" min="1800" max={currentYear} {...field("vintage")} />
        <Select label="Tip vin" required options={TYPE_OPTIONS} value={form.type} onChange={(e) => set("type", e.target.value)} />
        <Select label="Culoare" options={COLOR_OPTIONS} value={form.color} onChange={(e) => set("color", e.target.value)} />
        <Select label="Status" options={STATUS_OPTIONS} value={form.status} onChange={(e) => set("status", e.target.value)} />
        <label className="flex min-h-12 cursor-pointer items-center gap-3 self-end rounded-control border border-[var(--field-border)] bg-inset px-4 text-[15px] focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-accent">
          <input type="checkbox" checked={form.isFavorite} onChange={(e) => set("isFavorite", e.target.checked)} className="size-5 accent-[var(--accent)]" />
          Favorit
        </label>
      </Section>

      <Section title="Origine">
        <TextField label="Țară" placeholder="ex. Franța, România" list="wf-countries" {...field("country")} />
        <datalist id="wf-countries">{CANONICAL_COUNTRIES.map((country) => <option key={country} value={country} />)}</datalist>
        <TextField label="Regiune" placeholder="ex. Bordeaux, Dealu Mare" {...field("region")} />
        <TextField label="Subregiune" placeholder="ex. Pauillac" {...field("subregion")} />
        <TextField label="Soiuri de struguri" placeholder="ex. Cabernet Sauvignon, Merlot" hint="Separate prin virgulă" {...field("grapeVarieties")} />
      </Section>

      <Section title="Fereastra de consum și servire" description="De când până când e bun de băut; din asta se calculează urgența și curba de maturitate.">
        <TextField label="Bea din (an)" type="number" placeholder={`${currentYear}`} min="1900" max="2100" {...field("drinkFrom")} />
        <TextField label="Bea până în (an)" type="number" placeholder={`${currentYear + 10}`} min="1900" max="2100" {...field("drinkUntil")} />
        <TextField label="Temperatură servire" placeholder="ex. 16-18°C" {...field("servingTemperature")} />
        <TextField label="Potențial de maturare" placeholder="ex. 5-10 ani" {...field("agingPotential")} />
        <TextField label="Alcool (%)" type="number" step="0.1" min="0" max="100" placeholder="ex. 13.5" {...field("alcoholPercentage")} />
      </Section>

      <Section title="Gust">
        <AromaField value={form.aromaProfile} onChange={(value) => set("aromaProfile", value)} />
        <TextField label="Asocieri gastronomice" placeholder="ex. Vită, Brânzeturi maturate" hint="Separate prin virgulă" className="sm:col-span-2" {...field("foodPairing")} />
        <div className="sm:col-span-2"><RatingField value={form.rating} onChange={(value) => set("rating", value)} /></div>
        <TextField label="Notițe de degustare" multiline placeholder="Descrie culoarea, structura, gustul, finisajul..." className="sm:col-span-2" {...field("tastingNotes")} />
      </Section>

      <Section title="Stoc și preț">
        <TextField label="Sticle" type="number" min="0" placeholder="1" {...field("quantity")} />
        <Select label="Mărime sticlă" options={BOTTLE_SIZES} value={form.bottleSize} onChange={(e) => set("bottleSize", e.target.value)} />
        <TextField label="Zonă în pivniță" placeholder="ex. Raft A, Rândul 3" list="wf-locations" {...field("cellarLocation")} />
        <datalist id="wf-locations">{locations.map((location) => <option key={location} value={location} />)}</datalist>
        <TextField label="Data achiziției" type="date" {...field("purchaseDate")} />
        <TextField label="Preț achiziție" type="number" step="0.01" min="0" placeholder="ex. 45.00" {...field("purchasePrice")} />
        <TextField label="Valoare estimată" type="number" step="0.01" min="0" placeholder="ex. 80.00" {...field("estimatedValue")} />
        <Select label="Monedă" options={CURRENCY_OPTIONS} value={form.currency || defaultCurrency} onChange={(e) => set("currency", e.target.value)} />
      </Section>

      <Section title="Imagini" description="Eticheta și sticla apar în Pivniță și pe pagina vinului.">
        <ImageUpload label="Imagine etichetă" value={form.labelImageUrl} onChange={(url) => set("labelImageUrl", url || "")} folder="wines/labels" />
        <ImageUpload label="Imagine sticlă" value={form.bottleImageUrl} onChange={(url) => set("bottleImageUrl", url || "")} folder="wines/bottles" />
      </Section>

      {/* Pe telefon bara stă fixată jos (meniul plutitor e ascuns pe formular); pe desktop, la finalul formularului */}
      <div className={cx(
        "fixed inset-x-4 bottom-[calc(16px+env(safe-area-inset-bottom,0px))] z-40 flex gap-2 rounded-pill border border-border bg-surface p-2 shadow-[var(--shadow-panel)] [backdrop-filter:var(--blur)]",
        "lg:static lg:justify-end lg:border-0 lg:bg-transparent lg:p-0 lg:shadow-none lg:[backdrop-filter:none]",
      )}>
        <Button type="button" variant="ghost" onClick={() => router.back()}>Anulează</Button>
        <Button type="submit" loading={loading} className="flex-1 lg:flex-none">
          {loading ? (isEdit ? "Se salvează..." : "Se adaugă...") : isEdit ? "Salvează" : "Adaugă în pivniță"}
        </Button>
      </div>
    </form>
  );
}
