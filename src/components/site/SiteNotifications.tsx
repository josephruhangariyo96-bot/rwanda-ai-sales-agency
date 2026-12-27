import { useCallback, useEffect, useRef, useState } from "react";
import { Bell, CheckCheck, Volume2, VolumeX } from "lucide-react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { useI18n } from "@/lib/i18n";

type NotificationRow = {
  id: string;
  title_key: string;
  module_key: string;
  event_type: string;
  metadata: { status?: string; conversation_id?: string } | null;
  is_read: boolean;
  created_at: string;
};

// Shared by the global listener and any visible bell to avoid duplicate tones.
const recentlyPlayedNotificationIds = new Set<string>();

const COPY = {
  en: {
    title: "Notifications",
    empty: "You're all caught up.",
    enable: "Enable sound",
    disable: "Mute sound",
    markRead: "Mark as read",
    received: "A new request was received",
    newMessage: "You received a private message",
    openMessages: "Open messages",
    changed: "A request status changed",
    status: "Status",
    soundHelp: "Sound plays only while this site is open.",
    tone: "Tone",
    volume: "Volume",
    quietHours: "Quiet until",
    saveError: "Could not save sound preferences.",
    unavailable: "Sign in to see your notifications.",
    error: "Notifications are temporarily unavailable.",
    agency: "Agency",
    wallet: "Wallet",
    market: "AI Market Place",
    mining: "Crypto Harvest Hub",
    jobs: "Jobs & Careers",
  },
  fr: {
    title: "Notifications",
    empty: "Vous êtes à jour.",
    enable: "Activer le son",
    disable: "Couper le son",
    markRead: "Marquer comme lu",
    received: "Une nouvelle demande a été reçue",
    newMessage: "Vous avez reçu un message privé",
    openMessages: "Ouvrir les messages",
    changed: "Le statut d'une demande a changé",
    status: "Statut",
    soundHelp: "Le son fonctionne uniquement lorsque ce site est ouvert.",
    tone: "Sonnerie",
    volume: "Volume",
    quietHours: "Silence jusqu’à",
    saveError: "Impossible d’enregistrer les préférences sonores.",
    unavailable: "Connectez-vous pour voir vos notifications.",
    error: "Notifications temporairement indisponibles.",
    agency: "Agence",
    wallet: "Portefeuille",
    market: "AI Market Place",
    mining: "Crypto Harvest Hub",
    jobs: "Emplois et carrières",
  },
  rw: {
    title: "Ubutumwa n'ibimenyeshwa",
    empty: "Nta bindi bimenyetso bishya ufite.",
    enable: "Fungura ijwi",
    disable: "Zimya ijwi",
    markRead: "Shyira ko wasomye",
    received: "Hari ubusabe bushya bwakiriwe",
    newMessage: "Wakiriye ubutumwa bwihariye",
    openMessages: "Fungura ubutumwa",
    changed: "Imiterere y'ubusabe yarahindutse",
    status: "Imiterere",
    soundHelp: "Ijwi rikora gusa igihe uru rubuga rufunguye.",
    tone: "Ubwoko bw’ijwi",
    volume: "Urwego rw’ijwi",
    quietHours: "Zimya kugeza",
    saveError: "Ntibyashobotse kubika igenamiterere ry’ijwi.",
    unavailable: "Injira muri konti yawe urebe ibimenyeshwa.",
    error: "Ibimenyeshwa ntibibashije kuboneka ubu.",
    agency: "Ikigo",
    wallet: "Wallet",
    market: "AI Market Place",
    mining: "Crypto Harvest Hub",
    jobs: "Imirimo",
  },
} as const;

// Browser audio playback is started only after the user enables sound.
function playNotificationTone(toneKey = "default", volume = 0.65) {
  const AudioContextConstructor = window.AudioContext;
  if (!AudioContextConstructor) return;

  let context: AudioContext;
  try {
    context = new AudioContextConstructor();
    // Mobile browsers may create AudioContext in a suspended state. Request
    // resume synchronously in the user's gesture or active-tab event path.
    if (context.state === "suspended") {
      void context.resume().catch(() => void context.close());
    }
  } catch {
    return;
  }
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  const start = context.currentTime;

  oscillator.type = toneKey === "soft" ? "triangle" : "sine";
  const firstTone = toneKey === "soft" ? 660 : toneKey === "chime" ? 1046 : 880;
  const secondTone = toneKey === "soft" ? 880 : toneKey === "chime" ? 1318.51 : 1174.66;
  oscillator.frequency.setValueAtTime(firstTone, start);
  oscillator.frequency.setValueAtTime(secondTone, start + 0.12);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(Math.max(0.005, Math.min(1, volume)) * 0.14, start + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.34);
  oscillator.connect(gain);
  gain.connect(context.destination);
  oscillator.start(start);
  oscillator.stop(start + 0.35);
  window.setTimeout(() => void context.close(), 700);
}

export function SiteNotifications({
  showBell = true,
  playSound = true,
}: {
  showBell?: boolean;
  playSound?: boolean;
} = {}) {
  const { lang } = useI18n();
  const copy = COPY[lang];
  const db = supabase as unknown as SupabaseClient;
  const [userId, setUserId] = useState<string | null>(null);
  const [items, setItems] = useState<NotificationRow[]>([]);
  const [soundEnabled, setSoundEnabled] = useState(false);
  const [quietUntil, setQuietUntil] = useState<string | null>(null);
  const [toneKey, setToneKey] = useState("default");
  const [volume, setVolume] = useState(0.65);
  const [unavailable, setUnavailable] = useState(false);
  const [preferenceSaveError, setPreferenceSaveError] = useState(false);
  const soundSettingsRef = useRef({ soundEnabled, quietUntil, toneKey, volume });
  soundSettingsRef.current = { soundEnabled, quietUntil, toneKey, volume };
  // Tracks the last tone confirmed by the database, not merely the latest UI choice.
  const persistedToneKeyRef = useRef(toneKey);
  const preferenceSaveQueue = useRef<Promise<void>>(Promise.resolve());
  const knownNotificationIds = useRef<Set<string> | null>(null);

  const loadNotifications = useCallback(
    async (recipientId: string, playToneForNew = false, isActive: () => boolean = () => true) => {
      const { data, error } = await db
        .from("user_notifications")
        .select("id,title_key,module_key,event_type,metadata,is_read,created_at")
        .eq("recipient_user_id", recipientId)
        .order("created_at", { ascending: false })
        .limit(30);

      if (!isActive()) return;

      if (error) {
        setUnavailable(true);
        return;
      }

      setUnavailable(false);
      const rows = (data ?? []) as NotificationRow[];
      // Read the known-ID set only after the request resolves. Realtime may
      // deliver an INSERT while this snapshot is in flight; replacing the set
      // with the older snapshot would forget that event and can replay its tone.
      const previousIds = knownNotificationIds.current;
      const newNotification =
        previousIds === null
          ? undefined
          : rows.find(
              (row) => !previousIds.has(row.id) && !recentlyPlayedNotificationIds.has(row.id),
            );

      // Realtime is the fast path. This bounded refresh is the fallback for
      // mobile networks that interrupt or block the realtime WebSocket.
      if (
        playSound &&
        playToneForNew &&
        newNotification &&
        soundSettingsRef.current.soundEnabled &&
        (!soundSettingsRef.current.quietUntil ||
          new Date(soundSettingsRef.current.quietUntil).getTime() <= Date.now())
      ) {
        recentlyPlayedNotificationIds.add(newNotification.id);
        if (recentlyPlayedNotificationIds.size > 200) {
          const oldestId = recentlyPlayedNotificationIds.values().next().value;
          if (oldestId) recentlyPlayedNotificationIds.delete(oldestId);
        }
        playNotificationTone(
          soundSettingsRef.current.toneKey,
          soundSettingsRef.current.volume,
        );
      }

      const knownIds = knownNotificationIds.current ?? new Set<string>();
      rows.forEach((row) => knownIds.add(row.id));
      knownNotificationIds.current = knownIds;

      // Merge instead of replacing: a Realtime INSERT can arrive after the
      // SELECT began but before it resolves, and may not be present in that
      // older snapshot. Keep that event and preserve a locally confirmed
      // read state while refreshing the remaining server fields.
      setItems((current) => {
        const merged = new Map(current.map((row) => [row.id, row]));
        for (const row of rows) {
          const existing = merged.get(row.id);
          merged.set(
            row.id,
            existing
              ? {
                  ...existing,
                  ...row,
                  is_read: existing.is_read || row.is_read,
                }
              : row,
          );
        }
        return [...merged.values()]
          .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at))
          .slice(0, 30);
      });
    },
    [db, playSound],
  );

  useEffect(() => {
    let active = true;

    db.auth.getUser().then(({ data }) => {
      if (active) setUserId(data.user?.id ?? null);
    });

    const { data } = db.auth.onAuthStateChange((_event, session) => {
      if (active) setUserId(session?.user?.id ?? null);
    });

    return () => {
      active = false;
      data.subscription.unsubscribe();
    };
  }, [db]);

  useEffect(() => {
    if (!userId) {
      knownNotificationIds.current = null;
      setItems([]);
      return;
    }

    let active = true;

    const loadPreferences = async () => {
      const { data: preferences, error } = await db
        .from("notification_preferences")
        .select("sound_enabled,tone_key,volume,quiet_until")
        .eq("user_id", userId)
        .maybeSingle();

      if (!active || error) return;
      setSoundEnabled(Boolean(preferences?.sound_enabled));
      const savedToneKey = preferences?.tone_key ?? "default";
      persistedToneKeyRef.current = savedToneKey;
      setToneKey(savedToneKey);
      setVolume(Number(preferences?.volume ?? 0.65));
      setQuietUntil(preferences?.quiet_until ?? null);
    };

    // The first snapshot is silent; later fallback refreshes can alert for new rows.
    void loadNotifications(userId, false, () => active);
    void loadPreferences();

    const channel = db
      .channel("site-notifications-" + userId)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "user_notifications",
          filter: "recipient_user_id=eq." + userId,
        },
        (payload) => {
          const incoming = payload.new as NotificationRow;

          const knownIds = knownNotificationIds.current ?? new Set<string>();
          const isNewNotification = !knownIds.has(incoming.id);
          knownIds.add(incoming.id);
          knownNotificationIds.current = knownIds;

          if (
            playSound &&
            isNewNotification &&
            !recentlyPlayedNotificationIds.has(incoming.id) &&
            soundSettingsRef.current.soundEnabled &&
            (!soundSettingsRef.current.quietUntil ||
              new Date(soundSettingsRef.current.quietUntil).getTime() <= Date.now())
          ) {
            recentlyPlayedNotificationIds.add(incoming.id);
            if (recentlyPlayedNotificationIds.size > 200) {
              const oldestId = recentlyPlayedNotificationIds.values().next().value;
              if (oldestId) recentlyPlayedNotificationIds.delete(oldestId);
            }
            playNotificationTone(soundSettingsRef.current.toneKey, soundSettingsRef.current.volume);
          }

          setItems((current) =>
            [incoming, ...current.filter((item) => item.id !== incoming.id)].slice(0, 30),
          );
        },
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "user_notifications",
          filter: "recipient_user_id=eq." + userId,
        },
        () => void loadNotifications(userId, false, () => active),
      )
      .subscribe();

    // Poll infrequently as a low-bandwidth fallback when Realtime WebSockets
    // are unavailable. Focus/visibility refreshes recover quickly after sleep.
    const pollId = window.setInterval(() => {
      void loadNotifications(userId, true, () => active);
    }, 45_000);
    const refreshWhenVisible = () => {
      if (document.visibilityState === "visible") {
        void loadNotifications(userId, true, () => active);
      }
    };
    window.addEventListener("focus", refreshWhenVisible);
    document.addEventListener("visibilitychange", refreshWhenVisible);

    return () => {
      active = false;
      window.clearInterval(pollId);
      window.removeEventListener("focus", refreshWhenVisible);
      document.removeEventListener("visibilitychange", refreshWhenVisible);
      void db.removeChannel(channel);
    };
  }, [db, userId, loadNotifications, playSound]);

  const saveSoundPreferences = async (patch: Record<string, unknown>) => {
    if (!userId) return false;

    // Serialize writes so rapid tone, volume and quiet-time changes cannot
    // finish out of order and overwrite a newer preference.
    const write = preferenceSaveQueue.current
      .catch(() => undefined)
      .then(async () => {
        const { error } = await db.from("notification_preferences").upsert(
          {
            user_id: userId,
            ...patch,
            updated_at: new Date().toISOString(),
          },
          { onConflict: "user_id" },
        );

        if (error) throw error;
      });

    preferenceSaveQueue.current = write.catch(() => undefined);

    try {
      await write;
      setPreferenceSaveError(false);
      return true;
    } catch {
      setPreferenceSaveError(true);
      return false;
    }
  };

  const toggleSound = async () => {
    if (!userId) return;

    const next = !soundEnabled;

    // Start the preview synchronously in the click gesture. Waiting for the
    // network first can lose the browser's transient audio permission.
    if (next) playNotificationTone(toneKey, volume);

    const saved = await saveSoundPreferences({ sound_enabled: next });
    if (saved) setSoundEnabled(next);
  };

  const markRead = async (id: string) => {
    const { error } = await db
      .from("user_notifications")
      .update({ is_read: true, read_at: new Date().toISOString() })
      .eq("id", id)
      .eq("recipient_user_id", userId);

    if (!error) {
      setItems((current) =>
        current.map((item) => (item.id === id ? { ...item, is_read: true } : item)),
      );
    }
  };

  const unread = items.filter((item) => !item.is_read).length;

  const moduleLabel = (moduleKey: string) => {
    if (moduleKey === "direct_messages") return copy.openMessages;
    if (moduleKey === "wallet") return copy.wallet;
    if (moduleKey === "ai_market_place") return copy.market;
    if (moduleKey === "crypto_harvest_hub") return copy.mining;
    if (moduleKey === "jobs_careers") return copy.jobs;
    return copy.agency;
  };

  if (!userId || !showBell) return null;

  return (
    <details className="relative">
      <summary
        aria-label={copy.title + (unread ? ": " + unread : "")}
        className="relative flex size-10 cursor-pointer list-none items-center justify-center rounded-full border border-border bg-card text-foreground hover:bg-accent [&::-webkit-details-marker]:hidden"
      >
        <Bell className="size-5" aria-hidden="true" />
        {unread > 0 && (
          <span className="absolute -right-1 -top-1 flex min-w-5 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-bold leading-5 text-destructive-foreground">
            {unread > 99 ? "99+" : unread}
          </span>
        )}
      </summary>
      <section className="absolute right-0 top-full z-[80] mt-2 w-[min(92vw,24rem)] overflow-hidden rounded-xl border border-border bg-background shadow-xl">
        <div className="flex items-center justify-between gap-2 border-b border-border p-3">
          <div>
            <h2 className="text-sm font-semibold">{copy.title}</h2>
            <p className="text-xs text-muted-foreground">
              {unread} {copy.title.toLowerCase()}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void toggleSound()}
            aria-pressed={soundEnabled}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-full border px-2.5 text-xs font-medium hover:bg-accent"
          >
            {soundEnabled ? <Volume2 className="size-4" /> : <VolumeX className="size-4" />}
            {soundEnabled ? copy.disable : copy.enable}
          </button>
        </div>
        {unavailable ? (
          <p role="status" className="p-4 text-sm text-muted-foreground">
            {copy.error}
          </p>
        ) : items.length === 0 ? (
          <p className="p-4 text-sm text-muted-foreground">{copy.empty}</p>
        ) : (
          <ul className="max-h-[min(65vh,28rem)] divide-y divide-border overflow-y-auto">
            {items.map((item) => (
              <li key={item.id} className={item.is_read ? "p-3 opacity-70" : "bg-primary/5 p-3"}>
                <div className="flex items-start gap-2">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold">
                      {item.title_key === "notifications.new_message"
                        ? copy.newMessage
                        : item.title_key === "notifications.request_status_changed"
                          ? copy.changed
                          : copy.received}
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {item.module_key === "direct_messages" ? (
                        <a href="/messages" className="font-medium text-primary underline">
                          {copy.openMessages}
                        </a>
                      ) : (
                        <>
                          {moduleLabel(item.module_key)} · {copy.status}:{" "}
                          {item.metadata?.status ?? "—"}
                        </>
                      )}
                    </p>
                    <time
                      className="mt-1 block text-[11px] text-muted-foreground"
                      dateTime={item.created_at}
                    >
                      {new Intl.DateTimeFormat(lang === "rw" ? "rw" : lang, {
                        dateStyle: "medium",
                        timeStyle: "short",
                      }).format(new Date(item.created_at))}
                    </time>
                  </div>
                  {!item.is_read && (
                    <button
                      type="button"
                      onClick={() => void markRead(item.id)}
                      aria-label={copy.markRead}
                      className="flex size-8 shrink-0 items-center justify-center rounded-full hover:bg-accent"
                    >
                      <CheckCheck className="size-4" />
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
        {preferenceSaveError && (
          <p role="alert" className="px-3 pt-2 text-xs text-destructive">
            {copy.saveError}
          </p>
        )}
        <div className="grid gap-3 border-t border-border p-3 text-xs">
          <label className="flex items-center justify-between gap-3">
            <span>{copy.tone}</span>
            <select
              value={toneKey}
              onChange={(event) => {
                const value = event.target.value;
                setToneKey(value);
                // Preview the selected sound directly in the user's interaction.
                // This respects the browser's audio-activation requirement on mobile.
                if (soundEnabled) playNotificationTone(value, volume);
                void saveSoundPreferences({ tone_key: value }).then((saved) => {
                  if (saved) {
                    persistedToneKeyRef.current = value;
                    return;
                  }
                  // Restore the last database-confirmed tone. Using the render's
                  // captured toneKey here can restore another unsaved selection
                  // when several changes are made before the writes finish.
                  setToneKey((current) =>
                    current === value ? persistedToneKeyRef.current : current,
                  );
                });
              }}
              className="min-h-9 rounded-md border border-border bg-background px-2 text-foreground"
            >
              <option value="default">Classic</option>
              <option value="soft">Soft</option>
              <option value="chime">Chime</option>
            </select>
          </label>
          <label className="grid gap-1">
            <span className="flex justify-between">
              <span>{copy.volume}</span>
              <span>{Math.round(volume * 100)}%</span>
            </span>
            <input
              aria-label={copy.volume}
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={volume}
              onChange={(event) => setVolume(Number(event.target.value))}
              onPointerUp={(event) =>
                void saveSoundPreferences({ volume: Number(event.currentTarget.value) })
              }
              onKeyUp={(event) =>
                void saveSoundPreferences({ volume: Number(event.currentTarget.value) })
              }
            />
          </label>
          <label className="flex items-center justify-between gap-3">
            <span>{copy.quietHours}</span>
            <input
              aria-label={copy.quietHours}
              type="datetime-local"
              value={
                quietUntil
                  ? new Date(
                      new Date(quietUntil).getTime() -
                        new Date(quietUntil).getTimezoneOffset() * 60000,
                    )
                      .toISOString()
                      .slice(0, 16)
                  : ""
              }
              onChange={(event) => {
                const value = event.target.value;
                const next = value ? new Date(value).toISOString() : null;
                setQuietUntil(next);
                void saveSoundPreferences({ quiet_until: next });
              }}
              className="min-h-9 min-w-0 max-w-[11rem] rounded-md border border-border bg-background px-2 text-foreground"
            />
          </label>
        </div>
        <p className="border-t border-border px-3 py-2 text-[11px] text-muted-foreground">
          {copy.soundHelp}
        </p>
      </section>
    </details>
  );
}
