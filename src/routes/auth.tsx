import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PageHeader } from "@/components/site/PageHeader";
import { supabase } from "@/integrations/supabase/client";
import { useI18n } from "@/lib/i18n";
import { pageHead } from "@/lib/seo";
import { isPasswordCompromised } from "@/lib/password-security";
import { getPasswordStrengthError } from "@/lib/password-policy";

// Always send confirmation and password-recovery links back to the public production site,
// not a local Lovable/preview origin.
const AUTH_REDIRECT_URL = "https://rwanda-ai-sales-agency.vercel.app/auth";

export const Route = createFileRoute("/auth")({
  validateSearch: (
    s: Record<string, unknown>,
  ): {
    reset?: boolean;
    redirect?: string;
    ref?: string;
    mode?: "signin" | "signup";
    account?: "member" | "admin";
  } => ({
    ...(s["reset"] === true || s["reset"] === "true" ? { reset: true } : {}),
    ...(s["mode"] === "signup" ? { mode: "signup" as const } : {}),
    ...(s["account"] === "admin"
      ? { account: "admin" as const }
      : { account: "member" as const }),
    ...(typeof s["redirect"] === "string" &&
    s["redirect"].startsWith("/") &&
    !s["redirect"].startsWith("//")
      ? { redirect: s["redirect"] }
      : {}),
    ...(typeof s["ref"] === "string" &&
      /^[A-Z0-9]{10}$/.test(s["ref"].toUpperCase())
        ? { ref: s["ref"].toUpperCase() }
        : {}),
  }),
  head: () =>
    pageHead(
      "Sign in or create an account",
      "Member registration and sign-in are separate from administrator sign-in and protected admin permissions.",
      { noindex: true },
    ),
  component: AuthPage,
});

type Mode = "signin" | "signup" | "forgot" | "update";

function AuthPage() {
  const { t } = useI18n();
  const search = Route.useSearch();
  const [mode, setMode] = useState<Mode>(
    search.reset
      ? "update"
      : search.mode === "signup"
        ? "signup"
        : "signin",
  );
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") setMode("update");
    });
    return () => data.subscription.unsubscribe();
  }, []);

  const defaultDestination = async () => {
    const { data: userData } = await supabase.auth.getUser();
    if (!userData.user) return "/auth";
    const { data: isAdmin, error: roleError } = await supabase.rpc("has_role", {
      _user_id: userData.user.id,
      _role: "admin",
    });
    if (roleError) {
      throw new Error(
        "Your sign-in succeeded, but administrator access could not be verified. Please refresh and try again.",
      );
    }
    if (search.account === "admin" && isAdmin !== true) {
      throw new Error(
        "This account does not have administrator access. Use a member account or contact the site owner.",
      );
    }
    if (search.account !== "admin" && isAdmin === true) {
      throw new Error(
        "This is an administrator account. Please use the separate Admin access sign-in.",
      );
    }
    return search.account === "admin" ? "/admin" : "/crypto";
  };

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
        const { error: err } = await supabase.auth.signInWithPassword({
          email,
          password,
        });
        if (err) throw err;
        const destination = await defaultDestination();
        window.location.assign(search.redirect ?? destination);
      } else if (mode === "signup") {
        const { error: err } = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: AUTH_REDIRECT_URL,
            // Public self-registration always creates a member account. Admin privileges
            // are assigned only through the protected database role-management workflow.
            data: {
              account_type: "member",
              ...(search.ref ? { referral_code: search.ref } : {}),
            },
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
        window.location.assign(await defaultDestination());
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
      <p className="mx-auto mt-5 max-w-md px-4 text-center text-sm text-muted-foreground">
        This is the member account area. Creating a member account never grants
        administrator access. Admins must use the separate Admin access entry.
      </p>
      <form
        onSubmit={submit}
        className="mx-auto my-10 max-w-md space-y-4 rounded-2xl border border-border bg-card p-6 sm:my-16"
      >
        {mode !== "update" && (
          <div className="space-y-1.5">
            <Label htmlFor="auth-email">{t.auth.email}</Label>
            <Input
              id="auth-email"
              name="email"
              type="email"
              autoComplete="email"
              required
            />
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
              autoComplete={
                mode === "signin" ? "current-password" : "new-password"
              }
              minLength={mode === "signin" ? 1 : 14}
              required
            />
          </div>
        )}
        {message && (
          <p
            role="status"
            className="rounded-lg bg-success/10 p-3 text-sm text-success"
          >
            {message}
          </p>
        )}
        {error && (
          <p
            role="alert"
            className="rounded-lg bg-destructive/15 p-3 text-sm text-destructive"
          >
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
