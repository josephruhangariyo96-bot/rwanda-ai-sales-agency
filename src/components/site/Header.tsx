import { useState } from "react";
import { Menu, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/lib/i18n";
import { LANGS, LANG_NAMES } from "@/lib/i18n-dict";
import { WHATSAPP_URL } from "@/lib/contact";
import { LogoMark } from "./Logo";
import { WhatsAppIcon } from "./WhatsAppIcon";
import { SiteNotifications } from "./SiteNotifications";
import { GoogleTranslateMenu } from "./GoogleTranslateMenu";

export function LanguageSwitcher() {
  const { lang, setLang, t } = useI18n();
  return (
    <details className="relative">
      <summary
        className="cursor-pointer list-none rounded-full border border-border px-3 py-1.5 text-xs font-semibold text-muted-foreground hover:bg-accent hover:text-foreground [&::-webkit-details-marker]:hidden"
        aria-label="Languages"
      >
        Languages
      </summary>
      <div
        role="group"
        aria-label={t.nav.language}
        className="absolute right-0 top-full z-[80] mt-2 min-w-44 rounded-xl border border-border bg-background p-2 shadow-xl"
      >
        {LANGS.map((l) => (
          <button
            key={l}
            type="button"
            onClick={() => setLang(l)}
            aria-pressed={lang === l}
            aria-label={LANG_NAMES[l]}
            className={`block w-full rounded-md px-3 py-2.5 text-left text-sm font-medium transition-colors ${lang === l ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-accent hover:text-foreground"}`}
          >
            {LANG_NAMES[l]}
          </button>
        ))}
        <div className="my-2 border-t border-border" />
        <GoogleTranslateMenu />
      </div>
    </details>
  );
}

export function Header() {
  const { t, lang } = useI18n();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const showNavigation = true;

  const modules = [
    { to: "/business-hub", label: "AI Africa Business Hub" },
    { to: "/ai-world-studio", label: "AI World Studio" },
    { to: "/ai-market", label: "AI Market Place" },
    { to: "/wallet", label: "Member Wallet / P2P" },
    { to: "/crypto-harvest-hub", label: "Crypto Harvest Hub" },
    { to: "/unified-mining-center", label: "Unified Mining Center" },
    {
      to: "/messages",
      label:
        lang === "rw"
          ? "Ubutumwa bwihariye"
          : lang === "fr"
            ? "Messages privés"
            : "Private Messages",
    },
  ] as const;

  const exploreLinks = [
    { to: "/mining-memberships", label: "Mining Memberships" },
    { to: "/services", label: t.nav.services },
    { to: "/pricing", label: t.nav.pricing },
    { to: "/how-it-works", label: t.nav.how },
    { to: "/crypto-market", label: "Crypto AI Market" },
    { to: "/crypto-contracts", label: "Mining Contracts" },
    { to: "/campaign-centre", label: "Campaign Centre" },
    { to: "/jobs-careers", label: "Jobs & Careers" },
    { to: "/daily-morning", label: "Daily Morning" },
    { to: "/studio", label: t.nav.studio },
    { to: "/about", label: t.nav.about },
    { to: "/contact", label: t.nav.contact },
  ] as const;

  return (
    <header className="sticky top-0 z-[60] border-b border-border/60 bg-background/95 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-3 px-4">
        <a href="/" className="flex min-w-0 shrink-0 items-center gap-2">
          <LogoMark className="size-8 shrink-0" />
          <span className="truncate font-display text-sm font-bold sm:text-base">
            Rwanda AI Sales Agency
          </span>
        </a>

        {showNavigation && (
          <nav aria-label="Main" className="ml-auto hidden items-center gap-1 xl:flex">
            {modules.map((item) => (
              <a
                key={item.to}
                href={item.to}
                className="whitespace-nowrap rounded-md px-2.5 py-2 text-sm text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
              >
                {item.label}
              </a>
            ))}
            <details className="relative">
              <summary className="flex cursor-pointer list-none items-center gap-1 rounded-md px-3 py-2 text-sm font-medium text-muted-foreground hover:bg-accent hover:text-foreground [&::-webkit-details-marker]:hidden">
                <Menu className="size-4" aria-hidden="true" />
              </summary>
              <div className="absolute right-0 top-full z-[70] mt-2 w-64 rounded-xl border border-border bg-background p-2 shadow-xl">
                <p className="px-3 py-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Member account
                </p>
                <a
                  href="/auth?portal=member"
                  className="block rounded-lg px-3 py-2.5 text-sm text-muted-foreground hover:bg-accent hover:text-foreground"
                >
                  Member sign in
                </a>
                <a
                  href="/auth?portal=member&signup=true"
                  className="block rounded-lg px-3 py-2.5 text-sm text-muted-foreground hover:bg-accent hover:text-foreground"
                >
                  Create member account
                </a>
                <div className="my-2 border-t border-border" />
                <p className="px-3 py-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Explore Rwanda AI
                </p>
                {exploreLinks.map((item) => (
                  <a
                    key={item.to}
                    href={item.to}
                    className="block rounded-lg px-3 py-2.5 text-sm text-muted-foreground hover:bg-accent hover:text-foreground"
                  >
                    {item.label}
                  </a>
                ))}
                <div className="my-2 border-t border-border" />
                <p className="px-3 py-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Administrator access
                </p>
                <a
                  href="/auth?portal=admin"
                  className="block rounded-lg px-3 py-2.5 text-sm text-muted-foreground hover:bg-accent hover:text-foreground"
                >
                  Admin sign in
                </a>
                <a
                  href="/admin"
                  className="block rounded-lg px-3 py-2.5 text-sm text-muted-foreground hover:bg-accent hover:text-foreground"
                >
                  Admin Dashboard
                </a>
                <a
                  href="/crypto-mining-admin"
                  className="block rounded-lg px-3 py-2.5 text-sm text-muted-foreground hover:bg-accent hover:text-foreground"
                >
                  Mining Admin Dashboard
                </a>
              </div>
            </details>
          </nav>
        )}

        <div className="ml-auto flex min-w-0 shrink items-center gap-1.5 xl:ml-2 sm:gap-2">
          <SiteNotifications />
          <div className="block">
            <LanguageSwitcher />
          </div>
          <Button
            asChild
            size="sm"
            className="hidden bg-whatsapp text-whatsapp-foreground hover:bg-whatsapp/90 sm:inline-flex"
          >
            <a href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer">
              <WhatsAppIcon /> WhatsApp
            </a>
          </Button>

          {/* A real button keeps the mobile menu reliably tappable on touch devices. */}
          {showNavigation && (
            <div className="relative xl:hidden">
              <button
                type="button"
                aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
                aria-expanded={mobileMenuOpen}
                aria-controls="mobile-main-navigation"
                onClick={() => setMobileMenuOpen((open) => !open)}
                className="flex min-h-10 shrink-0 cursor-pointer touch-manipulation items-center justify-center gap-1.5 rounded-md border border-primary bg-primary px-2.5 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
              >
                {mobileMenuOpen ? (
                  <X className="size-5" aria-hidden="true" />
                ) : (
                  <Menu className="size-5" aria-hidden="true" />
                )}
              </button>
              {mobileMenuOpen && (
                <nav
                  id="mobile-main-navigation"
                  aria-label="Mobile"
                  className="absolute right-0 top-full z-[70] mt-2 max-h-[calc(100dvh-5rem)] w-[min(92vw,24rem)] overflow-y-auto overscroll-contain rounded-xl border border-border bg-background p-3 shadow-xl"
                >
                  <p className="px-3 pb-2 pt-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Main modules
                  </p>
                  {modules.map((item) => (
                    <a
                      key={item.to}
                      href={item.to}
                      onClick={() => setMobileMenuOpen(false)}
                      className="block min-h-12 rounded-lg px-3 py-3 text-base font-medium hover:bg-accent"
                    >
                      {item.label}
                    </a>
                  ))}
                  <div className="my-2 border-t border-border" />
                  <p className="px-3 pb-2 pt-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Member account
                  </p>
                  <a
                    href="/auth?portal=member"
                    onClick={() => setMobileMenuOpen(false)}
                    className="block min-h-11 rounded-lg px-3 py-2.5 text-sm font-medium hover:bg-accent"
                  >
                    Member sign in
                  </a>
                  <a
                    href="/auth?portal=member&signup=true"
                    onClick={() => setMobileMenuOpen(false)}
                    className="block min-h-11 rounded-lg px-3 py-2.5 text-sm font-medium hover:bg-accent"
                  >
                    Create member account
                  </a>
                  <div className="my-2 border-t border-border" />
                  <p className="px-3 pb-2 pt-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Explore
                  </p>
                  {exploreLinks.map((item) => (
                    <a
                      key={item.to}
                      href={item.to}
                      onClick={() => setMobileMenuOpen(false)}
                      className="block min-h-11 rounded-lg px-3 py-2.5 text-sm text-muted-foreground hover:bg-accent hover:text-foreground"
                    >
                      {item.label}
                    </a>
                  ))}
                  <div className="my-2 border-t border-border" />
                  <p className="px-3 pb-2 pt-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Administrator access
                  </p>
                  <a
                    href="/auth?portal=admin"
                    onClick={() => setMobileMenuOpen(false)}
                    className="block min-h-11 rounded-lg px-3 py-2.5 text-sm text-muted-foreground hover:bg-accent"
                  >
                    Admin sign in
                  </a>
                  <a
                    href="/admin"
                    onClick={() => setMobileMenuOpen(false)}
                    className="block min-h-11 rounded-lg px-3 py-2.5 text-sm text-muted-foreground hover:bg-accent"
                  >
                    Admin Dashboard
                  </a>
                  <a
                    href="/crypto-mining-admin"
                    onClick={() => setMobileMenuOpen(false)}
                    className="block min-h-11 rounded-lg px-3 py-2.5 text-sm text-muted-foreground hover:bg-accent"
                  >
                    Mining Admin Dashboard
                  </a>
                  <div className="my-2 border-t border-border" />
                  <a
                    href="/brief"
                    onClick={() => setMobileMenuOpen(false)}
                    className="block min-h-11 rounded-lg px-3 py-3 text-sm font-medium hover:bg-accent"
                  >
                    {t.nav.brief}
                  </a>
                  <a
                    href="/pay"
                    onClick={() => setMobileMenuOpen(false)}
                    className="block min-h-11 rounded-lg px-3 py-3 text-sm font-medium hover:bg-accent"
                  >
                    {t.nav.pay}
                  </a>
                  <a
                    href={WHATSAPP_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-2 flex min-h-12 items-center gap-2 rounded-lg bg-whatsapp px-3 py-3 font-medium text-whatsapp-foreground"
                  >
                    <WhatsAppIcon /> {t.cta.whatsapp}
                  </a>
                </nav>
              )}
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
