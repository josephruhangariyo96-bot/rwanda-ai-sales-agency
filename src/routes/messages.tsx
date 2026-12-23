import { useCallback, useEffect, useMemo, useState } from "react";
import { createFileRoute, redirect } from "@tanstack/react-router";
import { MessageCircle, RefreshCw, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { pageHead } from "@/lib/seo";
import type { SupabaseClient } from "@supabase/supabase-js";

export const Route = createFileRoute("/messages")({
  ssr: false,
  beforeLoad: async ({ location }) => {
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) {
      throw redirect({ to: "/auth", search: { redirect: location.href } });
    }
  },
  head: () =>
    pageHead(
      "Private Messages | Rwanda AI Sales Agency",
      "Private member-to-member messages.",
      { noindex: true },
    ),
  component: PrivateMessagesPage,
});

type Conversation = {
  id: string;
  created_at: string;
  last_message_at: string;
  otherUser?: string;
  otherName?: string;
};
type Message = {
  id: string;
  conversation_id: string;
  sender_user_id: string;
  body: string;
  created_at: string;
};
type Member = { user_id: string; display_name: string | null; handle: string };
type RpcResult<T> = { data: T | null; error: { message: string } | null };

async function callRpc<T>(
  name: string,
  args?: Record<string, unknown>,
): Promise<RpcResult<T>> {
  const invoke = supabase.rpc as unknown as (
    this: typeof supabase,
    name: string,
    args?: Record<string, unknown>,
  ) => Promise<RpcResult<T>>;
  return invoke.call(supabase, name, args);
}

function PrivateMessagesPage() {
  const db = supabase as unknown as SupabaseClient;
  const [userId, setUserId] = useState("");
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [handle, setHandle] = useState("");
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState("");

  const loadConversations = useCallback(async () => {
    const { data: auth } = await db.auth.getUser();
    const id = auth.user?.id ?? "";
    setUserId(id);
    if (!id) return;

    const { data, error } = await db
      .from("direct_conversations")
      .select("id,created_at,last_message_at")
      .order("last_message_at", { ascending: false })
      .limit(50);

    if (error) {
      setNotice("Messages could not be loaded. Please refresh.");
      setLoading(false);
      return;
    }

    const rows = (data ?? []) as Conversation[];
    if (!rows.length) {
      setConversations([]);
      setLoading(false);
      return;
    }

    const ids = rows.map((row) => row.id);
    const { data: participants } = await db
      .from("direct_conversation_participants")
      .select("conversation_id,user_id")
      .in("conversation_id", ids);

    const participantRows = (participants ?? []) as {
      conversation_id: string;
      user_id: string;
    }[];
    const otherIds = [
      ...new Set(
        participantRows
          .filter((participant) => participant.user_id !== id)
          .map((participant) => participant.user_id),
      ),
    ];

    const { data: profiles } = otherIds.length
      ? await db
          .from("profiles")
          .select("id,full_name,handle")
          .in("id", otherIds)
      : { data: [] };

    const names = new Map(
      (
        (profiles ?? []) as {
          id: string;
          full_name: string | null;
          handle: string | null;
        }[]
      ).map((profile) => [
        profile.id,
        profile.full_name || (profile.handle ? "@" + profile.handle : "Member"),
      ]),
    );
    const otherByConversation = new Map(
      participantRows
        .filter((participant) => participant.user_id !== id)
        .map((participant) => [participant.conversation_id, participant.user_id]),
    );

    setConversations(
      rows.map((row) => {
        const otherUser = otherByConversation.get(row.id);
        return {
          ...row,
          otherUser,
          otherName: otherUser ? names.get(otherUser) : "Member",
        };
      }),
    );
    setLoading(false);
  }, [db]);

  const loadMessages = useCallback(
    async (conversationId: string) => {
      if (!conversationId) {
        setMessages([]);
        return;
      }

      const { data, error } = await db
        .from("direct_messages")
        .select("id,conversation_id,sender_user_id,body,created_at")
        .eq("conversation_id", conversationId)
        .order("created_at", { ascending: true })
        .limit(100);

      if (error) {
        setNotice("This conversation could not be opened.");
        return;
      }

      setMessages((data ?? []) as Message[]);
      if (userId) {
        await db
          .from("direct_conversation_participants")
          .update({ last_read_at: new Date().toISOString() })
          .eq("conversation_id", conversationId)
          .eq("user_id", userId);
      }
    },
    [db, userId],
  );

  useEffect(() => {
    void loadConversations();
  }, [loadConversations]);

  useEffect(() => {
    void loadMessages(selectedId);
  }, [loadMessages, selectedId]);

  useEffect(() => {
    if (!userId) return;

    const channel = db
      .channel("private-messages-" + userId)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "direct_messages",
        },
        (payload) => {
          const incoming = payload.new as Message;
          if (incoming.conversation_id === selectedId) {
            setMessages((current) =>
              current.some((item) => item.id === incoming.id)
                ? current
                : [...current, incoming],
            );
          }
          void loadConversations();
        },
      )
      .subscribe();

    return () => {
      void db.removeChannel(channel);
    };
  }, [db, userId, selectedId, loadConversations]);

  async function startConversation() {
    if (!handle.trim()) return;

    setBusy(true);
    setNotice("");
    try {
      const found = await callRpc<Member[]>("wallet_find_member", {
        p_handle: handle.trim(),
      });
      if (found.error) throw new Error(found.error.message);

      const recipient = found.data?.[0];
      if (!recipient) {
        throw new Error("No member found. Check the exact member handle.");
      }

      const started = await callRpc<string>("start_direct_conversation", {
        p_recipient_user_id: recipient.user_id,
      });
      if (started.error || !started.data) {
        throw new Error(started.error?.message || "Could not start conversation.");
      }

      setHandle("");
      await loadConversations();
      setSelectedId(started.data);
    } catch (error) {
      setNotice(
        error instanceof Error ? error.message : "Could not start conversation.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function sendMessage() {
    if (!body.trim() || !selectedId) return;

    setBusy(true);
    setNotice("");
    try {
      const sent = await callRpc<string>("send_direct_message", {
        p_conversation_id: selectedId,
        p_body: body,
      });
      if (sent.error) throw new Error(sent.error.message);

      setBody("");
      await loadMessages(selectedId);
      await loadConversations();
    } catch (error) {
      setNotice(
        error instanceof Error ? error.message : "Message could not be sent.",
      );
    } finally {
      setBusy(false);
    }
  }

  const selected = useMemo(
    () => conversations.find((item) => item.id === selectedId),
    [conversations, selectedId],
  );

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <div className="mb-6 flex items-center gap-3">
        <MessageCircle className="size-7 text-primary" />
        <div>
          <h1 className="text-2xl font-bold">Private messages</h1>
          <p className="text-sm text-muted-foreground">
            Send a private message to another member.
          </p>
        </div>
      </div>

      <div className="mb-5 flex flex-col gap-2 rounded-xl border bg-card p-4 sm:flex-row">
        <Input
          value={handle}
          onChange={(event) => setHandle(event.target.value)}
          placeholder="Member handle (e.g. joseph)"
          aria-label="Member handle"
        />
        <Button
          onClick={() => void startConversation()}
          disabled={busy || !handle.trim()}
        >
          Start conversation
        </Button>
      </div>

      {notice && (
        <p
          role="status"
          className="mb-4 rounded-lg border border-destructive/30 p-3 text-sm"
        >
          {notice}
        </p>
      )}

      <div
        className="grid min-h-[28rem] overflow-hidden rounded-2xl border md:grid-cols-[18rem_1fr]"
      >
        <aside className="border-b bg-card md:border-b-0 md:border-r">
          <div className="flex items-center justify-between border-b p-3">
            <h2 className="font-semibold">Conversations</h2>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => void loadConversations()}
              aria-label="Refresh"
            >
              <RefreshCw className="size-4" />
            </Button>
          </div>
          {loading ? (
            <p className="p-4 text-sm text-muted-foreground">Loading…</p>
          ) : conversations.length === 0 ? (
            <p className="p-4 text-sm text-muted-foreground">
              No conversations yet.
            </p>
          ) : (
            conversations.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setSelectedId(item.id)}
                className={`block w-full border-b p-4 text-left text-sm hover:bg-accent ${
                  selectedId === item.id ? "bg-accent" : ""
                }`}
              >
                <span className="block font-semibold">
                  {item.otherName || "Member"}
                </span>
                <span className="text-xs text-muted-foreground">
                  {new Date(item.last_message_at).toLocaleString()}
                </span>
              </button>
            ))
          )}
        </aside>

        <section className="flex min-h-[28rem] flex-col">
          {selected ? (
            <>
              <header className="border-b p-4">
                <h2 className="font-semibold">
                  {selected.otherName || "Member"}
                </h2>
              </header>
              <div className="flex-1 space-y-3 overflow-y-auto p-4">
                {messages.map((item) => (
                  <div
                    key={item.id}
                    className={`max-w-[85%] rounded-xl p-3 text-sm ${
                      item.sender_user_id === userId
                        ? "ml-auto bg-primary text-primary-foreground"
                        : "bg-muted"
                    }`}
                  >
                    <p className="whitespace-pre-wrap break-words">{item.body}</p>
                    <time className="mt-1 block text-[10px] opacity-70">
                      {new Date(item.created_at).toLocaleTimeString()}
                    </time>
                  </div>
                ))}
                {messages.length === 0 && (
                  <p className="text-sm text-muted-foreground">
                    No messages yet. Say hello.
                  </p>
                )}
              </div>
              <form
                className="flex gap-2 border-t p-3"
                onSubmit={(event) => {
                  event.preventDefault();
                  void sendMessage();
                }}
              >
                <Input
                  value={body}
                  onChange={(event) => setBody(event.target.value)}
                  maxLength={4000}
                  placeholder="Write a message…"
                  aria-label="Message"
                />
                <Button
                  type="submit"
                  disabled={busy || !body.trim()}
                  aria-label="Send message"
                >
                  <Send className="size-4" />
                </Button>
              </form>
            </>
          ) : (
            <div
              className="flex flex-1 items-center justify-center p-6 text-center text-sm text-muted-foreground"
            >
              Choose a conversation or start a new one.
            </div>
          )}
        </section>
      </div>

      <p className="mt-3 text-xs text-muted-foreground">
        Messages are private to conversation participants under database access
        controls. Avoid sharing passwords, private keys, or financial secrets.
      </p>
    </main>
  );
}
