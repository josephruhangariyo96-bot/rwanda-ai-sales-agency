import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowDownLeft, ArrowUpRight, RefreshCw, Search, Send, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CurrencyConverter } from "@/components/payment/CurrencyConverter";
import { supabase } from "@/integrations/supabase/client";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/_authenticated/wallet")({
  head: () =>
    pageHead(
      "Member Wallet & P2P | Rwanda AI Sales Agency",
      "Manage your wallet and send funds to another member.",
      {
        noindex: true,
      },
    ),
  component: MemberWalletPage,
});

type Currency = "USD" | "RWF" | "USDT";
type Balance = { currency: Currency; balance: number | string };
type Member = { user_id: string; display_name: string | null; handle: string };
type Activity = {
  id: string;
  currency: Currency;
  entry_type: string;
  amount: number | string;
  reference: string;
  description: string | null;
  created_at: string;
};
type RpcResult<T> = { data: T | null; error: { message: string } | null };
type PendingWithdrawal = { fingerprint?: string; reference?: string };

async function callRpc(name: string, args?: Record<string, unknown>) {
  const invoke = supabase.rpc as unknown as (
    this: typeof supabase,
    name: string,
    args?: Record<string, unknown>,
  ) => Promise<RpcResult<unknown>>;
  return invoke.call(supabase, name, args);
}

function formatMoney(value: number | string, currency: Currency) {
  const amount = Number(value);
  if (currency === "USDT") {
    return `${new Intl.NumberFormat("en-US", { maximumFractionDigits: 4 }).format(amount)} USDT`;
  }
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    maximumFractionDigits: currency === "RWF" ? 0 : 4,
  }).format(amount);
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
  const [depositCurrency, setDepositCurrency] = useState<Currency>("RWF");
  const [depositAmount, setDepositAmount] = useState("");
  const [depositReference, setDepositReference] = useState("");
  const [withdrawCurrency, setWithdrawCurrency] = useState<Currency>("RWF");
  const [withdrawAmount, setWithdrawAmount] = useState("");
  const [withdrawDestination, setWithdrawDestination] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const idempotencyKey = useRef<string | null>(null);
  const withdrawalIdempotencyKey = useRef<string | null>(null);
  const withdrawalFingerprint = useRef<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const [balanceResult, activityResult, handleResult] = await Promise.all([
        callRpc("wallet_get_balances"),
        callRpc("wallet_get_activity", { p_limit: 30 }),
        callRpc("wallet_get_my_handle"),
      ]);
      if (balanceResult.error) setMessage(balanceResult.error.message);
      else setBalances((balanceResult.data ?? []) as Balance[]);
      if (activityResult.error) setMessage(activityResult.error.message);
      else setActivity((activityResult.data ?? []) as Activity[]);
      if (!handleResult.error && typeof handleResult.data === "string") {
        setHandle(handleResult.data);
        setSavedHandle(handleResult.data);
      }
    } catch {
      setMessage("Wallet could not be refreshed. Please try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  async function saveHandle() {
    setBusy(true);
    setMessage("");
    try {
      const result = await callRpc("wallet_set_handle", { p_handle: handle });
      if (result.error) {
        setMessage(result.error.message);
      } else {
        const nextHandle = String(result.data ?? handle.toLowerCase().trim());
        setSavedHandle(nextHandle);
        setHandle(nextHandle);
        setMessage("Your member handle is ready.");
      }
    } catch {
      setMessage("Your member handle could not be saved. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function findRecipient() {
    setBusy(true);
    setMessage("");
    setRecipient(null);
    try {
      const result = await callRpc("wallet_find_member", { p_handle: lookup });
      if (result.error) {
        setMessage(result.error.message);
      } else {
        const found = (result.data as Member[] | null)?.[0] ?? null;
        setRecipient(found);
        if (!found) setMessage("No member found with that exact handle.");
      }
    } catch {
      setMessage("Member lookup failed. Please check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  async function submitDeposit() {
    const value = Number(depositAmount);
    if (!Number.isFinite(value) || value <= 0 || !depositReference.trim()) return;
    if (depositCurrency === "RWF" && !Number.isInteger(value)) return;
    if (depositCurrency === "USDT" && value !== Number(value.toFixed(6))) return;
    setBusy(true);
    setMessage("");
    try {
      const result = await callRpc("wallet_submit_deposit", {
        p_currency: depositCurrency,
        p_amount: value,
        p_method: depositCurrency === "RWF" ? "momo" : "usdt_trc20",
        p_payer_reference: depositReference.trim(),
      });
      if (result.error) {
        setMessage(result.error.message);
      } else {
        setDepositAmount("");
        setDepositReference("");
        setMessage(
          "Deposit request submitted. Your balance will change only after an administrator verifies the payment.",
        );
      }
    } catch {
      setMessage("Deposit request could not be submitted. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function submitWithdrawal() {
    const value = Number(withdrawAmount);
    if (!Number.isFinite(value) || value <= 0 || !withdrawDestination.trim()) return;
    if (withdrawCurrency === "RWF" && !Number.isInteger(value)) return;
    if (withdrawCurrency === "USDT" && value !== Number(value.toFixed(6))) return;
    const fingerprint = JSON.stringify([withdrawCurrency, value, withdrawDestination.trim()]);
    if (withdrawalFingerprint.current !== fingerprint) {
      withdrawalFingerprint.current = fingerprint;
      withdrawalIdempotencyKey.current = null;
    }
    if (!withdrawalIdempotencyKey.current) {
      try {
        const saved = sessionStorage.getItem("ras-wallet-pending-withdrawal");
        const pending = saved ? (JSON.parse(saved) as PendingWithdrawal) : null;
        if (
          pending?.fingerprint === fingerprint &&
          typeof pending.reference === "string" &&
          pending.reference.length > 0
        ) {
          withdrawalIdempotencyKey.current = pending.reference;
        }
      } catch {
        // sessionStorage may be unavailable; the in-memory key still protects retries.
      }
    }
    withdrawalIdempotencyKey.current ??= crypto.randomUUID();
    try {
      sessionStorage.setItem(
        "ras-wallet-pending-withdrawal",
        JSON.stringify({
          fingerprint,
          reference: withdrawalIdempotencyKey.current,
        }),
      );
    } catch {
      // Keep the in-memory idempotency key if browser storage is unavailable.
    }
    setBusy(true);
    setMessage("");
    try {
      const result = await callRpc("wallet_submit_withdrawal", {
        p_currency: withdrawCurrency,
        p_amount: value,
        p_method: withdrawCurrency === "RWF" ? "momo" : "usdt_trc20",
        p_destination: withdrawDestination.trim(),
        p_reference: withdrawalIdempotencyKey.current,
      });
      if (result.error) {
        setMessage(result.error.message);
      } else {
        withdrawalIdempotencyKey.current = null;
        withdrawalFingerprint.current = null;
        try {
          sessionStorage.removeItem("ras-wallet-pending-withdrawal");
        } catch {
          // The request succeeded; an inaccessible browser cache must not block the UI.
        }
        setWithdrawAmount("");
        setWithdrawDestination("");
        setMessage(
          "Withdrawal request submitted. The amount is reserved while an administrator reviews and processes the payout.",
        );
        await refresh();
      }
    } catch {
      setMessage("Withdrawal request could not be submitted. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function sendTransfer() {
    const numericAmount = Number(amount);
    if (!recipient || !Number.isFinite(numericAmount) || numericAmount <= 0) return;
    if (currency === "RWF" && !Number.isInteger(numericAmount)) return;
    if (currency === "USDT" && numericAmount !== Number(numericAmount.toFixed(6))) return;
    if (currency === "USD" && numericAmount !== Number(numericAmount.toFixed(8))) return;
    setBusy(true);
    setMessage("");
    idempotencyKey.current ??= crypto.randomUUID();
    try {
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
        setMessage("Transfer completed. Wallet activity has been refreshed.");
        await refresh();
      }
    } catch {
      setMessage(
        "Transfer status could not be confirmed. Refresh wallet activity before retrying.",
      );
    } finally {
      setBusy(false);
    }
  }

  const numericAmount = Number(amount);
  const validAmount =
    amount.trim() !== "" &&
    Number.isFinite(numericAmount) &&
    numericAmount > 0 &&
    (currency !== "RWF" || Number.isInteger(numericAmount)) &&
    (currency !== "USDT" || numericAmount === Number(numericAmount.toFixed(6))) &&
    (currency !== "USD" || numericAmount === Number(numericAmount.toFixed(8)));

  return (
    <main className="mx-auto max-w-5xl space-y-8 px-4 py-10">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-primary">MEMBER FINANCE</p>
          <h1 className="mt-2 text-3xl font-bold">Wallet & Peer-to-Peer</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Send balances to another member using their exact handle.
          </p>
        </div>
        <Button variant="outline" onClick={() => void refresh()} disabled={loading || busy}>
          <RefreshCw className="mr-2 size-4" /> Refresh
        </Button>
      </header>

      <section className="grid gap-3 sm:grid-cols-3" aria-label="Wallet balances">
        {(["RWF", "USD", "USDT"] as Currency[]).map((code) => (
          <div key={code} className="rounded-2xl border bg-card p-5">
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Wallet className="size-4" /> {code} balance
            </div>
            <p className="mt-3 text-2xl font-bold tabular-nums">
              {loading
                ? "Loading…"
                : formatMoney(balances.find((item) => item.currency === code)?.balance ?? 0, code)}
            </p>
          </div>
        ))}
      </section>

      <CurrencyConverter />

      <section className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-4 rounded-2xl border bg-card p-5">
          <div>
            <h2 className="text-xl font-semibold">Your P2P handle</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Members can find you only by searching your exact handle.
            </p>
          </div>
          <div className="space-y-2">
            <Label htmlFor="wallet-handle">Handle</Label>
            <div className="flex gap-2">
              <Input
                id="wallet-handle"
                value={handle}
                onChange={(event) => setHandle(event.target.value.toLowerCase())}
                placeholder="e.g. member_01"
                maxLength={24}
              />
              <Button onClick={() => void saveHandle()} disabled={busy || handle.trim().length < 3}>
                Save
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">
              3–24 characters: lowercase letters, numbers and underscores.
            </p>
            {savedHandle && <p className="text-sm text-primary">Your handle: @{savedHandle}</p>}
          </div>
        </div>

        <div className="space-y-4 rounded-2xl border bg-card p-5">
          <div>
            <h2 className="text-xl font-semibold">Send money to a member</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Search by exact handle, confirm the recipient, then send from your available balance.
            </p>
          </div>
          <div className="space-y-2">
            <Label htmlFor="recipient-handle">Recipient handle</Label>
            <div className="flex gap-2">
              <Input
                id="recipient-handle"
                value={lookup}
                onChange={(event) => setLookup(event.target.value.toLowerCase())}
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
            <div className="space-y-4 rounded-xl border border-primary/40 bg-primary/5 p-4">
              <div>
                <p className="text-xs text-muted-foreground">Recipient found</p>
                <p className="mt-1 font-semibold">{recipient.display_name || recipient.handle}</p>
                <p className="text-sm text-primary">@{recipient.handle}</p>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label htmlFor="transfer-currency">Currency</Label>
                  <select
                    id="transfer-currency"
                    className="h-10 w-full rounded-md border bg-background px-3 text-sm"
                    value={currency}
                    onChange={(event) => setCurrency(event.target.value as Currency)}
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
                <div className="rounded-lg bg-muted/60 p-3 text-sm">
                  <div className="flex justify-between gap-3">
                    <span>You send</span>
                    <strong>{formatMoney(numericAmount, currency)}</strong>
                  </div>
                  <div className="mt-1 flex justify-between gap-3">
                    <span>Recipient receives</span>
                    <strong className="text-primary">{formatMoney(numericAmount, currency)}</strong>
                  </div>
                  <p className="mt-2 text-xs text-muted-foreground">
                    No platform commission is deducted from internal P2P transfers.
                  </p>
                </div>
              )}
              <Button
                className="w-full"
                onClick={() => void sendTransfer()}
                disabled={busy || !validAmount}
              >
                <Send className="mr-2 size-4" /> {busy ? "Processing…" : "Send transfer"}
              </Button>
            </div>
          )}
        </div>
      </section>

      <section
        className="grid gap-6 lg:grid-cols-2"
        aria-label="External wallet deposits and withdrawals"
      >
        <form
          className="space-y-4 rounded-2xl border bg-card p-5"
          onSubmit={(event) => {
            event.preventDefault();
            void submitDeposit();
          }}
        >
          <div>
            <h2 className="text-xl font-semibold">Add funds</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Submit MTN MoMo (RWF) or USDT TRC20 payment details. Funds are not credited until an
              administrator verifies receipt.
            </p>
          </div>
          <div className="space-y-2">
            <Label htmlFor="wallet-deposit-currency">Currency and payment rail</Label>
            <select
              id="wallet-deposit-currency"
              className="h-10 w-full rounded-md border bg-background px-3 text-sm"
              value={depositCurrency}
              onChange={(event) => setDepositCurrency(event.target.value as Currency)}
            >
              <option value="RWF">RWF — MTN MoMo</option>
              <option value="USDT">USDT — TRC20</option>
            </select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="wallet-deposit-amount">Amount</Label>
            <Input
              id="wallet-deposit-amount"
              type="number"
              min="0.000001"
              step="any"
              value={depositAmount}
              onChange={(event) => setDepositAmount(event.target.value)}
              required
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="wallet-deposit-reference">Payment transaction reference</Label>
            <Input
              id="wallet-deposit-reference"
              value={depositReference}
              onChange={(event) => setDepositReference(event.target.value)}
              maxLength={160}
              minLength={4}
              placeholder="Enter the real payment reference"
              required
            />
          </div>
          <Button
            type="submit"
            className="w-full"
            disabled={busy || !depositAmount || !depositReference.trim()}
          >
            {busy ? "Submitting…" : "Submit deposit request"}
          </Button>
        </form>

        <form
          className="space-y-4 rounded-2xl border bg-card p-5"
          onSubmit={(event) => {
            event.preventDefault();
            void submitWithdrawal();
          }}
        >
          <div>
            <h2 className="text-xl font-semibold">Withdraw funds</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Choose MTN MoMo (RWF) or USDT TRC20. Available funds are reserved until an
              administrator confirms payout or rejects the request.
            </p>
          </div>
          <div className="space-y-2">
            <Label htmlFor="wallet-withdraw-currency">Currency and payout rail</Label>
            <select
              id="wallet-withdraw-currency"
              className="h-10 w-full rounded-md border bg-background px-3 text-sm"
              value={withdrawCurrency}
              onChange={(event) => {
                withdrawalIdempotencyKey.current = null;
                withdrawalFingerprint.current = null;
                setWithdrawCurrency(event.target.value as Currency);
              }}
            >
              <option value="RWF">RWF — MTN MoMo</option>
              <option value="USDT">USDT — TRC20</option>
            </select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="wallet-withdraw-amount">Amount</Label>
            <Input
              id="wallet-withdraw-amount"
              type="number"
              min="0.000001"
              step="any"
              value={withdrawAmount}
              onChange={(event) => {
                withdrawalIdempotencyKey.current = null;
                withdrawalFingerprint.current = null;
                setWithdrawAmount(event.target.value);
              }}
              required
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="wallet-withdraw-destination">
              {withdrawCurrency === "RWF" ? "MTN MoMo number" : "USDT TRC20 address"}
            </Label>
            <Input
              id="wallet-withdraw-destination"
              value={withdrawDestination}
              onChange={(event) => {
                withdrawalIdempotencyKey.current = null;
                withdrawalFingerprint.current = null;
                setWithdrawDestination(event.target.value);
              }}
              maxLength={200}
              minLength={6}
              placeholder={withdrawCurrency === "RWF" ? "07…" : "T…"}
              required
            />
          </div>
          <Button
            type="submit"
            className="w-full"
            disabled={busy || !withdrawAmount || !withdrawDestination.trim()}
          >
            {busy ? "Submitting…" : "Submit withdrawal request"}
          </Button>
        </form>
      </section>

      {message && (
        <p role="status" className="rounded-xl border bg-muted/40 p-3 text-sm">
          {message}
        </p>
      )}

      <section className="rounded-2xl border bg-card p-5">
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
                        {entry.description || entry.entry_type.replaceAll("_", " ")}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {new Date(entry.created_at).toLocaleString()}
                      </p>
                    </div>
                  </div>
                  <p className={`font-semibold tabular-nums ${incoming ? "text-primary" : ""}`}>
                    {incoming ? "+" : ""}
                    {formatMoney(entry.amount, entry.currency)}
                  </p>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <p className="text-xs leading-relaxed text-muted-foreground">
        P2P transfers are internal wallet transfers, not MTN MoMo or blockchain payments. They
        require an available verified balance. The recipient receives the exact amount sent.
        External deposits and withdrawals remain subject to admin verification until official
        payment integrations are connected.
      </p>
    </main>
  );
}
