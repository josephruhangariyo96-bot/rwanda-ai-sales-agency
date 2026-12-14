export type SupportedLanguage = "en" | "fr" | "rw";

const LANGUAGE_GUIDANCE: Record<SupportedLanguage, string> = {
  en: "Write clear, natural English. Keep terminology consistent and avoid unnecessary jargon.",
  fr: "Rédigez dans un français naturel, correct et fluide. Respectez la grammaire et évitez les anglicismes inutiles.",
  rw: [
    "Andika mu Kinyarwanda gisanzwe, cy'umwimerere, cyumvikana kandi cyubahiriza ikibonezamvugo.",
    "Irinde guhindura amagambo y'Icyongereza uko yakabaye igihe hari ijambo risanzwe ry'Ikinyarwanda rikoreshwa.",
    "Ntukavange Ikinyarwanda n'Icyongereza cyangwa Igifaransa mu nteruro imwe keretse izina ry'ikoranabuhanga ridafite ubusobanuro busanzwe.",
    "Koresha interuro ngufi, zubahiriza iyubakanteruro; hitamo amagambo asobanutse aho gukoresha imvugo y'ubuhinduzi bw'ijambo ku rindi.",
    "Niba ijambo rya tekiniki ridafite ubusobanuro bwemewe, urisobanure mu Kinyarwanda ku nshuro ya mbere, hanyuma ukoreshe ijambo rimwe mu nyandiko yose.",
    "Ntuhimbe amakuru, ibiciro, amasezerano, imibare, amazina cyangwa ibisubizo.",
  ].join(" "),
};

export function getAiLanguageGuidance(language: SupportedLanguage): string {
  return LANGUAGE_GUIDANCE[language];
}
