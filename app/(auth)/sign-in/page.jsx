"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import toast from "react-hot-toast";
import AuthCard, { authLink } from "@/components/auth/AuthCard";
import Button from "@/components/ui/Button";
import TextField from "@/components/ui/TextField";
import { signIn } from "@/utils/auth-client";

export default function SignInPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({ email: "", password: "" });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const { error } = await signIn.email({ email: form.email, password: form.password });
      if (error) {
        toast.error(error.message ?? "Eroare la autentificare");
        setLoading(false);
        return;
      }
      toast.success("Bine ai venit!");
      router.replace("/dashboard");
    } catch (error) {
      toast.error(error?.message ?? "Eroare la autentificare");
      setLoading(false);
    }
  };

  return (
    <AuthCard
      title="Bine ai revenit"
      subtitle="Autentifică-te pentru a-ți deschide pivnița."
      footer={<>Nu ai cont? <Link href="/sign-up" className={authLink}>Creează-ți pivnița</Link></>}
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <TextField
          label="Adresă email" type="email" autoComplete="email" placeholder="email@exemplu.ro" required
          value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })}
        />
        <div className="flex flex-col gap-1.5">
          <TextField
            label="Parolă" type="password" autoComplete="current-password" placeholder="••••••••" required
            value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })}
          />
          <Link href="/forgot-password" className={`${authLink} self-end py-2 text-[13px]`}>Ai uitat parola?</Link>
        </div>
        <Button type="submit" size="lg" loading={loading}>{loading ? "Se autentifică..." : "Intră în pivniță"}</Button>
      </form>
    </AuthCard>
  );
}
