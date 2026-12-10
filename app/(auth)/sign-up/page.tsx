"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { safeCallbackPath } from "@/utils/appPath";
import Link from "next/link";
import toast from "react-hot-toast";
import { useTranslations } from "next-intl";
import AuthCard, { authLink } from "@/components/auth/AuthCard";
import Button from "@/components/ui/Button";
import TextField from "@/components/ui/TextField";
import { cx } from "@/components/ui/cx";
import { signUp } from "@/utils/auth-client";

export default function SignUpPage() {
  const router = useRouter();
  const t = useTranslations("auth");
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({ name: "", email: "", password: "", confirm: "" });
  const length = form.password.length;
  const strength = length === 0 ? -1 : length < 6 ? 0 : length < 10 ? 1 : 2;
  const mismatch = form.confirm && form.password !== form.confirm;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (form.password !== form.confirm) {
      toast.error(t("signUp.noMatch"));
      return;
    }
    if (form.password.length < 8) {
      toast.error(t("tooShort"));
      return;
    }
    setLoading(true);
    try {
      const { error } = await signUp.email({ name: form.name, email: form.email, password: form.password });
      if (error) {
        toast.error(error.message ?? t("signUp.error"));
        setLoading(false);
        return;
      }
      toast.success(t("signUp.created"));
      router.replace(safeCallbackPath(new URLSearchParams(window.location.search).get("callbackUrl")));
    } catch (error: any) {
      toast.error(error?.message ?? t("signUp.error"));
      setLoading(false);
    }
  };

  return (
    <AuthCard
      title={t("signUp.title")}
      subtitle={t("signUp.subtitle")}
      tagline={t("signUp.tagline")}
      footer={t.rich("signUp.hasAccount", { link: (chunks) => <Link href="/sign-in" className={authLink}>{chunks}</Link> })}
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <TextField label={t("signUp.name")} autoComplete="name" placeholder={t("signUp.namePlaceholder")} required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        <TextField label={t("email")} type="email" autoComplete="email" placeholder={t("emailPlaceholder")} required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
        <div className="flex flex-col gap-1.5">
          <TextField
            label={t("password")} type="password" autoComplete="new-password" placeholder={t("signUp.passwordPlaceholder")} required
            value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })}
          />
          {strength >= 0 && (
            <div className="flex items-center gap-1.5" aria-live="polite">
              {[0, 1, 2].map((i) => (
                <span key={i} aria-hidden="true" className={cx("h-1 flex-1 rounded-full", i <= strength ? (strength === 0 ? "bg-urgent" : "bg-accent") : "bg-track")} />
              ))}
              <span className="ml-1 text-xs font-semibold">{t(`signUp.strength.${strength}`)}</span>
            </div>
          )}
        </div>
        <TextField
          label={t("confirm")} type="password" autoComplete="new-password" placeholder="••••••••" required
          value={form.confirm} onChange={(e) => setForm({ ...form, confirm: e.target.value })} error={mismatch ? t("mismatch") : undefined}
        />
        <Button type="submit" size="lg" loading={loading}>{loading ? t("signUp.loading") : t("signUp.submit")}</Button>
        <p className="text-xs text-muted">
          {t.rich("signUp.terms", {
            terms: (chunks) => <Link href="/legal/terms" className={authLink}>{chunks}</Link>,
            privacy: (chunks) => <Link href="/legal/privacy" className={authLink}>{chunks}</Link>,
          })}
        </p>
      </form>
    </AuthCard>
  );
}
