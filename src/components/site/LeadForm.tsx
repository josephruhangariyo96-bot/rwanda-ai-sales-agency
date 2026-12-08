import { Link } from "@tanstack/react-router";
import { useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { CheckCircle2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useI18n } from "@/lib/i18n";
import { SERVICE_KEYS } from "@/lib/i18n-dict";
import { submitLead } from "@/lib/public.functions";
import { leadSchema } from "@/lib/schemas";

type Errors = Partial<Record<string, string>>;
const selectCls =
  "flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-hidden focus-visible:ring-1 focus-visible:ring-ring";

export function LeadForm({
  kind,
  defaultService,
}: {
  kind: "enquiry" | "brief";
  defaultService?: string;
}) {
  const { t, lang } = useI18n();
  const f = t.form;
  const send = useServerFn(submitLead);
  const [errors, setErrors] = useState<Errors>({});
  const [consent, setConsent] = useState(false);
  const [done, setDone] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const m = useMutation({ mutationFn: send });

  const onSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setServerError(null);
    const fd = new FormData(e.currentTarget);
    const raw = Object.fromEntries(fd.entries()) as Record<string, string>;
    const input = { ...raw, kind, language: lang, consent };
    const parsed = leadSchema.safeParse(input);
    if (!parsed.success) {
      const errs: Errors = {};
      for (const issue of parsed.error.issues) {
        const k = String(issue.path[0]);
        if (errs[k]) continue;
        errs[k] =
          k === "email"
            ? f.invalidEmail
            : k === "message"
              ? f.tooShort
              : k === "consent"
                ? f.consentRequired
                : f.required;
      }
      setErrors(errs);
      return;
    }
    setErrors({});
    try {
      const res = await m.mutateAsync({ data: input });
      if (res.ok) setDone(true);
      else setServerError(res.error === "rate_limited" ? f.rateLimited : f.error);
    } catch {
      setServerError(f.error);
    }
  };

  if (done) {
    return (
      <div
        role="status"
        className="rounded-2xl border border-success/40 bg-success/10 p-6"
      >
        <CheckCircle2 className="size-8 text-success" />
        <h2 className="mt-3 text-xl font-semibold">{f.successTitle}</h2>
        <p className="mt-2 text-muted-foreground">{f.successBody}</p>
        <Button
          variant="outline"
          className="mt-4"
          onClick={() => {
            setDone(false);
            setConsent(false);
          }}
        >
          {f.sendAnother}
        </Button>
      </div>
    );
  }

  const field = (
    name: string,
    label: string,
    props: React.ComponentProps<typeof Input> = {},
  ) => (
    <div className="space-y-1.5">
      <Label htmlFor={`${kind}-${name}`}>{label}</Label>
      <Input
        id={`${kind}-${name}`}
        name={name}
        aria-invalid={!!errors[name]}
        aria-describedby={errors[name] ? `${kind}-${name}-err` : undefined}
        {...props}
      />
      {errors[name] && (
        <p id={`${kind}-${name}-err`} className="text-sm text-destructive">
          {errors[name]}
        </p>
      )}
    </div>
  );

  return (
    <form
      noValidate
      onSubmit={onSubmit}
      className="space-y-4 rounded-2xl border border-border bg-card p-5 sm:p-6"
    >
      <div className="grid gap-4 sm:grid-cols-2">
        {field("name", f.name, {
          autoComplete: "name",
          maxLength: 100,
          required: true,
        })}
        {field("email", f.email, {
          type: "email",
          autoComplete: "email",
          maxLength: 255,
          required: true,
        })}
        {field("phone", f.phone, {
          type: "tel",
          autoComplete: "tel",
          maxLength: 40,
        })}
        {field("company", f.company, {
          autoComplete: "organization",
          maxLength: 120,
        })}
        {field("country", f.country, {
          autoComplete: "country-name",
          maxLength: 80,
        })}
        <div className="space-y-1.5">
          <Label htmlFor={`${kind}-service`}>{f.service}</Label>
          <select
            id={`${kind}-service`}
            name="service"
            defaultValue={defaultService ?? ""}
            className={selectCls}
          >
            <option value="">{f.selectService}</option>
            {defaultService &&
              !SERVICE_KEYS.some((key) => key === defaultService) &&
              defaultService !== "other" && (
                <option value={defaultService}>
                  {defaultService === "seller-onboarding"
                    ? "AI Market seller onboarding"
                    : defaultService}
                </option>
              )}
            {SERVICE_KEYS.map((k) => (
              <option key={k} value={k}>
                {t.services.items[k].t}
              </option>
            ))}
            <option value="other">{f.other}</option>
          </select>
        </div>
        {kind === "brief" && (
          <>
            <div className="space-y-1.5">
              <Label htmlFor="brief-budget">{t.brief.budget}</Label>
              <select
                id="brief-budget"
                name="budget"
                className={selectCls}
                defaultValue=""
              >
                <option value="">—</option>
                {t.brief.budgets.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="brief-timeline">{t.brief.timeline}</Label>
              <select
                id="brief-timeline"
                name="timeline"
                className={selectCls}
                defaultValue=""
              >
                <option value="">—</option>
                {t.brief.timelines.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </div>
          </>
        )}
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={`${kind}-message`}>
          {kind === "brief" ? t.brief.goals : f.message}
        </Label>
        <Textarea
          id={`${kind}-message`}
          name="message"
          rows={kind === "brief" ? 7 : 5}
          maxLength={3000}
          aria-invalid={!!errors["message"]}
        />
        {errors["message"] && (
          <p className="text-sm text-destructive">{errors["message"]}</p>
        )}
      </div>
      {/* Honeypot for bots: hidden from people and screen readers */}
      <div
        aria-hidden="true"
        className="absolute -left-[9999px] h-0 w-0 overflow-hidden"
      >
        <label>
          Website
          <input
            name="website"
            tabIndex={-1}
            autoComplete="off"
            defaultValue=""
          />
        </label>
      </div>
      <div className="flex items-start gap-3">
        <Checkbox
          id={`${kind}-consent`}
          aria-label={f.consent}
          checked={consent}
          onCheckedChange={(v) => setConsent(v === true)}
          aria-invalid={!!errors["consent"]}
          className="mt-0.5"
        />
        <Label
          htmlFor={`${kind}-consent`}
          className="text-sm font-normal leading-snug text-muted-foreground"
        >
          {f.consent}{" "}
          <Link to="/privacy" className="text-primary underline">
            {f.consentLink}
          </Link>
          .
        </Label>
      </div>
      {errors["consent"] && (
        <p className="text-sm text-destructive">{errors["consent"]}</p>
      )}
      {serverError && (
        <p
          role="alert"
          className="rounded-md bg-destructive/15 p-3 text-sm text-destructive"
        >
          {serverError}
        </p>
      )}
      <Button
        type="submit"
        size="lg"
        disabled={m.isPending}
        className="w-full sm:w-auto"
      >
        {m.isPending ? f.sending : f.submit}
      </Button>
    </form>
  );
}
