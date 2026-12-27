import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { SiteNotifications } from "./SiteNotifications";

type RealtimeInsert = (payload: {
  new: Record<string, unknown>;
}) => void;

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
  realtimeInsert: undefined as RealtimeInsert | undefined,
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

type Snapshot = {
  data: (typeof notification)[];
  error: null;
};

let resolveSnapshot: ((value: Snapshot) => void) | undefined;
let snapshotPromise: Promise<Snapshot>;

describe("SiteNotifications", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.realtimeInsert = undefined;
    mocks.getUser.mockResolvedValue({
      data: { user: { id: "member-1" } },
    });
    mocks.onAuthStateChange.mockReturnValue({
      data: { subscription: { unsubscribe: vi.fn() } },
    });
    mocks.removeChannel.mockResolvedValue("ok");

    const snapshot = deferred<Snapshot>();
    resolveSnapshot = snapshot.resolve;
    snapshotPromise = snapshot.promise;

    const notificationBuilder = {
      eq: vi.fn().mockReturnThis(),
      order: vi.fn().mockReturnThis(),
      limit: vi.fn(() => snapshotPromise),
    };
    mocks.notificationSelect.mockReturnValue(notificationBuilder);

    const preferenceBuilder = {
      eq: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn().mockResolvedValue({
        data: {
          sound_enabled: false,
          tone_key: "default",
          volume: 0.65,
          quiet_until: null,
        },
        error: null,
      }),
    };
    mocks.preferenceSelect.mockReturnValue(preferenceBuilder);

    mocks.update.mockImplementation(() => ({ eq: mocks.updateEq }));
    mocks.updateEq.mockImplementation((...args: unknown[]) => {
      if (args[0] === "recipient_user_id") {
        return Promise.resolve({ error: null });
      }
      return { eq: mocks.updateEq };
    });

    mocks.from.mockImplementation((table: string) => {
      if (table === "user_notifications") {
        return {
          select: mocks.notificationSelect,
          update: mocks.update,
        };
      }
      return {
        select: mocks.preferenceSelect,
        upsert: vi.fn().mockResolvedValue({ error: null }),
      };
    });

    const channel = {
      on: vi.fn(
        (
          _type: string,
          config: { event: string },
          callback: typeof mocks.realtimeInsert,
        ) => {
          if (config.event === "INSERT") {
            mocks.realtimeInsert = callback ?? undefined;
          }
          return channel;
        },
      ),
      subscribe: vi.fn(() => channel),
    };
    mocks.channel.mockReturnValue(channel);
  });

  it("keeps a Realtime INSERT during the initial snapshot", async () => {
    render(<SiteNotifications />);

    await waitFor(() => {
      expect(mocks.notificationSelect).toHaveBeenCalled();
    });
    await waitFor(() => {
      expect(mocks.realtimeInsert).toBeTypeOf("function");
    });

    act(() => {
      mocks.realtimeInsert?.({ new: notification });
    });
    expect(
      await screen.findByText("You received a private message"),
    ).toBeInTheDocument();

    await act(async () => {
      resolveSnapshot?.({ data: [], error: null });
      await snapshotPromise;
    });

    expect(
      screen.getByText("You received a private message"),
    ).toBeInTheDocument();
    const messagesLink = screen.getByRole("link", {
      name: "Open messages",
    });
    expect(messagesLink).toHaveAttribute("href", "/messages");
  });

  it("scopes mark-read updates to the recipient", async () => {
    resolveSnapshot?.({ data: [notification], error: null });
    render(<SiteNotifications />);

    expect(
      await screen.findByText("You received a private message"),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Mark as read" }));

    await waitFor(() => {
      expect(mocks.updateEq).toHaveBeenCalledWith(
        "recipient_user_id",
        "member-1",
      );
    });
    expect(mocks.updateEq).toHaveBeenCalledWith("id", notification.id);
  });
});
