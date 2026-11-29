const $ = id => document.getElementById(id);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const peso = n => "₱" + Number(n).toLocaleString("en-PH");
const when = d => new Date(d).toLocaleString("en-PH", { dateStyle: "medium", timeStyle: "short" });
const say = (id, t, ok) => { $(id).textContent = t; $(id).className = "msg " + (t ? (ok ? "ok" : "err") : ""); };
const cfg = window.APP_CONFIG || {};
if (!cfg.SUPABASE_URL) { document.body.innerHTML = "<p style='padding:24px'>Missing Supabase configuration. See README.</p>"; throw new Error("no config"); }
const db = supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY);
const show = w => { $("login").classList.toggle("hide", w !== "login"); $("panel").classList.toggle("hide", w !== "panel"); };

async function boot() {
  const { data: { session } } = await db.auth.getSession();
  if (!session) return show("login");
  const { data: ok } = await db.rpc("is_admin");
  if (!ok) { await db.auth.signOut(); show("login"); return say("lmsg", "This account is not an admin account."); }
  show("panel"); loadPayments(); loadMerchants(); loadMessages(); loadSettings();
}
$("signin").onclick = async () => {
  say("lmsg", "");
  const { error } = await db.auth.signInWithPassword({ email: $("em").value.trim(), password: $("pw").value });
  error ? say("lmsg", error.message) : boot();
};
$("logout").onclick = async () => { await db.auth.signOut(); show("login"); };
document.querySelectorAll("[data-go]").forEach(b => b.onclick = () => {
  document.querySelectorAll("[data-tab]").forEach(s => s.classList.toggle("hide", s.dataset.tab !== b.dataset.go));
  document.querySelectorAll("[data-go]").forEach(x => x.setAttribute("aria-current", x === b));
});

const cls = { pending: "pending", approved: "confirmed", rejected: "declined" };
async function loadPayments() {
  const { data, error } = await db.from("payments").select("*, merchants(business_name, merchant_code, service_area)").order("created_at", { ascending: false });
  if (error) return $("pend").innerHTML = '<div class="empty">Could not load payments: ' + esc(error.message) + "</div>";
  const head = p => `<b>${esc(p.merchants?.business_name || "Merchant")}</b> <span class="mute">ID ${esc(p.merchants?.merchant_code)}</span><div class="mute">${esc(p.plan)} package · ${peso(p.amount)} · Ref ${esc(p.gcash_ref)}</div><div class="mute">Submitted ${when(p.created_at)}</div>`;
  const pend = data.filter(p => p.status === "pending"), done = data.filter(p => p.status !== "pending");
  $("pend").innerHTML = pend.length ? pend.map(p => `<div class="card" data-m="${p.merchant_id}" data-path="${esc(p.proof_path)}">${head(p)}
    <button class="ghost sm" data-act="view" style="margin-top:10px">View screenshot</button><div class="shot"></div>
    <label for="r-${p.id}">Reason (required to reject)</label><input id="r-${p.id}" maxlength="200">
    <div class="row" style="margin-top:12px;justify-content:flex-start"><button class="gold sm" data-act="approve">Approve</button><button class="ghost sm" data-act="reject">Reject</button></div><p class="msg"></p></div>`).join("")
    : '<div class="empty">No payments waiting for review.</div>';
  $("done").innerHTML = done.length ? done.map(p => `<div class="card"><div class="row"><div>${head(p)}${p.reject_reason ? `<div class="mute">Reason: ${esc(p.reject_reason)}</div>` : ""}</div><span class="pill ${cls[p.status]}">${p.status}</span></div></div>`).join("") : '<div class="empty">Nothing reviewed yet.</div>';
}
$("pend").onclick = async e => {
  const b = e.target.closest("[data-act]"); if (!b) return;
  const card = b.closest(".card"), msg = card.querySelector(".msg"), id = card.dataset.m;
  if (b.dataset.act === "view") {
    const { data, error } = await db.storage.from("payment-proofs").createSignedUrl(card.dataset.path, 600);
    card.querySelector(".shot").innerHTML = error ? '<p class="msg err">Could not open the screenshot.</p>' : `<a href="${esc(data.signedUrl)}" target="_blank" rel="noopener"><img class="proof" src="${esc(data.signedUrl)}" alt="GCash payment screenshot"></a>`;
    return;
  }
  const approve = b.dataset.act === "approve", reason = card.querySelector("input").value.trim();
  if (!approve && !reason) { msg.className = "msg err"; return msg.textContent = "Enter a reason to reject."; }
  if (!confirm(approve ? "Approve this merchant? Confirm you verified the payment in GCash." : "Reject this payment?")) return;
  const { error } = await db.rpc("review_merchant", { p_merchant: id, p_approve: approve, p_reason: approve ? null : reason });
  if (error) { msg.className = "msg err"; return msg.textContent = error.message; }
  loadPayments(); loadMerchants();
};

async function loadMerchants() {
  const { data, error } = await db.from("merchants").select("business_name,merchant_code,status,plan,service_area,created_at").order("created_at", { ascending: false });
  if (error) return;
  const lab = { pending_payment: "Awaiting payment", pending_review: "Awaiting review", approved: "Approved", rejected: "Rejected" };
  $("mlist").innerHTML = data.length ? data.map(m => `<div class="card row"><div><b>${esc(m.business_name || "Unnamed")}</b> <span class="mute">ID ${esc(m.merchant_code)}</span><div class="mute">${esc(m.service_area || "No area set")} · joined ${when(m.created_at)}</div></div><span class="pill ${m.status === "approved" ? "confirmed" : m.status === "rejected" ? "declined" : "pending"}">${lab[m.status]}</span></div>`).join("") : '<div class="empty">No merchants yet.</div>';
}
async function loadMessages() {
  const { data } = await db.from("admin_messages").select("*, merchants(business_name, merchant_code)").order("created_at", { ascending: false }).limit(100);
  $("msgs").innerHTML = data?.length ? data.map(m => `<div class="card"><b>${esc(m.merchants?.business_name || "Merchant")}</b> <span class="mute">ID ${esc(m.merchants?.merchant_code)} · ${esc(m.plan)} · ${when(m.created_at)}</span><p>${esc(m.body)}</p></div>`).join("") : '<div class="empty">No messages.</div>';
}
async function loadSettings() {
  const { data } = await db.from("app_settings").select("key,value"), s = Object.fromEntries((data || []).map(r => [r.key, r.value]));
  $("gn").value = s.gcash_name || ""; $("gp").value = s.gcash_number || "";
}
$("gsave").onclick = async () => {
  const { error } = await db.from("app_settings").upsert([{ key: "gcash_name", value: $("gn").value.trim() }, { key: "gcash_number", value: $("gp").value.trim() }]);
  error ? say("gmsg", error.message) : say("gmsg", "Saved.", true);
};
boot();
