import { createFileRoute, redirect } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { pageHead } from "@/lib/seo";
import { getLocalActivityDate } from "@/lib/crypto-activity-date";
import { getSafeOpportunityUrl } from "@/lib/crypto-opportunity-url";
import {
  approveCryptoDevicePairing,
  listMyCryptoDevices,
  revokeMyCryptoDevice,
} from "@/lib/crypto-device.functions";
import { toast } from "sonner";
import { ExternalLink, Wallet, ShieldCheck, CircleDollarSign, Pickaxe } from "lucide-react";

export const Route = createFileRoute("/crypto")({
  ssr: false,
  beforeLoad: async ({ location }) => {
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) {
      throw redirect({ to: "/auth", search: { portal: "member", redirect: location.href } });
    }
    const { data: isAdmin, error: roleError } = await supabase.rpc("has_role", {
      _user_id: data.user.id,
      _role: "admin",
    });
    if (roleError) {
      throw new Error("Member access could not be verified. Please refresh and try again.");
    }
    if (isAdmin === true) {
      throw redirect({ to: "/admin" });
    }
  },
  head: () =>
    pageHead(
      "Crypto Harvest Hub",
      "Track verified crypto opportunities, public wallet addresses and provider-confirmed rewards.",
      { noindex: true },
    ),
  component: CryptoHubPage,
});

type Opportunity = {
  id: string;
  title: string;
  category: string;
  access_model: string;
  reward_asset: string | null;
  asset_kind: string;
  asset_symbol: string | null;
  asset_network: string | null;
  asset_contract_address: string | null;
  asset_explorer_url: string | null;
  asset_official_reference_url: string | null;
  market_listing_url: string | null;
  asset_identity_status: string;
  reward_details: string | null;
  supported_devices: string | null;
  last_verified_at: string | null;
  network: string | null;
  official_url: string;
  eligibility: string | null;
  geography: string | null;
  deadline: string | null;
  fees_note: string | null;
  payout_conditions: string | null;
  risk_level: string;
  verification_status: string;
};
type WalletRow = {
  id: string;
  label: string;
  asset: string;
  network: string;
  public_address: string;
  is_default: boolean;
};
type MiningProfitBalance = {
  currency: string;
  settled_member_profit_usd: number | string;
  reserved_member_profit_usd: number | string;
  available_member_profit_usd: number | string;
};
type Commission = {
  id: string;
  source_provider: string;
  gross_verified_amount: number;
  commission_rate: number;
  commission_amount: number;
  asset: string;
  status: string;
  payout_reference: string | null;
  paid_at: string | null;
  created_at: string;
};
type Withdrawal = {
  id: string;
  asset: string;
  network: string;
  amount: number;
  destination_address: string;
  tx_hash: string | null;
  provider_reference: string | null;
  status: string;
  created_at: string;
};
type Referral = { referred_user_id: string; referral_code: string; created_at: string };
type Participation = {
  id: string;
  opportunity_id: string;
  activity_date: string;
  activity_type: string;
  member_note: string | null;
  created_at: string;
};
type RewardClaim = {
  id: string;
  participation_id: string;
  opportunity_id: string;
  claimed_amount: number;
  asset_symbol: string;
  asset_network: string | null;
  provider_event_id: string | null;
  transaction_hash: string | null;
  evidence_url: string;
  member_note: string | null;
  status: string;
  verified_amount: number | null;
  verified_asset_symbol: string | null;
  admin_note: string | null;
  reviewed_at: string | null;
  created_at: string;
};
type CryptoDevice = {
  id: string;
  device_name: string;
  operating_system: "windows" | "macos" | "linux";
  app_version: string | null;
  status: "pending" | "paired" | "revoked";
  created_at: string;
  last_seen_at: string | null;
  revoked_at: string | null;
};
type PowNetwork = {
  coingecko_id: string;
  name: string;
  symbol: string;
  consensus_type: string;
  mining_algorithm: string;
  mining_hardware: string;
  official_url: string;
  protocol_reference_url: string;
  explorer_url: string;
  mining_notes: string;
  verification_status: string;
  last_verified_at: string;
};

const categories: Record<string, string> = {
  pow_mining: "Proof-of-work mining",
  cloud_mining: "Cloud mining",
  staking: "Staking",
  node: "Nodes & validators",
  airdrop: "Airdrops",
  testnet: "Testnets",
  faucet: "Faucets",
  learn_earn: "Learn & earn",
  prelaunch: "Upcoming / pre-launch",
  other: "Other rewards",
};

function CryptoHubPage() {
  const [userId, setUserId] = useState("");
  const [opportunities, setOpportunities] = useState<Opportunity[]>([]);
  const [sourceChecks, setSourceChecks] = useState<
    Array<{
      opportunityId: string;
      status: string;
      httpStatus: number | null;
      checkedAt: string;
      sourceName: string;
    }>
  >([]);
  const [sourceChecksError, setSourceChecksError] = useState(false);
  const [opportunitySearch, setOpportunitySearch] = useState("");
  const [opportunityCategory, setOpportunityCategory] = useState("all");
  const [wallets, setWallets] = useState<WalletRow[]>([]);
  const [commissions, setCommissions] = useState<Commission[]>([]);
  const [miningProfitBalance, setMiningProfitBalance] = useState<MiningProfitBalance[]>([]);
  const [withdrawals, setWithdrawals] = useState<Withdrawal[]>([]);
  const [referralCode, setReferralCode] = useState("");
  const [referralCount, setReferralCount] = useState(0);
  const [referrals, setReferrals] = useState<Referral[]>([]);
  const [participations, setParticipations] = useState<Participation[]>([]);
  const [rewardClaims, setRewardClaims] = useState<RewardClaim[]>([]);
  const [powNetworks, setPowNetworks] = useState<PowNetwork[]>([]);
  const [pairedDevices, setPairedDevices] = useState<CryptoDevice[]>([]);
  const [membership, setMembership] = useState<{
    id: string;
    plan_slug: string;
    expires_at: string;
  } | null>(null);
  const [membershipError, setMembershipError] = useState(false);
  const [pairingCode, setPairingCode] = useState("");
  const [powNetworkSearch, setPowNetworkSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [selectedParticipationId, setSelectedParticipationId] = useState("");

  async function load() {
    setLoading(true);
    const { data: auth } = await supabase.auth.getUser();
    if (!auth.user) {
      setMembership(null);
      setLoading(false);
      return;
    }
    setUserId(auth.user.id);
    try {
      setPairedDevices((await listMyCryptoDevices()) as CryptoDevice[]);
    } catch {
      toast.error("Paired devices ntizashoboye kwinjira. Ongera winjire muri konti yawe.");
    }
    // The generated Supabase types predate the Crypto Hub migration.
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const db = supabase as any;
    const [
      o,
      w,
      c,
      withdrawalRows,
      miningBalanceRows,
      code,
      referrals,
      participationRows,
      claimRows,
      pow,
      membershipRows,
    ] = await Promise.all([
      db
        .from("crypto_opportunities")
        .select(
          "id,title,category,access_model,reward_asset,asset_kind,asset_symbol,asset_network,asset_contract_address,asset_explorer_url,asset_official_reference_url,market_listing_url,asset_identity_status,reward_details,supported_devices,last_verified_at,network,official_url,eligibility,geography,deadline,fees_note,payout_conditions,risk_level,verification_status",
        )
        .eq("verification_status", "verified")
        .order("last_verified_at", { ascending: false, nullsFirst: false })
        .order("created_at", { ascending: false }),
      db
        .from("crypto_wallet_addresses")
        .select("id,label,asset,network,public_address,is_default")
        .eq("user_id", auth.user.id)
        .order("created_at", { ascending: false }),
      db
        .from("crypto_referral_commissions")
        .select(
          "id,source_provider,gross_verified_amount,commission_rate,commission_amount,asset,status,payout_reference,paid_at,created_at",
        )
        .eq("referrer_user_id", auth.user.id)
        .order("created_at", { ascending: false }),
      db
        .from("crypto_withdrawal_records")
        .select(
          "id,asset,network,amount,destination_address,tx_hash,provider_reference,status,created_at",
        )
        .eq("user_id", auth.user.id)
        .order("created_at", { ascending: false }),
      db
        .from("crypto_mining_member_profit_balances")
        .select(
          "currency,settled_member_profit_usd,reserved_member_profit_usd,available_member_profit_usd",
        )
        .eq("member_user_id", auth.user.id),
      db
        .from("crypto_referral_codes")
        .select("referral_code")
        .eq("user_id", auth.user.id)
        .maybeSingle(),
      db
        .from("crypto_referral_attributions")
        .select("referred_user_id,referral_code,created_at")
        .eq("referrer_user_id", auth.user.id)
        .order("created_at", { ascending: false })
        .limit(200),
      db
        .from("crypto_opportunity_participations")
        .select("id,opportunity_id,activity_date,activity_type,member_note,created_at")
        .eq("user_id", auth.user.id)
        .order("activity_date", { ascending: false })
        .limit(200),
      db
        .from("crypto_opportunity_claims")
        .select(
          "id,participation_id,opportunity_id,claimed_amount,asset_symbol,asset_network,provider_event_id,transaction_hash,evidence_url,member_note,status,verified_amount,verified_asset_symbol,admin_note,reviewed_at,created_at",
        )
        .eq("user_id", auth.user.id)
        .order("created_at", { ascending: false })
        .limit(200),
      db
        .from("crypto_pow_networks")
        .select(
          "coingecko_id,name,symbol,consensus_type,mining_algorithm,mining_hardware,official_url,protocol_reference_url,explorer_url,mining_notes,verification_status,last_verified_at",
        )
        .eq("verification_status", "verified_protocol")
        .order("symbol"),
      db
        .from("member_memberships")
        .select("id,plan_slug,expires_at")
        .eq("user_id", auth.user.id)
        .eq("status", "active")
        .gt("expires_at", new Date().toISOString())
        .order("expires_at", { ascending: false })
        .limit(1),
    ]);
    if (o.error) toast.error("Opportunities ntizibashije kwinjira.");
    if (w.error) toast.error("Wallet addresses ntizibashije kwinjira.");
    if (c.error) toast.error("Commissions ntizibashije kwinjira.");
    if (withdrawalRows.error) toast.error("Withdrawal requests ntizibashije kwinjira.");
    if (miningBalanceRows.error) toast.error("Mining profit balance ntishoboye kwinjira.");
    if (code.error) toast.error("Referral code ntishoboye kwinjira.");
    if (participationRows.error) toast.error("Daily activity ntishoboye kwinjira.");
    if (claimRows.error) toast.error("Reward claims ntizashoboye kwinjira.");
    if (pow.error) toast.error("Verified Proof-of-Work registry ntiyashoboye kwinjira.");
    setMembershipError(Boolean(membershipRows.error));
    setMembership(membershipRows.data?.[0] ?? null);
    setPowNetworks(pow.data ?? []);
    setReferralCode(code.data?.referral_code ?? "");
    setReferralCount(referrals.data?.length ?? 0);
    setReferrals(referrals.data ?? []);
    setParticipations(participationRows.data ?? []);
    setRewardClaims(claimRows.data ?? []);
    setOpportunities(o.data ?? []);
    const { data: sessionData } = await supabase.auth.getSession();
    const accessToken = sessionData.session?.access_token;
    if (accessToken) {
      try {
        const response = await fetch("/api/member-opportunity-source-status", {
          headers: { Authorization: "Bearer " + accessToken },
          cache: "no-store",
        });
        if (!response.ok) throw new Error("Source status unavailable");
        const payload = await response.json();
        setSourceChecks(payload.checks ?? []);
        setSourceChecksError(false);
      } catch {
        setSourceChecks([]);
        setSourceChecksError(true);
      }
    } else {
      setSourceChecks([]);
      setSourceChecksError(true);
    }
    setWallets(w.data ?? []);
    setCommissions(c.data ?? []);
    setWithdrawals(withdrawalRows.data ?? []);
    setMiningProfitBalance(miningBalanceRows.data ?? []);
    setLoading(false);
  }

  useEffect(() => {
    void load();
  }, []);

  function getInviteLink() {
    return `${window.location.origin}/auth?ref=${encodeURIComponent(referralCode)}`;
  }

  async function copyInviteLink() {
    if (!userId) return;
    if (!referralCode) {
      toast.error("Referral code ntiraboneka. Ongera ukore refresh.");
      return;
    }
    try {
      await navigator.clipboard.writeText(getInviteLink());
      toast.success(
        "Invite link yakopowe. Referral ibarwa iyo umuntu yiyandikishije akoresheje iyi code.",
      );
    } catch {
      toast.error(
        "Copy yanze. Gerageza kongera gufungura urupapuro cyangwa gukoporora link muri browser.",
      );
    }
  }

  async function shareInviteLink() {
    if (!userId || !referralCode) return;
    const url = getInviteLink();
    const shareData = {
      title: "Crypto Harvest Hub",
      text: "Injira muri Crypto Harvest Hub ukoresheje iyi link y'ubutumire:",
      url,
    };
    try {
      if (navigator.share) {
        await navigator.share(shareData);
      } else {
        await navigator.clipboard.writeText(url);
        toast.success("Telefoni yawe ntiyemeye direct share; link yakopowe.");
      }
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") return;
      toast.error("Gusangiza link ntibyashobotse. Gerageza Copy invite link.");
    }
  }

  async function approveDesktopPairing(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const code = pairingCode.trim().toUpperCase();
    if (!/^[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{8}$/.test(code)) {
      toast.error("Andika pairing code y'inyuguti n'imibare 8 igaragara kuri desktop.");
      return;
    }
    setSaving(true);
    try {
      const result = await approveCryptoDevicePairing({ data: { code } });
      toast.success(`Wemeje ${result.deviceName}. Desktop igomba kurangiza pairing mu minota 5.`);
      setPairingCode("");
      setPairedDevices((await listMyCryptoDevices()) as CryptoDevice[]);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Kwemeza desktop pairing byanze.");
    } finally {
      setSaving(false);
    }
  }

  async function revokeDesktopDevice(deviceId: string) {
    if (!window.confirm("Urashaka guhagarika burundu uburenganzira bw'iki gikoresho?")) return;
    setSaving(true);
    try {
      await revokeMyCryptoDevice({ data: { deviceId } });
      toast.success("Igikoresho cyahagaritswe. Credential yacyo ntizongera kwemerwa.");
      setPairedDevices((await listMyCryptoDevices()) as CryptoDevice[]);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Guhagarika igikoresho byanze.");
    } finally {
      setSaving(false);
    }
  }

  async function addWallet(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    if (!userId) return;
    setSaving(true);
    const fd = new FormData(e.currentTarget);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { error } = await (supabase as any).from("crypto_wallet_addresses").insert({
      user_id: userId,
      label: String(fd.get("label")).trim(),
      asset: String(fd.get("asset")).trim().toUpperCase(),
      network: String(fd.get("network")).trim(),
      public_address: String(fd.get("address")).trim(),
      is_default: wallets.length === 0,
    });
    setSaving(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("Wallet address yabitswe.");
    form.reset();
    await load();
  }

  async function logDailyActivity(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!userId) return;
    const form = e.currentTarget;
    const fd = new FormData(form);
    setSaving(true);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { error } = await (supabase as any).from("crypto_opportunity_participations").insert({
      user_id: userId,
      opportunity_id: String(fd.get("opportunity_id")),
      activity_date: getLocalActivityDate(),
      activity_type: String(fd.get("activity_type")),
      member_note: String(fd.get("member_note") ?? "").trim() || null,
    });
    setSaving(false);
    if (error) {
      toast.error(
        error.code === "23505"
          ? "Wamaze kwandika ibikorwa by'uyu munsi kuri uyu mushinga."
          : error.message,
      );
      return;
    }
    toast.success("Igikorwa cyawe cya buri munsi cyanditswe. Ntabwo gihita gitanga amafaranga.");
    form.reset();
    await load();
  }

  async function startOpportunity(opportunity: Opportunity) {
    if (!userId) return;
    // Open the official provider page synchronously from the user's click so
    // mobile browsers do not block the navigation after the async database write.
    const providerUrl = getSafeOpportunityUrl(opportunity.official_url);
    if (!providerUrl) {
      toast.error("Official provider link is invalid or not secure HTTPS.");
      return;
    }
    window.open(providerUrl, "_blank", "noopener,noreferrer");
    setSaving(true);
    const activityDate = getLocalActivityDate();
    // This records a member's intent to participate; it does not start mining or credit rewards.
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { error } = await (supabase as any).from("crypto_opportunity_participations").upsert(
      {
        user_id: userId,
        opportunity_id: opportunity.id,
        activity_date: activityDate,
        activity_type: "opportunity_start",
        member_note: "Started from the Mine button; complete the provider's official task.",
      },
      {
        onConflict: "user_id,opportunity_id,activity_date",
        ignoreDuplicates: true,
      },
    );
    if (error) {
      setSaving(false);
      toast.error("Ntibyashobotse gutangira opportunity: " + error.message);
      return;
    }
    // Fetch the existing or newly-created daily participation so the Claim form can link to it.
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data: participation, error: lookupError } = await (supabase as any)
      .from("crypto_opportunity_participations")
      .select("id")
      .eq("user_id", userId)
      .eq("opportunity_id", opportunity.id)
      .eq("activity_date", activityDate)
      .maybeSingle();
    setSaving(false);
    if (lookupError || !participation?.id) {
      toast.error("Opportunity yatangiye ariko activity ntiyashoboye kuboneka. Ongera refresh.");
      await load();
      return;
    }
    setSelectedParticipationId(participation.id);
    toast.success(
      "Official provider page yafunguwe kandi tracker ibitswe. Kurikiza ibisabwa kuri provider; mining cyangwa amafaranga ntibyemezwa no gufungura page gusa.",
    );
    await load();
  }

  async function startGlobalDailySession() {
    if (!userId || opportunities.length === 0) return;
    setSaving(true);
    const activityDate = getLocalActivityDate();
    const rows = opportunities.map((opportunity) => ({
      user_id: userId,
      opportunity_id: opportunity.id,
      activity_date: activityDate,
      activity_type: "daily_checkin",
      member_note: "Global daily session started from Crypto Harvest Hub",
    }));
    // Idempotent per member, verified opportunity and the member's local calendar day: existing sessions are left unchanged.
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { error } = await (supabase as any)
      .from("crypto_opportunity_participations")
      .upsert(rows, {
        onConflict: "user_id,opportunity_id,activity_date",
        ignoreDuplicates: true,
      });
    setSaving(false);
    if (error) {
      toast.error("Global daily session ntiyatangiye: " + error.message);
      return;
    }
    toast.success(
      "Global daily session yatangiye. Reba buri provider, ukore ibikorwa bisabwa kuri official links; nta mining cyangwa reward byikora.",
    );
    await load();
  }

  async function submitRewardClaim(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!userId) return;
    const form = e.currentTarget;
    const fd = new FormData(form);
    const participation = participations.find((p) => p.id === String(fd.get("participation_id")));
    if (!participation) {
      toast.error("Banza wandike igikorwa cya buri munsi kuri opportunity.");
      return;
    }
    setSaving(true);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { error } = await (supabase as any).from("crypto_opportunity_claims").insert({
      participation_id: participation.id,
      user_id: userId,
      opportunity_id: participation.opportunity_id,
      claimed_amount: Number(fd.get("claimed_amount")),
      asset_symbol: String(fd.get("asset_symbol")).trim().toUpperCase(),
      asset_network: String(fd.get("asset_network") ?? "").trim() || null,
      provider_event_id: String(fd.get("provider_event_id") ?? "").trim() || null,
      transaction_hash: String(fd.get("transaction_hash") ?? "").trim() || null,
      evidence_url: String(fd.get("evidence_url")).trim(),
      member_note: String(fd.get("member_note") ?? "").trim() || null,
    });
    setSaving(false);
    if (error) {
      toast.error(
        error.code === "23505" ? "Iyi provider event ID yamaze gukoreshwa." : error.message,
      );
      return;
    }
    toast.success(
      "Reward claim yoherejwe ku igenzura. Nta mafaranga yemejwe cyangwa yoherejwe ubu.",
    );
    form.reset();
    await load();
  }

  async function requestWithdrawal(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!userId) return;
    const form = e.currentTarget;
    const fd = new FormData(form);
    setSaving(true);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- generated Supabase types predate this migration table.
    const { error } = await (supabase as any).from("crypto_withdrawal_records").insert({
      user_id: userId,
      asset: String(fd.get("asset")).trim().toUpperCase(),
      network: String(fd.get("network")).trim(),
      amount: Number(fd.get("amount")),
      destination_address: String(fd.get("destination_address")).trim(),
      status: "pending",
    });
    setSaving(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("Withdrawal request yakiriwe kugira ngo isuzumwe. Nta mafaranga yoherejwe.");
    form.reset();
    await load();
  }

  async function deleteWallet(id: string) {
    if (!userId || !window.confirm("Urashaka gusiba iyi public wallet address?")) return;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- generated Supabase types predate this migration table.
    const { error } = await (supabase as any)
      .from("crypto_wallet_addresses")
      .delete()
      .eq("id", id)
      .eq("user_id", userId);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("Public wallet address yasibwe.");
    await load();
  }

  const paidCommissionCount = commissions.filter((x) => x.status === "paid").length;
  const filteredPowNetworks = powNetworks.filter((network) => {
    const needle = powNetworkSearch.trim().toLowerCase();
    return (
      !needle ||
      [
        network.name,
        network.symbol,
        network.consensus_type,
        network.mining_algorithm,
        network.mining_hardware,
        network.mining_notes,
      ].some((value) => value?.toLowerCase().includes(needle))
    );
  });
  const filteredOpportunities = opportunities.filter((item) => {
    const matchesCategory = opportunityCategory === "all" || item.category === opportunityCategory;
    const needle = opportunitySearch.trim().toLowerCase();
    const matchesSearch =
      !needle ||
      [
        item.title,
        item.network,
        item.reward_asset,
        item.asset_symbol,
        item.asset_network,
        item.asset_contract_address,
        item.reward_details,
        item.eligibility,
        item.geography,
      ].some((value) => value?.toLowerCase().includes(needle));
    return matchesCategory && matchesSearch;
  });
  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:py-12">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[.18em] text-primary">
            Member workspace
          </p>
          <h1 className="mt-2 text-3xl font-extrabold sm:text-4xl">Crypto Harvest Hub</h1>
          <p className="mt-3 max-w-2xl text-muted-foreground">
            Ahantu ho gukurikirana amahirwe yemejwe, public wallet addresses na commissions zemejwe
            n’abatanga serivisi.
          </p>
        </div>
        <Button variant="outline" onClick={() => void load()}>
          Refresh
        </Button>
      </div>
      <div className="mt-8 grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border bg-card p-5">
          <Pickaxe className="size-5 text-primary" />
          <p className="mt-3 text-sm text-muted-foreground">Verified opportunities</p>
          <p className="mt-1 text-3xl font-bold">{opportunities.length}</p>
        </div>
        <div className="rounded-2xl border bg-card p-5">
          <Wallet className="size-5 text-primary" />
          <p className="mt-3 text-sm text-muted-foreground">Your public wallets</p>
          <p className="mt-1 text-3xl font-bold">{wallets.length}</p>
        </div>
        <div className="rounded-2xl border bg-card p-5">
          <CircleDollarSign className="size-5 text-primary" />
          <p className="mt-3 text-sm text-muted-foreground">Commissions paid</p>
          <p className="mt-1 text-3xl font-bold">{paidCommissionCount}</p>
          <p className="text-xs text-muted-foreground">
            Paid commission entries; amounts remain separated by asset below.
          </p>
        </div>
      </div>
      <section className="mt-6 rounded-2xl border border-primary/30 bg-primary/5 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-semibold">Mining membership</h2>
            {membershipError ? (
              <p className="mt-1 text-sm text-muted-foreground">
                Membership status could not be checked. Refresh and try again.
              </p>
            ) : membership ? (
              <p className="mt-1 text-sm text-muted-foreground">
                Active monthly membership · expires{" "}
                {new Date(membership.expires_at).toLocaleDateString()}.
              </p>
            ) : (
              <p className="mt-1 text-sm text-muted-foreground">
                A verified monthly membership is required before purchasing a mining contract. Pay
                with the same email used for this account; access starts after payment verification.
              </p>
            )}
          </div>
          {!membership && !membershipError ? (
            <Button asChild>
              <a href="/pay?plan=monthly">Get monthly membership</a>
            </Button>
          ) : null}
        </div>
      </section>

      <section className="mt-8 rounded-2xl border bg-card p-5">
        <h2 className="text-xl font-bold">Your verified mining profit</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          This mining-only balance contains verified net profit allocated to you after platform and
          referral commissions. It is separate from your general wallet.
        </p>
        {miningProfitBalance.length === 0 ? (
          <p className="mt-4 text-sm text-muted-foreground">
            No verified mining profit has been settled to your account yet.
          </p>
        ) : (
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            {miningProfitBalance.map((balance) => (
              <div key={balance.currency} className="rounded-xl bg-muted/50 p-4">
                <p className="text-xs text-muted-foreground">
                  Settled member share · {balance.currency}
                </p>
                <p className="mt-1 font-semibold">
                  {new Intl.NumberFormat("en-US", { maximumFractionDigits: 8 }).format(
                    Number(balance.settled_member_profit_usd),
                  )}
                </p>
                <p className="mt-3 text-xs text-muted-foreground">Reserved in withdrawals</p>
                <p className="font-medium">
                  {new Intl.NumberFormat("en-US", { maximumFractionDigits: 8 }).format(
                    Number(balance.reserved_member_profit_usd),
                  )}
                </p>
                <p className="mt-3 text-xs text-muted-foreground">Available mining profit</p>
                <p className="text-lg font-bold">
                  {new Intl.NumberFormat("en-US", { maximumFractionDigits: 8 }).format(
                    Number(balance.available_member_profit_usd),
                  )}
                </p>
              </div>
            ))}
          </div>
        )}
        <p className="mt-3 text-xs text-muted-foreground">
          Estimates, points, testnet rewards and pending claims are not cash. Withdrawals reserve
          only the available member share; commissions are not recalculated at withdrawal.
        </p>
      </section>
      <section className="mt-8 rounded-2xl border bg-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold">Invite friends</h2>
            <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
              Sangiza abandi Crypto Harvest Hub. Referral ibarwa iyo umuntu mushya yiyandikishije
              akoresheje code yawe; nta commission ihita yishyurwa.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <span className="rounded-lg bg-muted px-3 py-2 font-mono text-sm">
              {referralCode || "Loading code…"}
            </span>
            <span className="text-sm text-muted-foreground">Invited signups: {referralCount}</span>
            <Button
              type="button"
              variant="outline"
              onClick={() => void copyInviteLink()}
              disabled={!userId || !referralCode}
            >
              Copy invite link
            </Button>
            <Button
              type="button"
              onClick={() => void shareInviteLink()}
              disabled={!userId || !referralCode}
            >
              Share invite
            </Button>
          </div>
        </div>
      </section>
      <section className="mt-8 rounded-2xl border bg-card p-5">
        <h2 className="text-xl font-bold">Your invited members</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Aha hagaragara abantu biyandikishije bakoresheje referral code yawe. Amakuru yihariye
          y’abandi banyamuryango aragirwa ibanga.
        </p>
        {referrals.length === 0 ? (
          <p className="mt-4 text-sm text-muted-foreground">
            Nta muntu uriyandikisha akoresheje link yawe kugeza ubu.
          </p>
        ) : (
          <div className="mt-4 space-y-2">
            {referrals.map((r) => (
              <div
                key={r.referred_user_id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-muted/50 p-3"
              >
                <span className="font-mono text-xs">
                  {r.referred_user_id.slice(0, 8)}…{r.referred_user_id.slice(-4)}
                </span>
                <span className="text-xs text-muted-foreground">
                  {new Date(r.created_at).toLocaleDateString()} · {r.referral_code}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
      <section className="mt-10">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <ShieldCheck className="size-5 text-primary" />
            <h2 className="text-xl font-bold">Global mining & rewards directory</h2>
          </div>
          <Button
            type="button"
            onClick={() => void startGlobalDailySession()}
            disabled={saving || loading || opportunities.length === 0}
          >
            <Pickaxe className="mr-2 size-4" />
            {saving ? "Starting tracker…" : "Start Daily Opportunity Tracker"}
          </Button>
        </div>
        <p className="mb-4 max-w-3xl text-sm text-muted-foreground">
          Button imwe yandika participation yawe kuri opportunities zemejwe. Ntabwo itangiza mining,
          itanga hashrate cyangwa ngo yishyure rewards; mining nyayo itangizwa gusa na
          provider/device yemerewe.
        </p>
        <div className="mb-4 grid gap-3 sm:grid-cols-[1fr_220px]">
          <Input
            value={opportunitySearch}
            onChange={(e) => setOpportunitySearch(e.target.value)}
            placeholder="Search project, network, asset or reward…"
            aria-label="Search opportunities"
          />
          <select
            value={opportunityCategory}
            onChange={(e) => setOpportunityCategory(e.target.value)}
            className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
            aria-label="Filter opportunity category"
          >
            <option value="all">All categories</option>
            {Object.entries(categories).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </div>
        {loading ? (
          <p className="text-sm text-muted-foreground">Loading...</p>
        ) : opportunities.length === 0 ? (
          <div className="rounded-xl border border-dashed p-6 text-sm text-muted-foreground">
            Nta mahirwe yemejwe arashyirwaho ubu. Umuyobozi agomba kubanza kugenzura official
            source, ibihugu byemerewe, fees n'uburyo bwo kwishyura. Ntituzashyiraho imishinga
            tutagenzuye.
          </div>
        ) : filteredOpportunities.length === 0 ? (
          <div className="rounded-xl border border-dashed p-6 text-sm text-muted-foreground">
            Nta mahirwe ahuye n'ibyo washakishije.
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {filteredOpportunities.map((o) => (
              <article key={o.id} className="rounded-2xl border bg-card p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
                    {categories[o.category] ?? o.category}
                  </span>
                  <span className="text-xs text-muted-foreground">Risk: {o.risk_level}</span>
                </div>
                <h3 className="mt-3 text-lg font-bold">{o.title}</h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  {o.network ?? "Network not specified"} ·{" "}
                  {o.geography ?? "Geography not specified"}
                </p>
                <div className="mt-2 rounded-lg bg-muted/50 p-3 text-xs">
                  <p className="font-semibold">
                    Reward asset: {o.asset_symbol || o.reward_asset || "Not specified"} ·{" "}
                    {o.asset_kind === "native_coin"
                      ? "Native coin"
                      : o.asset_kind === "token"
                        ? "Token"
                        : o.asset_kind === "points"
                          ? "Points (not crypto)"
                          : o.asset_kind === "prelaunch_unknown"
                            ? "Pre-launch token not issued"
                            : "Asset type unconfirmed"}
                  </p>
                  <p className="mt-1">
                    Identity status:{" "}
                    {o.asset_identity_status === "verified"
                      ? "Verified against official source and blockchain explorer"
                      : o.asset_identity_status === "prelaunch"
                        ? "Pre-launch; no issued token yet"
                        : o.asset_identity_status === "not_applicable"
                          ? "Not applicable"
                          : "Unverified"}
                  </p>
                  {o.asset_network && <p className="mt-1">Asset network: {o.asset_network}</p>}
                  {o.asset_contract_address && (
                    <p className="mt-1 break-all">Contract / mint: {o.asset_contract_address}</p>
                  )}
                  {o.asset_official_reference_url && (
                    <a
                      className="mt-2 mr-3 inline-flex items-center gap-1 text-primary underline"
                      href={o.asset_official_reference_url}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Official asset source <ExternalLink className="size-3" />
                    </a>
                  )}
                  {o.asset_explorer_url && (
                    <a
                      className="mt-2 inline-flex items-center gap-1 text-primary underline"
                      href={o.asset_explorer_url}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Verify on explorer <ExternalLink className="size-3" />
                    </a>
                  )}
                  {o.market_listing_url && (
                    <a
                      className="ml-3 inline-flex items-center gap-1 text-primary underline"
                      href={o.market_listing_url}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Market listing <ExternalLink className="size-3" />
                    </a>
                  )}
                </div>
                <p className="mt-2 text-xs font-medium text-muted-foreground">
                  Access:{" "}
                  {o.access_model === "free"
                    ? "Free"
                    : o.access_model === "paid"
                      ? "Paid"
                      : o.access_model === "hardware"
                        ? "Hardware required"
                        : "Varies"}
                  {o.reward_asset ? " · Reward: " + o.reward_asset : ""}
                  {o.supported_devices ? " · Devices: " + o.supported_devices : ""}
                </p>
                {o.reward_details && <p className="mt-3 text-sm">{o.reward_details}</p>}
                {o.eligibility && <p className="mt-2 text-sm">{o.eligibility}</p>}
                {o.payout_conditions && (
                  <p className="mt-2 text-sm text-muted-foreground">
                    Payout: {o.payout_conditions}
                  </p>
                )}
                {o.fees_note && (
                  <p className="mt-2 text-sm text-muted-foreground">Fees: {o.fees_note}</p>
                )}
                {(() => {
                  const check = sourceChecks.find((item) => item.opportunityId === o.id);
                  return (
                    <div className="mt-3 rounded-lg border bg-muted/40 p-3 text-xs">
                      <p className="font-semibold">Source reachability (not reward verification)</p>
                      {sourceChecksError ? (
                        <p className="mt-1 text-muted-foreground">
                          Source status could not be loaded.
                        </p>
                      ) : check ? (
                        <>
                          <p className="mt-1">
                            Latest HTTP check: {check.status}
                            {check.httpStatus ? " · HTTP " + check.httpStatus : ""}
                          </p>
                          <p className="mt-1 text-muted-foreground">
                            "Reachability only; Rwanda eligibility and payout are not verified."
                          </p>
                          <p className="mt-1 text-muted-foreground">
                            Checked: {new Date(check.checkedAt).toLocaleString()}
                          </p>
                        </>
                      ) : (
                        <p className="mt-1 text-muted-foreground">
                          No source check recorded for this opportunity.
                        </p>
                      )}
                    </div>
                  );
                })()}
                <p className="mt-2 text-xs text-muted-foreground">
                  Last checked:{" "}
                  {o.last_verified_at
                    ? new Date(o.last_verified_at).toLocaleDateString()
                    : "Not recorded"}
                </p>
                <a
                  className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-primary hover:underline"
                  href={o.official_url}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Official website <ExternalLink className="size-4" />
                </a>
                <div className="mt-4 flex flex-wrap gap-2">
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => void startOpportunity(o)}
                    disabled={saving || loading}
                  >
                    <Pickaxe className="mr-2 size-4" />
                    {o.access_model === "free" ? "Mine" : "Track"}
                  </Button>
                  {(() => {
                    const participation = participations.find(
                      (item) => item.opportunity_id === o.id,
                    );
                    const existingClaim = participation
                      ? rewardClaims.find((claim) => claim.participation_id === participation.id)
                      : null;
                    if (!participation) return null;
                    if (existingClaim) {
                      return (
                        <span className="self-center text-xs text-muted-foreground">
                          Claim: {existingClaim.status}
                        </span>
                      );
                    }
                    return (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setSelectedParticipationId(participation.id);
                          document
                            .getElementById("reward-claim-form")
                            ?.scrollIntoView({ behavior: "smooth", block: "center" });
                        }}
                      >
                        Claim
                      </Button>
                    );
                  })()}
                </div>
                <p className="mt-2 text-xs text-muted-foreground">
                  Mine records participation only. Claim requires completed provider activity and
                  verifiable reward evidence; approval is not automatic.
                </p>
              </article>
            ))}
          </div>
        )}
      </section>
      <section className="mt-10 space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold">Verified Proof-of-Work networks</h2>
            <p className="mt-1 max-w-3xl text-sm text-muted-foreground">
              Shakisha coin ukurikije izina, algorithm cyangwa ibikoresho bisabwa. Protocol identity
              yagenzuwe ntihamya profitability cyangwa ko provider runaka yizewe.
            </p>
          </div>
          <div className="w-full sm:max-w-xs">
            <Label htmlFor="pow-network-search">Search coin / algorithm / hardware</Label>
            <Input
              id="pow-network-search"
              value={powNetworkSearch}
              onChange={(event) => setPowNetworkSearch(event.target.value)}
              placeholder="BTC, SHA-256, ASIC..."
            />
          </div>
        </div>
        {powNetworks.length === 0 ? (
          <p className="rounded-xl border border-dashed p-5 text-sm text-muted-foreground">
            Verified network registry ntiraboneka.
          </p>
        ) : filteredPowNetworks.length === 0 ? (
          <p className="rounded-xl border border-dashed p-5 text-sm text-muted-foreground">
            Nta network ihuye n'ibyo washakishije.
          </p>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {filteredPowNetworks.map((network) => (
              <article key={network.coingecko_id} className="rounded-2xl border bg-card p-5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-lg font-bold">{network.name}</h3>
                  <span className="rounded-full bg-emerald-500/10 px-2.5 py-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                    {network.symbol}
                  </span>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
      <section className="mt-10 space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold">Verified Proof-of-Work networks</h2>
            <p className="mt-1 max-w-3xl text-sm text-muted-foreground">
              Shakisha coin ukurikije izina, algorithm cyangwa ibikoresho bisabwa. Protocol identity
              yagenzuwe ntihamya profitability cyangwa ko provider runaka yizewe.
            </p>
          </div>
          <div className="w-full sm:max-w-xs">
            <Label htmlFor="pow-network-search">Search coin / algorithm / hardware</Label>
            <Input
              id="pow-network-search"
              value={powNetworkSearch}
              onChange={(event) => setPowNetworkSearch(event.target.value)}
              placeholder="BTC, SHA-256, ASIC..."
            />
          </div>
        </div>
        {powNetworks.length === 0 ? (
          <p className="rounded-xl border border-dashed p-5 text-sm text-muted-foreground">
            Verified network registry ntiraboneka.
          </p>
        ) : filteredPowNetworks.length === 0 ? (
          <p className="rounded-xl border border-dashed p-5 text-sm text-muted-foreground">
            Nta network ihuye n'ibyo washakishije.
          </p>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {filteredPowNetworks.map((network) => (
              <article key={network.coingecko_id} className="rounded-2xl border bg-card p-5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-lg font-bold">{network.name}</h3>
                  <span className="rounded-full bg-emerald-500/10 px-2.5 py-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                    {network.symbol}
                  </span>
                </div>
                <p className="mt-2 text-sm font-semibold">
                  {network.consensus_type} · {network.mining_algorithm}
                </p>
                <p className="mt-2 text-sm text-muted-foreground">{network.mining_hardware}</p>
                <p className="mt-3 text-sm">{network.mining_notes}</p>
                <p className="mt-3 text-xs text-muted-foreground">
                  Protocol identity checked:{" "}
                  {new Date(network.last_verified_at).toLocaleDateString()}
                </p>
                <div className="mt-4 flex flex-wrap gap-3 text-sm">
                  <a
                    className="text-primary underline"
                    href={network.official_url}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Official site <ExternalLink className="inline size-3" />
                  </a>
                  <a
                    className="text-primary underline"
                    href={network.protocol_reference_url}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Protocol source <ExternalLink className="inline size-3" />
                  </a>
                  <a
                    className="text-primary underline"
                    href={network.explorer_url}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Explorer <ExternalLink className="inline size-3" />
                  </a>
                </div>
              </article>
            ))}
          </div>
        )}
        <p className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-4 text-sm text-muted-foreground">
          Icyitonderwa: telefone isanzwe nticukura izi coins. Mining nyayo isaba ASIC, GPU cyangwa
          CPU ijyanye na algorithm, electricity na pool/provider account. Iyi registry yerekana
          protocol/hardware gusa; ntabwo iguha mining power cyangwa amafaranga.
        </p>
      </section>
      <section className="mt-8 rounded-2xl border bg-card p-5">
        <div className="flex items-center gap-2">
          <ShieldCheck className="size-5 text-primary" />
          <h2 className="text-xl font-bold">Secure desktop device management</h2>
        </div>
        <p className="mt-2 max-w-3xl text-sm text-muted-foreground">
          Kuri desktop app, code y'iminota 5 igomba kwemezwa hano winjiye muri konti yawe. Nyuma yo
          kwemezwa, desktop ni yo ibika credential muri operating system secure vault. Ntuzigere
          uyisangiza undi muntu.
        </p>
        <form
          onSubmit={approveDesktopPairing}
          className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end"
        >
          <div className="w-full sm:max-w-xs">
            <Label htmlFor="desktop-pairing-code">Desktop pairing code (8 characters)</Label>
            <Input
              id="desktop-pairing-code"
              value={pairingCode}
              onChange={(event) =>
                setPairingCode(
                  event.target.value
                    .toUpperCase()
                    .replace(/[^23456789ABCDEFGHJKLMNPQRSTUVWXYZ]/g, "")
                    .slice(0, 8),
                )
              }
              placeholder="AB12CD34"
              autoComplete="off"
              maxLength={8}
              className="font-mono uppercase tracking-widest"
            />
          </div>
          <Button type="submit" disabled={saving || pairingCode.length !== 8}>
            Approve this desktop
          </Button>
        </form>
        <div className="mt-5 space-y-2">
          <h3 className="font-semibold">Your paired devices</h3>
          {pairedDevices.length === 0 ? (
            <p className="rounded-lg bg-muted/50 p-3 text-sm text-muted-foreground">
              Nta desktop irahuzwa na konti yawe.
            </p>
          ) : (
            pairedDevices.map((device) => (
              <div
                key={device.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-muted/50 p-3"
              >
                <div>
                  <p className="text-sm font-semibold">
                    {device.device_name} · {device.operating_system}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Status: {device.status} · Version: {device.app_version || "Not reported"} · Last
                    seen:{" "}
                    {device.last_seen_at
                      ? new Date(device.last_seen_at).toLocaleString()
                      : "Not connected yet"}
                  </p>
                </div>
                {device.status === "paired" && (
                  <Button
                    type="button"
                    size="sm"
                    variant="destructive"
                    disabled={saving}
                    onClick={() => void revokeDesktopDevice(device.id)}
                  >
                    Revoke device
                  </Button>
                )}
              </div>
            ))
          )}
        </div>
        <p className="mt-4 rounded-lg border border-amber-500/30 bg-amber-500/5 p-3 text-xs text-muted-foreground">
          Pairing igenzura ownership ya konti n'uburenganzira bw'igikoresho gusa. Ntabwo itangiza
          miner, mining sessions cyangwa payouts. Desktop worker na secure OS credential vault
          biracyategurwa.
        </p>
      </section>
      <section className="mt-8 grid gap-4 md:grid-cols-2">
        <article className="rounded-2xl border bg-card p-5">
          <h2 className="text-lg font-bold">Phone mining mode</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Uru rubuga rukorera kuri Android na iPhone. Ariko browser cyangwa gukanda Start Session
            ntibicukura coin. Telefoni ishobora gukora mining gusa iyo coin/provider ifite mobile
            miner yemewe, yemera igikoresho cyawe kandi uyitangije ku bushake.
          </p>
          <ul className="mt-3 list-disc space-y-1 pl-5 text-sm">
            <li>Reba official mobile app na eligibility mbere yo kuyishyiraho.</li>
            <li>Ntukoreshe APK iturutse ahantu hatazwi cyangwa app isaba seed phrase.</li>
            <li>
              Reba ubushyuhe, battery, data na electricity; hagarika iyo telefoni ishyuha cyane.
            </li>
            <li>Niba nta mobile miner yemewe ihari, koresha opportunities/rewards tracker gusa.</li>
          </ul>
          <p className="mt-3 rounded-lg bg-muted/60 p-3 text-xs font-medium">
            Status: Mobile mining provider ntirahuzwa. Nta hashrate cyangwa earnings by'ibihimbano.
          </p>
        </article>
        <article className="rounded-2xl border bg-card p-5">
          <h2 className="text-lg font-bold">Computer mining mode</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Kuri Windows, Linux na macOS, uru rubuga rukurikirana mining; mining nyayo ikorerwa muri
            software ya miner kuri mudasobwa kandi igahuzwa na pool yemewe.
          </p>
          <ul className="mt-3 list-disc space-y-1 pl-5 text-sm">
            <li>Hitamo coin n'algorithm bihuye na CPU, GPU cyangwa ASIC yawe.</li>
            <li>
              Kuramo miner kuri official source yayo gusa, hanyuma ugenzure checksum/signature igihe
              bihari.
            </li>
            <li>Shyiramo pool URL na worker details muri miner; ntushyiremo wallet private key.</li>
            <li>Huza konti ya pool na dashboard kugira ngo tubone metrics zemejwe.</li>
          </ul>
          <p className="mt-3 rounded-lg bg-muted/60 p-3 text-xs font-medium">
            Status: F2Pool read-only metrics ziraboneka kuri admin integration; member-specific
            miner connection iracyategurwa.
          </p>
        </article>
      </section>
      <section className="mt-10 grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border bg-card p-5">
          <h2 className="text-xl font-bold">Daily mining & rewards activity</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Andika ibikorwa wakoze kuri opportunity yemejwe. Iyi ni activity tracker gusa; gukanda
            cyangwa kwandika activity ntibihita bitanga coin.
          </p>
          <form onSubmit={logDailyActivity} className="mt-4 grid gap-3">
            <div>
              <Label htmlFor="daily-opportunity">Verified opportunity</Label>
              <select
                id="daily-opportunity"
                name="opportunity_id"
                required
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              >
                <option value="">Hitamo opportunity</option>
                {opportunities.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.title}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <Label htmlFor="daily-activity-type">Activity</Label>
              <select
                id="daily-activity-type"
                name="activity_type"
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              >
                <option value="daily_checkin">Daily check-in / work log</option>
                <option value="started">Started participation</option>
                <option value="completed">Completed task</option>
              </select>
            </div>
            <div>
              <Label htmlFor="daily-note">What did you do? (optional)</Label>
              <Input
                id="daily-note"
                name="member_note"
                maxLength={500}
                placeholder="Describe the task you completed"
              />
            </div>
            <Button type="submit" disabled={saving || loading || opportunities.length === 0}>
              Save today's activity
            </Button>
          </form>
          <div className="mt-5 space-y-2">
            <h3 className="font-semibold">Your activity history</h3>
            {participations.length === 0 ? (
              <p className="text-sm text-muted-foreground">Nta gikorwa urandika kugeza ubu.</p>
            ) : (
              participations.slice(0, 12).map((p) => (
                <div key={p.id} className="rounded-lg bg-muted/50 p-3">
                  <p className="text-sm font-semibold">
                    {opportunities.find((o) => o.id === p.opportunity_id)?.title ||
                      "Crypto opportunity"}{" "}
                    · {p.activity_type.replaceAll("_", " ")}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {p.activity_date}
                    {p.member_note ? " · " + p.member_note : ""}
                  </p>
                </div>
              ))
            )}
          </div>
        </div>
        <div className="rounded-2xl border bg-card p-5">
          <h2 className="text-xl font-bold">Submit a reward claim</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Tanga gihamya ya provider cyangwa blockchain transaction. Ntushyiremo seed phrase,
            private key cyangwa password. Admin agomba kubanza kugenzura.
          </p>
          <form id="reward-claim-form" onSubmit={submitRewardClaim} className="mt-4 grid gap-3">
            <div>
              <Label htmlFor="claim-participation">Related activity</Label>
              <select
                id="claim-participation"
                name="participation_id"
                required
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                value={selectedParticipationId}
                onChange={(event) => setSelectedParticipationId(event.target.value)}
              >
                <option value="">Hitamo activity wanditse</option>
                {participations.map((p) => (
                  <option key={p.id} value={p.id}>
                    {opportunities.find((o) => o.id === p.opportunity_id)?.title || "Opportunity"} ·{" "}
                    {p.activity_date}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="claim-amount">Claimed amount</Label>
                <Input
                  id="claim-amount"
                  name="claimed_amount"
                  type="number"
                  min="0.00000001"
                  step="any"
                  required
                />
              </div>
              <div>
                <Label htmlFor="claim-asset">Asset symbol</Label>
                <Input
                  id="claim-asset"
                  name="asset_symbol"
                  maxLength={20}
                  required
                  placeholder="BTC, ETH…"
                />
              </div>
            </div>
            <div>
              <Label htmlFor="claim-network">Asset network</Label>
              <Input
                id="claim-network"
                name="asset_network"
                maxLength={60}
                placeholder="Bitcoin, Ethereum, TRON…"
              />
            </div>
            <div>
              <Label htmlFor="claim-provider-event">
                Provider event / reward ID (if available)
              </Label>
              <Input id="claim-provider-event" name="provider_event_id" maxLength={200} />
            </div>
            <div>
              <Label htmlFor="claim-tx">Blockchain transaction hash (if available)</Label>
              <Input id="claim-tx" name="transaction_hash" maxLength={200} />
            </div>
            <div>
              <Label htmlFor="claim-evidence">HTTPS evidence URL</Label>
              <Input
                id="claim-evidence"
                name="evidence_url"
                type="url"
                required
                placeholder="https://provider.com/reward-proof/…"
              />
            </div>
            <div>
              <Label htmlFor="claim-note">Additional note (optional)</Label>
              <Input id="claim-note" name="member_note" maxLength={500} />
            </div>
            <Button type="submit" disabled={saving || loading || participations.length === 0}>
              Submit reward for review
            </Button>
          </form>
          <div className="mt-5 space-y-2">
            <h3 className="font-semibold">Your submitted claims</h3>
            {rewardClaims.length === 0 ? (
              <p className="text-sm text-muted-foreground">Nta reward claim uratanga kugeza ubu.</p>
            ) : (
              rewardClaims.map((c) => (
                <article key={c.id} className="rounded-lg bg-muted/50 p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm font-semibold">
                      {c.claimed_amount} {c.asset_symbol}
                    </p>
                    <span className="text-xs font-semibold">{c.status}</span>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {opportunities.find((o) => o.id === c.opportunity_id)?.title || "Opportunity"} ·{" "}
                    {new Date(c.created_at).toLocaleDateString()}
                  </p>
                  {c.status === "confirmed" && (
                    <p className="mt-1 text-sm text-primary">
                      Confirmed reward: {c.verified_amount} {c.verified_asset_symbol}
                    </p>
                  )}
                  {c.admin_note && (
                    <p className="mt-1 text-xs text-muted-foreground">Admin note: {c.admin_note}</p>
                  )}
                </article>
              ))
            )}
          </div>
        </div>
      </section>
      <section className="mt-10 grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border bg-card p-5">
          <h2 className="text-xl font-bold">Public wallet address book</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Andika receive address rusange gusa. Ntushyiremo seed phrase, private key cyangwa
            password.
          </p>
          <form onSubmit={addWallet} className="mt-5 grid gap-3">
            <div>
              <Label htmlFor="wallet-label">Label</Label>
              <Input
                id="wallet-label"
                name="label"
                placeholder="My USDT wallet"
                required
                maxLength={60}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="wallet-asset">Asset</Label>
                <Input id="wallet-asset" name="asset" defaultValue="USDT" required maxLength={12} />
              </div>
              <div>
                <Label htmlFor="wallet-network">Network</Label>
                <Input
                  id="wallet-network"
                  name="network"
                  defaultValue="TRC20"
                  required
                  maxLength={30}
                />
              </div>
            </div>
            <div>
              <Label htmlFor="wallet-address">Public receive address</Label>
              <Input
                id="wallet-address"
                name="address"
                placeholder="Paste public address"
                required
                maxLength={180}
              />
            </div>
            <Button type="submit" disabled={saving || loading}>
              {saving ? "Saving..." : "Save public address"}
            </Button>
          </form>
          <div className="mt-5 space-y-2">
            {wallets.map((w) => (
              <div key={w.id} className="rounded-xl bg-muted/50 p-3">
                <div className="flex items-center justify-between gap-2 text-sm font-semibold">
                  <span>
                    {w.label} · {w.asset} ({w.network})
                  </span>
                  <div className="flex items-center gap-2">
                    {w.is_default && <span className="text-xs text-primary">Default</span>}
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => void deleteWallet(w.id)}
                    >
                      Delete
                    </Button>
                  </div>
                </div>
                <p className="mt-1 break-all font-mono text-xs text-muted-foreground">
                  {w.public_address}
                </p>
              </div>
            ))}
          </div>
        </div>
        <div className="rounded-2xl border bg-card p-5">
          <h2 className="text-xl font-bold">Your referral commissions</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Zigaragara hano ari uko provider yemeje ko amafaranga yishyuwe. Iyi sisitemu ntihimba
            balances.
          </p>
          {commissions.length === 0 ? (
            <p className="mt-5 rounded-xl bg-muted/50 p-4 text-sm text-muted-foreground">
              Nta commission yemejwe iraboneka kuri konti yawe.
            </p>
          ) : (
            <div className="mt-4 space-y-3">
              {commissions.map((c) => (
                <div key={c.id} className="rounded-xl bg-muted/50 p-3">
                  <div className="flex justify-between gap-2 text-sm font-semibold">
                    <span>{c.source_provider}</span>
                    <span>
                      {c.commission_amount} {c.asset}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Rate: {c.commission_rate}% · Verified gross: {c.gross_verified_amount} {c.asset}{" "}
                    · Status: {c.status}
                  </p>
                  {c.status === "paid" && (
                    <p className="break-all text-xs text-muted-foreground">
                      Paid: {c.paid_at ? new Date(c.paid_at).toLocaleString() : "Date unavailable"}{" "}
                      · Reference: {c.payout_reference || "Not recorded"}
                    </p>
                  )}
                  <p className="text-xs text-muted-foreground">
                    Created: {new Date(c.created_at).toLocaleDateString()}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
      <section className="mt-8 grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border bg-card p-5">
          <h2 className="text-xl font-bold">Request a withdrawal</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Ohereza ubusabe bwo kubikuza. Ubusabe busuzumwa n'umuyobozi; kohereza amafaranga bikorwa
            hanze y'uru rubuga nyuma yo kugenzura.
          </p>
          <form onSubmit={requestWithdrawal} className="mt-4 grid gap-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="withdraw-asset">Asset</Label>
                <Input
                  id="withdraw-asset"
                  name="asset"
                  defaultValue="USDT"
                  required
                  maxLength={20}
                />
              </div>
              <div>
                <Label htmlFor="withdraw-network">Network</Label>
                <Input
                  id="withdraw-network"
                  name="network"
                  defaultValue="TRC20"
                  required
                  maxLength={40}
                />
              </div>
            </div>
            <div>
              <Label htmlFor="withdraw-amount">Amount</Label>
              <Input
                id="withdraw-amount"
                name="amount"
                type="number"
                min="0.00000001"
                step="any"
                required
              />
            </div>
            <div>
              <Label htmlFor="withdraw-address">Destination public address</Label>
              <Input
                id="withdraw-address"
                name="destination_address"
                required
                maxLength={200}
                placeholder="Paste public receive address"
              />
            </div>
            <Button type="submit" disabled={saving || loading}>
              {saving ? "Submitting…" : "Submit withdrawal request"}
            </Button>
          </form>
        </div>
        <div className="rounded-2xl border bg-card p-5">
          <h2 className="text-xl font-bold">Your withdrawal requests</h2>
          {withdrawals.length === 0 ? (
            <p className="mt-4 text-sm text-muted-foreground">
              Nta busabe bwo kubikuza urasaba kugeza ubu.
            </p>
          ) : (
            <div className="mt-4 space-y-3">
              {withdrawals.map((w) => (
                <article key={w.id} className="rounded-xl bg-muted/50 p-3">
                  <div className="flex justify-between gap-2 text-sm font-semibold">
                    <span>
                      {w.amount} {w.asset} · {w.network}
                    </span>
                    <span>{w.status}</span>
                  </div>
                  <p className="mt-1 break-all font-mono text-xs text-muted-foreground">
                    {w.destination_address}
                  </p>
                  {w.tx_hash && (
                    <p className="mt-1 break-all text-xs text-muted-foreground">
                      Transaction: {w.tx_hash}
                    </p>
                  )}
                  {w.provider_reference && (
                    <p className="mt-1 break-all text-xs text-muted-foreground">
                      Payment reference: {w.provider_reference}
                    </p>
                  )}
                  <p className="mt-1 text-xs text-muted-foreground">
                    {new Date(w.created_at).toLocaleString()}
                  </p>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>
      <div className="mt-8 rounded-xl border border-amber-500/30 bg-amber-500/5 p-4 text-sm text-muted-foreground">
        <strong className="text-foreground">Icyitonderwa cy’umutekano:</strong> Crypto Harvest Hub
        ntabwo icukura coin kuri telefoni kandi ntabwo ikora withdrawals cyangwa wallet signing.
        Gukora mining bisaba hardware/provider ibishyigikira. Ntuzigere wohereza seed phrase cyangwa
        private key ku muntu cyangwa kuri uru rubuga.
      </div>
    </main>
  );
}
