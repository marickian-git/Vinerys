"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import toast from "react-hot-toast";
import AuthCard, { authLink } from "@/components/auth/AuthCard";
import Button from "@/components/ui/Button";
import TextField from "@/components/ui/TextField";
import { cx } from "@/components/ui/cx";
import { signUp } from "@/utils/auth-client";

const STRENGTH = ["Parolă scurtă", "Parolă medie", "Parolă bună"];

export default function SignUpPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({ name: "", email: "", password: "", confirm: "" });
  const length = form.password.length;
  const strength = length === 0 ? -1 : length < 6 ? 0 : length < 10 ? 1 : 2;
  const mismatch = form.confirm && form.password !== form.confirm;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (form.password !== form.confirm) {
      toast.error("Parolele nu se potrivesc");
      return;
    }
    if (form.password.length < 8) {
      toast.error("Parola trebuie să aibă minim 8 caractere");
      return;
    }
    setLoading(true);
    try {
      const { error } = await signUp.email({ name: form.name, email: form.email, password: form.password });
      if (error) {
        toast.error(error.message ?? "Eroare la înregistrare");
        setLoading(false);
        return;
      }
      toast.success("Cont creat cu succes!");
      router.replace("/dashboard");
    } catch (error) {
      toast.error(error?.message ?? "Eroare la înregistrare");
      setLoading(false);
    }
  };

  return (
    <AuthCard
      title="Creează-ți pivnița"
      subtitle="Gratuit. Scanezi prima etichetă în câteva secunde."
      tagline="Începe pivnița pe care o știi pe de rost."
      footer={<>Ai deja cont? <Link href="/sign-in" className={authLink}>Autentifică-te</Link></>}
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <TextField label="Nume" autoComplete="name" placeholder="Ion Popescu" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        <TextField label="Adresă email" type="email" autoComplete="email" placeholder="email@exemplu.ro" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
        <div className="flex flex-col gap-1.5">
          <TextField
            label="Parolă" type="password" autoComplete="new-password" placeholder="Minim 8 caractere" required
            value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })}
          />
          {strength >= 0 && (
            <div className="flex items-center gap-1.5" aria-live="polite">
              {[0, 1, 2].map((i) => (
                <span key={i} aria-hidden="true" className={cx("h-1 flex-1 rounded-full", i <= strength ? (strength === 0 ? "bg-urgent" : "bg-accent") : "bg-track")} />
              ))}
              <span className="ml-1 text-xs font-semibold">{STRENGTH[strength]}</span>
            </div>
          )}
        </div>
        <TextField
          label="Confirmă parola" type="password" autoComplete="new-password" placeholder="••••••••" required
          value={form.confirm} onChange={(e) => setForm({ ...form, confirm: e.target.value })} error={mismatch ? "Parolele nu coincid" : undefined}
        />
        <Button type="submit" size="lg" loading={loading}>{loading ? "Se creează contul..." : "Deschide pivnița"}</Button>
        <p className="text-xs text-muted">
          Prin crearea contului accepți <Link href="/legal/terms" className={authLink}>Termenii</Link> și{" "}
          <Link href="/legal/privacy" className={authLink}>Politica de confidențialitate</Link>.
        </p>
      </form>
    </AuthCard>
  );
}
