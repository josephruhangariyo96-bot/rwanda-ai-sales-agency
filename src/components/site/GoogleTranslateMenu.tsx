const GOOGLE_TRANSLATE_LANGUAGES = [
  ["ar", "العربية"],
  ["am", "አማርኛ"],
  ["bn", "বাংলা"],
  ["zh-CN", "中文（简体）"],
  ["zh-TW", "中文（繁體）"],
  ["nl", "Nederlands"],
  ["de", "Deutsch"],
  ["el", "Ελληνικά"],
  ["es", "Español"],
  ["fa", "فارسی"],
  ["hi", "हिन्दी"],
  ["id", "Bahasa Indonesia"],
  ["it", "Italiano"],
  ["ja", "日本語"],
  ["ko", "한국어"],
  ["sw", "Kiswahili"],
  ["ln", "Lingála"],
  ["ms", "Bahasa Melayu"],
  ["ne", "नेपाली"],
  ["pl", "Polski"],
  ["pt", "Português"],
  ["ru", "Русский"],
  ["so", "Soomaali"],
  ["tr", "Türkçe"],
  ["uk", "Українська"],
  ["ur", "اردو"],
  ["vi", "Tiếng Việt"],
  ["yo", "Yorùbá"],
  ["zu", "isiZulu"],
  ["ha", "Hausa"],
  ["th", "ไทย"],
  ["sv", "Svenska"],
] as const;

export function GoogleTranslateMenu() {
  const translatePage = (language: string) => {
    const target = new URL("https://translate.google.com/translate");
    target.searchParams.set("sl", "auto");
    target.searchParams.set("tl", language);
    target.searchParams.set("u", window.location.href);
    window.location.assign(target.toString());
  };

  return (
    <details className="relative">
      <summary
        aria-label="Other languages — Google Translate"
        className="cursor-pointer list-none rounded-full border border-border px-2.5 py-1.5 text-xs font-semibold text-muted-foreground hover:bg-accent hover:text-foreground [&::-webkit-details-marker]:hidden"
      >
        Other languages
      </summary>
      <div
        className="absolute right-0 top-full z-[80] mt-2 grid max-h-[min(70dvh,28rem)] w-64 grid-cols-2 gap-1 overflow-y-auto rounded-xl border border-border bg-background p-2 shadow-xl"
      >
        <p className="col-span-2 px-2 py-1 text-xs text-muted-foreground">
          Translate this page with Google
        </p>
        {GOOGLE_TRANSLATE_LANGUAGES.map(([code, label]) => (
          <button
            key={code}
            type="button"
            onClick={() => translatePage(code)}
            className="rounded-md px-2 py-2 text-left text-sm hover:bg-accent"
          >
            {label}
          </button>
        ))}
      </div>
    </details>
  );
}
