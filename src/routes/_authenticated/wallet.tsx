import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  RefreshCw,
  Search,
  Send,
  Wallet,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/_authenticated/wallet")({
  head: () =>
    pageHead(
      "Member Wallet & P2P | Rwanda AI Sales Agency",
      "Manage your wallet and send funds to another registered member.",
      { noindex: true },
    ),
  component: MemberWalletPage,
});

type Currency = "USD" | "RWF" | "USDT";
type Balance = { currency: Currency; balance: number | string };
type Member = {
  user_id: string;
  display_name: string | null;
  handle: string;
};
type Activity = {
  id: string;
  currency: Currency;
  entry_type: string;
  amount: number | string;
  reference: string;
  description: string | null;
  created_at: string;
};
type RpcResult<T> = {
  data: T | null;
  error: { message: string } | null;
};

async function callRpc(name: string, args?: Record<string, unknown>) {
  const invoke = supabase.rpc as unknown as (
    this: typeof supabase,
    name: string,
    args?: Record<string, unknown>,
  ) => Promise<RpcResult<unknown>>;
  return invoke.call(supabase, name, args);
}

function formatMoney(value: number | string, code: Currency) {
  if (code === "USDT") {
    return `${new Intl.NumberFormat("en-US", {
      maximumFractionDigits: 4,
    }).format(Number(value))} USDT`;
  }
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: code,
    maximumFractionDigits: code === "RWF" ? 0 : 4,
  }).format(Number(value));
}

function MemberWalletPage() {
  const [balances, setBalances] = useState<Balance[]>([]);
  const [activity, setActivity] = useState<Activity[]>([]);
  const [handle, setHandle] = useState("");
  const [savedHandle, setSavedHandle] = useState("");
  const [lookup, setLookup] = useState("");
  const [recipient, setRecipient] = useState<Member | null>(null);
  const [currency, setCurrency] = useState<Currency>("RWF");
  const [amount, setAmount] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const idempotencyKey = useRef<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    const [balanceResult, activityResult, handleResult] = await Promise.all([
      callRpc("wallet_get_balances"),
      callRpc("wallet_get_activity", { p_limit: 30 }),
      callRpc("wallet_get_my_handle"),
    ]);
    if (balanceResult.error) {
      setMessage(balanceResult.error.message);
    } else {
      setBalances((balanceResult.data ?? []) as Balance[]);
    }
    if (activityResult.error) {
      setMessage(activityResult.error.message);
    } else {
      setActivity((activityResult.data ?? []) as Activity[]);
    }
    if (!handleResult.error && typeof handleResult.data === "string") {
      setHandle(handleResult.data);
      setSavedHandle(handleResult.data);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  async function saveHandle() {
    setBusy(true);
    setMessage("");
    const result = await callRpc("wallet_set_handle", {
      p_handle: handle,
    });
    if (result.error) {
      setMessage(result.error.message);
    } else {
      const nextHandle = String(result.data ?? handle.toLowerCase().trim());
      setSavedHandle(nextHandle);
      setHandle(nextHandle);
      setMessage("Your member handle is ready.");
    }
    setBusy(false);
  }

  async function findRecipient() {
    setBusy(true);
    setMessage("");
    setRecipient(null);
    const result = await callRpc("wallet_find_member", {
      p_handle: lookup,
    });
    if (result.error) {
      setMessage(result.error.message);
    } else {
      const found = (result.data as Member[] | null)?.[0] ?? null;
      setRecipient(found);
      if (!found) {
        setMessage("No member found with that exact handle.");
      }
    }
    setBusy(false);
  }

  async function sendTransfer() {
    const numericAmount = Number(amount);
    if (
      !recipient ||
      !Number.isFinite(numericAmount) ||
      numericAmount <= 0 ||
      (currency === "RWF" && !Number.isInteger(numericAmount))
    ) {
      return;
    }
    setBusy(true);
    setMessage("");
    idempotencyKey.current ??= crypto.randomUUID();
    const result = await callRpc("wallet_transfer", {
      p_to_user: recipient.user_id,
      p_currency: currency,
      p_amount: numericAmount,
      p_reference: idempotencyKey.current,
    });
    if (result.error) {
      setMessage(result.error.message);
    } else {
      idempotencyKey.current = null;
      setAmount("");
      setRecipient(null);
      setLookup("");
      setMessage(
        "Transfer submitted successfully. Your wallet history has been refreshed.",
      );
      await refresh();
    }
    setBusy(false);
  }

  const grossAmount = Number(amount);
  const validAmount =
    amount.trim() !== "" &&
    Number.isFinite(grossAmount) &&
    grossAmount > 0 &&
    (currency !== "RWF" || Number.isInteger(grossAmount));

  return (
    <main className="mx-auto max-w-5xl px-4 py-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-primary">MEMBER FINANCE</p>
          <h1 className="mt-2 text-3xl font-bold">Wallet & Peer-to-Peer</h1>
          <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
            Send supported balances to another Rwanda AI Agency member using
            their exact handle.
          </p>
        </div>
        <Button
          variant="outline"
          onClick={() => void refresh()}
          disabled={loading || busy}
        >
          <RefreshCw className="mr-2 size-4" /> Refresh
        </Button>
      </div>

      <section
        className="mt-8 grid gap-3 sm:grid-cols-3"
        aria-label="Wallet balances"
      >
        {(["RWF", "USD", "USDT"] as Currency[]).map((code) => (
          <div key={code} className="rounded-2xl border bg-card p-5">
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Wallet className="size-4" /> {code} balance
            </div>
            <p className="mt-3 text-2xl font-bold tabular-nums">
              {loading
                ? "Loading…"
                : formatMoney(
                    balances.find((balance) => balance.currency === code)
                      ?.balance ?? 0,
                    code,
                  )}
            </p>
          </div>
        ))}
      </section>

      <section className="mt-8 grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border bg-card p-5 sm:p-6">
          <h2 className="text-xl font-semibold">Your P2P handle</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Choose a unique public handle. Other members can find you only by
            searching this exact handle.
          </p>
          <div className="mt-4 space-y-2">
            <Label htmlFor="wallet-handle">Handle</Label>
            <div className="flex gap-2">
              <Input
                id="wallet-handle"
                value={handle}
                onChange={(event) =>
                  setHandle(event.target.value.toLowerCase())
                }
                placeholder="e.g. joseph_01"
                maxLength={24}
              />
              <Button
                onClick={() => void saveHandle()}
                disabled={busy || handle.trim().length < 3}
              >
                Save
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">
              3–24 characters: lowercase letters, numbers and underscores.
            </p>
            {savedHandle && (
              <p className="text-sm text-primary">
                Your handle: @{savedHandle}
              </p>
            )}
          </div>
        </div>

        <div className="rounded-2xl border bg-card p-5 sm:p-6">
          <h2 className="text-xl font-semibold">Send money to a member</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Search by exact handle, confirm the recipient, then send from your
            available wallet balance.
          </p>
          <div className="mt-4 space-y-2">
            <Label htmlFor="recipient-handle">Recipient handle</Label>
            <div className="flex gap-2">
              <Input
                id="recipient-handle"
                value={lookup}
                onChange={(event) =>
                  setLookup(event.target.value.toLowerCase())
                }
                placeholder="member_handle"
                maxLength={24}
              />
              <Button
                variant="outline"
                onClick={() => void findRecipient()}
                disabled={busy || lookup.trim().length < 3}
              >
                <Search className="mr-2 size-4" /> Find
              </Button>
            </div>
          </div>

          {recipient && (
            <div className="mt-4 rounded-xl border border-primary/40 bg-primary/5 p-4">
              <p className="text-xs text-muted-foreground">Recipient found</p>
              <p className="mt-1 font-semibold">
                {recipient.display_name || recipient.handle}
              </p>
              <p className="text-sm text-primary">@{recipient.handle}</p>
              <div className="mt-4 grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label htmlFor="transfer-currency">Currency</Label>
                  <select
                    id="transfer-currency"
                    className="h-10 w-full rounded-md border bg-background px-3 text-sm"
                    value={currency}
                    onChange={(event) =>
                      setCurrency(event.target.value as Currency)
                    }
                  >
                    <option value="RWF">RWF</option>
                    <option value="USD">USD</option>
                    <option value="USDT">USDT</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <Label htmlFor="transfer-amount">Amount</Label>
                  <Input
                    id="transfer-amount"
                    type="number"
                    min={currency === "RWF" ? "1" : "0.00000001"}
                    step={currency === "RWF" ? "1" : "any"}
                    value={amount}
                    onChange={(event) => setAmount(event.target.value)}
                    placeholder="0.00"
                  />
                </div>
              </div>
              {validAmount && (
                <div className="mt-3 rounded-lg bg-muted/60 p-3 text-sm">
                  <div className="flex justify-between gap-3">
                    <span>You send</span>
                    <strong>{formatMoney(grossAmount, currency)}</strong>
                  </div>
                  <div className="mt-1 flex justify-between gap-3">
                    <span>Recipient receives</span>
                    <strong className="text-primary">
                      {formatMoney(grossAmount, currency)}
                    </strong>
                  </div>
                  <p className="mt-2 text-xs text-muted-foreground">
                    No platform commission is currently deducted from internal
                    P2P transfers.
                  </p>
                </div>
              )}
              <Button
                className="mt-4 w-full"
                onClick={() => void sendTransfer()}
                disabled={busy || !validAmount}
              >
                <Send className="mr-2 size-4" />
                {busy ? "Processing…" : "Send transfer"}
              </Button>
            </div>
          )}
        </div>
      </section>

      {message && (
        <p
          role="status"
          className="mt-5 rounded-xl border bg-muted/40 p-3 text-sm"
        >
          {message}
        </p>
      )}

      <section className="mt-8 rounded-2xl border bg-card p-5 sm:p-6">
        <h2 className="text-xl font-semibold">Recent wallet activity</h2>
        {activity.length === 0 ? (
          <p className="mt-4 text-sm text-muted-foreground">
            {loading ? "Loading activity…" : "No wallet transactions yet."}
          </p>
        ) : (
          <div className="mt-4 divide-y">
            {activity.map((entry) => {
              const incoming = Number(entry.amount) > 0;
              return (
                <div
                  key={entry.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="rounded-full bg-muted p-2">
                      {incoming ? (
                        <ArrowDownLeft className="size-4 text-primary" />
                      ) : (
                        <ArrowUpRight className="size-4" />
                      )}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">
                        {entry.description ||
                          entry.entry_type.replaceAll("_", " ")}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {new Date(entry.created_at).toLocaleString()}
                      </p>
                    </div>
                  </div>
                  <p
                    className={`font-semibold tabular-nums ${
                      incoming ? "text-primary" : ""
                    }`}
                  >
                    {incoming ? "+" : ""}
                    {formatMoney(entry.amount, entry.currency)}
                  </p>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <p className="mt-6 text-xs leading-relaxed text-muted-foreground">
        P2P transfers are internal wallet transfers and do not use MTN MoMo or
        the blockchain. They require an available, verified wallet balance. The
        recipient receives the exact amount sent; no platform commission is
        currently deducted. External deposits and withdrawals remain subject
        to admin verification until official payment and payout integrations
        are connected.
      </p>
    </main>
  );
}
