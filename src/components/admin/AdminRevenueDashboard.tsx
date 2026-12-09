const revenueStreams = [
  {
    title: "Owner-operated mining",
    description:
      "Only hardware or a provider account controlled by the owner may be counted. Provider-confirmed receipts and operating costs are required.",
    status: "No verified payout connected",
  },
  {
    title: "Owner referral / operator commissions",
    description:
      "Accrue only from eligible, provider-confirmed net proceeds actually received from referred members, after disclosed costs and provider approval.",
    status: "Not active",
  },
  {
    title: "Agency and platform revenue",
    description:
      "Manual MTN MoMo and USDT receipts must be matched to the existing verified payment records before they count as received revenue.",
    status: "Use verified Payments records",
  },
] as const;

const ownerDestinations = [
  "Owner-operated mining proceeds",
  "Earned referral / operator commissions",
  "Other agency business revenue",
] as const;

export function AdminRevenueDashboard() {
  return (
    <section className="space-y-6">
      <div className="rounded-2xl border border-warning/50 bg-warning/10 p-5">
        <p className="text-xs font-semibold uppercase tracking-wide text-warning">
          Financial data connection
        </p>
        <h2 className="mt-1 text-xl font-bold">
          Revenue dashboard · verification required
        </h2>
        <p className="mt-2 text-sm text-muted-foreground">
          This is a safe dashboard foundation. No mining, referral or owner payout
          ledger is connected yet, so this panel intentionally shows no balances or
          earnings.
        </p>
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        <article className="rounded-xl border bg-card p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Owner platform service fee
          </p>
          <p className="mt-2 text-3xl font-bold tabular-nums">0%</p>
          <p className="mt-2 text-sm text-muted-foreground">
            Policy target: no platform service fee on the owner's own verified mining
            proceeds or eligible referral commissions. This does not waive third-party
            or operating costs.
          </p>
        </article>
        <article className="rounded-xl border bg-card p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Owner referral commission basis
          </p>
          <p className="mt-2 text-lg font-bold">Verified net proceeds only</p>
          <p className="mt-2 text-sm text-muted-foreground">
            No commission for signups, deposits, purchases or referrals alone. Provider
            terms, member disclosure and applicable law must permit the commission.
          </p>
        </article>
      </div>

      <div className="grid gap-3 md:grid-cols-3">
        {revenueStreams.map((stream) => (
          <article key={stream.title} className="rounded-xl border bg-card p-4">
            <p className="text-sm font-semibold">{stream.title}</p>
            <p className="mt-2 text-sm leading-5 text-muted-foreground">
              {stream.description}
            </p>
            <p className="mt-4 rounded-lg bg-muted px-3 py-2 text-xs font-medium">
              {stream.status}
            </p>
          </article>
        ))}
      </div>

      <section className="rounded-xl border p-5">
        <h3 className="font-semibold">Separate owner receiving destinations</h3>
        <p className="mt-2 text-sm text-muted-foreground">
          The future setup will store only public receiving details, after ownership
          verification and admin confirmation. Never enter a seed phrase, private
          key, exchange password or account login here.
        </p>
        <ul className="mt-4 grid gap-2 sm:grid-cols-3">
          {ownerDestinations.map((destination) => (
            <li
              key={destination}
              className="rounded-lg border bg-card p-3 text-sm"
            >
              <p className="font-medium">{destination}</p>
              <p className="mt-2 text-xs text-muted-foreground">
                Not configured
              </p>
            </li>
          ))}
        </ul>
      </section>

      <section className="rounded-xl border p-5">
        <h3 className="font-semibold">
          Required evidence before marking revenue paid
        </h3>
        <ul className="mt-3 grid gap-2 text-sm text-muted-foreground sm:grid-cols-2">
          <li>Provider or payment-rail confirmation</li>
          <li>Exact amount and original asset/currency</li>
          <li>Verified destination ownership</li>
          <li>Unique transaction or provider reference</li>
          <li>Eligible costs and net proceeds calculation</li>
          <li>Immutable audit event and reconciliation</li>
        </ul>
      </section>

      <p className="text-xs text-muted-foreground">
        Owner platform-fee waivers do not cover hardware, electricity, hosting,
        pool, network, tax or provider costs. Member-owned proceeds and withdrawals
        must remain separate and must never be redirected to the owner.
      </p>
    </section>
  );
}
