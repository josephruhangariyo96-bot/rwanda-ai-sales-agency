import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { SiteNotifications } from "./SiteNotifications";

const mocks = vi.hoisted(() => ({
  getUser: vi.fn(),
  onAuthStateChange: vi.fn(),
  channel: vi.fn(),
  removeChannel: vi.fn(),
  from: vi.fn(),
  notificationSelect: vi.fn(),
  preferenceSelect: vi.fn(),
  update: vi.fn(),
  updateEq: vi.fn(),
  realtimeInsert: undefined as ((payload: { new: Record<string, unknown> }) => void) | undefined,
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: {
      getUser: mocks.getUser,
      onAuthStateChange: mocks.onAuthStateChange,
    },
    from: mocks.from,
    channel: mocks.channel,
    removeChannel: mocks.removeChannel,
  },
}));

vi.mock("@/lib/i18n", () => ({
  useI18n: () => ({ lang: "en" }),
}));

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

const notification = {
  id: "notification-realtime-1",
  title_key: "notifications.new_message",
  module_key: "direct_messages",
  event_type: "message_received",
  metadata: null,
  is_read: false,
  created_at: "2026-12-27T08:00:00.000Z",
};

describe("SiteNotifications", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.realtimeInsert = undefined;
    mocks.getUser.mockResolvedValue({ data: { user: { id: "member-1" } } });
    mocks.onAuthStateChange.mockReturnValue({
      data: { subscription: { unsubscribe: vi.fn() } },
    });
    mocks.removeChannel.mockResolvedValue("ok");

    const snapshot = deferred<{ data: typeof notification[]; error: null }>();
    mocks.notificationSelect.mockReturnValue(snapshot.promise);
    mocks.preferenceSelect.mockResolvedValue({
      data: { sound_enabled: false, tone_key: "default", volume: 0.65, quiet_until: null },
      error: null,
    });

    const notificationQuery = {
      select: mocks.notificationSelect,
      update: mocks.update,
    };
    const preferenceQuery = {
      select: mocks.preferenceSelect,
      upsert: vi.fn().mockResolvedValue({ error: null }),
    };
    mocks.update.mockImplementation(() => ({
      eq: mocks.updateEq,
    }));
    mocks.updateEq.mockImplementation(() => ({
      eq: mocks.updateEq,
      then: (resolve: (value: { error: null }) => void) => resolve({ error: null }),
    }));

    mocks.from.mockImplementation((table: string) =>
      table === "user_notifications" ? notificationQuery : preferenceQuery,
    );

    const channel = {
      on: vi.fn((_type: string, config: { event: string }, callback: typeof mocks.realtimeInsert) => {
        if (config.event === "INSERT") mocks.realtimeInsert = callback ?? undefined;
        return channel;
      }),
      subscribe: vi.fn(() => channel),
    };
    mocks.channel.mockReturnValue(channel);

    // Keep the deferred resolver accessible to each test without changing the
    // query implementation: the first notification SELECT is the initial snapshot.
    (globalThis as typeof globalThis & { __notificationSnapshot?: typeof snapshot }).__notificationSnapshot =
      snapshot;
  });

  it("keeps a Realtime INSERT that arrives while the initial snapshot is pending", async () => {
    render(<SiteNotifications />);

    await waitFor(() => expect(mocks.notificationSelect).toHaveBeenCalled());
    await waitFor(() => expect(mocks.realtimeInsert).toBeTypeOf("function"));

    act(() => {
      mocks.realtimeInsert?.({ new: notification });
    });

    expect(await screen.findByText("You received a private message")).toBeInTheDocument();

    const snapshot = (globalThis as typeof globalThis & {
      __notificationSnapshot: ReturnType<typeof deferred<{ data: typeof notification[]; error: null }>>;
    }).__notificationSnapshot;

    await act(async () => {
      snapshot.resolve({ data: [], error: null });
      await snapshot.promise;
    });

    expect(screen.getByText("You received a private message")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Open messages" })).toHaveAttribute("href", "/messages");
  });

  it("scopes mark-read updates to both notification ID and recipient", async () => {
    const snapshot = (globalThis as typeof globalThis & {
      __notificationSnapshot: ReturnType<typeof deferred<{ data: typeof notification[]; error: null }>>;
    }).__notificationSnapshot;
    snapshot.resolve({ data: [notification], error: null });

    render(<SiteNotifications />);
    expect(await screen.findByText("You received a private message")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Mark as read" }));

    await waitFor(() => expect(mocks.updateEq).toHaveBeenCalledWith("recipient_user_id", "member-1"));
    expect(mocks.updateEq).toHaveBeenCalledWith("id", notification.id);
  });
});
