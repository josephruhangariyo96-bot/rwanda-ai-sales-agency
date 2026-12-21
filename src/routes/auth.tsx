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
    portal?: "member" | "admin";
    signup?: boolean;
  } => ({
    ...(s["reset"] === true || s["reset"] === "true" ? { reset: true } : {}),
    ...(typeof s["redirect"] === "string" &&
    s["redirect"].startsWith("/") &&
    !s["redirect"].startsWith("//")
      ? { redirect: s["redirect"] }
      : {}),
    ...(typeof s["ref"] === "string" && /^[A-Z0-9]{10}$/.test(s["ref"].toUpperCase())
      ? { ref: s["ref"].toUpperCase() }
      : {}),
    ...(s["portal"] === "member" || s["portal"] === "admin" ? { portal: s["portal"] } : {}),
    ...(s["signup"] === true || s["signup"] === "true" ? { signup: true } : {}),
  }),
  head: () =>
    pageHead(
      "Sign in or create an account",
      "Secure member and administrator access for Rwanda AI Sales Agency.",
      { noindex: true },
    ),
  component: AuthPage,
});

type Mode = "signin" | "signup" | "forgot" | "update";

function AuthPage() {
  const { t, lang } = useI18n();
  const search = Route.useSearch();
  const isMemberPortal = search.portal === "member";
  const isAdminPortal = search.portal === "admin";
  const memberCopy = {
    en: {
      title: "Member sign in",
      subtitle:
        "Sign in or create your member account to access your dashboard and agency modules.",
      signUp: "Create member account",
      toSignUp: "New here? Create a member account",
      toSignIn: "Already a member? Sign in",
    },
    fr: {
      title: "Connexion membre",
      subtitle:
        "Connectez-vous ou créez votre compte membre pour accéder à votre tableau de bord et aux modules de l’agence.",
      signUp: "Créer un compte membre",
      toSignUp: "Nouveau ici ? Créez un compte membre",
      toSignIn: "Déjà membre ? Connectez-vous",
    },
    rw: {
      title: "Kwinjira k’umunyamuryango",
      subtitle:
        "Injira cyangwa ufungure konti y’umunyamuryango kugira ngo ubone dashboard yawe na modules z’ikigo.",
      signUp: "Fungura konti y’umunyamuryango",
      toSignUp: "Nta konti ufite? Fungura konti y’umunyamuryango",
      toSignIn: "Usanzwe uri umunyamuryango? Injira",
    },
  }[lang];
  const adminCopy = {
    en: {
      title: "Administrator sign in",
      subtitle: "Restricted access for authorized Rwanda AI Sales Agency administrators.",
      mismatch: "This account does not have administrator access.",
    },
    fr: {
      title: "Connexion administrateur",
      subtitle: "Accès réservé aux administrateurs autorisés de Rwanda AI Sales Agency.",
      mismatch: "Ce compte ne dispose pas des droits administrateur.",
    },
    rw: {
      title: "Kwinjira k'umuyobozi",
      subtitle: "Ubu buryo bugenewe abayobozi bemerewe gusa ba Rwanda AI Sales Agency.",
      mismatch: "Iyi konti ntiyemerewe uburenganzira bw'ubuyobozi.",
    },
  }[lang];
  const [mode, setMode] = useState<Mode>(
    search.reset ? "update" : !isAdminPortal && search.signup ? "signup" : "signin",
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

  const resolveDestination = async () => {
    const { data: userData, error: userError } = await supabase.auth.getUser();
    if (userError || !userData.user) {
      throw new Error("Your session could not be verified. Please sign in again.");
    }
    const { data: isAdmin, error: roleError } = await supabase.rpc("has_role", {
      _user_id: userData.user.id,
      _role: "admin",
    });
    if (roleError) {
      await supabase.auth.signOut();
      throw new Error("Your sign-in could not be safely authorized. Please refresh and try again.");
    }
    if (isAdminPortal && isAdmin !== true) {
      await supabase.auth.signOut();
      throw new Error(adminCopy.mismatch);
    }
    if (isMemberPortal && isAdmin === true) {
      await supabase.auth.signOut();
      throw new Error("Please use the administrator sign-in page for this account.");
    }
    // Preserve validated internal deep links after the requested portal has
    // been authorized. Route guards still enforce the destination's own access.
    if (isAdminPortal) return search.redirect ?? "/admin";
    if (isMemberPortal) return search.redirect ?? "/crypto";
    return search.redirect ?? (isAdmin === true ? "/admin" : "/crypto");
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
        const { error: err } = await supabase.auth.signInWithPassword({ email, password });
        if (err) throw err;
        window.location.assign(await resolveDestination());
      } else if (mode === "signup") {
        if (isAdminPortal) {
          throw new Error("Administrator accounts cannot be created from this page.");
        }
        const { error: err } = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: `${AUTH_REDIRECT_URL}${
              isAdminPortal ? "?portal=admin" : isMemberPortal ? "?portal=member" : ""
            }`,
            data: search.ref ? { referral_code: search.ref } : {},
          },
        });
        if (err) throw err;
        setMessage(t.auth.checkEmail);
        setMode("signin");
      } else if (mode === "forgot") {
        const { error: err } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: `${AUTH_REDIRECT_URL}?reset=true${
            isAdminPortal ? "&portal=admin" : isMemberPortal ? "&portal=member" : ""
          }`,
        });
        if (err) throw err;
        setMessage(t.auth.resetSent);
      } else {
        const { error: err } = await supabase.auth.updateUser({ password });
        if (err) throw err;
        setMessage(t.auth.passwordUpdated);
        window.location.assign(await resolveDestination());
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
          ? isMemberPortal
            ? memberCopy.signUp
            : t.auth.signUp
          : isAdminPortal
            ? adminCopy.title
            : isMemberPortal
              ? memberCopy.title
              : t.auth.title;

  return (
    <>
      <PageHeader
        title={title}
        subtitle={
          isAdminPortal
            ? adminCopy.subtitle
            : isMemberPortal
              ? memberCopy.subtitle
              : t.auth.subtitle
        }
      />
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
              minLength={mode === "signin" ? 1 : 14}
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
              ? isMemberPortal
                ? memberCopy.signUp
                : t.auth.signUp
              : mode === "forgot"
                ? t.auth.sendReset
                : t.auth.setPassword}
        </Button>
        <div className="flex flex-col gap-2 text-center text-sm">
          {mode === "signin" && (
            <>
              {!isAdminPortal && (
                <button
                  type="button"
                  className="text-primary hover:underline"
                  onClick={() => {
                    setMode("signup");
                    setError(null);
                    setMessage(null);
                  }}
                >
                  {isMemberPortal ? memberCopy.toSignUp : t.auth.toSignUp}
                </button>
              )}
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
          {mode === "signup" && !isAdminPortal && (
            <button
              type="button"
              className="text-primary hover:underline"
              onClick={() => setMode("signin")}
            >
              {isMemberPortal ? memberCopy.toSignIn : t.auth.toSignIn}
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
