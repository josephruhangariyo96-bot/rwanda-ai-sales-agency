import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PageHeader } from "@/components/site/PageHeader";
import { supabase } from "@/integrations/supabase/client";
import { useI18n } from "@/lib/i18n";
import { pageHead } from "@/lib/seo";

// Always send confirmation and password-recovery links back to the public production site,
// not a local Lovable/preview origin.
const AUTH_REDIRECT_URL = "https://rwanda-ai-sales-agency.vercel.app/auth";

export const Route = createFileRoute("/auth")({
  validateSearch: (
    s: Record<string, unknown>,
  ): { reset?: boolean; redirect?: string; ref?: string } => ({
    ...(s["reset"] === true || s["reset"] === "true" ? { reset: true } : {}),
    ...(typeof s["redirect"] === "string" &&
    s["redirect"].startsWith("/") &&
    !s["redirect"].startsWith("//")
      ? { redirect: s["redirect"] }
      : {}),
    ...(typeof s["ref"] === "string" && /^[A-Z0-9]{10}$/.test(s["ref"].toUpperCase())
      ? { ref: s["ref"].toUpperCase() }
      : {}),
  }),
  head: () =>
    pageHead("Admin sign in", "Secure owner sign-in for Rwanda AI Sales Agency.", {
      noindex: true,
    }),
  component: AuthPage,
});

type Mode = "signin" | "signup" | "forgot" | "update";

function getPasswordStrengthError(password: string): string | null {
  if (password.length < 12) return "Use at least 12 characters for your password.";
  if (!/[a-z]/.test(password)) return "Add at least one lowercase letter.";
  if (!/[A-Z]/.test(password)) return "Add at least one uppercase letter.";
  if (!/[0-9]/.test(password)) return "Add at least one number.";
  if (!/[^A-Za-z0-9]/.test(password)) return "Add at least one special character.";
  return null;
}


// prettier-ignore
async function isPasswordCompromised(password: string): Promise<boolean> {
  const digest = await globalThis.crypto.subtle.digest(
    "SHA-1",
    new TextEncoder().encode(password),
  );
  const hash = Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, "0"),
  )
    .join("")
    .toUpperCase();

  if (!/^[A-F0-9]{40}$/.test(hash)) {
    throw new Error("Password security check could not be completed.");
  }

  const prefix = hash.slice(0, 5);
  const suffix = hash.slice(5);
  let response: Response;

  try {
    response = await fetch(`https://api.pwnedpasswords.com/range/${prefix}`, {
      method: "GET",
      headers: { "Add-Padding": "true" },
      cache: "no-store",
      credentials: "omit",
      referrerPolicy: "no-referrer",
    });
  } catch {
    throw new Error("Password security check is temporarily unavailable. Please try again.");
  }

  if (!response.ok) {
    throw new Error("Password security check is temporarily unavailable. Please try again.");
  }

  const body = await response.text();
  return body.split(/\r?\n/).some((line) => {
    const [candidateSuffix, rawCount] = line.trim().split(":");
    return candidateSuffix?.toUpperCase() === suffix && Number(rawCount) > 0;
  });
}

function AuthPage() {
  const { t } = useI18n();
  const navigate = useNavigate();
  const search = Route.useSearch();
  const [mode, setMode] = useState<Mode>(search.reset ? "update" : "signin");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") setMode("update");
    });
    return () => data.subscription.unsubscribe();
  }, []);

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setMessage(null);
    const fd = new FormData(e.currentTarget);
    const email = String(fd.get("email") ?? "").trim();
    const password = String(fd.get("password") ?? "");
    try {
      if (mode === "signup" || mode === "update") {
        const passwordIssue = getPasswordStrengthError(password);
        if (passwordIssue) throw new Error(passwordIssue);
        if (await isPasswordCompromised(password)) {
          throw new Error(
            "This password has appeared in known data breaches. Choose a different password.",
          );
        }
      }
      if (mode === "signin") {
        const { error: err } = await supabase.auth.signInWithPassword({ email, password });
        if (err) throw err;
        await navigate({ to: "/admin" });
      } else if (mode === "signup") {
        const { error: err } = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: AUTH_REDIRECT_URL,
            data: search.ref ? { referral_code: search.ref } : {},
          },
        });
        if (err) throw err;
        setMessage(t.auth.checkEmail);
        setMode("signin");
      } else if (mode === "forgot") {
        const { error: err } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: `${AUTH_REDIRECT_URL}?reset=true`,
        });
        if (err) throw err;
        setMessage(t.auth.resetSent);
      } else {
        const { error: err } = await supabase.auth.updateUser({ password });
        if (err) throw err;
        setMessage(t.auth.passwordUpdated);
        await navigate({ to: "/admin" });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : t.form.error);
    } finally {
      setBusy(false);
    }
  };

  const title =
    mode === "update"
      ? t.auth.newPassword
      : mode === "forgot"
        ? t.auth.forgot
        : mode === "signup"
          ? t.auth.signUp
          : t.auth.title;

  return (
    <>
      <PageHeader title={title} subtitle={t.auth.subtitle} />
      <form
        onSubmit={submit}
        className="mx-auto my-10 max-w-md space-y-4 rounded-2xl border border-border bg-card p-6 sm:my-16"
      >
        {mode !== "update" && (
          <div className="space-y-1.5">
            <Label htmlFor="auth-email">{t.auth.email}</Label>
            <Input id="auth-email" name="email" type="email" autoComplete="email" required />
          </div>
        )}
        {mode !== "forgot" && (
          <div className="space-y-1.5">
            <Label htmlFor="auth-password">
              {mode === "update" ? t.auth.newPassword : t.auth.password}
            </Label>
            <Input
              id="auth-password"
              name="password"
              type="password"
              autoComplete={mode === "signin" ? "current-password" : "new-password"}
              minLength={mode === "signin" ? 1 : 12}
              required
            />
          </div>
        )}
        {message && (
          <p role="status" className="rounded-lg bg-success/10 p-3 text-sm text-success">
            {message}
          </p>
        )}
        {error && (
          <p role="alert" className="rounded-lg bg-destructive/15 p-3 text-sm text-destructive">
            {error}
          </p>
        )}
        <Button type="submit" className="w-full" disabled={busy}>
          {mode === "signin"
            ? t.auth.signIn
            : mode === "signup"
              ? t.auth.signUp
              : mode === "forgot"
                ? t.auth.sendReset
                : t.auth.setPassword}
        </Button>
        <div className="flex flex-col gap-2 text-center text-sm">
          {mode === "signin" && (
            <>
              <button
                type="button"
                className="text-primary hover:underline"
                onClick={() => {
                  setMode("signup");
                  setError(null);
                  setMessage(null);
                }}
              >
                {t.auth.toSignUp}
              </button>
              <button
                type="button"
                className="text-muted-foreground hover:underline"
                onClick={() => {
                  setMode("forgot");
                  setError(null);
                  setMessage(null);
                }}
              >
                {t.auth.forgot}
              </button>
            </>
          )}
          {mode === "signup" && (
            <button
              type="button"
              className="text-primary hover:underline"
              onClick={() => setMode("signin")}
            >
              {t.auth.toSignIn}
            </button>
          )}
          {(mode === "forgot" || mode === "update") && (
            <button
              type="button"
              className="text-primary hover:underline"
              onClick={() => {
                setMode("signin");
                setError(null);
                setMessage(null);
              }}
            >
              {t.auth.back}
            </button>
          )}
        </div>
      </form>
    </>
  );
}
