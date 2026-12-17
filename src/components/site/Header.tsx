import { Link } from "@tanstack/react-router";
import { ChevronDown, Menu } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useI18n } from "@/lib/i18n";
import { LANGS, LANG_LABELS, LANG_NAMES } from "@/lib/i18n-dict";
import { WHATSAPP_URL } from "@/lib/contact";
import { LogoMark } from "./Logo";
import { WhatsAppIcon } from "./WhatsAppIcon";

export function LanguageSwitcher() {
  const { lang, setLang, t } = useI18n();
  return (
    <div
      role="group"
      aria-label={t.nav.language}
      className="flex rounded-full border border-border bg-card p-0.5"
    >
      {LANGS.map((l) => (
        <button
          key={l}
          type="button"
          onClick={() => setLang(l)}
          aria-pressed={lang === l}
          aria-label={LANG_NAMES[l]}
          className={`rounded-full px-2.5 py-1 text-xs font-semibold transition-colors ${lang === l ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}
        >
          {LANG_LABELS[l]}
        </button>
      ))}
    </div>
  );
}

export function Header() {
  const { t } = useI18n();

  const modules = [
    { to: "/business-hub", label: "AI Africa Business Hub" },
    { to: "/ai-world-studio", label: "AI World Studio" },
    { to: "/ai-market", label: "AI Market" },
    { to: "/wallet", label: "Member Wallet / P2P" },
    { to: "/crypto-harvest-hub", label: "Crypto Harvest Hub" },
  ] as const;

  const exploreLinks = [
    { to: "/services", label: t.nav.services },
    { to: "/pricing", label: t.nav.pricing },
    { to: "/how-it-works", label: t.nav.how },
    { to: "/crypto-market", label: "Crypto AI Market" },
    { to: "/crypto-contracts", label: "Crypto Mining Contracts" },
    { to: "/jobs-careers", label: "Jobs & Careers" },
    { to: "/daily-morning", label: "Daily Morning" },
    { to: "/studio", label: t.nav.studio },
    { to: "/about", label: t.nav.about },
    { to: "/contact", label: t.nav.contact },
  ] as const;

  return (
    <header className="sticky top-0 z-40 border-b border-border/60 bg-background/95 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-3 px-4">
        <Link to="/" className="flex min-w-0 shrink-0 items-center gap-2">
          <LogoMark className="size-8 shrink-0" />
          <span className="truncate font-display text-sm font-bold sm:text-base">
            Rwanda AI Sales Agency
          </span>
        </Link>

        <nav aria-label="Main" className="ml-auto hidden items-center gap-1 xl:flex">
          {modules.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              className="whitespace-nowrap rounded-md px-2.5 py-2 text-sm text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
              activeProps={{ className: "bg-accent text-foreground font-semibold" }}
            >
              {item.label}
            </Link>
          ))}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                className="inline-flex items-center gap-1 rounded-md px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
              >
                Explore <ChevronDown className="size-4" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-64">
              <DropdownMenuLabel>Explore Rwanda AI</DropdownMenuLabel>
              <DropdownMenuSeparator />
              {exploreLinks.map((item) => (
                <DropdownMenuItem key={item.to} asChild>
                  <Link to={item.to}>{item.label}</Link>
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        </nav>

        <div className="ml-auto flex shrink-0 items-center gap-2 xl:ml-2">
          <LanguageSwitcher />
          <Button
            asChild
            size="sm"
            className="hidden bg-whatsapp text-whatsapp-foreground hover:bg-whatsapp/90 sm:inline-flex"
          >
            <a href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer">
              <WhatsAppIcon /> WhatsApp
            </a>
          </Button>

          {/* Native disclosure keeps mobile navigation usable even before React hydrates. */}
          <details className="relative xl:hidden">
            <summary
              aria-label={t.nav.menu}
              className="flex size-9 cursor-pointer list-none items-center justify-center rounded-md hover:bg-accent [&::-webkit-details-marker]:hidden"
            >
              <Menu className="size-5" aria-hidden="true" />
            </summary>
            <nav
              aria-label="Mobile"
              className="absolute right-0 top-full z-50 mt-2 max-h-[calc(100dvh-5rem)] w-[min(92vw,24rem)] overflow-y-auto overscroll-contain rounded-xl border border-border bg-background p-3 shadow-xl"
            >
              <p className="px-3 pb-2 pt-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Main modules
              </p>
              {modules.map((item) => (
                <Link
                  key={item.to}
                  to={item.to}
                  onClick={(event) => {
                    event.currentTarget.closest("details")?.removeAttribute("open");
                  }}
                  className="block rounded-lg px-3 py-3 text-base font-medium hover:bg-accent"
                >
                  {item.label}
                </Link>
              ))}
              <div className="my-2 border-t border-border" />
              <p className="px-3 pb-2 pt-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Explore
              </p>
              {exploreLinks.map((item) => (
                <Link
                  key={item.to}
                  to={item.to}
                  onClick={(event) => {
                    event.currentTarget.closest("details")?.removeAttribute("open");
                  }}
                  className="block rounded-lg px-3 py-2.5 text-sm text-muted-foreground hover:bg-accent hover:text-foreground"
                >
                  {item.label}
                </Link>
              ))}
              <div className="my-2 border-t border-border" />
              <Link
                to="/brief"
                onClick={(event) => {
                    event.currentTarget.closest("details")?.removeAttribute("open");
                  }}
                className="block rounded-lg px-3 py-3 text-sm font-medium hover:bg-accent"
              >
                {t.nav.brief}
              </Link>
              <Link
                to="/pay"
                onClick={(event) => {
                    event.currentTarget.closest("details")?.removeAttribute("open");
                  }}
                className="block rounded-lg px-3 py-3 text-sm font-medium hover:bg-accent"
              >
                {t.nav.pay}
              </Link>
              <a
                href={WHATSAPP_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-2 flex items-center gap-2 rounded-lg bg-whatsapp px-3 py-3 font-medium text-whatsapp-foreground"
              >
                <WhatsAppIcon /> {t.cta.whatsapp}
              </a>
            </nav>
          </details>
        </div>
      </div>
    </header>
  );
}
