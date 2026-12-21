import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/i18n", () => ({
  useI18n: () => ({
    lang: "en",
    setLang: vi.fn(),
    t: {
      nav: {
        language: "Language",
        menu: "Menu",
        services: "Services",
        pricing: "Pricing",
        how: "How it works",
        studio: "Studio",
        about: "About",
        contact: "Contact",
        brief: "Brief",
        pay: "Pay",
      },
      cta: { whatsapp: "WhatsApp" },
    },
  }),
}));

vi.mock("@/lib/i18n-dict", () => ({
  LANGS: ["en"],
  LANG_LABELS: { en: "EN" },
  LANG_NAMES: { en: "English" },
}));

vi.mock("@/lib/contact", () => ({
  WHATSAPP_URL: "https://example.test/contact",
}));
vi.mock("./Logo", () => ({
  LogoMark: () => <span aria-hidden="true">Logo</span>,
}));
vi.mock("./WhatsAppIcon", () => ({
  WhatsAppIcon: () => <span aria-hidden="true">WA</span>,
}));

import { Header } from "./Header";

describe("mobile main navigation", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it(
    "opens the mobile menu and exposes every primary module and account entry",
    () => {
      render(<Header />);

      const toggle = screen.getByRole("button", { name: "Menu" });
      expect(toggle).toHaveAttribute("aria-expanded", "false");
      expect(
        screen.queryByRole("navigation", { name: "Mobile" }),
      ).not.toBeInTheDocument();

      fireEvent.click(toggle);

      const navigation = screen.getByRole("navigation", { name: "Mobile" });
      expect(screen.getByRole("button", { name: "Close menu" })).toHaveAttribute(
        "aria-expanded",
        "true",
      );

      for (const [label, href] of [
        ["AI Africa Business Hub", "/business-hub"],
        ["AI World Studio", "/ai-world-studio"],
        ["AI Market Place", "/ai-market"],
        ["Member Wallet / P2P", "/wallet"],
        ["Crypto Harvest Hub", "/crypto-harvest-hub"],
        ["Unified Mining Center", "/unified-mining-center"],
        ["Sign in / Create account", "/auth"],
        ["Admin Dashboard", "/admin"],
        ["Mining Admin Dashboard", "/crypto-mining-admin"],
        ["Mining Memberships", "/mining-memberships"],
        ["Mining Contracts", "/crypto-contracts"],
      ]) {
        expect(
          within(navigation).getByRole("link", { name: label }),
        ).toHaveAttribute("href", href);
      }
    },
  );

  it("closes after a member selects a module link", () => {
    render(<Header />);
    fireEvent.click(screen.getByRole("button", { name: "Menu" }));

    fireEvent.click(
      within(screen.getByRole("navigation", { name: "Mobile" })).getByRole(
        "link",
        {
          name: "Crypto Harvest Hub",
        },
      ),
    );

    expect(
      screen.queryByRole("navigation", { name: "Mobile" }),
    ).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Menu" })).toHaveAttribute(
      "aria-expanded",
      "false",
    );
  });

  it("closes when the close control is tapped", () => {
    render(<Header />);
    fireEvent.click(screen.getByRole("button", { name: "Menu" }));
    fireEvent.click(screen.getByRole("button", { name: "Close menu" }));

    expect(
      screen.queryByRole("navigation", { name: "Mobile" }),
    ).not.toBeInTheDocument();
  });
});
