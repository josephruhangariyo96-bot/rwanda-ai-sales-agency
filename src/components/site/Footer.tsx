import { Link } from "@tanstack/react-router";
import { useI18n } from "@/lib/i18n";
import { OWNER_EMAIL, WHATSAPP_DISPLAY, WHATSAPP_URL } from "@/lib/contact";
import { LogoMark } from "./Logo";

export function Footer() {
  const { t } = useI18n();
  return (
    <footer className="border-t border-border bg-card/40">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-12 sm:grid-cols-2 lg:grid-cols-4">
        <div className="sm:col-span-2">
          <div className="flex items-center gap-2">
            <LogoMark className="size-8" />
            <span className="font-display font-bold">Rwanda AI Sales Agency</span>
          </div>
          <p className="mt-3 max-w-sm text-sm text-muted-foreground">{t.footer.tagline}</p>
          <p className="mt-4 text-sm">
            <a className="hover:text-primary" href={`mailto:${OWNER_EMAIL}`}>
              {OWNER_EMAIL}
            </a>
          </p>
          <p className="text-sm">
            <a
              className="hover:text-primary"
              href={WHATSAPP_URL}
              target="_blank"
              rel="noopener noreferrer"
            >
              WhatsApp {WHATSAPP_DISPLAY}
            </a>
          </p>
        </div>
        <div>
          <h2 className="text-sm font-semibold">{t.footer.company}</h2>
          <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
            <li>
              <Link to="/business-hub" className="hover:text-foreground">
                AI Africa Business Hub
              </Link>
            </li>
            <li>
              <Link to="/services" className="hover:text-foreground">
                {t.nav.services}
              </Link>
            </li>
            <li>
              <Link to="/pricing" className="hover:text-foreground">
                {t.nav.pricing}
              </Link>
            </li>
            <li>
              <Link to="/brief" className="hover:text-foreground">
                {t.nav.brief}
              </Link>
            </li>
            <li>
              <Link to="/pay" className="hover:text-foreground">
                {t.nav.pay}
              </Link>
            </li>
          </ul>
        </div>
        <div>
          <h2 className="text-sm font-semibold">{t.footer.legal}</h2>
          <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
            <li>
              <Link to="/privacy" className="hover:text-foreground">
                {t.footer.privacy}
              </Link>
            </li>
            <li>
              <Link to="/terms" className="hover:text-foreground">
                {t.footer.terms}
              </Link>
            </li>
            <li>
              <Link to="/admin" className="hover:text-foreground">
                {t.nav.admin}
              </Link>
            </li>
          </ul>
        </div>
      </div>
      <p className="border-t border-border py-4 text-center text-xs text-muted-foreground">
        © {new Date().getFullYear()} Rwanda AI Sales Agency · Joseph Ruhangariyo. {t.footer.rights}
      </p>
    </footer>
  );
}
