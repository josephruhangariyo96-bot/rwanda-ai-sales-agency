import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockUseRouterState } = vi.hoisted(() => ({
  mockUseRouterState: vi.fn(),
}));

vi.mock("@tanstack/react-router", () => ({
  useRouterState: mockUseRouterState,
}));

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

vi.mock("./SiteNotifications", () => ({
  SiteNotifications: () => null,
}));

import { Header } from "./Header";

describe("site navigation", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUseRouterState.mockImplementation(
      ({
        select,
      }: {
        select: (state: { location: { pathname: string } }) => boolean;
      }) => select({ location: { pathname: "/wallet" } }),
    );
  });

  it("hides desktop and mobile navigation on the homepage", () => {
    mockUseRouterState.mockImplementation(
      ({
        select,
      }: {
        select: (state: { location: { pathname: string } }) => boolean;
      }) => select({ location: { pathname: "/" } }),
    );

    render(<Header />);

    expect(
      screen.queryByRole("button", { name: "Open menu" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("navigation", { name: "Main" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("navigation", { name: "Mobile" }),
    ).not.toBeInTheDocument();
  });

  it("opens the menu and exposes primary module links", () => {
    render(<Header />);

    expect(screen.getByRole("link", { name: "Member sign in" })).toHaveAttribute(
      "href",
      "/auth?portal=member",
    );

    const openButton = screen.getByRole("button", { name: "Open menu" });
    expect(openButton).toHaveTextContent("Menu");
    expect(openButton).toHaveAttribute("aria-expanded", "false");

    fireEvent.click(openButton);

    const nav = screen.getByRole("navigation", { name: "Mobile" });
    const closeButton = screen.getByRole("button", { name: "Close menu" });
    expect(closeButton).toHaveTextContent("Close");
    expect(closeButton).toHaveAttribute("aria-expanded", "true");

    const links = [
      ["AI Africa Business Hub", "/business-hub"],
      ["AI World Studio", "/ai-world-studio"],
      ["AI Market Place", "/ai-market"],
      ["Member Wallet / P2P", "/wallet"],
      ["Crypto Harvest Hub", "/crypto-harvest-hub"],
      ["Unified Mining Center", "/unified-mining-center"],
      ["Admin sign in", "/auth?portal=admin"],
      ["Admin Dashboard", "/admin"],
      ["Mining Admin Dashboard", "/crypto-mining-admin"],
      ["Mining Memberships", "/mining-memberships"],
      ["Mining Contracts", "/crypto-contracts"],
    ];

    for (const [name, href] of links) {
      const link = within(nav).getByRole("link", { name });
      expect(link).toHaveAttribute("href", href);
    }
  });

  it("closes the menu when the close control is tapped", () => {
    render(<Header />);
    fireEvent.click(screen.getByRole("button", { name: "Open menu" }));
    fireEvent.click(screen.getByRole("button", { name: "Close menu" }));

    const nav = screen.queryByRole("navigation", { name: "Mobile" });
    expect(nav).not.toBeInTheDocument();
  });

  it("closes the menu after selecting a module", () => {
    render(<Header />);
    fireEvent.click(screen.getByRole("button", { name: "Open menu" }));

    const nav = screen.getByRole("navigation", { name: "Mobile" });
    const moduleLink = within(nav).getByRole("link", {
      name: "Crypto Harvest Hub",
    });
    fireEvent.click(moduleLink);

    expect(
      screen.queryByRole("navigation", { name: "Mobile" }),
    ).not.toBeInTheDocument();
  });
});
