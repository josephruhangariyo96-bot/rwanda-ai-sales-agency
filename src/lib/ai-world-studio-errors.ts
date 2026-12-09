import type { Lang } from "@/lib/i18n-dict";

const messages: Record<Lang, Record<string, string>> = {
  en: {
    not_configured: "AI generation is not configured. Ask the site administrator to configure OpenRouter or Gemini.",
    openrouter_access_denied: "OpenRouter rejected its API key or account access. The administrator should check the key, account limits and model access.",
    gemini_access_denied: "Google Gemini rejected its API key or project access. The administrator should check the key, enabled API and project restrictions.",
    openai_access_denied: "The configured AI provider rejected authentication. The administrator should check its credentials.",
    gateway_access_denied: "The configured AI gateway rejected authentication. The administrator should check its credentials.",
    rate_limited: "Usage limit reached. Please wait one minute and try again.",
    credits: "The AI service has reached its available usage budget. Please try again later.",
    provider_busy: "The AI service is busy. Please wait a moment and try again.",
  },
  fr: {
    not_configured: "La génération IA n'est pas configurée. Demandez à l'administrateur de configurer OpenRouter ou Gemini.",
    openrouter_access_denied: "OpenRouter a refusé la clé API ou l'accès au compte. L'administrateur doit vérifier la clé, les limites du compte et l'accès au modèle.",
    gemini_access_denied: "Google Gemini a refusé la clé API ou l'accès au projet. L'administrateur doit vérifier la clé, l'API activée et les restrictions du projet.",
    openai_access_denied: "Le fournisseur IA configuré a refusé l'authentification. L'administrateur doit vérifier ses identifiants.",
    gateway_access_denied: "La passerelle IA configurée a refusé l'authentification. L'administrateur doit vérifier ses identifiants.",
    rate_limited: "Limite d'utilisation atteinte. Veuillez patienter une minute avant de réessayer.",
    credits: "Le budget disponible du service IA est épuisé. Veuillez réessayer plus tard.",
    provider_busy: "Le service IA est occupé. Veuillez patienter un instant avant de réessayer.",
  },
  rw: {
    not_configured: "Gukoresha AI ntibirategurwa. Saba umuyobozi w'urubuga gushyiraho OpenRouter cyangwa Gemini.",
    openrouter_access_denied: "OpenRouter yanze API key cyangwa uburenganzira bwa konti. Umuyobozi agomba kugenzura key, imikoreshereze ya konti n'uburenganzira bwo gukoresha model.",
    gemini_access_denied: "Google Gemini yanze API key cyangwa uburenganzira bw'umushinga. Umuyobozi agomba kugenzura key, API yafunguwe n'imbogamizi z'umushinga.",
    openai_access_denied: "Serivisi ya AI yashyizweho yanze kwemeza uburenganzira. Umuyobozi agomba kugenzura amakuru yayo yo kwinjira.",
    gateway_access_denied: "AI gateway yashyizweho yanze kwemeza uburenganzira. Umuyobozi agomba kugenzura amakuru yayo yo kwinjira.",
    rate_limited: "Umubare w'ibikorwa wemerewe ugeze ku rugero ntarengwa. Tegereza umunota umwe wongere ugerageze.",
    credits: "Ingengo y'imikoreshereze ya serivisi ya AI irangiye. Ongera ugerageze nyuma.",
    provider_busy: "Serivisi ya AI irahuze. Tegereza gato wongere ugerageze.",
  },
};

export function getStudioProviderErrorMessage(lang: Lang, code: string): string {
  return messages[lang][code] ??
    (lang === "rw"
      ? "AI ntiyashoboye gutanga igisubizo. Ongera ugerageze nyuma."
      : lang === "fr"
        ? "La génération IA a échoué. Veuillez réessayer plus tard."
        : "AI generation could not be completed. Please try again later.");
}
