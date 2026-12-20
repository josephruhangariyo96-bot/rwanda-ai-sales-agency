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
import { getLeadServiceOptionLabels } from "@/lib/lead-form-labels";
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
  const { sellerOptionLabel, jobsOptionLabel } = getLeadServiceOptionLabels(lang);
  const sellerFields = {
    categories:
      lang === "rw"
        ? "Ibyiciro by'ibicuruzwa cyangwa serivisi"
        : lang === "fr"
          ? "Catégories de produits ou services"
          : "Product or service categories",
    website:
      lang === "rw"
        ? "Urubuga cyangwa catalogue rusange (si ngombwa)"
        : lang === "fr"
          ? "Site web ou catalogue public (facultatif)"
          : "Public website or catalogue (optional)",
    prices:
      lang === "rw"
        ? "Ibiciro uteganya (si ngombwa)"
        : lang === "fr"
          ? "Prix indicatifs (facultatif)"
          : "Indicative prices (optional)",
    fulfilment:
      lang === "rw"
        ? "Uko uzageza ibicuruzwa kuri ba-kiriya"
        : lang === "fr"
          ? "Mode de livraison ou d'exécution"
          : "Delivery or fulfilment method",
    support:
      lang === "rw"
        ? "Uko abakiriya bazabona ubufasha (si ngombwa)"
        : lang === "fr"
          ? "Contact d'assistance client (facultatif)"
          : "Customer support contact (optional)",
    listingTitle:
      lang === "rw"
        ? "Izina ry'igicuruzwa cya mbere (si ngombwa)"
        : lang === "fr"
          ? "Nom du premier produit (facultatif)"
          : "First product or service title (optional)",
    listingCategory:
      lang === "rw"
        ? "Icyiciro cy'igicuruzwa"
        : lang === "fr"
          ? "Catégorie du produit"
          : "Product category",
    listingDescription:
      lang === "rw"
        ? "Ibisobanuro by'igicuruzwa"
        : lang === "fr"
          ? "Description du produit"
          : "Product description",
    listingPrice:
      lang === "rw"
        ? "Igiciro uteganya (si ngombwa)"
        : lang === "fr"
          ? "Prix indicatif (facultatif)"
          : "Indicative price (optional)",
    listingCurrency: lang === "rw" ? "Ifaranga" : lang === "fr" ? "Devise" : "Currency",
    listingImage:
      lang === "rw"
        ? "Ihuza ry'ifoto rusange (si ngombwa)"
        : lang === "fr"
          ? "Lien vers une image publique (facultatif)"
          : "Public product image URL (optional)",
    listingAvailability:
      lang === "rw"
        ? "Iboneka ry'igicuruzwa (si ngombwa)"
        : lang === "fr"
          ? "Disponibilité (facultatif)"
          : "Availability (optional)",
  };
  const careerFields = {
    role: lang === "rw" ? "Akazi wifuza" : lang === "fr" ? "Poste souhaité" : "Preferred role",
    skills:
      lang === "rw"
        ? "Ubumenyi n'ubushobozi ufite"
        : lang === "fr"
          ? "Compétences principales"
          : "Key skills",
    experience:
      lang === "rw"
        ? "Uburambe mu kazi"
        : lang === "fr"
          ? "Expérience professionnelle"
          : "Relevant experience",
    availability:
      lang === "rw" ? "Igihe ushobora gutangira" : lang === "fr" ? "Disponibilité" : "Availability",
    portfolio:
      lang === "rw"
        ? "Portfolio cyangwa LinkedIn (si ngombwa)"
        : lang === "fr"
          ? "Portfolio ou LinkedIn (facultatif)"
          : "Portfolio or LinkedIn (optional)",
  };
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
    const sellerErrors: Errors = {};
    if (defaultService === "jobs-careers") {
      if (!raw["career_role"]?.trim()) sellerErrors["career_role"] = f.required;
      if (!raw["career_skills"]?.trim()) sellerErrors["career_skills"] = f.required;
      if (!raw["career_availability"]?.trim()) sellerErrors["career_availability"] = f.required;
      if (raw["career_portfolio"]?.trim()) {
        try {
          const url = new URL(raw["career_portfolio"].trim());
          if (url.protocol !== "https:" && url.protocol !== "http:")
            sellerErrors["career_portfolio"] = f.required;
        } catch {
          sellerErrors["career_portfolio"] = f.required;
        }
      }
    }
    if (defaultService === "seller-onboarding") {
      if (!raw["seller_categories"]?.trim()) sellerErrors["seller_categories"] = f.required;
      if (!raw["seller_fulfilment"]?.trim()) sellerErrors["seller_fulfilment"] = f.required;
      const hasSampleListing = Boolean(
        raw["seller_listing_title"]?.trim() ||
        raw["seller_listing_category"]?.trim() ||
        raw["seller_listing_description"]?.trim(),
      );
      if (hasSampleListing && !raw["seller_listing_title"]?.trim())
        sellerErrors["seller_listing_title"] = f.required;
      if (hasSampleListing && !raw["seller_listing_category"]?.trim())
        sellerErrors["seller_listing_category"] = f.required;
      if (hasSampleListing && !raw["seller_listing_description"]?.trim())
        sellerErrors["seller_listing_description"] = f.required;
      if (raw["seller_listing_price"]?.trim() && !raw["seller_listing_currency"])
        sellerErrors["seller_listing_currency"] = f.required;
      if (raw["seller_listing_image"]?.trim()) {
        try {
          const url = new URL(raw["seller_listing_image"].trim());
          if (url.protocol !== "https:" && url.protocol !== "http:")
            sellerErrors["seller_listing_image"] = f.required;
        } catch {
          sellerErrors["seller_listing_image"] = f.required;
        }
      }
      if (raw["seller_website"]?.trim()) {
        try {
          const url = new URL(raw["seller_website"].trim());
          if (url.protocol !== "https:" && url.protocol !== "http:") {
            sellerErrors["seller_website"] = f.required;
          }
        } catch {
          sellerErrors["seller_website"] = f.required;
        }
      }
    }
    if (Object.keys(sellerErrors).length) {
      setErrors(sellerErrors);
      return;
    }
    const sellerEntries: Array<[string, string | undefined]> = [
      [sellerFields.categories, raw["seller_categories"]],
      [sellerFields.website, raw["seller_website"]],
      [sellerFields.prices, raw["seller_prices"]],
      [sellerFields.fulfilment, raw["seller_fulfilment"]],
      [sellerFields.support, raw["seller_support"]],
      [sellerFields.listingTitle, raw["seller_listing_title"]],
      [sellerFields.listingCategory, raw["seller_listing_category"]],
      [sellerFields.listingDescription, raw["seller_listing_description"]],
      [
        sellerFields.listingPrice,
        raw["seller_listing_price"] && raw["seller_listing_currency"]
          ? `${raw["seller_listing_price"]} ${raw["seller_listing_currency"]}`
          : undefined,
      ],
      [sellerFields.listingImage, raw["seller_listing_image"]],
      [sellerFields.listingAvailability, raw["seller_listing_availability"]],
    ];
    const sellerDetails =
      defaultService === "seller-onboarding"
        ? sellerEntries
            .filter((entry): entry is [string, string] => Boolean(entry[1]?.trim()))
            .map(([label, value]) => `${label}: ${value.trim()}`)
            .join("\n")
        : "";
    const careerEntries: Array<[string, string | undefined]> = [
      [careerFields.role, raw["career_role"]],
      [careerFields.skills, raw["career_skills"]],
      [careerFields.experience, raw["career_experience"]],
      [careerFields.availability, raw["career_availability"]],
      [careerFields.portfolio, raw["career_portfolio"]],
    ];
    const careerDetails =
      defaultService === "jobs-careers"
        ? careerEntries
            .filter((entry): entry is [string, string] => Boolean(entry[1]?.trim()))
            .map(([label, value]) => `${label}: ${value.trim()}`)
            .join("\n")
        : "";
    const composedMessage = [raw["message"] ?? "", sellerDetails, careerDetails]
      .filter(Boolean)
      .join("\n\n");
    if (composedMessage.length > 3000) {
      setErrors({
        message:
          lang === "rw"
            ? "Ubutumwa ni burebure cyane. Mugabanye."
            : lang === "fr"
              ? "Le message est trop long. Veuillez le raccourcir."
              : "The message is too long. Please shorten it.",
      });
      return;
    }
    const input = {
      ...raw,
      ...(defaultService === "seller-onboarding" ? { seller_application: "true" } : {}),
      ...(defaultService === "jobs-careers" ? { career_application: "true" } : {}),
      message: composedMessage,
      kind,
      language: lang,
      consent,
    };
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
      <div role="status" className="rounded-2xl border border-success/40 bg-success/10 p-6">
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

  const field = (name: string, label: string, props: React.ComponentProps<typeof Input> = {}) => (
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
        {field("name", f.name, { autoComplete: "name", maxLength: 100, required: true })}
        {field("email", f.email, {
          type: "email",
          autoComplete: "email",
          maxLength: 255,
          required: true,
        })}
        {field("phone", f.phone, { type: "tel", autoComplete: "tel", maxLength: 40 })}
        {field("company", f.company, { autoComplete: "organization", maxLength: 120 })}
        {field("country", f.country, { autoComplete: "country-name", maxLength: 80 })}
        <div className="space-y-1.5">
          <Label htmlFor={`${kind}-service`}>{f.service}</Label>
          <select
            id={`${kind}-service`}
            name="service"
            defaultValue={defaultService ?? ""}
            className={selectCls}
          >
            <option value="">{f.selectService}</option>
            {SERVICE_KEYS.map((k) => (
              <option key={k} value={k}>
                {t.services.items[k].t}
              </option>
            ))}
            <option value="seller-onboarding">{sellerOptionLabel}</option>
            <option value="jobs-careers">{jobsOptionLabel}</option>
            <option value="other">{f.other}</option>
          </select>
        </div>
        {kind === "brief" && (
          <>
            <div className="space-y-1.5">
              <Label htmlFor="brief-budget">{t.brief.budget}</Label>
              <select id="brief-budget" name="budget" className={selectCls} defaultValue="">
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
              <select id="brief-timeline" name="timeline" className={selectCls} defaultValue="">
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
      {defaultService === "jobs-careers" && (
        <div className="grid gap-4 rounded-xl border border-border p-4 sm:grid-cols-2">
          <input type="hidden" name="career_application" value="true" />
          <div className="space-y-1.5">
            <Label htmlFor="career-role">{careerFields.role}</Label>
            <Input
              id="career-role"
              name="career_role"
              maxLength={120}
              required
              aria-invalid={!!errors["career_role"]}
            />
            {errors["career_role"] && (
              <p className="text-sm text-destructive">{errors["career_role"]}</p>
            )}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="career-availability">{careerFields.availability}</Label>
            <Input
              id="career-availability"
              name="career_availability"
              maxLength={120}
              required
              aria-invalid={!!errors["career_availability"]}
            />
            {errors["career_availability"] && (
              <p className="text-sm text-destructive">{errors["career_availability"]}</p>
            )}
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="career-skills">{careerFields.skills}</Label>
            <Textarea
              id="career-skills"
              name="career_skills"
              rows={3}
              maxLength={600}
              required
              aria-invalid={!!errors["career_skills"]}
            />
            {errors["career_skills"] && (
              <p className="text-sm text-destructive">{errors["career_skills"]}</p>
            )}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="career-experience">{careerFields.experience}</Label>
            <Input id="career-experience" name="career_experience" maxLength={400} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="career-portfolio">{careerFields.portfolio}</Label>
            <Input
              id="career-portfolio"
              name="career_portfolio"
              type="url"
              maxLength={500}
              placeholder="https://"
              aria-invalid={!!errors["career_portfolio"]}
            />
            {errors["career_portfolio"] && (
              <p className="text-sm text-destructive">{errors["career_portfolio"]}</p>
            )}
          </div>
          <p className="text-xs text-muted-foreground sm:col-span-2">
            {lang === "rw"
              ? "Ntushyiremo passwords cyangwa amakuru y'ibanga. Gusaba akazi ni ubuntu kandi ntibihamya ko uzahabwa akazi."
              : lang === "fr"
                ? "N'incluez aucun mot de passe ni donnée confidentielle. La candidature est gratuite et ne garantit pas un emploi."
                : "Do not include passwords or confidential information. Applications are free and do not guarantee employment."}
          </p>
        </div>
      )}
      {defaultService === "seller-onboarding" && (
        <>
          <input type="hidden" name="seller_application" value="true" />
          <div className="grid gap-4 rounded-xl border border-border p-4 sm:grid-cols-2">
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="seller-categories">{sellerFields.categories}</Label>
              <Input
                id="seller-categories"
                name="seller_categories"
                maxLength={240}
                required
                aria-invalid={!!errors["seller_categories"]}
              />
              {errors["seller_categories"] && (
                <p className="text-sm text-destructive">{errors["seller_categories"]}</p>
              )}
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="seller-website">{sellerFields.website}</Label>
              <Input
                id="seller-website"
                name="seller_website"
                type="url"
                maxLength={500}
                placeholder="https://"
                aria-invalid={!!errors["seller_website"]}
              />
              {errors["seller_website"] && (
                <p className="text-sm text-destructive">{errors["seller_website"]}</p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="seller-prices">{sellerFields.prices}</Label>
              <Input id="seller-prices" name="seller_prices" maxLength={160} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="seller-fulfilment">{sellerFields.fulfilment}</Label>
              <Input
                id="seller-fulfilment"
                name="seller_fulfilment"
                maxLength={240}
                required
                aria-invalid={!!errors["seller_fulfilment"]}
              />
              {errors["seller_fulfilment"] && (
                <p className="text-sm text-destructive">{errors["seller_fulfilment"]}</p>
              )}
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="seller-support">{sellerFields.support}</Label>
              <Input id="seller-support" name="seller_support" maxLength={160} />
            </div>
            <div className="sm:col-span-2 border-t pt-4">
              <h3 className="font-semibold">
                {lang === "rw"
                  ? "Urugero rw'igicuruzwa cya mbere"
                  : lang === "fr"
                    ? "Exemple de première annonce"
                    : "First sample listing"}
              </h3>
              <p className="mt-1 text-xs text-muted-foreground">
                {lang === "rw"
                  ? "Ibi bifasha ikipe gusuzuma ibyo ushaka kugurisha. Ntabwo bihita bishyirwa ku isoko."
                  : lang === "fr"
                    ? "Ces informations aident l'équipe à examiner votre offre. Elles ne publient pas automatiquement une annonce."
                    : "Help the team review what you plan to offer. This does not publish a marketplace listing."}
              </p>
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="seller-listing-title">{sellerFields.listingTitle}</Label>
              <Input
                id="seller-listing-title"
                name="seller_listing_title"
                maxLength={120}
                aria-invalid={!!errors["seller_listing_title"]}
              />
              {errors["seller_listing_title"] && (
                <p className="text-sm text-destructive">{errors["seller_listing_title"]}</p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="seller-listing-category">{sellerFields.listingCategory}</Label>
              <Input
                id="seller-listing-category"
                name="seller_listing_category"
                maxLength={100}
                aria-invalid={!!errors["seller_listing_category"]}
              />
              {errors["seller_listing_category"] && (
                <p className="text-sm text-destructive">{errors["seller_listing_category"]}</p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="seller-listing-availability">
                {sellerFields.listingAvailability}
              </Label>
              <Input
                id="seller-listing-availability"
                name="seller_listing_availability"
                maxLength={120}
              />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="seller-listing-description">{sellerFields.listingDescription}</Label>
              <Textarea
                id="seller-listing-description"
                name="seller_listing_description"
                rows={3}
                maxLength={600}
                aria-invalid={!!errors["seller_listing_description"]}
              />
              {errors["seller_listing_description"] && (
                <p className="text-sm text-destructive">{errors["seller_listing_description"]}</p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="seller-listing-price">{sellerFields.listingPrice}</Label>
              <Input
                id="seller-listing-price"
                name="seller_listing_price"
                inputMode="decimal"
                maxLength={16}
                aria-invalid={!!errors["seller_listing_price"]}
              />
              {errors["seller_listing_price"] && (
                <p className="text-sm text-destructive">{errors["seller_listing_price"]}</p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="seller-listing-currency">{sellerFields.listingCurrency}</Label>
              <select
                id="seller-listing-currency"
                name="seller_listing_currency"
                defaultValue=""
                className={selectCls}
              >
                <option value="">—</option>
                <option value="RWF">RWF</option>
                <option value="USD">USD</option>
                <option value="EUR">EUR</option>
                <option value="GBP">GBP</option>
              </select>
              {errors["seller_listing_currency"] && (
                <p className="text-sm text-destructive">{errors["seller_listing_currency"]}</p>
              )}
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="seller-listing-image">{sellerFields.listingImage}</Label>
              <Input
                id="seller-listing-image"
                name="seller_listing_image"
                type="url"
                maxLength={500}
                placeholder="https://"
                aria-invalid={!!errors["seller_listing_image"]}
              />
              {errors["seller_listing_image"] && (
                <p className="text-sm text-destructive">{errors["seller_listing_image"]}</p>
              )}
            </div>
            <p className="text-xs text-muted-foreground sm:col-span-2">
              {lang === "rw"
                ? "Ntushyiremo passwords, private keys, seed phrases cyangwa amakuru y'ibanga."
                : lang === "fr"
                  ? "N'incluez aucun mot de passe, clé privée ou phrase de récupération."
                  : "Do not include passwords, private keys or seed phrases."}
            </p>
          </div>
        </>
      )}
      <div className="space-y-1.5">
        <Label htmlFor={`${kind}-message`}>{kind === "brief" ? t.brief.goals : f.message}</Label>
        <Textarea
          id={`${kind}-message`}
          name="message"
          rows={kind === "brief" ? 7 : 5}
          maxLength={3000}
          aria-invalid={!!errors["message"]}
        />
        {errors["message"] && <p className="text-sm text-destructive">{errors["message"]}</p>}
      </div>
      {/* Honeypot for bots: hidden from people and screen readers */}
      <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <label>
          Website
          <input name="website" tabIndex={-1} autoComplete="off" defaultValue="" />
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
      {errors["consent"] && <p className="text-sm text-destructive">{errors["consent"]}</p>}
      {serverError && (
        <p role="alert" className="rounded-md bg-destructive/15 p-3 text-sm text-destructive">
          {serverError}
        </p>
      )}
      <Button type="submit" size="lg" disabled={m.isPending} className="w-full sm:w-auto">
        {m.isPending ? f.sending : f.submit}
      </Button>
    </form>
  );
}
