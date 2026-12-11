type VerifiedPayment = {
  amount_usd: number;
  method: string;
  reference: string;
  plan: string;
  verified_at: string | null;
  created_at: string;
};

const revenueStreams = [
  {
    title: "Owner-operated mining",
    description: [
      "Only hardware or a provider account controlled by the owner may be counted.",
      "Provider-confirmed receipts and operating costs are required.",
    ].join(" "),
    status: "No verified payout connected",
  },
  {
    title: "Owner referral / operator commissions",
    description: [
      "Accrue only from eligible, provider-confirmed net proceeds actually received from referred members,",
      "after disclosed costs and provider approval.",
    ].join(" "),
    status: "Not active",
  },
  {
    title: "Agency and platform revenue",
    description: [
      "Verified MTN MoMo and USDT receipts are summarized below from the agency payment review",
      "records.",
    ].join(" "),
    status: "Connected to verified payments",
  },
] as const;

const ownerDestinations = [
  "Owner-operated mining proceeds",
  "Earned referral / operator commissions",
  "Other agency business revenue",
] as const;

const money = (amount: number) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 2,
  }).format(amount);

export function AdminRevenueDashboard({
  payments,
}: {
  payments: VerifiedPayment[];
}) {
  const totalReceived = payments.reduce(
    (total, payment) => total + Number(payment.amount_usd || 0),
    0,
  );
  const now = new Date();
  const receivedThisMonth = payments.reduce((total, payment) => {
    const settledAt = new Date(payment.verified_at ?? payment.created_at);
    return settledAt.getFullYear() === now.getFullYear() &&
      settledAt.getMonth() === now.getMonth()
      ? total + Number(payment.amount_usd || 0)
      : total;
  }, 0);
  const recentPayments = [...payments]
    .sort((a, b) =>
      new Date(b.verified_at ?? b.created_at).getTime() -
      new Date(a.verified_at ?? a.created_at).getTime(),
    )
    .slice(0, 8);

  return (
    <section className="space-y-6">
      <div className="rounded-2xl border border-success/40 bg-success/5 p-5">
        <p className="text-xs font-semibold uppercase tracking-wide text-success">
          Verified agency receipts · gross, not net profit
        </p>
        <h2 className="mt-1 text-xl font-bold">Revenue dashboard</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          These figures include only payment requests marked verified by the admin. They exclude
          pending or rejected payments and do not represent mining earnings or net profit.
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <article className="rounded-xl border bg-card p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Total verified receipts
          </p>
          <p className="mt-2 text-2xl font-bold tabular-nums">{money(totalReceived)}</p>
          <p className="mt-1 text-xs text-muted-foreground">
            {payments.length} verified payments
          </p>
        </article>
        <article className="rounded-xl border bg-card p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Verified this month
          </p>
          <p className="mt-2 text-2xl font-bold tabular-nums">{money(receivedThisMonth)}</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Based on payment verification date
          </p>
        </article>
        <article className="rounded-xl border bg-card p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Owner platform service fee
          </p>
          <p className="mt-2 text-2xl font-bold tabular-nums">0%</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Third-party and operating costs still apply.
          </p>
        </article>
      </div>

      <section className="overflow-hidden rounded-xl border">
        <div className="border-b p-4">
          <h3 className="font-semibold">Latest verified payments</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            Reconciled agency receipts only. Check the Payments tab for full review details.
          </p>
        </div>
        {recentPayments.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[620px] text-left text-sm">
              <thead className="bg-muted/60 text-xs text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 font-medium">Reference</th>
                  <th className="px-4 py-3 font-medium">Package</th>
                  <th className="px-4 py-3 font-medium">Method</th>
                  <th className="px-4 py-3 text-right font-medium">Amount</th>
                  <th className="px-4 py-3 font-medium">Verified</th>
                </tr>
              </thead>
              <tbody>
                {recentPayments.map((payment) => (
                  <tr key={payment.reference} className="border-t">
                    <td className="px-4 py-3 font-mono text-xs">{payment.reference}</td>
                    <td className="px-4 py-3">{payment.plan}</td>
                    <td className="px-4 py-3 uppercase">{payment.method}</td>
                    <td className="px-4 py-3 text-right font-medium tabular-nums">
                      {money(Number(payment.amount_usd || 0))}
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">
                      {new Intl.DateTimeFormat("en", { dateStyle: "medium" }).format(
                        new Date(payment.verified_at ?? payment.created_at),
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="p-4 text-sm text-muted-foreground">
            No payments have been verified yet. Verified receipts will appear here automatically.
          </p>
        )}
      </section>

      <div className="grid gap-3 md:grid-cols-3">
        {revenueStreams.map((stream) => (
          <article key={stream.title} className="rounded-xl border bg-card p-4">
            <p className="text-sm font-semibold">{stream.title}</p>
            <p className="mt-2 text-sm leading-5 text-muted-foreground">{stream.description}</p>
            <p className="mt-4 rounded-lg bg-muted px-3 py-2 text-xs font-medium">
              {stream.status}
            </p>
          </article>
        ))}
      </div>

      <section className="rounded-xl border p-5">
        <h3 className="font-semibold">Separate owner receiving destinations</h3>
        <p className="mt-2 text-sm text-muted-foreground">
          The future setup will store only public receiving details, after ownership verification
          and admin confirmation. Never enter a seed phrase, private key, exchange password or
          account login here.
        </p>
        <ul className="mt-4 grid gap-2 sm:grid-cols-3">
          {ownerDestinations.map((destination) => (
            <li key={destination} className="rounded-lg border bg-card p-3 text-sm">
              <p className="font-medium">{destination}</p>
              <p className="mt-2 text-xs text-muted-foreground">Not configured</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="rounded-xl border p-5">
        <h3 className="font-semibold">Required evidence before marking revenue paid</h3>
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
        Owner platform-fee waivers do not cover hardware, electricity, hosting, pool, network, tax
        or provider costs. Member-owned proceeds and withdrawals must remain separate and must never
        be redirected to the owner.
      </p>
    </section>
  );
}
