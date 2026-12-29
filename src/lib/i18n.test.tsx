import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { LanguageProvider, useI18n } from "./i18n";

function LanguageProbe() {
  const { lang, setLang } = useI18n();

  return (
    <div>
      <output aria-label="active language">{lang}</output>
      <button type="button" onClick={() => setLang("rw")}>
        Switch to Kinyarwanda
      </button>
    </div>
  );
}

describe("LanguageProvider", () => {
  beforeEach(() => {
    window.localStorage.clear();
    document.documentElement.lang = "en";
    vi.restoreAllMocks();
  });

  it("restores a supported language preference on mount", async () => {
    window.localStorage.setItem("raisa-lang", "fr");

    render(
      <LanguageProvider>
        <LanguageProbe />
      </LanguageProvider>,
    );

    expect(await screen.findByLabelText("active language")).toHaveTextContent("fr");
    await waitFor(() => expect(document.documentElement.lang).toBe("fr"));
  });

  it("updates the current session and persists a selected language", async () => {
    render(
      <LanguageProvider>
        <LanguageProbe />
      </LanguageProvider>,
    );

    fireEvent.click(screen.getByRole("button", { name: "Switch to Kinyarwanda" }));

    expect(screen.getByLabelText("active language")).toHaveTextContent("rw");
    expect(window.localStorage.getItem("raisa-lang")).toBe("rw");
    await waitFor(() => expect(document.documentElement.lang).toBe("rw"));
  });

  it("still switches language when browser storage is unavailable", async () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("Storage is unavailable", "SecurityError");
    });

    render(
      <LanguageProvider>
        <LanguageProbe />
      </LanguageProvider>,
    );

    fireEvent.click(screen.getByRole("button", { name: "Switch to Kinyarwanda" }));

    expect(screen.getByLabelText("active language")).toHaveTextContent("rw");
    await waitFor(() => expect(document.documentElement.lang).toBe("rw"));
  });

  it("syncs a supported language change from another browser tab", async () => {
    render(
      <LanguageProvider>
        <LanguageProbe />
      </LanguageProvider>,
    );

    window.dispatchEvent(
      new StorageEvent("storage", {
        key: "raisa-lang",
        newValue: "fr",
      }),
    );

    expect(await screen.findByLabelText("active language")).toHaveTextContent("fr");
    await waitFor(() => expect(document.documentElement.lang).toBe("fr"));
  });

  it("ignores unsupported stored language values", async () => {
    window.localStorage.setItem("raisa-lang", "de");

    render(
      <LanguageProvider>
        <LanguageProbe />
      </LanguageProvider>,
    );

    expect(screen.getByLabelText("active language")).toHaveTextContent("en");
    await waitFor(() => expect(document.documentElement.lang).toBe("en"));
  });
});
