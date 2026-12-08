import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const migration = readFileSync(
  resolve(process.cwd(), "supabase/migrations/20261206160000_add_audited_referral_commission_review.sql"),
  "utf8",
);
const adminFunctions = readFileSync(
  resolve(process.cwd(), "src/lib/crypto-admin.functions.ts"),
  "utf8",
);

describe("referral commission review safety contract", () => {
  it("limits commission status changes to authenticated administrators", () => {
    expect(migration).toMatch(/v_actor is null or not public\.has_role\(v_actor, 'admin'::public\.app_role\)/i);
    expect(migration).toMatch(/revoke all on function public\.admin_update_referral_commission\(uuid, text, text\) from public, anon/i);
    expect(migration).toMatch(/grant execute on function public\.admin_update_referral_commission\(uuid, text, text\) to authenticated/i);
    expect(adminFunctions).toMatch(/await assertCryptoAdmin\(context\);[\s\S]*?rpc\("admin_update_referral_commission"/i);
  });

  it("requires approval and a payment reference before a commission can be marked paid", () => {
    expect(migration).toMatch(/p_status = 'paid' and \(v_old\.status <> 'approved' or p_payout_reference is null or length\(btrim\(p_payout_reference\)\) < 4\)/i);
    expect(adminFunctions).toMatch(/status !== "paid"[\s\S]*?payout_reference[\s\S]*?length >= 4/i);
    expect(adminFunctions).toMatch(/A real payment reference is required before recording a commission payout/i);
  });

  it("allows approval and reversal only from pending and keeps paid or reversed records terminal", () => {
    expect(migration).toMatch(/p_status = 'approved' and v_old\.status <> 'pending'/i);
    expect(migration).toMatch(/p_status = 'reversed' and v_old\.status <> 'pending'/i);
    expect(migration).toMatch(/v_old\.status in \('paid', 'reversed'\)/i);
  });

  it("locks the commission row and writes an audit record of the transition", () => {
    expect(migration).toMatch(/from public\.crypto_referral_commissions where id = p_id for update/i);
    expect(migration).toMatch(/insert into public\.crypto_audit_events/i);
    expect(migration).toMatch(/'previous_status', v_old\.status/i);
    expect(migration).toMatch(/'new_status', p_status/i);
  });

  it("fails closed instead of calling the missing commission-creation RPC", () => {
    const creationAction = adminFunctions.slice(
      adminFunctions.indexOf("export const createVerifiedReferralCommission"),
      adminFunctions.indexOf("export const updateReferralCommission"),
    );
    expect(creationAction).toMatch(/Referral commission creation is disabled until its audited database migration and integrity tests are available/i);
    expect(creationAction).not.toMatch(/rpc\("create_verified_referral_commission"/i);
  });

  it("requires administrator review and HTTPS evidence when creating verified commissions", () => {
    expect(adminFunctions).toMatch(/evidence_url:[\s\S]*?new URL\(v\)\.protocol === "https:"/i);
    expect(adminFunctions).toMatch(/source_provider: z\.string\(\)\.trim\(\)\.min\(2\)/i);
    expect(adminFunctions).toMatch(/provider_event_id: z\.string\(\)\.trim\(\)\.min\(3\)/i);
    expect(adminFunctions).toMatch(/await assertCryptoAdmin\(context\);[\s\S]*?Referral commission creation is disabled/i);
  });
});
