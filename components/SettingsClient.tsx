"use client";

import { useState } from "react";
import Link from "next/link";
import { Download, LogOut, Trash2 } from "lucide-react";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import TextField from "@/components/ui/TextField";
import { cx, focusRing } from "@/components/ui/cx";
import { useRouter } from "next/navigation";
import { signOut } from "@/utils/auth-client";
import { updatePassword, deleteAccount } from "@/utils/actions";
import type { getAIAgents, getAIProviderCatalog, getAIUsageSummary, getSharedCellarSettings } from "@/utils/actions";
import toast from "react-hot-toast";
import ShareLinkSection from "@/components/ShareLinkSection";
import AISettingsSection from "@/components/AISettingsSection";
import AIUsageSummary from "@/components/AIUsageSummary";
import CurrencySetting from "@/components/CurrencySetting";
import PushSetting from "@/components/PushSetting";
import { appPath } from "@/utils/appPath";
import { clearOfflineData } from "@/utils/offline";
import EmailVerificationBanner from "@/components/EmailVerificationBanner";
import ThemePicker from "@/components/settings/ThemePicker";
import CellarNameEditor from "@/components/CellarNameEditor";
import LanguagePicker from "@/components/settings/LanguagePicker";
import SharedCellarSection from "@/components/settings/SharedCellarSection";
import InstallApp from "@/components/settings/InstallApp";
import { useTranslations } from "next-intl";

export default function SettingsClient({
  shareUrl,
  shareEnabled,
  email,
  emailVerified,
  aiProvider,
  aiAgents,
  aiProviders,
  theme,
  aiUsage,
  currency,
  cellarName,
  sharedCellar,
}: {
  shareUrl: string | null;
  shareEnabled: boolean;
  email?: string;
  emailVerified: boolean;
  aiProvider: string;
  aiAgents: Awaited<ReturnType<typeof getAIAgents>>;
  aiProviders: Awaited<ReturnType<typeof getAIProviderCatalog>>;
  theme?: string | null;
  aiUsage: Awaited<ReturnType<typeof getAIUsageSummary>> | null;
  currency: string;
  cellarName: string;
  sharedCellar: Awaited<ReturnType<typeof getSharedCellarSettings>>;
}) {
  const router = useRouter();
  const t = useTranslations("settings");
  const tc = useTranslations("sharedCellar");
  const ti = useTranslations("install");
  const [passwordForm, setPasswordForm] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });
  const [loadingPw, setLoadingPw] = useState(false);
  const [loadingOut, setLoadingOut] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState("");
  const [showDelete, setShowDelete] = useState(false);
  const [pwStrength, setPwStrength] = useState(0);

  const setField = (k: keyof typeof passwordForm, v: string) => {
    setPasswordForm((f) => ({ ...f, [k]: v }));
    if (k === "newPassword") {
      let s = 0;
      if (v.length >= 8) s++;
      if (/[A-Z]/.test(v)) s++;
      if (/[0-9]/.test(v)) s++;
      if (/[^A-Za-z0-9]/.test(v)) s++;
      setPwStrength(s);
    }
  };

  const handlePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      toast.error(t("password.mismatch"));
      return;
    }
    if (passwordForm.newPassword.length < 8) {
      toast.error(t("password.tooShort"));
      return;
    }
    setLoadingPw(true);
    try {
      const fd = new FormData();
      Object.entries(passwordForm).forEach(([k, v]) => fd.append(k, v));
      const result = await updatePassword(fd);
      if (result?.error) {
        toast.error(result.error);
      } else {
        toast.success(t("password.changed"));
        setPasswordForm({
          currentPassword: "",
          newPassword: "",
          confirmPassword: "",
        });
        setPwStrength(0);
      }
    } catch {
      toast.error(t("password.error"));
    } finally {
      setLoadingPw(false);
    }
  };

  const handleLogout = async () => {
    setLoadingOut(true);
    // Paginile păstrate pentru offline și coada sunt private: nu rămân pe dispozitiv după deconectare (D16)
    navigator.serviceWorker?.controller?.postMessage({ type: "clear-private" });
    await clearOfflineData();
    await signOut();
    router.push("/sign-in");
  };

  const handleDeleteAccount = async () => {
    try {
      await deleteAccount();
    } catch {
      toast.error(t("deleteError"));
    }
  };

  const deletePhrase = t("deletePhrase");
  const mismatch = passwordForm.confirmPassword && passwordForm.newPassword !== passwordForm.confirmPassword;

  return (
    <div className="flex flex-col gap-4 font-body">
      {email && !emailVerified && <EmailVerificationBanner email={email} />}

      <Section title={t("sections.cellar")}>
        <CellarNameEditor initialName={cellarName} />
      </Section>

      <Section title={tc("title")}>
        <SharedCellarSection {...sharedCellar} />
      </Section>

      <Section title={t("language.title")}>
        <LanguagePicker />
      </Section>

      <Section title={t("sections.appearance")}>
        <ThemePicker initialTheme={theme} />
      </Section>

      <Section title={t("sections.ai")}>
        <AISettingsSection initialProvider={aiProvider} initialAgents={aiAgents} providers={aiProviders} />
      </Section>

      <Section title={ti("title")}>
        <InstallApp />
      </Section>

      <Section title={t("sections.notifications")}>
        <PushSetting />
      </Section>

      <Section title={t("sections.currency")}>
        <CurrencySetting initial={currency} />
      </Section>

      <Section title={t("sections.aiUsage")}>
        <AIUsageSummary usage={aiUsage} />
      </Section>

      <Section title={t("sections.share")}>
        <ShareLinkSection initialUrl={shareUrl} initialEnabled={shareEnabled} />
      </Section>

      <Section title={t("sections.password")}>
        <form onSubmit={handlePassword} className="flex max-w-md flex-col gap-3">
          <TextField label={t("password.current")} type="password" autoComplete="current-password" value={passwordForm.currentPassword} onChange={(e) => setField("currentPassword", e.target.value)} required />
          <div className="flex flex-col gap-1.5">
            <TextField label={t("password.new")} type="password" autoComplete="new-password" value={passwordForm.newPassword} onChange={(e) => setField("newPassword", e.target.value)} required minLength={8} />
            {passwordForm.newPassword && (
              <div className="flex items-center gap-1.5" aria-live="polite">
                {[1, 2, 3, 4].map((i) => (
                  <span key={i} aria-hidden="true" className={cx("h-1 flex-1 rounded-full", i <= pwStrength ? (pwStrength <= 1 ? "bg-urgent" : "bg-accent") : "bg-track")} />
                ))}
                <span className="ml-1 text-xs font-semibold">{t("password.strength", { level: String(pwStrength) })}</span>
              </div>
            )}
          </div>
          <TextField
            label={t("password.confirm")} type="password" autoComplete="new-password" value={passwordForm.confirmPassword}
            onChange={(e) => setField("confirmPassword", e.target.value)} required minLength={8} error={mismatch ? t("password.mismatch") : undefined}
          />
          <Button type="submit" className="self-start" loading={loadingPw}>{loadingPw ? t("password.changing") : t("password.change")}</Button>
        </form>
      </Section>

      <Section title={t("sections.session")}>
        <p className="text-[15px] text-muted">{t("sessionText")}</p>
        <Button variant="secondary" className="self-start" onClick={handleLogout} loading={loadingOut} icon={<LogOut size={16} aria-hidden="true" />}>
          {loadingOut ? t("signingOut") : t("signOut")}
        </Button>
      </Section>

      <Section title={t("sections.data")}>
        <p className="text-[15px] text-muted">
          {t.rich("dataText", {
            link: (chunks) => <Link href="/legal/privacy" className={cx("rounded-control font-semibold text-link hover:text-[var(--link-hover)]", focusRing)}>{chunks}</Link>,
          })}
        </p>
        {/* <a> simplu: URL de API cu appPath, nu rută Next (Link ar adăuga basePath de două ori) */}
        <a
          href={appPath("/api/account/export")} download
          className={cx("inline-flex min-h-11 items-center gap-2 self-start rounded-pill border border-border bg-surface px-4 text-[13px] font-semibold hover:bg-chip", focusRing)}
        >
          <Download size={16} aria-hidden="true" /> {t("download")}
        </a>
      </Section>

      <Card as="section" className="flex flex-col gap-3" style={{ borderColor: "var(--urgent)" }}>
        <h2 className="font-display text-[24px] leading-tight [font-weight:var(--display-weight)]">{t("sections.danger")}</h2>
        <p className="text-[15px] text-muted">{t("dangerText")}</p>
        {!showDelete ? (
          <Button variant="secondary" className="self-start" onClick={() => setShowDelete(true)} icon={<Trash2 size={16} aria-hidden="true" />}>
            {t("deleteAccount")}
          </Button>
        ) : (
          <div className="flex max-w-md flex-col gap-3">
            <TextField
              label={t("deleteLabel", { phrase: deletePhrase })} placeholder={deletePhrase} value={deleteConfirm}
              onChange={(e) => setDeleteConfirm(e.target.value)}
            />
            <div className="flex gap-2">
              <Button variant="ghost" className="flex-1" onClick={() => { setShowDelete(false); setDeleteConfirm(""); }}>{t("cancel")}</Button>
              <Button className="flex-1" disabled={deleteConfirm !== deletePhrase} onClick={handleDeleteAccount}>{t("confirmDelete")}</Button>
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <Card as="section" className="flex flex-col gap-3">
      <h2 className="font-display text-[24px] leading-tight [font-weight:var(--display-weight)]">{title}</h2>
      {children}
    </Card>
  );
}
