import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { DICTS, LANGS, type Dict, type Lang } from "./i18n-dict";

type Ctx = {
  lang: Lang;
  t: Dict;
  setLang: (l: Lang) => void;
};
const LangContext = createContext<Ctx>({
  lang: "en",
  t: DICTS.en,
  setLang: () => {},
});
const KEY = "raisa-lang";

function isLang(value: string | null): value is Lang {
  return value !== null && (LANGS as readonly string[]).includes(value);
}

function readStoredLang(): Lang | null {
  try {
    const value = window.localStorage.getItem(KEY);
    return isLang(value) ? value : null;
  } catch {
    // Storage can be disabled by browser privacy settings or security policies.
    return null;
  }
}

function persistLang(lang: Lang) {
  try {
    window.localStorage.setItem(KEY, lang);
  } catch {
    // Language switching must still work for the current session without storage.
  }
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>("en");

  useEffect(() => {
    const saved = readStoredLang();
    if (saved) setLangState(saved);

    const syncLanguage = (event: StorageEvent) => {
      if (event.key !== KEY) return;
      if (isLang(event.newValue)) setLangState(event.newValue);
      else if (event.newValue === null) setLangState("en");
    };

    window.addEventListener("storage", syncLanguage);
    return () => window.removeEventListener("storage", syncLanguage);
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const setLang = useCallback((nextLang: Lang) => {
    setLangState(nextLang);
    persistLang(nextLang);
  }, []);

  return (
    <LangContext.Provider value={{ lang, t: DICTS[lang], setLang }}>
      {children}
    </LangContext.Provider>
  );
}

export const useI18n = () => useContext(LangContext);
