import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState, type FormEvent } from "react";
import { BriefcaseBusiness, CheckCircle2, LockKeyhole } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { PageHeader } from "@/components/site/PageHeader";
import { useI18n } from "@/lib/i18n";
import { publicConfigQuery } from "@/lib/queries";
import {
  createJobsEmployerRegistration,
  lookupJobsEmployerRegistration,
  submitJobsEmployerJobDetails,
  submitPaymentProof,
  submitCryptoProof,
} from "@/lib/public.functions";
import { jobsEmployerDetailsSchema, jobsEmployerRegistrationSchema } from "@/lib/schemas";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/jobs-employers")({
  head: () =>
    pageHead(
      "Employer registration · Jobs & Careers",
      "Employers register a selected candidate with a one-time $1 fee. Job details unlock only after manual payment verification.",
      { path: "/jobs-employers", noindex: true },
    ),
  loader: ({ context }) => context.queryClient.ensureQueryData(publicConfigQuery),
  component: JobsEmployerPortal,
});

const inputClass = "flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm";
// prettier-ignore
const copy = {
  en: {
    title: "Employer portal",
    subtitle: "Select your candidate, complete the one-time registration payment, then submit the job details.",
    selected: "Selected candidate",
    employer: "Employer contact",
    name: "Employer full name",
    email: "Employer email",
    phone: "Employer phone (optional)",
    company: "Company / organization (optional)",
    candidate: "Candidate full name",
    candidateEmail: "Candidate email used on their free application",
    candidatePhone: "Candidate phone (optional)",
    method: "Payment method",
    momo: "MTN Mobile Money",
    crypto: "USDT · TRON (TRC20)",
    fee: "One-time registration fee: $1 USD",
    note: "This fee is paid once after you have selected a candidate. Candidates apply for free. It is not a salary deduction or recurring subscription.",
    consent: "I agree to the privacy policy and confirm that I selected this candidate.",
    create: "Create $1 payment request",
    created: "Payment request created",
    reference: "Payment reference",
    instructions: "Submit payment proof below. The team will manually verify it before job details are unlocked.",
    momoNumber: "MTN MoMo number used to pay",
    transaction: "MoMo transaction ID",
    txHash: "USDT TRC20 transaction hash",
    proof: "Submit payment proof",
    lookup: "Already have a reference? Check payment status",
    ref: "Payment reference",
    check: "Check status",
    pending: "Payment is awaiting manual verification. Job details remain locked.",
    verified: "Payment verified. You can now submit your job details.",
    locked: "Job details are locked until the $1 payment is verified.",
    jobTitle: "Job title",
    location: "Job location",
    type: "Employment type",
    full: "Full time",
    part: "Part time",
    contract: "Contract",
    temporary: "Temporary",
    internship: "Internship",
    description: "Job description",
    requirements: "Required skills and qualifications",
    salary: "Salary range (optional)",
    deadline: "Application deadline (optional)",
    instructionsJob: "How candidates should apply (optional)",
    submitJob: "Submit job details",
    done: "Job details submitted successfully. The agency team will review them.",
    error: "Could not complete this step. Check the details and try again.",
    required: "Please complete all required fields.",
    wallet: "Receiving wallet",
    noWallet: "USDT payments are not currently enabled. Choose MTN Mobile Money.",
    momoDestination: "Send the $1 payment to this MTN MoMo account:",
    momoUnavailable: "MTN MoMo receiving details are not configured. Contact the agency before sending money.",
    proofSent: "Payment proof submitted. Refresh the status after the team reviews it.",
  },
  fr: {
    title: "Espace employeur",
    subtitle: "Sélectionnez votre candidat, payez les frais uniques, puis soumettez les détails du poste.",
    selected: "Candidat sélectionné",
    employer: "Coordonnées de l'employeur",
    name: "Nom complet de l'employeur",
    email: "E-mail de l'employeur",
    phone: "Téléphone (facultatif)",
    company: "Entreprise / organisation (facultatif)",
    candidate: "Nom complet du candidat",
    candidateEmail: "E-mail utilisé dans sa candidature gratuite",
    candidatePhone: "Téléphone du candidat (facultatif)",
    method: "Mode de paiement",
    momo: "MTN Mobile Money",
    crypto: "USDT · TRON (TRC20)",
    fee: "Frais uniques d'inscription : 1 USD",
    note: "Payables une seule fois après sélection du candidat. Les candidatures restent gratuites. Aucun prélèvement sur le salaire ni abonnement.",
    consent: "J'accepte la politique de confidentialité et confirme avoir sélectionné ce candidat.",
    create: "Créer le paiement de 1 USD",
    created: "Demande de paiement créée",
    reference: "Référence de paiement",
    instructions: "Envoyez la preuve de paiement ci-dessous. La vérification est manuelle avant le déblocage du formulaire.",
    momoNumber: "Numéro MTN MoMo utilisé",
    transaction: "Identifiant de transaction MoMo",
    txHash: "Hash de transaction USDT TRC20",
    proof: "Envoyer la preuve de paiement",
    lookup: "Vous avez déjà une référence ? Vérifier le statut",
    ref: "Référence de paiement",
    check: "Vérifier",
    pending: "Paiement en attente de vérification manuelle. Le formulaire reste verrouillé.",
    verified: "Paiement vérifié. Vous pouvez soumettre les détails du poste.",
    locked: "Les détails du poste sont verrouillés jusqu'à la vérification du paiement de 1 USD.",
    jobTitle: "Intitulé du poste",
    location: "Lieu de travail",
    type: "Type d'emploi",
    full: "Temps plein",
    part: "Temps partiel",
    contract: "Contrat",
    temporary: "Temporaire",
    internship: "Stage",
    description: "Description du poste",
    requirements: "Compétences et qualifications requises",
    salary: "Fourchette salariale (facultatif)",
    deadline: "Date limite (facultatif)",
    instructionsJob: "Instructions de candidature (facultatif)",
    submitJob: "Soumettre le poste",
    done: "Les détails du poste ont été soumis. L'équipe va les examiner.",
    error: "Impossible de terminer cette étape. Vérifiez les informations.",
    required: "Veuillez remplir les champs obligatoires.",
    wallet: "Portefeuille de réception",
    noWallet: "Les paiements USDT ne sont pas activés. Choisissez MTN Mobile Money.",
    momoDestination: "Envoyez le paiement de 1 USD vers ce compte MTN MoMo :",
    momoUnavailable: "Les coordonnées MTN MoMo ne sont pas configurées. Contactez l'agence avant tout paiement.",
    proofSent: "Preuve envoyée. Vérifiez le statut après examen par l'équipe.",
  },
  rw: {
    title: "Urubuga rw'abatanga akazi",
    subtitle: "Hitamo umukandida, wishyure amafaranga yo kwiyandikisha rimwe, hanyuma utange ibisobanuro by'akazi.",
    selected: "Umukandida wahisemo",
    employer: "Amakuru y'ugutanga akazi",
    name: "Amazina y'ugutanga akazi",
    email: "Imeyili y'ugutanga akazi",
    phone: "Telefoni (si ngombwa)",
    company: "Ikigo / umuryango (si ngombwa)",
    candidate: "Amazina y'umukandida",
    candidateEmail: "Imeyili yakoresheje asaba akazi ku buntu",
    candidatePhone: "Telefoni y'umukandida (si ngombwa)",
    method: "Uburyo bwo kwishyura",
    momo: "MTN Mobile Money",
    crypto: "USDT · TRON (TRC20)",
    fee: "Amafaranga yo kwiyandikisha rimwe: $1 USD",
    note: "Yishyurwa rimwe gusa umaze guhitamo umukandida. Abasaba akazi ntibishyura. Ntabwo ari amafaranga akurwa ku mushahara cyangwa ayo buri kwezi.",
    consent: "Nemeye politiki y'ibanga kandi ndemeza ko nahisemo uyu mukandida.",
    create: "Kora ubusabe bwo kwishyura $1",
    created: "Ubusabe bwo kwishyura bwakozwe",
    reference: "Nomero y'ubwishyu",
    instructions: "Ohereza icyemezo cy'ubwishyu hano hasi. Admin azabanza kugenzura ubwishyu mbere yo gufungura ifishi y'akazi.",
    momoNumber: "Nomero ya MTN MoMo wakoresheje",
    transaction: "Nomero y'ikorwa rya MoMo",
    txHash: "Hash y'ubwishyu bwa USDT TRC20",
    proof: "Ohereza icyemezo cy'ubwishyu",
    lookup: "Usanzwe ufite nomero? Reba uko ubwishyu buhagaze",
    ref: "Nomero y'ubwishyu",
    check: "Reba uko bihagaze",
    pending: "Ubwishyu buracyategereje kugenzurwa na admin. Ifishi y'akazi irafunze.",
    verified: "Ubwishyu bwemejwe. Ushobora gutanga amakuru y'akazi.",
    locked: "Amakuru y'akazi afunguka ari uko ubwishyu bwa $1 bwemejwe.",
    jobTitle: "Izina ry'akazi",
    location: "Aho akazi kazakorerwa",
    type: "Ubwoko bw'akazi",
    full: "Igihe cyose",
    part: "Igice cy'igihe",
    contract: "Amasezerano",
    temporary: "By'igihe gito",
    internship: "Stage",
    description: "Ibisobanuro by'akazi",
    requirements: "Ubumenyi n'ibyangombwa bisabwa",
    salary: "Umushahara (si ngombwa)",
    deadline: "Itariki ntarengwa (si ngombwa)",
    instructionsJob: "Uko abantu basaba akazi (si ngombwa)",
    submitJob: "Ohereza amakuru y'akazi",
    done: "Amakuru y'akazi yoherejwe. Ikipe y'ikigo izayasuzuma.",
    error: "Ntibyashobotse kurangiza iki gikorwa. Ongera urebe amakuru.",
    required: "Uzuza ibisabwa byose.",
    wallet: "Aderesi yakira amafaranga",
    noWallet: "USDT ntirakoreshwa ubu. Hitamo MTN Mobile Money.",
    momoDestination: "Ohereza $1 kuri iyi konti ya MTN MoMo:",
    momoUnavailable: "Nomero yakira MTN MoMo ntirashyirwaho. Banza ubaze ikigo mbere yo kohereza amafaranga.",
    proofSent: "Icyemezo cy'ubwishyu cyoherejwe. Ongera urebe uko buhagaze nyuma y'isuzuma.",
  },
};

// prettier-ignore
function JobsEmployerPortal() {
  const { lang } = useI18n();
  const t = copy[lang];
  const { data: config } = useSuspenseQuery(publicConfigQuery);
  const createRegistration = useServerFn(createJobsEmployerRegistration);
  const lookupRegistration = useServerFn(lookupJobsEmployerRegistration);
  const submitDetails = useServerFn(submitJobsEmployerJobDetails);
  const sendMomoProof = useServerFn(submitPaymentProof);
  const sendCryptoProof = useServerFn(submitCryptoProof);
  const [registration, setRegistration] = useState<{ reference: string; email: string; method: "momo" | "crypto" } | null>(null);
  const [verified, setVerified] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [lookupReference, setLookupReference] = useState("");
  const [lookupEmail, setLookupEmail] = useState("");

  const create = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault(); setMessage("");
    const raw = Object.fromEntries(new FormData(e.currentTarget).entries()) as Record<string,string>;
    const parsed = jobsEmployerRegistrationSchema.safeParse({ ...raw, consent, website: "" });
    if (!parsed.success) { setMessage(t.required); return; }
    setBusy(true);
    try {
      const result = await createRegistration({ data: parsed.data });
      if (!result.ok || !result.reference) { setMessage(t.error); return; }
      const next = { reference: result.reference, email: parsed.data.employerEmail.toLowerCase(), method: parsed.data.method };
      setRegistration(next); setLookupReference(next.reference); setLookupEmail(next.email);
      setMessage(t.instructions);
    } catch { setMessage(t.error); } finally { setBusy(false); }
  };

  const lookup = async (e?: FormEvent) => {
    e?.preventDefault(); setMessage(""); setBusy(true);
    try {
      const result = await lookupRegistration({ data: { reference: lookupReference, email: lookupEmail } });
      if (!result.ok || !result.reference || !result.method) { setMessage(t.error); return; }
      const next = { reference: result.reference, email: lookupEmail.toLowerCase(), method: result.method };
      setRegistration(next);
      setVerified(result.payment_status === "verified");
      setSubmitted(result.registration_status === "submitted");
      setMessage(result.payment_status === "verified" ? t.verified : t.pending);
    } catch { setMessage(t.error); } finally { setBusy(false); }
  };

  const sendProof = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault(); if (!registration) return; setMessage(""); setBusy(true);
    const raw = Object.fromEntries(new FormData(e.currentTarget).entries()) as Record<string,string>;
    try {
      const result = registration.method === "momo"
        ? await sendMomoProof({ data: { reference: registration.reference, email: registration.email, payerMomoNumber: raw.payerMomoNumber ?? "", transactionId: raw.transactionId ?? "" } })
        : await sendCryptoProof({ data: { reference: registration.reference, email: registration.email, txHash: raw.txHash ?? "" } });
      if (!result.ok) { setMessage(t.error); return; }
      setMessage(t.proofSent);
    } catch { setMessage(t.error); } finally { setBusy(false); }
  };

  const submitJob = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault(); if (!registration) return; setMessage(""); setBusy(true);
    const raw = Object.fromEntries(new FormData(e.currentTarget).entries()) as Record<string,string>;
    const parsed = jobsEmployerDetailsSchema.safeParse({
      reference: registration.reference, email: registration.email,
      jobTitle: raw.jobTitle, jobLocation: raw.jobLocation, employmentType: raw.employmentType,
      jobDescription: raw.jobDescription, jobRequirements: raw.jobRequirements,
      salaryRange: raw.salaryRange, applicationDeadline: raw.applicationDeadline,
      applicationInstructions: raw.applicationInstructions,
    });
    if (!parsed.success) { setMessage(t.required); setBusy(false); return; }
    try {
      const result = await submitDetails({ data: parsed.data });
      if (!result.ok) { setMessage(t.error); return; }
      setSubmitted(true); setMessage(t.done);
    } catch { setMessage(t.error); } finally { setBusy(false); }
  };

  const field = (name: string, label: string, type = "text", required = false) => (
    <div className="space-y-1.5">
      <Label htmlFor={name}>{label}</Label>
      <Input id={name} name={name} type={type} required={required} maxLength={255} />
    </div>
  );

  return (
    <>
      <PageHeader title={t.title} subtitle={t.subtitle} />
      <main className="mx-auto max-w-4xl space-y-7 px-4 py-10">
        <div className="rounded-xl border border-primary/30 bg-primary/5 p-4">
          <div className="flex items-center gap-2 font-semibold"><BriefcaseBusiness className="size-5" />{t.fee}</div>
          <p className="mt-2 text-sm text-muted-foreground">{t.note}</p>
        </div>
        {message && <p role="status" className="rounded-lg border border-border bg-card p-3 text-sm">{message}</p>}
        {!registration && (
          <form onSubmit={create} className="space-y-5 rounded-2xl border border-border bg-card p-5">
            <h2 className="text-xl font-semibold">{t.employer}</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              {field("employerName", t.name, "text", true)}
              {field("employerEmail", t.email, "email", true)}
              {field("employerPhone", t.phone, "tel")}
              {field("companyName", t.company)}
            </div>
            <h2 className="pt-2 text-xl font-semibold">{t.selected}</h2>
            <p className="text-sm text-muted-foreground">Enter the details of the person you have already selected from the free applicant process.</p>
            <div className="grid gap-4 sm:grid-cols-2">
              {field("candidateName", t.candidate, "text", true)}
              {field("candidateEmail", t.candidateEmail, "email", true)}
              {field("candidatePhone", t.candidatePhone, "tel")}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="method">{t.method}</Label>
              <select id="method" name="method" className={inputClass} defaultValue="momo">
                <option value="momo">{t.momo}</option>
                {config.crypto.enabled && <option value="crypto">{t.crypto}</option>}
              </select>
              {!config.crypto.enabled && <p className="text-xs text-muted-foreground">{t.noWallet}</p>}
            </div>
            <label className="flex items-start gap-2 text-sm">
              <Checkbox checked={consent} onCheckedChange={(value) => setConsent(value === true)} />
              <span>{t.consent}</span>
            </label>
            <Button type="submit" disabled={busy || !consent}>{busy ? "…" : t.create}</Button>
          </form>
        )}
        {registration && (
          <section className="space-y-5 rounded-2xl border border-border bg-card p-5">
            <h2 className="text-xl font-semibold">{t.created}</h2>
            <p className="text-sm">{t.reference}: <strong className="select-all">{registration.reference}</strong></p>
            <p className="text-sm text-muted-foreground">{t.instructions}</p>
            {registration.method === "momo" && (
              <div className="rounded-xl border border-primary/30 bg-primary/5 p-4 text-sm">
                <p className="font-semibold">{t.momoDestination}</p>
                {config.momo.number ? (
                  <p className="mt-2 font-mono text-lg font-bold">{config.momo.number} · {config.momo.accountName ?? ""}</p>
                ) : (
                  <p className="mt-2 text-destructive">{t.momoUnavailable}</p>
                )}
                {config.momo.rate && <p className="mt-1 text-muted-foreground">Approx. {Math.round(config.momo.rate).toLocaleString()} RWF.</p>}
              </div>
            )}
            {registration.method === "crypto" && config.crypto.wallet && (
              <p className="break-all text-sm">{t.wallet}: <strong>{config.crypto.wallet}</strong></p>
            )}
            <form onSubmit={sendProof} className="space-y-4">
              {registration.method === "momo" ? (
                <>
                  {field("payerMomoNumber", t.momoNumber, "tel", true)}
                  {field("transactionId", t.transaction, "text", true)}
                </>
              ) : field("txHash", t.txHash, "text", true)}
              <Button type="submit" disabled={busy}>{t.proof}</Button>
            </form>
          </section>
        )}
        <section className="space-y-4 rounded-2xl border border-border bg-card p-5">
          <h2 className="text-xl font-semibold">{t.lookup}</h2>
          <form onSubmit={lookup} className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5"><Label htmlFor="lookupReference">{t.ref}</Label><Input id="lookupReference" value={lookupReference} onChange={(e) => setLookupReference(e.target.value.toUpperCase())} required /></div>
            <div className="space-y-1.5"><Label htmlFor="lookupEmail">{t.email}</Label><Input id="lookupEmail" type="email" value={lookupEmail} onChange={(e) => setLookupEmail(e.target.value)} required /></div>
            <Button type="submit" disabled={busy} className="sm:col-span-2">{t.check}</Button>
          </form>
        </section>
        {verified && !submitted && (
          <section className="space-y-4 rounded-2xl border border-success/40 bg-success/5 p-5">
            <div className="flex items-center gap-2 font-semibold"><CheckCircle2 className="size-5 text-success" />{t.verified}</div>
            <form onSubmit={submitJob} className="space-y-4">
              {field("jobTitle", t.jobTitle, "text", true)}
              {field("jobLocation", t.location, "text", true)}
              <div className="space-y-1.5"><Label htmlFor="employmentType">{t.type}</Label><select id="employmentType" name="employmentType" className={inputClass} required><option value="full_time">{t.full}</option><option value="part_time">{t.part}</option><option value="contract">{t.contract}</option><option value="temporary">{t.temporary}</option><option value="internship">{t.internship}</option></select></div>
              <div className="space-y-1.5"><Label htmlFor="jobDescription">{t.description}</Label><Textarea id="jobDescription" name="jobDescription" rows={5} minLength={30} maxLength={5000} required /></div>
              <div className="space-y-1.5"><Label htmlFor="jobRequirements">{t.requirements}</Label><Textarea id="jobRequirements" name="jobRequirements" rows={4} minLength={10} maxLength={3000} required /></div>
              {field("salaryRange", t.salary)}
              {field("applicationDeadline", t.deadline, "date")}
              <div className="space-y-1.5"><Label htmlFor="applicationInstructions">{t.instructionsJob}</Label><Textarea id="applicationInstructions" name="applicationInstructions" rows={3} maxLength={2000} /></div>
              <Button type="submit" disabled={busy}>{t.submitJob}</Button>
            </form>
          </section>
        )}
        {submitted && <div role="status" className="rounded-xl border border-success/40 bg-success/10 p-5"><CheckCircle2 className="size-6 text-success" /><p className="mt-2 font-semibold">{t.done}</p></div>}
        {!verified && registration && <div className="flex items-center gap-2 text-sm text-muted-foreground"><LockKeyhole className="size-4" />{t.locked}</div>}
      </main>
    </>
  );
}
