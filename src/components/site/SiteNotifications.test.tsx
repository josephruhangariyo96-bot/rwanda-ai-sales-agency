import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getUser: vi.fn(),
  onAuthStateChange: vi.fn(),
  from: vi.fn(),
  upsert: vi.fn(),
  channel: vi.fn(),
  removeChannel: vi.fn(),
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

import { SiteNotifications } from "./SiteNotifications";

function installAudioMock() {
  const oscillator = {
    frequency: { setValueAtTime: vi.fn() },
    connect: vi.fn(),
    start: vi.fn(),
    stop: vi.fn(),
    type: "sine",
  };
  const gain = {
    gain: {
      setValueAtTime: vi.fn(),
      exponentialRampToValueAtTime: vi.fn(),
    },
    connect: vi.fn(),
  };
  const AudioContextMock = vi.fn().mockImplementation(() => ({
    state: "running",
    currentTime: 0,
    destination: {},
    createOscillator: () => oscillator,
    createGain: () => gain,
    close: vi.fn().mockResolvedValue(undefined),
  }));

  Object.defineProperty(window, "AudioContext", {
    configurable: true,
    value: AudioContextMock,
  });
  vi.spyOn(window, "setTimeout").mockImplementation(
    () => 0 as unknown as ReturnType<typeof setTimeout>,
  );
  return AudioContextMock;
}

function configureSupabase(soundEnabled: boolean) {
  mocks.getUser.mockResolvedValue({ data: { user: { id: "member-1" } } });
  mocks.onAuthStateChange.mockReturnValue({
    data: { subscription: { unsubscribe: vi.fn() } },
  });
  mocks.upsert.mockResolvedValue({ error: null });
  mocks.from.mockImplementation(() => {
    const builder: Record<string, unknown> = {};
    builder.select = vi.fn(() => builder);
    builder.eq = vi.fn(() => builder);
    builder.order = vi.fn(() => builder);
    builder.limit = vi.fn().mockResolvedValue({ data: [], error: null });
    builder.maybeSingle = vi.fn().mockResolvedValue({
      data: {
        sound_enabled: soundEnabled,
        tone_key: "default",
        volume: 0.65,
        quiet_until: null,
      },
      error: null,
    });
    builder.upsert = mocks.upsert;
    return builder;
  });
  const channel = {
    on: vi.fn().mockReturnThis(),
    subscribe: vi.fn().mockReturnThis(),
  };
  mocks.channel.mockReturnValue(channel);
  mocks.removeChannel.mockResolvedValue(undefined);
}

describe("SiteNotifications tone preferences", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    configureSupabase(true);
  });

  it(
    "previews the selected tone exactly once when sound is enabled",
    async () => {
      const AudioContextMock = installAudioMock();
      render(<SiteNotifications />);
  
      const tone = await screen.findByLabelText("Tone");
      await waitFor(() => expect(tone).toHaveValue("default"));
  
      fireEvent.change(tone, { target: { value: "chime" } });
  
      await waitFor(() =>
        expect(mocks.upsert).toHaveBeenCalledWith(
          expect.objectContaining({ tone_key: "chime" }),
          { onConflict: "user_id" },
        ),
      );
      expect(AudioContextMock).toHaveBeenCalledTimes(1);
      expect(tone).toHaveValue("chime");
    },
  );

  it("does not play a preview when sound is disabled", async () => {
    configureSupabase(false);
    const AudioContextMock = installAudioMock();
    render(<SiteNotifications />);

    const tone = await screen.findByLabelText("Tone");
    fireEvent.change(tone, { target: { value: "soft" } });

    await waitFor(() => expect(mocks.upsert).toHaveBeenCalled());
    expect(AudioContextMock).not.toHaveBeenCalled();
    expect(tone).toHaveValue("soft");
  });

  it(
    "reverts the displayed tone and reports an error when saving fails",
    async () => {
      const AudioContextMock = installAudioMock();
      mocks.upsert.mockResolvedValueOnce({
        error: new Error("database unavailable"),
      });
      render(<SiteNotifications />);
  
      const tone = await screen.findByLabelText("Tone");
      fireEvent.change(tone, { target: { value: "chime" } });
  
      expect(await screen.findByRole("alert")).toHaveTextContent(
        "Could not save sound preferences.",
      );
      await waitFor(() => expect(tone).toHaveValue("default"));
      expect(AudioContextMock).toHaveBeenCalledTimes(1);
    },
  );
});
