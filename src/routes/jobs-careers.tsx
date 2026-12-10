import { createFileRoute } from "@tanstack/react-router";
import { BriefcaseBusiness, CheckCircle2, Globe2, ShieldCheck } from "lucide-react";
import { LeadForm } from "@/components/site/LeadForm";
import { PageHeader } from "@/components/site/PageHeader";
import { useI18n } from "@/lib/i18n";
import type { Lang } from "@/lib/i18n-dict";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/jobs-careers")({
  head: () =>
    pageHead(
      "Jobs & Careers | Rwanda AI Sales Agency",
      "Explore career enquiries and submit your skills profile to Rwanda AI Sales Agency. " +
        "Opportunities are reviewed by the agency team; applications do not guarantee employment.",
      { path: "/jobs-careers" },
    ),
  component: JobsCareers,
});

export const JOBS_CAREERS_COPY: Record<
  Lang,
  {
    title: string;
    subtitle: string;
    introTitle: string;
    intro: string;
    principlesTitle: string;
    principles: { title: string; description: string }[];
    transparencyTitle: string;
    transparency: string;
    formTitle: string;
    applicationTipsTitle: string;
    applicationTips: string[];
    safetyTitle: string;
    safetyItems: string[];
  }
> = {
  en: {
    title: "Jobs & Careers",
    subtitle:
      "Connect your skills with future opportunities across digital business, AI, sales, marketing and technology.",
    introTitle: "Introduce yourself to our team",
    intro:
      "Use this form to express interest in current or future work with Rwanda AI Sales Agency. Include your strongest skills, relevant experience, preferred role, location and availability.",
    principlesTitle: "How applications are reviewed",
    principles: [
      {
        title: "Rwanda and worldwide",
        description: "Share your location and the markets where you can work.",
      },
      {
        title: "Skills-first review",
        description: "Tell us about your experience, portfolio, skills and availability.",
      },
      {
        title: "Private review",
        description: "Applications are handled through the agency's existing admin workflow.",
      },
    ],
    transparencyTitle: "Transparent application process",
    transparency:
      "This is an application and interest form, not a live vacancy board. Submission does not guarantee a vacancy, interview, job offer or payment. Never pay a fee to apply through this page.",
    formTitle: "Submit your career enquiry",
    applicationTipsTitle: "Help us review your profile",
    applicationTips: [
      "Name the role or project you are interested in and describe your strongest relevant skills.",
      "Share a portfolio or work-sample link when available, plus your location and realistic availability.",
      "Do not include passwords, private keys, identity-document numbers, bank details or confidential client information.",
    ],
    safetyTitle: "Protect yourself from job scams",
    safetyItems: [
      "Never pay an application, interview, training or recruitment fee to get a job.",
      "Treat requests for crypto deposits, gift cards, OTP codes, passwords or private keys as red flags.",
      "Verify the employer and recruiter through the organisation's official website and independently published contact details.",
      "Do not send identity documents or bank details until you have verified the employer and have a legitimate, documented reason.",
    ],
  },
  fr: {
    title: "Emplois et carrières",
    subtitle:
      "Mettez vos compétences en relation avec de futures opportunités dans le numérique, l'IA, la vente, le marketing et la technologie.",
    introTitle: "Présentez-vous à notre équipe",
    intro:
      "Utilisez ce formulaire pour manifester votre intérêt pour des missions actuelles ou futures avec Rwanda AI Sales Agency. Indiquez vos compétences principales, votre expérience, le poste souhaité, votre lieu de résidence et vos disponibilités.",
    principlesTitle: "Examen des candidatures",
    principles: [
      {
        title: "Rwanda et international",
        description: "Indiquez votre lieu de résidence et les marchés où vous pouvez travailler.",
      },
      {
        title: "Priorité aux compétences",
        description:
          "Présentez votre expérience, votre portfolio, vos compétences et vos disponibilités.",
      },
      {
        title: "Examen confidentiel",
        description:
          "Les candidatures sont traitées dans le processus interne réservé à l'administration.",
      },
    ],
    transparencyTitle: "Un processus transparent",
    transparency:
      "Ce formulaire recueille des candidatures et des manifestations d'intérêt; il ne s'agit pas d'une liste d'offres d'emploi en temps réel. L'envoi ne garantit ni poste, ni entretien, ni offre d'emploi, ni paiement. Ne payez jamais de frais pour postuler sur cette page.",
    formTitle: "Envoyer votre demande professionnelle",
    applicationTipsTitle: "Facilitez l’examen de votre profil",
    applicationTips: [
      "Précisez le rôle ou le type de projet souhaité et décrivez vos compétences les plus pertinentes.",
      "Ajoutez un lien vers votre portfolio ou des exemples de travail si possible, ainsi que votre lieu et vos disponibilités réalistes.",
      "N’incluez pas de mots de passe, clés privées, numéros de pièces d’identité, coordonnées bancaires ni informations confidentielles de clients.",
    ],
    safetyTitle: "Protégez-vous contre les arnaques à l'emploi",
    safetyItems: [
      "Ne payez jamais de frais de candidature, d'entretien, de formation ou de recrutement pour obtenir un emploi.",
      "Méfiez-vous des demandes de dépôt crypto, cartes-cadeaux, codes OTP, mots de passe ou clés privées.",
      "Vérifiez l'employeur et le recruteur sur le site officiel de l'organisation et via des coordonnées publiées indépendamment.",
      "N'envoyez pas de pièces d'identité ni de coordonnées bancaires avant d'avoir vérifié l'employeur et la raison légitime de cette demande.",
    ],
  },
  rw: {
    title: "Akazi n'iterambere ry'umwuga",
    subtitle:
      "Huza ubumenyi bwawe n'amahirwe azaza mu bucuruzi bwo kuri internet, AI, kugurisha, kwamamaza n'ikoranabuhanga.",
    introTitle: "Menyesha ikipe yacu uwo uri we",
    intro:
      "Koresha iyi fishi utumenyeshe ko wifuza gukorana na Rwanda AI Sales Agency ubu cyangwa mu gihe kizaza. Vuga ubumenyi ufite, uburambe, akazi wifuza, aho uherereye n'igihe ushobora gukorera.",
    principlesTitle: "Uko ubusabe busuzumwa",
    principles: [
      {
        title: "Mu Rwanda no ku rwego mpuzamahanga",
        description: "Vuga aho uherereye n'amasoko ushobora gukoreramo.",
      },
      {
        title: "Dushingira ku bumenyi",
        description: "Tumenyeshe uburambe, portfolio, ubumenyi n'igihe ushobora gukorera.",
      },
      {
        title: "Isuzuma ririnzwe",
        description: "Ubusabe busuzumwa binyuze mu mikorere y'ubuyobozi bw'ikigo.",
      },
    ],
    transparencyTitle: "Uburyo bunoze kandi busobanutse",
    transparency:
      "Iyi ni fishi yo kugaragaza ko wifuza akazi; si urutonde rw'imyanya y'akazi ihora ivugururwa. Kohereza ubusabe ntibivuze ko uhabwa akazi, ikiganiro, amasezerano cyangwa amafaranga. Ntuzigere wishyura amafaranga yo gusaba akazi ukoresheje uru rupapuro.",
    formTitle: "Ohereza ubusabe bw'akazi",
    applicationTipsTitle: "Dufashe gusuzuma umwirondoro wawe",
    applicationTips: [
      "Vuga akazi cyangwa umushinga wifuza, unagaragaze ubumenyi bwawe bujyanye na byo.",
      "Niba bishoboka, shyiraho link y’akazi wakoze cyangwa portfolio, aho uherereye n’igihe ushobora gukorera koko.",
      "Ntushyiremo amagambo y’ibanga, private keys, nimero z’indangamuntu, amakuru ya banki cyangwa amakuru y’ibanga y’abakiriya.",
    ],
    safetyTitle: "Irinde abatekamutwe biyitirira abatanga akazi",
    safetyItems: [
      "Ntuzigere wishyura amafaranga yo gusaba akazi, ikizamini, amahugurwa cyangwa gushaka abakozi.",
      "Gusabwa kubitsa crypto, kugura gift cards, gutanga OTP, ijambo ry'ibanga cyangwa private key ni ikimenyetso cy'ubutekamutwe.",
      "Banza ugenzure umukoresha n'ushaka kuguha akazi ukoresheje urubuga rwemewe n'andi makuru y'itumanaho yigenga.",
      "Ntutange indangamuntu cyangwa amakuru ya banki utarabanje kugenzura umukoresha n'impamvu yemewe yo kuyasaba.",
    ],
  },
};

const icons = [Globe2, BriefcaseBusiness, ShieldCheck];

function JobsCareers() {
  const { lang } = useI18n();
  const t = JOBS_CAREERS_COPY[lang];
  return (
    <>
      <PageHeader title={t.title} subtitle={t.subtitle} />
      <section className="mx-auto grid max-w-6xl gap-8 px-4 py-12 lg:grid-cols-[1fr_1.1fr]">
        <div>
          <div className="flex size-12 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <BriefcaseBusiness className="size-6" />
          </div>
          <h2 className="mt-5 text-2xl font-bold">{t.introTitle}</h2>
          <p className="mt-3 text-muted-foreground">{t.intro}</p>
          <h3 className="mt-6 font-semibold">{t.principlesTitle}</h3>
          <div className="mt-4 space-y-4">
            {t.principles.map(({ title, description }, index) => {
              const Icon = icons[index];
              return (
                <div key={title} className="flex gap-3">
                  <Icon className="mt-1 size-5 shrink-0 text-primary" />
                  <div>
                    <h4 className="font-semibold">{title}</h4>
                    <p className="text-sm text-muted-foreground">{description}</p>
                  </div>
                </div>
              );
            })}
          </div>
          <div className="mt-7 rounded-xl border border-border bg-card p-4 text-sm">
            <div className="flex items-center gap-2 font-semibold">
              <CheckCircle2 className="size-4 text-primary" />
              {t.transparencyTitle}
            </div>
            <p className="mt-2 text-muted-foreground">{t.transparency}</p>
          </div>
          <div className="mt-6 rounded-xl border border-border p-4">
            <h3 className="font-semibold">{t.applicationTipsTitle}</h3>
            <ul className="mt-3 list-disc space-y-2 pl-5 text-sm text-muted-foreground">
              {t.applicationTips.map((tip) => (
                <li key={tip}>{tip}</li>
              ))}
            </ul>
          </div>
          <div
            role="note"
            className="mt-4 rounded-xl border border-amber-500/40 bg-amber-500/5 p-4"
          >
            <h3 className="font-semibold">{t.safetyTitle}</h3>
            <ul className="mt-3 list-disc space-y-2 pl-5 text-sm text-muted-foreground">
              {t.safetyItems.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
        </div>
        <div>
          <h2 className="mb-4 text-xl font-semibold">{t.formTitle}</h2>
          <LeadForm kind="enquiry" defaultService="jobs-careers" />
        </div>
      </section>
    </>
  );
}
