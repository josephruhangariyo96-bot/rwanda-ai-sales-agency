import type { Lang } from "@/lib/i18n-dict";

export function getLeadServiceOptionLabels(lang: Lang) {
  const labels = {
    en: {
      sellerOptionLabel: "Seller application (Admin review)",
      jobsOptionLabel: "Jobs & Careers",
    },
    fr: {
      sellerOptionLabel: "Candidature vendeur (examen par l’administration)",
      jobsOptionLabel: "Emplois et carrières",
    },
    rw: {
      sellerOptionLabel: "Ubusabe bw’umucuruzi (busuzumwa na Admin)",
      jobsOptionLabel: "Akazi n'iterambere ry'umwuga",
    },
  } satisfies Record<Lang, { sellerOptionLabel: string; jobsOptionLabel: string }>;

  return labels[lang];
}
