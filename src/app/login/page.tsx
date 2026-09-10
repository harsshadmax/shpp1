"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { FormField, Input } from "@/components/ui/Field";
import { DemoFooter } from "@/components/ui/Footer";
import { DEMO_PASSWORD, SEED_USERS } from "@/lib/users";
import type { Role } from "@/lib/types";
import { ensureHydrated } from "@/lib/store";

const DEMO_BUTTONS: { role: Role; label: string }[] = [
  { role: "MO", label: "Medical Officer" },
  { role: "POLICE", label: "Police IO" },
  { role: "FSL", label: "FSL / Admin" },
];

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  function fillDemo(role: Role) {
    const user = SEED_USERS.find((u) => u.role === role)!;
    setEmail(user.email);
    setPassword(DEMO_PASSWORD);
    setError(null);
  }

  async function loginWithCredentials(loginEmail: string, loginPassword: string, redirectOverride?: string) {
    setPending(true);
    setError(null);
    try {
      await ensureHydrated();
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: loginEmail, password: loginPassword }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setError(data.error ?? "Login failed");
        setPending(false);
        return;
      }
      router.push(redirectOverride ?? data.redirectTo);
      router.refresh();
    } catch {
      setError("Could not reach the server. Try again.");
      setPending(false);
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    await loginWithCredentials(email, password);
  }

  async function viewDemoDashboard() {
    // One-click path: signs in as the seeded FSL/Admin account (the panel
    // with the fullest view of the registry — tracking board, custody
    // timeline, anomalies and audit log) and goes straight there.
    const fslUser = SEED_USERS.find((u) => u.role === "FSL")!;
    await loginWithCredentials(fslUser.email, DEMO_PASSWORD, "/fsl");
  }

  return (
    <div className="min-h-full flex flex-col bg-[var(--bg)]">
      <div className="flex-1 flex items-center justify-center px-6 py-10">
        <div className="w-full max-w-[400px]">
          <div className="flex items-center justify-center gap-2 mb-6">
            <div className="h-9 w-9 rounded-[6px] bg-[var(--primary)] flex items-center justify-center">
              <ShieldCheck size={18} color="white" />
            </div>
            <div>
              <div className="font-mono-id text-[16px] font-semibold tracking-wide text-[var(--ink)]">
                SAEC-GUARD
              </div>
            </div>
          </div>
          <p className="text-center text-[12px] text-[var(--ink-muted)] mb-6">
            Sexual Assault Evidence Custody · Chain of Custody Registry
          </p>

          <div className="bg-[var(--surface)] border border-[var(--border)] rounded-[6px] p-6">
            <form onSubmit={submit} className="flex flex-col gap-4">
              <FormField label="Email">
                <Input
                  type="email"
                  autoComplete="username"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@department.gov.in"
                />
              </FormField>
              <FormField label="Password" error={error ?? undefined}>
                <Input
                  type="password"
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </FormField>
              <Button type="submit" disabled={pending} className="w-full">
                {pending ? "Signing in…" : "Sign in"}
              </Button>
            </form>

            <div className="mt-6 pt-5 border-t border-[var(--border)]">
              <p className="text-[11px] font-semibold tracking-[0.06em] uppercase text-[var(--ink-muted)] mb-3">
                Demo login
              </p>
              <div className="flex flex-col gap-2">
                {DEMO_BUTTONS.map((d) => (
                  <Button
                    key={d.role}
                    type="button"
                    variant="secondary"
                    onClick={() => fillDemo(d.role)}
                    className="w-full justify-between"
                  >
                    <span>{d.label}</span>
                    <span className="font-mono-id text-[11px] text-[var(--ink-faint)]">{d.role}</span>
                  </Button>
                ))}
              </div>
            </div>

            <div className="mt-4 pt-4 border-t border-[var(--border)]">
              <Button
                type="button"
                onClick={viewDemoDashboard}
                disabled={pending}
                className="w-full"
              >
                {pending ? "Loading…" : "View demo dashboard"}
              </Button>
              <p className="mt-2 text-[11px] text-center text-[var(--ink-faint)]">
                Skips sign-in and opens the FSL registry with seeded demo data.
              </p>
            </div>
          </div>
        </div>
      </div>
      <DemoFooter />
    </div>
  );
}
