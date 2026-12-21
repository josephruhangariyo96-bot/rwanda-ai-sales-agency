import { createFileRoute } from "@tanstack/react-router";
import { getAdmin, publicClient } from "@/lib/public.server";

function json(body: unknown, status = 200) {
  return Response.json(body, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
}

async function run(request: Request) {
  const authorization = request.headers.get("authorization") ?? "";
  const token = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
  if (!token) return json({ error: "Authentication required." }, 401);

  const client = publicClient();
  const { data: auth, error: authError } = await client.auth.getUser(token);
  if (authError || !auth.user) return json({ error: "Invalid session." }, 401);

  const admin = await getAdmin();
  const { data: opportunities, error: opportunityError } = await admin
    .from("crypto_opportunities")
    .select("id,title,official_url,category")
    .eq("verification_status", "verified");

  if (opportunityError) {
    console.error(
      "[Member opportunity checks] Opportunity lookup failed",
      opportunityError.message,
    );
    return json({ error: "Opportunity status is temporarily unavailable." }, 500);
  }

  const ids = (opportunities ?? []).map((item) => item.id);
  if (ids.length === 0) return json({ checkedAt: null, checks: [] });

  const { data: checks, error: checkError } = await admin
    .from("crypto_opportunity_source_checks")
    .select("id,opportunity_id,source_name,source_url,check_status,http_status,checked_at,detail")
    .in("opportunity_id", ids)
    .order("checked_at", { ascending: false })
    .limit(500);

  if (checkError) {
    console.error("[Member opportunity checks] Source check lookup failed", checkError.message);
    return json({ error: "Source status is temporarily unavailable." }, 500);
  }

  const latestByOpportunity = new Map<string, (typeof checks)[number]>();
  for (const check of checks ?? []) {
    if (check.opportunity_id && !latestByOpportunity.has(check.opportunity_id)) {
      latestByOpportunity.set(check.opportunity_id, check);
    }
  }

  const safeChecks = (opportunities ?? []).flatMap((opportunity) => {
    const check = latestByOpportunity.get(opportunity.id);
    return check
      ? [
          {
            opportunityId: opportunity.id,
            opportunityTitle: opportunity.title,
            officialUrl: opportunity.official_url,
            category: opportunity.category,
            sourceName: check.source_name,
            status: check.check_status,
            httpStatus: check.http_status,
            checkedAt: check.checked_at,
            detail: check.detail,
          },
        ]
      : [];
  });

  return json({
    checkedAt: safeChecks.reduce<string | null>(
      (latest, check) => (!latest || check.checkedAt > latest ? check.checkedAt : latest),
      null,
    ),
    checks: safeChecks,
    note: "HTTP reachability only. This does not verify Rwanda eligibility, reward value, mining activity, or payout.",
  });
}

export const Route = createFileRoute("/api/member-opportunity-source-status")({
  server: {
    handlers: {
      GET: async ({ request }) => run(request),
    },
  },
});
