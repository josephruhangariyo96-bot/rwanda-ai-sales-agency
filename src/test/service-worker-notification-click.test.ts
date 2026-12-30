import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { runInNewContext } from "node:vm";
import { describe, expect, it, vi } from "vitest";

function loadNotificationClickHandler() {
  const source = readFileSync(resolve(process.cwd(), "public/sw.js"), "utf8");
  const listeners = new Map<string, (event: any) => void>();
  const self = {
    location: { origin: "https://agency.example" },
    addEventListener: (name: string, handler: (event: any) => void) => {
      listeners.set(name, handler);
    },
  };
  runInNewContext(source, { self, URL, Promise, Response });
  const handler = listeners.get("notificationclick");
  if (!handler) throw new Error("Service worker notificationclick handler was not registered.");
  return handler;
}

describe("service worker notification click recovery", () => {
  it("focuses the existing window when same-origin navigation rejects", async () => {
    const focus = vi.fn().mockResolvedValue("focused");
    const navigate = vi.fn().mockRejectedValue(new Error("navigation failed"));
    const existing = {
      url: "https://agency.example/dashboard",
      navigate,
      focus,
    };
    const handler = loadNotificationClickHandler();
    const close = vi.fn();
    let completion: Promise<unknown> | undefined;

    handler({
      notification: { data: { url: "/wallet?tab=mining" }, close },
      waitUntil: (promise: Promise<unknown>) => {
        completion = promise;
      },
    });

    await completion;
    expect(close).toHaveBeenCalledOnce();
    expect(navigate).toHaveBeenCalledWith("https://agency.example/wallet?tab=mining");
    expect(focus).toHaveBeenCalledOnce();
  });

  it("focuses the existing window when navigate resolves without a client", async () => {
    const focus = vi.fn().mockResolvedValue("focused");
    const existing = {
      url: "https://agency.example/dashboard",
      navigate: vi.fn().mockResolvedValue(undefined),
      focus,
    };
    const handler = loadNotificationClickHandler();
    let completion: Promise<unknown> | undefined;

    handler({
      notification: { data: { url: "/messages" }, close: vi.fn() },
      waitUntil: (promise: Promise<unknown>) => {
        completion = promise;
      },
    });

    await completion;
    expect(focus).toHaveBeenCalledOnce();
  });
});
