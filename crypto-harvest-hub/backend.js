const SUPABASE_URL = "https://aqyeyeernsybazldhuaj.supabase.co";
const SUPABASE_KEY = "sb_publishable_bwrrs3cWgGAiLcWvtJUh6g_lU-2wNKx";
const SESSION_KEY = "chh_supabase_session";
let chhSession = null;
let chhData = { opportunities: [], wallets: [], withdrawals: [], participations: [], claims: [], balances: [], referralCode: "", commissions: [], referrals: [] };
const el = (id) => document.getElementById(id);
const escHtml = (v) => String(v ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function setMessage(message, error) {
  const node = el("chhMessage");
  if (node) { node.textContent = message; node.style.color = error ? "#ff9ba4" : "#7ce2bd"; }
}
function saveSession(value) {
  chhSession = value;
  if (value) localStorage.setItem(SESSION_KEY, JSON.stringify(value));
  else localStorage.removeItem(SESSION_KEY);
  renderAuth();
}
async function authRequest(path, body) {
  const response = await fetch(SUPABASE_URL + "/auth/v1/" + path, {
    method: "POST",
    headers: { "Content-Type": "application/json", apikey: SUPABASE_KEY },
    body: JSON.stringify(body)
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload.msg || payload.message || payload.error_description || payload.error || "Authentication failed.");
  return payload;
}
async function dbRequest(table, query, method, body) {
  const headers = { apikey: SUPABASE_KEY, Authorization: "Bearer " + (chhSession?.access_token || SUPABASE_KEY), "Content-Type": "application/json" };
  if (method === "POST") headers.Prefer = "return=representation";
  const response = await fetch(SUPABASE_URL + "/rest/v1/" + table + (query ? "?" + query : ""), {
    method: method || "GET", headers, body: body ? JSON.stringify(body) : undefined
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload.message || payload.details || payload.hint || "Database request failed (" + response.status + ").");
  return payload;
}
function renderAuth() {
  const signedIn = !!chhSession?.user?.id;
  el("chhAuthForm").hidden = signedIn;
  el("chhMember").hidden = !signedIn;
  el("chhAuthStatus").textContent = signedIn ? "Signed in as " + chhSession.user.email : "Not signed in";
  if (signedIn) el("chhMemberEmail").textContent = chhSession.user.email || "Member";
}
async function restoreSession() {
  try {
    const saved = JSON.parse(localStorage.getItem(SESSION_KEY) || "null");
    if (!saved?.refresh_token) return;
    if (saved.expires_at && saved.expires_at > Math.floor(Date.now()/1000) + 60) { chhSession = saved; renderAuth(); return; }
    const refreshed = await authRequest("token?grant_type=refresh_token", { refresh_token: saved.refresh_token });
    saveSession({ ...refreshed, expires_at: Math.floor(Date.now()/1000) + (refreshed.expires_in || 3600) });
  } catch (e) { saveSession(null); }
}
async function signUp() {
  const email = el("chhEmail").value.trim(), password = el("chhPassword").value, referral = el("chhSignupReferral").value.trim().toUpperCase();
  if (!email) return setMessage("Enter a valid email address.", true);
  if (password.length < 12 || password.length > 72 || !/[a-z]/.test(password) || !/[A-Z]/.test(password) || !/[0-9]/.test(password) || !/[^A-Za-z0-9]/.test(password)) {
    return setMessage("For a new account, use 12–72 characters with uppercase and lowercase letters, a number, and a symbol. Do not reuse passwords.", true);
  }
  try {
    const result = await authRequest("signup", { email, password, data: referral ? { referral_code: referral } : {} });
    if (result.access_token) saveSession({ ...result, expires_at: Math.floor(Date.now()/1000) + (result.expires_in || 3600) });
    setMessage(result.access_token ? "Account created and signed in." : "Account created. Check your email to confirm it, then sign in.");
    if (result.access_token) await loadMemberData();
  } catch (e) { setMessage(e.message, true); }
}
async function signIn() {
  const email = el("chhEmail").value.trim(), password = el("chhPassword").value;
  try {
    const result = await authRequest("token?grant_type=password", { email, password });
    saveSession({ ...result, expires_at: Math.floor(Date.now()/1000) + (result.expires_in || 3600) });
    setMessage("You are signed in securely.");
    await loadMemberData();
  } catch (e) { setMessage(e.message, true); }
}
async function signOut() {
  try {
    if (chhSession?.access_token) await fetch(SUPABASE_URL + "/auth/v1/logout", { method: "POST", headers: { apikey: SUPABASE_KEY, Authorization: "Bearer " + chhSession.access_token } });
  } catch (_) {}
  saveSession(null);
  chhData = { opportunities: [], wallets: [], withdrawals: [], participations: [], claims: [], referralCode: "", commissions: [], referrals: [] };
  setMessage("Signed out. Your server records remain in your account.");
}
function queryOf(values) { return new URLSearchParams(values).toString(); }
async function loadMemberData() {
  if (!chhSession?.user?.id) return;
  const uid = chhSession.user.id;
  try {
    const [opps, wallets, withdrawals, participations, claims, balances, codes, commissions, referrals] = await Promise.all([
      dbRequest("crypto_opportunities", queryOf({select:"id,title,category,network,official_url,eligibility,geography,deadline,fees_note,payout_conditions,risk_level,verification_status,reward_asset,reward_details,access_model,asset_symbol,asset_identity_status",verification_status:"eq.verified",order:"created_at.desc"})),
      dbRequest("crypto_wallet_addresses", queryOf({select:"id,label,asset,network,public_address,is_default,created_at",user_id:"eq."+uid,order:"created_at.desc"})),
      dbRequest("crypto_withdrawal_records", queryOf({select:"id,asset,network,amount,destination_address,tx_hash,status,created_at",user_id:"eq."+uid,order:"created_at.desc"})),
      dbRequest("crypto_opportunity_participations", queryOf({select:"id,opportunity_id,activity_type,activity_date",user_id:"eq."+uid,order:"created_at.desc"})),
      dbRequest("crypto_opportunity_claims", queryOf({select:"id,opportunity_id,claimed_amount,asset_symbol,status,verified_amount,verified_asset_symbol,created_at",user_id:"eq."+uid,order:"created_at.desc"})),
      dbRequest("crypto_member_balances", queryOf({select:"asset_symbol,available_amount,updated_at",user_id:"eq."+uid,order:"asset_symbol.asc"})),
      dbRequest("crypto_referral_codes", queryOf({select:"referral_code",user_id:"eq."+uid,limit:"1"})),
      dbRequest("crypto_referral_commissions", queryOf({select:"id,gross_verified_amount,commission_rate,commission_amount,asset,status,created_at",referrer_user_id:"eq."+uid,order:"created_at.desc"})),
      dbRequest("crypto_referral_attributions", queryOf({select:"referred_user_id,created_at",referrer_user_id:"eq."+uid,order:"created_at.desc"}))
    ]);
    chhData = { opportunities:opps||[], wallets:wallets||[], withdrawals:withdrawals||[], participations:participations||[], claims:claims||[], balances:balances||[], referralCode:codes?.[0]?.referral_code||"", commissions:commissions||[], referrals:referrals||[] };
    renderMemberData();
    setMessage("Live account data loaded from Supabase.");
  } catch (e) { setMessage("Database connection: " + e.message, true); }
}
function renderMemberData() {
  const balanceNode = el("chhBalanceList");
  if (balanceNode) balanceNode.innerHTML = chhData.balances.length ? chhData.balances.map(b => '<div class="walletitem"><div class="row"><b>'+escHtml(b.available_amount)+' '+escHtml(b.asset_symbol)+'</b><span class="tag">Confirmed</span></div><div class="muted">Updated: '+escHtml(b.updated_at)+'</div></div>').join("") : '<div class="empty">No confirmed rewards credited yet. A claim appears here only after evidence is reviewed and confirmed.</div>';
  el("chhReferral").textContent = chhData.referralCode || "Not available";
  el("chhReferralCount").textContent = String(chhData.referrals.length);
  el("chhCommissionCount").textContent = String(chhData.commissions.length);
  const commissionNode = el("chhCommissionList");
  if (commissionNode) commissionNode.innerHTML = chhData.commissions.length ? chhData.commissions.map(c => '<div class="walletitem"><div class="row"><b>'+escHtml(c.commission_amount)+' '+escHtml(c.asset)+'</b><span class="tag">'+escHtml(c.status || "pending")+'</span></div><div class="muted">Rate: '+escHtml(c.commission_rate)+'% · Verified base: '+escHtml(c.gross_verified_amount)+' '+escHtml(c.asset)+'</div><div class="muted">'+escHtml(c.created_at || "")+'</div></div>').join("") : '<div class="empty">No commission has been confirmed yet. Commissions are shown only after eligible revenue is verified; invitations alone do not create earnings.</div>';
  el("chhWalletCount").textContent = String(chhData.wallets.length);
  el("chhWithdrawalCount").textContent = String(chhData.withdrawals.length);
  el("chhOpportunityList").innerHTML = chhData.opportunities.length ? chhData.opportunities.map(o => {
    const started = chhData.participations.some(p => p.opportunity_id === o.id && p.activity_date === new Date().toISOString().slice(0,10));
    return '<div class="walletitem"><div class="row"><b>'+escHtml(o.title)+'</b><span class="tag">'+escHtml(o.risk_level || "unverified")+'</span></div><div class="muted">'+escHtml(o.category)+' · '+escHtml(o.network || "Network not specified")+'</div><p class="muted">'+escHtml(o.reward_details || o.eligibility || "Check the official project rules.")+'</p><div class="actions"><a href="'+escHtml(o.official_url)+'" target="_blank" rel="noopener" style="color:#82b7ff">Official website ↗</a><button data-participate="'+escHtml(o.id)+'" '+(started?'disabled':'')+'>'+(started?'Checked in today':'Start / daily check-in')+'</button></div></div>';
  }).join("") : '<div class="empty">No verified opportunities are published yet. Unverified records are hidden by database security rules.</div>';
  el("chhWalletList").innerHTML = chhData.wallets.length ? chhData.wallets.map(w=>'<div class="walletitem"><b>'+escHtml(w.label)+'</b><div class="muted">'+escHtml(w.asset)+' · '+escHtml(w.network)+'</div><code style="overflow-wrap:anywhere">'+escHtml(w.public_address)+'</code><button data-wallet-delete="'+escHtml(w.id)+'">Delete</button></div>').join("") : '<div class="empty">No saved public wallet addresses.</div>';
  el("chhWithdrawalList").innerHTML = chhData.withdrawals.length ? chhData.withdrawals.map(w=>'<div class="walletitem"><b>'+escHtml(w.amount)+' '+escHtml(w.asset)+'</b><div class="muted">'+escHtml(w.network)+' · '+escHtml(w.status)+' · '+escHtml(w.created_at)+'</div><div style="overflow-wrap:anywhere">'+escHtml(w.destination_address)+'</div></div>').join("") : '<div class="empty">No withdrawal records.</div>';
  el("chhClaimList").innerHTML = chhData.claims.length ? chhData.claims.map(c=>'<div class="walletitem">'+escHtml(c.claimed_amount)+' '+escHtml(c.asset_symbol)+' · '+escHtml(c.status)+(c.verified_amount?' · verified '+escHtml(c.verified_amount)+' '+escHtml(c.verified_asset_symbol):'')+'</div>').join("") : '<div class="empty">No reward claims submitted.</div>';
  document.querySelectorAll("[data-participate]").forEach(b=>b.onclick=()=>participate(b.dataset.participate));
  document.querySelectorAll("[data-wallet-delete]").forEach(b=>b.onclick=()=>deleteWallet(b.dataset.walletDelete));
}
async function participate(opportunityId) {
  try {
    await dbRequest("crypto_opportunity_participations", "", "POST", { user_id:chhSession.user.id, opportunity_id:opportunityId, activity_type:"daily_checkin", activity_date:new Date().toISOString().slice(0,10) });
    setMessage("Participation saved. This is a record of activity, not a guaranteed reward.");
    await loadMemberData();
  } catch (e) { setMessage(e.message, true); }
}
async function deleteWallet(id) {
  if (!confirm("Delete this saved public address?")) return;
  try { await dbRequest("crypto_wallet_addresses", queryOf({id:"eq."+id}), "DELETE"); await loadMemberData(); }
  catch(e) { setMessage(e.message, true); }
}
async function addWallet() {
  const label=prompt("Wallet label (e.g. My USDT wallet):"), address=label&&prompt("Public receive address only (never enter a seed phrase or private key):");
  if (!label || !address) return;
  const network=prompt("Network (TRC20, ERC20, BEP20, BTC, ETH):","TRC20") || "Other";
  try { await dbRequest("crypto_wallet_addresses","","POST",{user_id:chhSession.user.id,label,asset:network.startsWith("USDT")?"USDT":network.split(" ")[0],network,public_address:address.trim(),is_default:false}); await loadMemberData(); }
  catch(e) { setMessage(e.message,true); }
}
async function addWithdrawal() {
  const asset=prompt("Asset (e.g. USDT):","USDT"), amount=asset&&prompt("Amount (must be greater than zero):"), network=amount&&prompt("Network (e.g. TRC20):","TRC20"), address=network&&prompt("Destination public address:");
  if (!asset || !amount || !network || !address || !(Number(amount)>0)) return;
  try { await dbRequest("crypto_withdrawal_records","","POST",{user_id:chhSession.user.id,asset,amount:Number(amount),network,destination_address:address.trim()}); await loadMemberData(); setMessage("Withdrawal request recorded for review. No funds were transferred."); }
  catch(e) { setMessage(e.message,true); }
}
async function copyReferral() {
  if (!chhData.referralCode) return;
  const link = location.origin + location.pathname + "?ref=" + encodeURIComponent(chhData.referralCode);
  try { await navigator.clipboard.writeText(link); setMessage("Referral link copied."); } catch(e) { setMessage(link); }
}
async function submitClaim() {
  const participation=chhData.participations[0];
  if (!participation) return setMessage("Start or check in to a verified opportunity before submitting a claim.",true);
  const amount=prompt("Actual reward amount received (not an estimate):");
  const asset=amount&&prompt("Asset symbol (e.g. USDT):");
  const evidence=asset&&prompt("HTTPS evidence URL from the official source or transaction explorer:");
  if (!amount || !(Number(amount)>0) || !asset || !evidence || !/^https:\/\//i.test(evidence)) return;
  try {
    await dbRequest("crypto_opportunity_claims","","POST",{participation_id:participation.id,user_id:chhSession.user.id,opportunity_id:participation.opportunity_id,claimed_amount:Number(amount),asset_symbol:asset.toUpperCase(),evidence_url:evidence});
    await loadMemberData(); setMessage("Claim submitted for admin review. It is not confirmed income yet.");
  } catch(e) { setMessage(e.message,true); }
}
document.addEventListener("DOMContentLoaded", async () => {
  el("chhSignUp").onclick=signUp; el("chhSignIn").onclick=signIn; el("chhSignOut").onclick=signOut;
  el("chhReload").onclick=loadMemberData; el("chhAddWallet").onclick=addWallet; el("chhAddWithdrawal").onclick=addWithdrawal;
  el("chhCopyReferral").onclick=copyReferral; el("chhSubmitClaim").onclick=submitClaim;
  const ref = new URLSearchParams(location.search).get("ref");
  if (ref) el("chhSignupReferral").value = ref.toUpperCase();
  await restoreSession();
  if (chhSession?.user?.id) { renderAuth(); await loadMemberData(); }
});