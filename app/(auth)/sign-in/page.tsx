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
import { signIn } from "@/utils/auth-client";

export default function SignInPage() {
  const router = useRouter();
  const t = useTranslations("auth");
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({ email: "", password: "" });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const { error } = await signIn.email({ email: form.email, password: form.password });
      if (error) {
        toast.error(error.message ?? t("signIn.error"));
        setLoading(false);
        return;
      }
      toast.success(t("signIn.welcome"));
      router.replace(safeCallbackPath(new URLSearchParams(window.location.search).get("callbackUrl")));
    } catch (error: any) {
      toast.error(error?.message ?? t("signIn.error"));
      setLoading(false);
    }
  };

  return (
    <AuthCard
      title={t("signIn.title")}
      subtitle={t("signIn.subtitle")}
      footer={t.rich("signIn.noAccount", { link: (chunks) => <Link href="/sign-up" className={authLink}>{chunks}</Link> })}
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <TextField
          label={t("email")} type="email" autoComplete="email" placeholder={t("emailPlaceholder")} required
          value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })}
        />
        <div className="flex flex-col gap-1.5">
          <TextField
            label={t("password")} type="password" autoComplete="current-password" placeholder="••••••••" required
            value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })}
          />
          <Link href="/forgot-password" className={`${authLink} self-end py-2 text-[13px]`}>{t("signIn.forgot")}</Link>
        </div>
        <Button type="submit" size="lg" loading={loading}>{loading ? t("signIn.loading") : t("signIn.submit")}</Button>
      </form>
    </AuthCard>
  );
}
