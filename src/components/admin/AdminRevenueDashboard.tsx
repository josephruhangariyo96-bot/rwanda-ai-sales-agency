type VerifiedPayment = {
  amount_usd: number;
  method: string;
  reference: string;
  plan: string;
  verified_at: string | null;
  created_at: string;
};

const money = (amount: number) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 2,
  }).format(amount);

const revenueStreams = [
  {
    title: "Agency payments",
    detail: "Only admin-verified MTN MoMo and USDT receipts are counted.",
    status: "Connected",
  },
  {
    title: "Mining proceeds",
    detail: "Requires real provider evidence and confirmed payouts.",
    status: "Not connected",
  },
  {
    title: "Referral commissions",
    detail: "Requires eligible, provider-confirmed net proceeds.",
    status: "Not active",
  },
] as const;

const evidenceRequirements = [
  "Provider or payment-rail confirmation",
  "Exact amount and original currency",
  "Unique transaction reference",
  "Verified destination ownership",
  "Eligible costs and net proceeds",
  "Immutable audit record",
];

// prettier-ignore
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
  const currentMonthPayments = payments.filter((payment) => {
    const date = new Date(payment.verified_at ?? payment.created_at);
    return (
      date.getFullYear() === now.getFullYear() &&
      date.getMonth() === now.getMonth()
    );
  });
  const monthReceived = currentMonthPayments.reduce(
    (total, payment) => total + Number(payment.amount_usd || 0),
    0,
  );
  const recentPayments = [...payments]
    .sort((a, b) => {
      const dateA = new Date(a.verified_at ?? a.created_at).getTime();
      const dateB = new Date(b.verified_at ?? b.created_at).getTime();
      return dateB - dateA;
    })
    .slice(0, 8);

  // Keep the dashboard JSX layout stable while Prettier checks the surrounding TypeScript.
  // prettier-ignore
  return (
    <section className="space-y-6">
      <div className="rounded-2xl border p-5">
        <p
          className="text-xs font-semibold uppercase tracking-wide text-success"
        >
          Verified agency receipts
        </p>
        <h2 className="mt-1 text-xl font-bold">Revenue dashboard</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          Gross verified receipts only. These figures are not net profit.
          Pending and rejected payments are excluded.
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <article className="rounded-xl border bg-card p-4">
          <p className="text-xs text-muted-foreground">
            Total verified receipts
          </p>
          <p className="mt-2 text-2xl font-bold tabular-nums">
            {money(totalReceived)}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {payments.length} verified payments
          </p>
        </article>
        <article className="rounded-xl border bg-card p-4">
          <p className="text-xs text-muted-foreground">Verified this month</p>
          <p className="mt-2 text-2xl font-bold tabular-nums">
            {money(monthReceived)}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {currentMonthPayments.length} verified payments
          </p>
        </article>
        <article className="rounded-xl border bg-card p-4">
          <p className="text-xs text-muted-foreground">Owner platform fee</p>
          <p className="mt-2 text-2xl font-bold tabular-nums">0%</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Operating and provider costs still apply.
          </p>
        </article>
      </div>

      <section className="overflow-hidden rounded-xl border">
        <div className="border-b p-4">
          <h3 className="font-semibold">Latest verified payments</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            Reconciled receipts from the admin payment review.
          </p>
        </div>
        {recentPayments.length === 0 ? (
          <p className="p-4 text-sm text-muted-foreground">
            No payments have been verified yet.
          </p>
        ) : (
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
                    <td className="px-4 py-3 font-mono text-xs">
                      {payment.reference}
                    </td>
                    <td className="px-4 py-3">{payment.plan}</td>
                    <td className="px-4 py-3 uppercase">{payment.method}</td>
                    <td
                      className="px-4 py-3 text-right font-medium tabular-nums"
                    >
                      {money(Number(payment.amount_usd || 0))}
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">
                      {new Intl.DateTimeFormat("en", {
                        dateStyle: "medium",
                      }).format(
                        new Date(payment.verified_at ?? payment.created_at),
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <div className="grid gap-3 md:grid-cols-3">
        {revenueStreams.map((stream) => (
          <article key={stream.title} className="rounded-xl border bg-card p-4">
            <p className="font-semibold">{stream.title}</p>
            <p className="mt-2 text-sm text-muted-foreground">
              {stream.detail}
            </p>
            <p
              className="mt-4 rounded-lg bg-muted px-3 py-2 text-xs font-medium"
            >
              {stream.status}
            </p>
          </article>
        ))}
      </div>

      <section className="rounded-xl border p-5">
        <h3 className="font-semibold">
          Evidence required before revenue is paid
        </h3>
        <ul
          className="mt-3 grid gap-2 text-sm text-muted-foreground sm:grid-cols-2"
        >
          {evidenceRequirements.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
        <p className="mt-4 text-xs text-muted-foreground">
          Member balances and withdrawals remain separate from owner revenue.
          Mining income is not counted without verified provider payouts.
        </p>
      </section>
    </section>
  );
}
