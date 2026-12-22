/* =========================================================
   pressio — admin & staff panel
   Everything here writes to the database (Supabase). Nothing is
   saved into the website files, so publishing new code can never
   erase the menu, photos or settings.
   ========================================================= */
(() => {
"use strict";

const C = window.PRESSIO;
const SESSION_KEY = "pressio_admin_v2";
const LANG_KEY = "pressio_admin_lang";

/* ------------------------------------------------------------------
   Interface language (Arabic / English). The panel is written in Arabic;
   in English every piece of interface text is swapped on screen from the
   dictionary in admin-en.js. Your own data (menu, names, invoices) is never touched.
------------------------------------------------------------------ */
const UI_LANG = (() => { try { return localStorage.getItem(LANG_KEY) === "en" && window.PRESSIO_EN ? "en" : "ar"; } catch (e) { return "ar"; } })();
document.documentElement.lang = UI_LANG; document.documentElement.dir = UI_LANG === "en" ? "ltr" : "rtl";
const I18 = (() => {
  if (UI_LANG !== "en") return null;
  const D = window.PRESSIO_EN, norm = x => x.replace(/\s+/g, " ").trim(), AR = /[\u0600-\u06FF]/;
  const esc = x => x.replace(/[.*+?^$()|[\]\\]/g, "\\$&");
  const pats = D.patterns.map(([ar, en]) => [new RegExp("^" + esc(ar).split("{}").join("(.+?)") + "$"), en]);
  function one(k) {
    if (D.exact[k] != null) return D.exact[k];
    for (const [re, en] of pats) { const m = k.match(re); if (m) { let i = 1; return en.replace(/\{\}/g, () => part(m[i++] || "")); } }
    return null;
  }
  function part(p) { const r = tr(p); return r == null ? p : r; }
  function tr(t) {
    const k = norm(t); if (!AR.test(k)) return null;
    let r = one(k); if (r != null) return r;
    const lead = k.match(/^[^\u0600-\u06FF]*/)[0], trail = k.slice(lead.length).match(/[^\u0600-\u06FF]*$/)[0];
    const core = k.slice(lead.length, k.length - trail.length);
    if (core !== k) { r = one(core); if (r != null) return lead + r + trail; }
    for (const sep of [" — ", " · ", " | ", "، ", ": "]) if (k.includes(sep)) {
      const ps = k.split(sep), out = ps.map(part);
      if (out.some((x, i) => x !== ps[i])) return out.join(sep === "، " ? ", " : sep);
    }
    return null;
  }
  const ATTRS = ["placeholder", "title", "aria-label"];
  function node(n) {
    if (n.nodeType === 3) {
      const pn = n.parentNode;
      if (!AR.test(n.nodeValue) || (pn && (/^(SCRIPT|STYLE|TEXTAREA)$/.test(pn.nodeName) || (pn.closest && pn.closest("[data-notr]"))))) return;
      const r = tr(n.nodeValue); if (r != null) { const m = n.nodeValue.match(/^\s*/)[0], e = n.nodeValue.match(/\s*$/)[0]; n.nodeValue = m + r + e; }
      return;
    }
    if (n.nodeType !== 1 || n.closest && n.closest("[data-notr]")) return;
    ATTRS.forEach(a => { const v = n.getAttribute && n.getAttribute(a); if (v && AR.test(v)) { const r = tr(v); if (r != null) n.setAttribute(a, r); } });
    if (n.nodeName === "INPUT" && (n.type === "submit" || n.type === "button") && AR.test(n.value)) { const r = tr(n.value); if (r != null) n.value = r; }
    n.childNodes.forEach(node);
  }
  return { tr, node };
})();
const L10 = s => (I18 && I18.tr(s)) || s;   // translate a single string (toasts, dialogs, titles)
const langBtn = (cls = "") => `<button type="button" class="langbtn ${cls}" data-uilang data-notr>${UI_LANG === "en" ? "عربي" : "English"}</button>`;
document.addEventListener("click", e => {
  if (!e.target.closest("[data-uilang]")) return;
  try { localStorage.setItem(LANG_KEY, UI_LANG === "en" ? "ar" : "en"); } catch (x) {}
  location.reload();
});
if (I18) {
  const go = () => {
    I18.node(document.body);
    new MutationObserver(ms => ms.forEach(m => m.type === "characterData" ? I18.node(m.target) : m.addedNodes.forEach(I18.node)))
      .observe(document.body, { childList: true, subtree: true, characterData: true });
    document.title = "pressio — Admin panel";
  };
  document.readyState === "loading" ? document.addEventListener("DOMContentLoaded", go) : go();
}


/* ------------------------------------------------------------------
   Small helpers
------------------------------------------------------------------ */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const raw = s => ({ __raw: String(s) });
const out = v => v == null || v === false ? "" : Array.isArray(v) ? v.map(out).join("") : (v.__raw != null ? v.__raw : esc(v));
const html = (s, ...v) => raw(s.reduce((a, str, i) => a + str + (i < v.length ? out(v[i]) : ""), ""));
const put = (el, h) => { el.innerHTML = out(h); return el; };
const clone = o => JSON.parse(JSON.stringify(o ?? null));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const today = () => new Date().toLocaleDateString("en-CA", { timeZone: C.tz });
const fmtMoney = n => Number(n || 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const L = (ar, en) => UI_LANG === "en" ? en : ar;      // a text in the language of the panel
const fmtDate = d => d ? new Date(d).toLocaleString(UI_LANG === "en" ? "en-GB" : "ar-AE", { timeZone: C.tz, dateStyle: "medium", timeStyle: "short" }) : "—";
const fmtDay = d => d ? new Date(d + (String(d).length === 10 ? "T00:00:00" : "")).toLocaleDateString(UI_LANG === "en" ? "en-GB" : "ar-AE", { timeZone: C.tz, dateStyle: "medium" }) : "—";
const kb = b => b == null ? "" : b > 1048576 ? (b / 1048576).toFixed(1) + " MB" : Math.max(1, Math.round(b / 1024)) + " KB";
const getPath = (o, p) => p.split(".").reduce((a, k) => a == null ? a : a[k], o);
const setPath = (o, p, v) => { const k = p.split("."); let a = o; k.slice(0, -1).forEach((x, i) => { if (a[x] == null) a[x] = /^\d+$/.test(k[i + 1]) ? [] : {}; a = a[x]; }); a[k[k.length - 1]] = v; };
const slug = s => String(s || "").trim().toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "").slice(0, 40);

const I = {
  home: '<path d="M3 11.5 12 4l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  scan: '<path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M7 12h10"/>',
  camera: '<path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13" r="3.5"/>',
  nfc: '<path d="M6 8.5a5 5 0 0 1 0 7M9.5 6a9 9 0 0 1 0 12M13 3.5a13 13 0 0 1 0 17"/>',
  gift: '<path d="M4 11h16v9a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1zM3 7h18v4H3zM12 7v14M12 7S10.5 3 8 3a2 2 0 0 0 0 4zM12 7s1.5-4 4-4a2 2 0 0 1 0 4z"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h10"/>',
  media: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="m21 16-5-5-9 9"/>',
  content: '<path d="M4 4h16v16H4z"/><path d="M8 9h8M8 13h8M8 17h5"/>',
  inv: '<path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5M9 13h7M9 17h5"/>',
  rep: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  backup: '<path d="M12 8v4l3 2"/><path d="M3.05 11a9 9 0 1 1 .5 4M3 4v7h7"/>',
  team: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 7M18 14a6 6 0 0 1 3.5 6"/>',
  up: '<path d="m6 15 6-6 6 6"/>', down: '<path d="m6 9 6 6 6-6"/>', edit: '<path d="M4 20h4L20 8l-4-4L4 16z"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>', plus: '<path d="M12 5v14M5 12h14"/>',
  ext: '<path d="M14 4h6v6M20 4l-9 9M19 14v6H4V5h6"/>', dl: '<path d="M12 4v11m0 0-4-4m4 4 4-4M4 20h16"/>',
  upl: '<path d="M12 20V9m0 0-4 4m4-4 4 4M4 4h16"/>', eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  eyeoff: '<path d="M3 3l18 18M10.6 5.1A10.4 10.4 0 0 1 12 5c6 0 10 7 10 7a17 17 0 0 1-3.2 3.9M6.6 6.6C3.8 8.4 2 12 2 12s4 7 10 7a9.6 9.6 0 0 0 5.4-1.6"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',
  spark: '<path d="M12 3l1.8 4.9L19 9.7l-5.2 1.8L12 16.4l-1.8-4.9L5 9.7l5.2-1.8z"/><path d="M19 15l.8 2.2 2.2.8-2.2.8L19 21l-.8-2.2-2.2-.8 2.2-.8z"/>',
  id: '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="11" r="2.2"/><path d="M5.5 16.5a3.6 3.6 0 0 1 7 0M14 9.5h4M14 13h4"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>', key: '<circle cx="8" cy="15" r="4"/><path d="m11 12 9-9M17 6l3 3M15 8l2 2"/>',
  cash: '<rect x="2.5" y="6" width="19" height="12" rx="2"/><circle cx="12" cy="12" r="2.6"/><path d="M6 9.5v5M18 9.5v5"/>',
  shop: '<path d="M4 9.5 5.5 4h13L20 9.5"/><path d="M4 9.5a2.7 2.7 0 0 0 5.3 0 2.7 2.7 0 0 0 5.4 0 2.7 2.7 0 0 0 5.3 0"/><path d="M5.5 12v8h13v-8M10 20v-5h4v5"/>',
  undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/>', link: '<path d="M10 14a4 4 0 0 0 5.66 0l3-3a4 4 0 0 0-5.66-5.66l-1 1M14 10a4 4 0 0 0-5.66 0l-3 3a4 4 0 0 0 5.66 5.66l1-1"/>'
};
const ico = n => raw(`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${I[n] || ""}</svg>`);
/* every password field gets a show / hide eye NEXT to it (outside the box, so it never gets in the way of typing) */
function pwEyes(root) {
  if (!root || !root.querySelectorAll) return;
  const list = root.matches && root.matches("input[type=password]") ? [root] : root.querySelectorAll("input[type=password]");
  list.forEach(inp => {
    if (inp.closest(".pwbox")) return;
    const box = document.createElement("div"); box.className = "pwbox";
    inp.parentNode.insertBefore(box, inp); box.appendChild(inp);
    box.insertAdjacentHTML("beforeend", `<button type="button" class="btn icon pw-eye" aria-label="إظهار كلمة السر" aria-pressed="false">${ico("eye").__raw}</button>`);
  });
}
document.addEventListener("click", e => {
  const b = e.target.closest(".pw-eye"); if (!b) return;
  const inp = b.parentNode.querySelector("input"); if (!inp) return;
  const show = inp.type === "password", end = inp.value.length;
  inp.type = show ? "text" : "password";
  b.innerHTML = ico(show ? "eyeoff" : "eye").__raw; b.setAttribute("aria-pressed", String(show));
  b.setAttribute("aria-label", show ? "إخفاء كلمة السر" : "إظهار كلمة السر");
  inp.focus({ preventScroll: true }); try { inp.setSelectionRange(end, end); } catch (x) {}
});
const pwWatch = () => { pwEyes(document.body); new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => n.nodeType === 1 && pwEyes(n)))).observe(document.body, { childList: true, subtree: true }); };
document.readyState === "loading" ? document.addEventListener("DOMContentLoaded", pwWatch) : pwWatch();

function toast(msg, kind = "") {
  const t = document.createElement("div");
  t.className = "toast " + kind; t.textContent = msg;
  $("#toasts").appendChild(t);
  setTimeout(() => t.remove(), kind === "bad" ? 6500 : 3200);
}

async function busy(btn, fn) {
  if (btn) { btn.classList.add("busy"); btn.disabled = true; }
  try { return await fn(); }
  catch (e) { toast(errText(e), "bad"); console.error(e); return undefined; }
  finally { if (btn) { btn.classList.remove("busy"); btn.disabled = false; } }
}

function errText(e) {
  const m = String((e && (e.message || e.msg || e.error_description)) || e || "");
  if (/42501|row-level security|permission denied|not allowed|Unauthorized/i.test(m)) return "ما عندك صلاحية لهذا الإجراء";
  if (/NET_TIMEOUT/.test(m)) return "الاتصال بطيء وما وصل رد من السيرفر — حاول مرة ثانية";
  if (/Failed to fetch|NetworkError|network|Load failed|AbortError/i.test(m)) return "ما فيه اتصال بالسيرفر — تأكد من الإنترنت وحاول مرة ثانية";
  if (/violates foreign key|23503/i.test(m)) return "ما ينفع — فيه أصناف مرتبطة بهذا القسم. انقلها أو احذفها أول";
  if (/duplicate key|23505/i.test(m)) return "هذا المعرّف مستخدم من قبل";
  if (/payload too large|413|exceeded the maximum/i.test(m)) return "الملف كبير — أقصى حجم ٥٠ ميغا للوسائط و٢٠ للمستندات";
  if (/mime type|invalid_mime/i.test(m)) return "نوع الملف غير مدعوم";
  return m.replace(/^\(\d+\)\s*/, "") || "صار خطأ — حاول مرة ثانية";
}

/* ------------------------------------------------------------------
   Supabase client (auth, REST, RPC, storage) — no external library
------------------------------------------------------------------ */
// Every request has a time limit: on a weak connection the panel shows a clear message
// (and a retry button) instead of waiting forever.
const NET_MS = window.PRESSIO_TIMEOUT || 20000;
async function xfetch(url, opts = {}, ms = NET_MS) {
  const ctrl = window.AbortController ? new AbortController() : null;
  const timer = setTimeout(() => { if (ctrl) ctrl.abort(); }, ms);
  try { return await fetch(url, ctrl ? { ...opts, signal: ctrl.signal } : opts); }
  catch (e) { throw new Error(e && e.name === "AbortError" ? "NET_TIMEOUT" : "Failed to fetch"); }
  finally { clearTimeout(timer); }
}
const isNetErr = e => /NET_TIMEOUT|Failed to fetch|\(5\d\d\)|\(429\)/.test(String(e && e.message));

const api = {
  sess: null,
  remember: true,
  // "remember me" keeps the session on this device; otherwise it ends when the browser closes.
  // The password itself is never stored by the site (the browser's own password manager can save it).
  load() {
    try {
      const l = localStorage.getItem(SESSION_KEY), s = sessionStorage.getItem(SESSION_KEY);
      this.remember = !!l || !s; this.sess = JSON.parse(l || s || "null");
    } catch (e) { this.sess = null; }
  },
  save() {
    try {
      localStorage.removeItem(SESSION_KEY); sessionStorage.removeItem(SESSION_KEY);
      if (this.sess) (this.remember ? localStorage : sessionStorage).setItem(SESSION_KEY, JSON.stringify(this.sess));
    } catch (e) {}
  },
  keep(j) {
    this.sess = { access: j.access_token, refresh: j.refresh_token, exp: Date.now() + (j.expires_in || 3600) * 1000, uid: j.user && j.user.id, email: j.user && j.user.email };
    this.save();
  },
  async signIn(email, password) {
    const r = await xfetch(`${C.url}/auth/v1/token?grant_type=password`, { method: "POST", headers: { apikey: C.key, "Content-Type": "application/json" }, body: JSON.stringify({ email, password }) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(/invalid/i.test(j.error_code || j.msg || j.error_description || "") ? "الإيميل أو كلمة السر غلط" : (j.msg || j.error_description || "تعذّر الدخول"));
    this.keep(j);
  },
  async token() {
    if (!this.sess) throw new Error("انتهت الجلسة");
    if (Date.now() < this.sess.exp - 60000) return this.sess.access;
    // one renewal at a time, shared by every request that is waiting for it
    if (!this._renew) this._renew = this.renew().finally(() => { this._renew = null; });
    return this._renew;
  },
  async renew() {
    const r = await xfetch(`${C.url}/auth/v1/token?grant_type=refresh_token`, { method: "POST", headers: { apikey: C.key, "Content-Type": "application/json" }, body: JSON.stringify({ refresh_token: this.sess.refresh }) });
    // only a real "this session is no longer valid" answer signs you out; a server hiccup does not
    if (r.status === 400 || r.status === 401 || r.status === 403) { this.sess = null; this.save(); loginView("انتهت الجلسة — سجّل دخول مرة ثانية"); throw new Error("انتهت الجلسة — سجّل دخول مرة ثانية"); }
    if (!r.ok) throw new Error(`(${r.status}) server`);
    this.keep(await r.json());
    return this.sess.access;
  },
  async signOut() {
    try { await xfetch(`${C.url}/auth/v1/logout`, { method: "POST", headers: { apikey: C.key, Authorization: `Bearer ${this.sess && this.sess.access}` } }, 6000); } catch (e) {}
    this.sess = null; this.save();
  },
  async req(path, { method = "GET", body, headers = {}, raw: rawBody = false, prefer } = {}) {
    const h = { apikey: C.key, Authorization: `Bearer ${await this.token()}`, ...headers };
    if (body !== undefined && !rawBody) h["Content-Type"] = "application/json";
    if (prefer) h.Prefer = prefer;
    const r = await xfetch(C.url + path, { method, headers: h, body: body === undefined ? undefined : (rawBody ? body : JSON.stringify(body)) }, rawBody ? 180000 : NET_MS);
    const text = await r.text();
    let j = null; try { j = text ? JSON.parse(text) : null; } catch (e) { j = text; }
    if (!r.ok) throw new Error(`(${r.status}) ` + ((j && (j.message || j.msg || j.error || j.hint)) || text || r.statusText));
    return j;
  },
  select: (t, q = "") => api.req(`/rest/v1/${t}?${q}`),
  insert: (t, row) => api.req(`/rest/v1/${t}`, { method: "POST", body: row, prefer: "return=representation" }).then(r => Array.isArray(r) ? r[0] : r),
  update: (t, match, patch) => api.req(`/rest/v1/${t}?${match}`, { method: "PATCH", body: patch, prefer: "return=representation" }).then(r => {
    if (Array.isArray(r) && !r.length) throw new Error("ما عندك صلاحية لهذا الإجراء");
    return Array.isArray(r) ? r[0] : r;
  }),
  remove: (t, match) => api.req(`/rest/v1/${t}?${match}`, { method: "DELETE", prefer: "return=representation" }).then(r => {
    if (Array.isArray(r) && !r.length) throw new Error("ما عندك صلاحية لهذا الإجراء");
    return r;
  }),
  rpc: (fn, args = {}) => api.req(`/rest/v1/rpc/${fn}`, { method: "POST", body: args }),
  upload: (bucket, path, blob, upsert = false) => api.req(`/storage/v1/object/${bucket}/${path.split("/").map(encodeURIComponent).join("/")}`, {
    method: "POST", body: blob, raw: true, headers: { "Content-Type": blob.type || "application/octet-stream", "cache-control": "31536000", "x-upsert": upsert ? "true" : "false" }
  }),
  removeObj: (bucket, path) => api.req(`/storage/v1/object/${bucket}/${path.split("/").map(encodeURIComponent).join("/")}`, { method: "DELETE" }),
  async signed(bucket, path, secs = 300) {
    const j = await api.req(`/storage/v1/object/sign/${bucket}/${path.split("/").map(encodeURIComponent).join("/")}`, { method: "POST", body: { expiresIn: secs } });
    return `${C.url}/storage/v1${j.signedURL || j.signedUrl}`;
  },
  publicUrl: path => `${C.url}/storage/v1/object/public/media/${path.split("/").map(encodeURIComponent).join("/")}`
};

/* ------------------------------------------------------------------
   State
------------------------------------------------------------------ */
const S = { me: null, settings: null, cats: [], items: [], media: [], loaded: false };
const role = () => S.me && S.me.active ? S.me.role : null;
const isAdmin = () => role() === "admin";
const can = p => isAdmin() || (!!role() && (S.me.perms || []).includes(p));
const isEditor = () => can("site");
const ROLE_AR = { admin: "المالك", manager: "مدير المشروع", accountant: "المحاسب", staff: "موظف" };
const PERMS = [
  ["view_all", "اطلاع على كل شي", "يشوف المنيو والفواتير والتقارير والسجل — بدون تعديل"],
  ["gifts", "تأكيد الهدايا", "يفتح صفحة التحقق، يمسح كود العميل أو ستيكر الهدية ويأكد الاستخدام"],
  ["orders", L("استقبال طلبات الجيران", "Receive neighbour orders"), L("يفتح شاشة الباريستا، يستلم طلبات المحلات المجاورة ويغيّر حالتها", "Opens the barista screen, receives orders from neighbour shops and moves them along")],
  ["inv_upload", "رفع الفواتير والتقرير اليومي", "يرفع فاتورة أو تقرير، ويشوف اللي رفعه هو"],
  ["inv_review", "مراجعة الفواتير واعتمادها", "يشوف كل الفواتير ويقبلها أو يرفضها"],
  ["reports", "كل التقارير اليومية", "يشوف تقارير كل الفريق"],
  ["stock", "إخفاء صنف خلص", "يوقف صنف أو يخفيه لمدة ويرجع تلقائياً"],
  ["site", "تعديل المنيو والصور والمحتوى", "أسعار، أصناف، صور، نصوص الموقع، وضع الصيانة"],
  ["backups", "النسخ الاحتياطية", "يحفظ نسخة، يسترجع، ويتراجع عن تعديل"],
  ["hr", "الموظفين والرواتب", "ملفات الموظفين، إيصالات الرواتب، شهادات الراتب"]
];
const PERM_AR = Object.fromEntries(PERMS.map(p => [p[0], p[1]]));
const ROLE_PRESET = {
  manager: ["view_all", "reports", "hr"],
  accountant: ["inv_review", "reports", "inv_upload"],
  staff: ["inv_upload", "stock", "gifts", "orders"],
  admin: []
};

async function loadMe() {
  const rows = await api.select("staff", `select=id,full_name,role,active,email,perms&id=eq.${api.sess.uid}`);
  S.me = rows[0] || null;
}
async function loadSettings() {
  const r = await api.select("settings", "select=data,updated_at&id=eq.1");
  S.settings = (r[0] && r[0].data) || {};
}
async function loadContent() {
  const [cats, items, media] = await Promise.all([
    api.select("categories", "select=*&order=sort.asc,name_en.asc"),
    api.select("items", "select=*&order=sort.asc,name_en.asc"),
    api.select("media", "select=*&order=created_at.desc")
  ]);
  S.cats = cats; S.items = items; S.media = media;
}
const mediaById = id => S.media.find(m => m.id === id);
const mediaUrl = id => {
  if (!id) return "";
  if (/^https?:|^images\//.test(id)) return id;
  const m = mediaById(id); if (!m || m.kind === "docs") return "";
  return m.url;
};
// lists show the small copy of a photo (fast, light on phones); the full photo loads only if the small one is missing
const thumb = (id, alt = "") => {
  const u = mediaUrl(id); if (!u) return "";
  const m = /^https?:|^images\//.test(id) ? null : mediaById(id), t = m && m.thumb;
  return t ? html`<img src="${t}" data-full="${u}" alt="${alt}" loading="lazy" decoding="async">` : html`<img src="${u}" alt="${alt}" loading="lazy" decoding="async">`;
};
document.addEventListener("error", e => {
  const im = e.target; if (!im || im.tagName !== "IMG" || !im.dataset.full) return;
  const full = im.dataset.full; delete im.dataset.full; im.src = full;
}, true);

async function saveSettingsPart(paths, draft) {
  // re-read the latest copy first so two people editing different sections never overwrite each other
  await loadSettings();
  const next = clone(S.settings);
  paths.forEach(p => setPath(next, p, clone(getPath(draft, p))));
  const r = await api.update("settings", "id=eq.1", { data: next });
  S.settings = r.data;
}

/* image compression before upload — keeps the site fast and storage small */
function compress(file, maxW = 1600, q = 0.82) {
  return new Promise(resolve => {
    if (!/^image\/(jpeg|png|webp|heic|heif)$/i.test(file.type)) return resolve({ blob: file });
    const url = URL.createObjectURL(file), img = new Image();
    img.onload = () => {
      let w = img.naturalWidth, h = img.naturalHeight;
      if (w > maxW) { h = Math.round(h * maxW / w); w = maxW; }
      const c = document.createElement("canvas"); c.width = w; c.height = h;
      c.getContext("2d").drawImage(img, 0, 0, w, h);
      URL.revokeObjectURL(url);
      c.toBlob(b => {
        if (b && b.type === "image/webp") return resolve({ blob: b, w, h });
        c.toBlob(j => resolve(j ? { blob: j, w, h } : { blob: file }), "image/jpeg", 0.86);
      }, "image/webp", q);
    };
    img.onerror = () => { URL.revokeObjectURL(url); resolve({ blob: file }); };
    img.src = url;
  });
}
/* a small copy (about 480px, ~25 KB) of a photo — "source" is the file being uploaded or the address of a stored photo */
const THUMB_OK = /^image\/(jpeg|png|webp)$/i;
async function makeThumb(source, side = 480, q = 0.78) {
  let blob = source;
  if (typeof source === "string") {
    const r = await xfetch(source, { mode: "cors", cache: "no-store" }, 60000);
    if (!r.ok) throw new Error(`(${r.status}) photo`);
    blob = await r.blob();
  }
  const url = URL.createObjectURL(blob);
  try {
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error("image")); i.src = url; });
    const k = Math.min(1, side / Math.min(img.naturalWidth, img.naturalHeight), (side * 2) / Math.max(img.naturalWidth, img.naturalHeight));
    const w = Math.max(1, Math.round(img.naturalWidth * k)), h = Math.max(1, Math.round(img.naturalHeight * k));
    const c = document.createElement("canvas"); c.width = w; c.height = h;
    c.getContext("2d").drawImage(img, 0, 0, w, h);
    const out = await new Promise(res => c.toBlob(b => {
      if (b && b.type === "image/webp") return res(b);
      c.toBlob(j => res(j), "image/jpeg", 0.8);          // Safari can't write webp
    }, "image/webp", q));
    c.width = c.height = 0; img.src = "";
    return out;
  } finally { URL.revokeObjectURL(url); }
}

const extOf = blob => ({ "image/webp": "webp", "image/jpeg": "jpg", "image/png": "png", "image/gif": "gif", "image/svg+xml": "svg", "video/mp4": "mp4", "video/webm": "webm", "video/quicktime": "mov", "application/pdf": "pdf", "image/heic": "heic" }[blob.type] || "bin");

async function uploadMedia(file, kind, folder) {
  if (kind === "docs") return uploadDoc(file, `library/${slug(folder) || "general"}`, folder || "", file.name);
  const isVid = /^video\//.test(file.type);
  if (!isVid && !/^image\//.test(file.type)) throw new Error("نوع الملف غير مدعوم: " + file.name);
  if (isVid && file.size > 50 * 1048576) throw new Error("الفيديو أكبر من ٥٠ ميغا: " + file.name);
  const { blob, w, h } = isVid ? { blob: file } : await compress(file, kind === "venue" ? 2000 : 1600);
  const name = uid(), path = `${kind}/${slug(folder) || "general"}/${name}.${extOf(blob)}`;
  await api.upload("media", path, blob);
  // every photo gets its small copy right away (the big one is kept as it is)
  let thumbUrl = null;
  if (!isVid && THUMB_OK.test(blob.type)) {
    try { const t = await makeThumb(blob); if (t) { const tp = `thumbs/${name}.${extOf(t)}`; await api.upload("media", tp, t, true); thumbUrl = api.publicUrl(tp); } }
    catch (e) { console.warn("thumb", e); }      // the background job below will make it later
  }
  const base = file.name.replace(/\.[^.]+$/, "");
  const row = await api.insert("media", { kind, folder: folder || "", url: api.publicUrl(path), thumb: thumbUrl, bucket: "media", path, mime: blob.type, width: w || null, height: h || null, bytes: blob.size, alt_ar: base, alt_en: base });
  S.media.unshift(row);
  return row;
}
async function uploadDoc(file, sub, folder, label) {
  if (file.size > 20 * 1048576) throw new Error("المستند أكبر من ٢٠ ميغا");
  const { blob } = /^image\//.test(file.type) ? await compress(file, 2200, 0.85) : { blob: file };
  const path = `${api.sess.uid}/${sub}/${uid()}.${extOf(blob)}`;
  await api.upload("docs", path, blob);
  const row = await api.insert("media", { kind: "docs", folder: folder || "", url: path, bucket: "docs", path, mime: blob.type, bytes: blob.size, alt_ar: label || file.name, alt_en: label || file.name });
  if (S.loaded) S.media.unshift(row);
  return row;
}
async function openDoc(path, btn) {
  const w = window.open("about:blank", "_blank");
  await busy(btn, async () => { const u = await api.signed("docs", path, 300); if (w) w.location = u; else location.href = u; });
}
function download(name, data) {
  const blob = new Blob([typeof data === "string" ? data : JSON.stringify(data, null, 1)], { type: "application/json" });
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}

/* ------------------------------------------------------------------
   Modal helpers
------------------------------------------------------------------ */
const dlg = () => $("#modal");
function modal(title, body, { wide = false, submit = "حفظ", onSubmit, extra = "", cancel = "إلغاء", layer = "#modal" } = {}) {
  const d = $(layer); d.className = wide ? "wide" : "";
  put(d, html`<form method="dialog" novalidate>
      <div class="mh"><h2>${title}</h2><button type="button" class="btn icon" data-x aria-label="إغلاق">✕</button></div>
      <div class="mb">${body}</div>
      <div class="mf">${raw(extra)}<span class="sp"></span><button type="button" class="btn" data-x>${cancel}</button>${submit ? html`<button type="submit" class="btn primary">${submit}</button>` : ""}</div>
    </form>`);
  const f = $("form", d);
  $$("[data-x]", d).forEach(b => b.onclick = () => d.close());
  f.onsubmit = async e => {
    e.preventDefault();
    if (!onSubmit) return d.close();
    const btn = $('button[type=submit]', f);
    const ok = await busy(btn, () => onSubmit(f));
    if (ok !== false && ok !== undefined) d.close();
  };
  if (!d.open) d.showModal();
  return d;
}
function confirmBox(title, msg, { danger = true, typed = null, yes = "تأكيد" } = {}) {
  return new Promise(res => {
    const d = modal(title, html`<p>${msg}</p>${typed ? html`<div class="f"><label>اكتب «${typed}» للتأكيد</label><input type="text" name="typed" autocomplete="off"></div>` : ""}`,
      { submit: yes, layer: "#modal2", onSubmit: async f => { if (typed && f.typed.value.trim() !== typed) { toast("الكلمة غير مطابقة", "bad"); return false; } res(true); return true; } });
    if (danger) $('button[type=submit]', d).classList.replace("primary", "danger");
    d.addEventListener("close", () => res(false), { once: true });
  });
}

/* media picker: returns a media id (or null) */
function pickMedia({ kinds = ["menu", "venue", "brand"], title = "اختر صورة" } = {}) {
  return new Promise(res => {
    let kind = kinds[0], q = "", chosen = null;
    const d = modal(title, html`<div class="row"><div class="chips" id="pk-k"></div><span class="sp"></span>
        <label class="btn sm">${ico("upl")} رفع جديد<input type="file" id="pk-up" accept="image/*" multiple hidden></label></div>
        <input type="search" id="pk-q" placeholder="ابحث بالاسم…"><div class="mgrid" id="pk-g"></div>`,
      { wide: true, layer: "#modal2", submit: "استخدم الصورة", onSubmit: async () => { if (!chosen) { toast("اختر صورة أول", "bad"); return false; } res(chosen); return true; } });
    d.addEventListener("close", () => res(chosen), { once: true });
    const paint = () => {
      put($("#pk-k", d), kinds.map(k => html`<button type="button" class="chip ${k === kind ? "on" : ""}" data-k="${k}">${KIND_AR[k]}</button>`));
      const list = S.media.filter(m => m.kind === kind && (!q || (m.alt_ar + " " + m.alt_en + " " + m.id + " " + m.folder).toLowerCase().includes(q)));
      put($("#pk-g", d), list.length ? list.map(m => html`<div class="mcard pick ${chosen === m.id ? "sel" : ""}" data-id="${m.id}"><div class="mthumb">${thumb(m.id)}</div><div class="mmeta"><b>${m.alt_ar || m.id}</b><span>${m.folder || "—"}</span></div></div>`) : html`<p class="empty">ما فيه صور هنا بعد — ارفع من الزر فوق</p>`);
    };
    d.onclick = e => {
      const k = e.target.closest("[data-k]"); if (k) { kind = k.dataset.k; paint(); }
      const c = e.target.closest(".mcard.pick"); if (c) { chosen = c.dataset.id; paint(); }
    };
    d.ondblclick = e => { const c = e.target.closest(".mcard.pick"); if (c) { chosen = c.dataset.id; res(chosen); d.close(); } };
    $("#pk-q", d).oninput = e => { q = e.target.value.toLowerCase(); paint(); };
    $("#pk-up", d).onchange = async e => {
      const files = Array.from(e.target.files || []); if (!files.length) return;
      toast("يرفع " + files.length + " ملف…");
      for (const f of files) { try { const r = await uploadMedia(f, kind, ""); chosen = r.id; } catch (err) { toast(errText(err), "bad"); } }
      paint(); toast("انرفعت", "ok");
    };
    paint();
  });
}
const KIND_AR = { menu: "صور المنيو", venue: "صور المكان", brand: "الهوية", video: "فيديو", docs: "مستندات وفواتير" };

/* ------------------------------------------------------------------
   Layout, routing, login
------------------------------------------------------------------ */
const PAGES = [
  { id: "home", t: "الرئيسية", i: "home", ok: () => true },
  { id: "menu", t: "المنيو", i: "menu", ok: () => can("site") || can("stock") || can("view_all") },
  { id: "media", t: "المكتبة", i: "media", ok: () => can("site") },
  { id: "content", t: "محتوى الموقع", i: "content", ok: () => can("site") },
  { id: "invoices", t: "الفواتير", i: "inv", ok: () => can("inv_upload") || can("inv_review") || can("view_all") },
  { id: "reports", t: "التقرير اليومي", i: "rep", ok: () => can("inv_upload") || can("reports") || can("view_all") },
  { id: "sales", t: L("المبيعات", "Sales"), i: "cash", ok: () => isAdmin() },
  { id: "scan", t: L("التحقق", "Verify"), i: "scan", ok: () => !!role() },
  { id: "gifts", t: L("الهدايا", "Gifts"), i: "gift", ok: () => can("site") || can("view_all") },
  { id: "shops", t: L("طلبات الجيران", "Neighbour orders"), i: "shop", ok: () => can("site") || can("orders") || can("view_all") },
  { id: "backups", t: "النسخ والسجل", i: "backup", ok: () => can("site") || can("backups") || can("view_all") },
  { id: "hr", t: "الموظفين", i: "id", ok: () => can("hr") },
  { id: "team", t: "الفريق", i: "team", ok: () => isAdmin() }
];
const allowed = () => PAGES.filter(p => p.ok());
const seesMenu = () => can("site") || can("stock") || can("view_all");
const current = () => { const id = (location.hash.replace(/^#\/?/, "") || "home").split("?")[0]; return allowed().find(p => p.id === id) || allowed()[0]; };

function shell() {
  const pages = allowed();
  put($("#root"), html`<div class="app">
    <aside class="side"><span class="logo" aria-label="pressio"></span>
      <nav>${pages.map(p => html`<a href="#/${p.id}" data-p="${p.id}">${ico(p.i)}<span>${p.t}</span></a>`)}</nav>
      <div class="side__me"><b>${S.me.full_name}</b>${ROLE_AR[S.me.role]} · <span class="ltr">${S.me.email || api.sess.email || ""}</span><br>
        <a href="index.html" target="_blank" style="color:#D9CABC;padding:0;display:inline">فتح الموقع ↗</a><br><button type="button" data-out>خروج</button> ${raw(langBtn())}</div>
    </aside>
    <div class="mbar"><span class="logo"></span><span class="sp"></span><a href="index.html" target="_blank" style="color:#F8F3EC;font-size:12.5px">الموقع ↗</a>${raw(langBtn())}<button type="button" data-out>خروج</button></div>
    <main class="main" id="page"></main>
    <nav class="tabs-m">${pages.map(p => html`<a href="#/${p.id}" data-p="${p.id}">${ico(p.i)}<span>${p.t}</span></a>`)}</nav>
  </div>`);
  $$("[data-out]").forEach(b => b.onclick = async () => { window.onhashchange = null; await api.signOut(); history.replaceState(null, "", location.pathname); location.reload(); });
}

let navToken = 0;
async function route() {
  const p = current(); if (!p) return;
  $$("[data-p]").forEach(a => a.classList.toggle("on", a.dataset.p === p.id));
  const el = $("#page"), my = ++navToken;
  put(el, html`<div class="empty">لحظة…</div>`);
  try {
    if (["menu", "media", "content", "backups", "home"].includes(p.id) && seesMenu() && !S.loaded) { await Promise.all([loadContent(), loadSettings()]); S.loaded = true; }
    if (!S.settings) await loadSettings();
    if (my !== navToken) return;
    await VIEWS[p.id](el);
    scrollTo(0, 0);
  } catch (e) {
    console.error(e); if (my !== navToken || !$("#page")) return;
    put(el, html`<div class="banner bad">${errText(e)}</div><div class="row" style="margin-top:12px"><button class="btn" id="again">حاول مرة ثانية</button></div>`);
    $("#again").onclick = route;
  }
}

function loginView(msg = "") {
  put($("#root"), html`<div class="login">${raw(langBtn("float"))}<form class="login__box" id="lf" novalidate>
      <span class="logo" aria-label="pressio"></span>
      <h1>لوحة pressio</h1><p class="sub">للمالك والموظفين — ادخل بإيميلك</p>
      <div class="f"><label for="em">الإيميل</label><input id="em" name="email" type="email" autocomplete="username" inputmode="email" dir="ltr" required></div>
      <div class="f" style="margin-top:12px"><label for="pw">كلمة السر</label><div class="pwbox"><input id="pw" name="password" type="password" autocomplete="current-password" dir="ltr" required>
        <button type="button" class="btn icon pw-eye" id="pwv" aria-label="إظهار كلمة السر" aria-pressed="false">${ico("eye")}</button></div></div>
      <label class="check" style="margin-top:12px"><input type="checkbox" id="rm" checked> تذكّرني على هذا الجهاز</label>
      <p class="hint" id="lmsg" style="min-height:22px;margin-top:10px;color:var(--bad)">${msg}</p>
      <button class="btn primary wide" type="submit">دخول</button>
      <p class="hint" style="margin-top:16px;text-align:center">كلمة السر تنفحص على السيرفر، والموقع ما يحفظها — متصفحك يقدر يحفظها لك بأمان.</p>
    </form></div>`);
  $("#lf").onsubmit = async e => {
    e.preventDefault();
    const em = $("#em").value.trim(), pw = $("#pw").value;
    if (!em || !pw) { $("#lmsg").textContent = "اكتب الإيميل وكلمة السر"; return; }
    await busy($('#lf button[type=submit]'), async () => {
      try {
        api.remember = $("#rm").checked;
        await api.signIn(em, pw);
        try { api.remember ? localStorage.setItem("pressio_last_email", em) : localStorage.removeItem("pressio_last_email"); } catch (x) {}
        // ask the browser to save the password in its own secure password manager
        if (api.remember && window.PasswordCredential && navigator.credentials) {
          try { navigator.credentials.store(new PasswordCredential({ id: em, password: pw, name: em })).catch(() => {}); } catch (x) {}
        }
        await start();
      }
      catch (err) { $("#lmsg").textContent = errText(err); }
    });
  };
  let last = ""; try { last = localStorage.getItem("pressio_last_email") || ""; } catch (x) {}
  if (last) $("#em").value = last;
  setTimeout(() => { const f = last ? $("#pw") : $("#em"); if (f) f.focus(); }, 50);
}

function pendingView() {
  put($("#root"), html`<div class="login"><div class="login__box" style="text-align:center">
    <span class="logo"></span><h1>حسابك بانتظار الموافقة</h1>
    <p class="sub" style="margin-top:8px">المالك لازم يفعّل حسابك من تبويب «الفريق» قبل ما تقدر تستخدم اللوحة.</p>
    <button class="btn wide" id="lo">خروج</button></div></div>`);
  $("#lo").onclick = async () => { await api.signOut(); location.reload(); };
}

/* Makes the small copy for every stored photo that doesn't have one yet (photos uploaded before this
   feature, or when making it failed). Runs quietly after sign-in for people who can edit the site. */
async function thumbJob() {
  if (thumbJob.on || !can("site")) return;
  thumbJob.on = true;
  let bar = null;
  try {
    const rows = await api.select("media", "select=id,url,mime&bucket=eq.media&thumb=is.null&mime=in.(image/webp,image/jpeg,image/png)&order=created_at.desc");
    if (!rows.length) return;
    bar = document.createElement("div"); bar.className = "jobbar"; bar.setAttribute("data-notr", "");
    bar.innerHTML = '<span></span><i><b></b></i>'; document.body.appendChild(bar);
    let done = 0, fail = 0, net = 0;
    for (const r of rows) {
      if (!api.sess) break;
      bar.firstChild.textContent = L(`نجهّز الصور المصغّرة… ${done + fail + 1} / ${rows.length}`, `Preparing small photos… ${done + fail + 1} / ${rows.length}`);
      bar.querySelector("b").style.width = Math.round((done + fail) / rows.length * 100) + "%";
      try {
        const t = await makeThumb(r.url); if (!t) throw new Error("image");
        const tp = `thumbs/${r.id}.${extOf(t)}`;
        await api.upload("media", tp, t, true);
        const row = await api.update("media", `id=eq.${encodeURIComponent(r.id)}`, { thumb: api.publicUrl(tp) });
        const m = (S.media || []).find(x => x.id === r.id); if (m) m.thumb = row.thumb;
        done++; net = 0;
      } catch (e) { fail++; console.warn("thumb", r.id, e); if (isNetErr(e) && ++net >= 3) break; }
    }
    bar.querySelector("b").style.width = "100%";
    bar.firstChild.textContent = done + fail < rows.length ? L(`وقفنا مؤقتاً — جهزت ${done} من ${rows.length}، والباقي يكمل المرة الجاية`, `Paused — ${done} of ${rows.length} ready, the rest continues next time`)
      : fail ? L(`جهزت ${done} صورة مصغّرة — ${fail} ما ضبطت وبنعيدها المرة الجاية`, `${done} small photos ready — ${fail} failed and will be retried next time`) : L(`جهزت ${done} صورة مصغّرة ✓`, `${done} small photos ready ✓`);
    const done_bar = bar; setTimeout(() => done_bar.remove(), 6000);
  } catch (e) { console.warn("thumbJob", e); if (bar) bar.remove(); }
  finally { thumbJob.on = false; }
}

function retryView(msg) {
  put($("#root"), html`<div class="login"><div class="login__box" style="text-align:center">
    <span class="logo"></span><h1>ما قدرنا نوصل للسيرفر</h1>
    <p class="sub" style="margin-top:8px">${msg}</p>
    <button class="btn primary wide" id="rt" style="margin-top:14px">حاول مرة ثانية</button>
    <p class="hint" style="margin-top:12px">أنت للحين مسجّل دخول — ما تحتاج تكتب كلمة السر.</p></div></div>`);
  $("#rt").onclick = () => busy($("#rt"), start);
}

async function start() {
  api.load();
  if (!api.sess) return loginView();
  try { await loadMe(); }
  catch (e) {
    if (!api.sess) return;                       // the session really ended: the sign-in screen is already up
    if (isNetErr(e)) return retryView(errText(e));
    api.sess = null; api.save(); return loginView(errText(e));
  }
  if (!S.me || !S.me.active) return pendingView();
  shell();
  window.onhashchange = route;
  route();
  setTimeout(thumbJob, 2500);
}

/* ------------------------------------------------------------------
   Views
------------------------------------------------------------------ */
const VIEWS = {};
const head = (t, sub, actions = "") => html`<div class="pagehead"><div><h1>${t}</h1>${sub ? html`<p>${sub}</p>` : ""}</div><div class="row">${actions}</div></div>`;

/* ---------- dashboard ---------- */
VIEWS.home = async el => {
  const name = (S.me.full_name || "").split(" ")[0];
  if (!can("site") && !can("view_all")) {
    const pend = can("inv_review") ? await api.select("invoices", "select=id&status=eq.pending") : null;
    const card = (href, i, t, sub) => html`<a class="card" href="${href}" style="text-decoration:none;color:inherit"><h2>${ico(i)} ${t}</h2><p class="hint">${sub}</p></a>`;
    const cards = [
      can("inv_review") ? card("#/invoices", "inv", `مراجعة الفواتير (${pend ? pend.length : 0})`, "الفواتير اللي بانتظار القبول أو الرفض.") : "",
      can("inv_upload") ? card("#/invoices", "upl", "ارفع فاتورة", "صوّر الفاتورة أو ارفع PDF — توصل للمراجعة فوراً.") : "",
      can("inv_upload") ? card("#/reports", "rep", "التقرير اليومي", "سجّل مبيعات اليوم وعدّة الدرج قبل ما تسكّر.") : "",
      can("reports") && !can("inv_upload") ? card("#/reports", "rep", "التقارير اليومية", "تقارير كل الفريق.") : "",
      can("stock") ? card("#/menu", "clock", "صنف خلص؟", "أوقفه أو أخفه لمدة — يرجع للمنيو تلقائياً.") : "",
      card("#/scan", "scan", L("التحقق من هدية", "Verify a gift"), L("العميل معه هدية؟ امسح الكود أو الستيكر وأكّد الاستخدام.", "Customer has a gift? Scan the code or sticker and confirm."))
    ].filter(Boolean);
    put(el, html`${head("أهلاً " + name, ROLE_AR[S.me.role] + " · اختر وش تبي تسوي")}
      <div class="grid g2">${cards.length ? cards : html`<p class="empty">ما عندك صلاحيات بعد — كلّم المالك.</p>`}</div>`);
    return;
  }
  const st = S.settings, m = st.maint || {};
  const off = S.items.filter(i => !i.available || (i.snooze_until && new Date(i.snooze_until) > new Date())).length;
  const [snaps, pend] = await Promise.all([
    api.select("snapshots", "select=created_at,kind&order=created_at.desc&limit=1"),
    can("inv_review") || can("view_all") ? api.select("invoices", "select=id&status=eq.pending") : Promise.resolve(null)
  ]);
  const checks = [];
  (st.home?.delivery || []).forEach(d => { if (!d.url) checks.push(`رابط ${d.ar || d.en} فاضي — الزوار يشوفون «قريباً»`); });
  if (!st.home?.info?.map) checks.push("رابط الخريطة غير محدد — الموقع يستخدم بحث جوجل ماب تلقائياً");
  put(el, html`${head("أهلاً " + name, ROLE_AR[S.me.role] + " · كل تعديل ينحفظ في قاعدة البيانات مباشرة")}
    <div class="card"><div class="row between">
      <div><h2>حالة الموقع</h2>
        <p class="hint">${m.on ? "الموقع مقفول للزوار — يشوفون شاشة الصيانة" : "الموقع شغّال ومفتوح للزوار"}</p></div>
      <div class="row">
        <span class="pill ${m.on ? "warn" : "ok"}">${m.on ? "صيانة" : "شغّال"}</span>
        <a class="btn sm" href="index.html?preview=1" target="_blank">${ico("eye")} معاينة</a>
        ${can("site") ? html`<button class="btn sm ${m.on ? "ok" : "danger"}" id="mt">${m.on ? "افتح الموقع للزوار" : "شغّل وضع الصيانة"}</button>` : ""}
      </div></div></div>
    <div class="grid g4" style="margin-top:16px">
      <div class="stat"><b>${S.items.length}</b><span>صنف في المنيو</span></div>
      <div class="stat"><b>${off}</b><span>غير متوفر أو مخفي مؤقتاً</span></div>
      <div class="stat"><b>${S.media.filter(x => x.kind !== "docs").length}</b><span>صورة وفيديو</span></div>
      ${can("inv_review") || can("view_all") ? html`<a class="stat" href="#/invoices" style="text-decoration:none;color:inherit"><b>${pend ? pend.length : 0}</b><span>فاتورة بانتظار المراجعة</span></a>`
                  : html`<div class="stat"><b>${S.cats.length}</b><span>قسم</span></div>`}
    </div>
    <div class="card vis" style="margin-top:16px" data-notr><div class="row between"><div><h2>${L("زوار الموقع", "Site visitors")}</h2>
      <p class="hint">${L("أرقام بدون أسماء ولا أرقام جوالات · جهازك وأجهزة الموظفين ما تنحسب", "Anonymous numbers, no names or phone numbers · your own and staff devices are not counted")}</p></div>
      <div class="chips" id="visdays">${[7, 30, 90].map(x => html`<button type="button" class="chip" data-d="${x}">${L(`${x} يوم`, `${x} days`)}</button>`)}</div></div>
      <div id="visbody"><p class="hint" style="margin:0">${L("نحمّل الأرقام…", "Loading the numbers…")}</p></div></div>
    <div class="card" style="margin-top:16px"><div class="row between"><div><h2>النسخ الاحتياطية</h2>
      <p class="hint">آخر نسخة: ${snaps[0] ? fmtDate(snaps[0].created_at) : "ما فيه بعد"} · تنحفظ نسخة تلقائية كل يوم على السيرفر، وكل تعديل مسجّل في السجل.</p></div>
      <a class="btn sm" href="#/backups">${ico("backup")} فتح</a></div></div>
    ${checks.length && can("site") ? html`<div class="card"><h2>قبل ما تفتح الموقع</h2><ul class="hint" style="margin:6px 0 0;padding-inline-start:18px">${checks.map(c => html`<li>${c}</li>`)}</ul>
      <a class="btn sm" href="#/content" style="margin-top:10px">${ico("edit")} عدّل المحتوى</a></div>` : ""}`);
  document.querySelectorAll("#visdays .chip").forEach(c => c.onclick = () => { visDays = +c.dataset.d; visCard(); });
  visCard();
  if ($("#mt")) $("#mt").onclick = async e => {
    const turnOn = !m.on;
    if (!(await confirmBox(turnOn ? "تشغيل وضع الصيانة" : "فتح الموقع للزوار",
      turnOn ? "الزوار بيشوفون شاشة الصيانة بدل الموقع. تبي تكمل؟" : "الموقع بيصير مفتوح لكل الزوار خلال ثواني. متأكد إن كل شي جاهز؟", { danger: turnOn }))) return;
    await busy(e.target, async () => {
      const draft = clone(S.settings); draft.maint = { ...(draft.maint || {}), on: turnOn };
      await saveSettingsPart(["maint.on"], draft);
      toast(turnOn ? "وضع الصيانة اشتغل" : "الموقع مفتوح للزوار", "ok");
      VIEWS.home(el);
    });
  };
};

/* ---------- visitors: anonymous counts sent by the public site (no names, no phone numbers) ---------- */
let visDays = 30;
const VIS_SRC = { direct: ["مباشر — كتب الرابط أو حافظه", "Direct — typed or saved the link"], qr: ["الكود المطبوع (QR)", "Printed QR code"],
  instagram: ["إنستقرام", "Instagram"], google: ["بحث قوقل", "Google search"], tiktok: ["تيك توك", "TikTok"], facebook: ["فيسبوك", "Facebook"],
  snapchat: ["سناب شات", "Snapchat"], gift: ["ستيكر هدية", "Gift sticker"], other: ["مواقع ثانية", "Other websites"] };
const VIS_CTA = { loyalty: ["بطاقة الولاء", "Loyalty card"], phone: ["اتصال بالمحل", "Call the shop"], instagram: ["إنستقرام", "Instagram"],
  whatsapp: ["واتساب", "WhatsApp"], map: ["الموقع على الخريطة", "Map / directions"] };
async function visCard() {
  const box = $("#visbody"); if (!box) return;
  const seq = visCard.seq = (visCard.seq || 0) + 1;
  document.querySelectorAll("#visdays .chip").forEach(c => c.classList.toggle("on", +c.dataset.d === visDays));
  box.style.opacity = ".5";
  let d;
  try { d = await api.rpc("site_stats", { p_days: visDays }); }
  catch (e) {
    if (seq !== visCard.seq || !box.isConnected) return;
    box.style.opacity = "";
    put(box, html`<p class="hint">${L("ما قدرنا نجيب أرقام الزوار الحين.", "Couldn't load the visitor numbers right now.")} <button class="btn sm" id="visagain">${L("حاول مرة ثانية", "Try again")}</button></p>`);
    $("#visagain").onclick = visCard; return;
  }
  if (seq !== visCard.seq || !box.isConnected) return;
  box.style.opacity = "";
  const n = d.days, tot = d.total || {}, prev = d.prev || {}, loc = UI_LANG === "en" ? "en-GB" : "ar-AE";
  const num = x => Number(x || 0).toLocaleString("en-US");
  const day = (x, o) => new Date(x + "T12:00:00").toLocaleDateString(loc, o || { weekday: "short", day: "numeric", month: "short" });
  if (!d.first) {
    put(box, html`<p class="empty" style="margin:8px 0 0">${L("العدّ بدأ الحين — الأرقام تظهر هنا أول ما يدخل الزوار الموقع. جهازك وأجهزة الموظفين ما تنحسب.",
      "Counting has just started — numbers appear here as soon as visitors open the site. Your own devices and staff devices are not counted.")}</p>`);
    return;
  }
  const qr = ((d.src || []).find(x => x.src === "qr") || {}).people || 0;
  const full = new Date(d.first + "T12:00:00") <= new Date(new Date(d.from + "T12:00:00") - n * 864e5);      // was the period before fully counted?
  const ch = full && prev.visitors ? Math.round((tot.visitors - prev.visitors) / prev.visitors * 100) : null;
  const delta = ch === null ? "" : html`<small class="vdelta ${ch > 0 ? "up" : ch < 0 ? "down" : ""}">${ch > 0 ? "▲" : ch < 0 ? "▼" : "●"} ${Math.abs(ch)}% ${L("عن الفترة اللي قبلها", "vs the period before")}</small>`;
  const max = Math.max(1, ...d.by_day.map(x => x.v)), top = d.by_day.reduce((a, x) => x.v > a.v ? x : a, d.by_day[0]);
  const base = tot.visitors ? `${L("أعلى يوم", "Busiest day")}: ${day(top.d)} · ${num(top.v)} ${L("زائر", "visitors")}` : L("ما فيه زيارات في هالفترة", "No visits in this period");
  const bars = (rows, mx, cls) => html`<div class="vchart ${cls || ""} ${rows.length > 45 ? "dense" : ""}">${rows.map((x, i) => raw(`<i data-i="${i}" style="--h:${x.v ? Math.max(3, Math.round(x.v / mx * 100)) : 0}%"></i>`))}</div>`;
  const list = (rows, name, empty) => {
    const mx = Math.max(1, ...rows.map(r => r.people));
    return rows.length ? rows.map(r => html`<div class="vrow" title="${num(r.taps ?? r.people)} ${L("ضغطة", "taps")}"><span class="vn"><bdi>${name(r)}</bdi></span><span class="vb"><i style="width:${Math.max(2, Math.round(r.people / mx * 100))}%"></i></span><b>${num(r.people)}</b></div>`)
      : html`<p class="hint" style="margin:0">${empty}</p>`;
  };
  const nm = r => UI_LANG === "en" ? (r.name_en || r.name_ar) : (r.name_ar || r.name_en);
  const deliv = (S.settings.home && S.settings.home.delivery) || [];
  const ctaName = r => { const v = VIS_CTA[r.ref]; if (v) return L(v[0], v[1]); const x = deliv.find(q => String(q.en || "").toLowerCase() === r.ref); return x ? L(x.ar || x.en, x.en || x.ar) : r.ref; };
  const srcName = r => { const v = VIS_SRC[r.src]; return v ? L(v[0], v[1]) : r.src; };
  const hours = Array.from({ length: 24 }, (_, h) => ({ h, v: ((d.hours || []).find(x => x.h === h) || {}).v || 0 }));
  const hmax = Math.max(1, ...hours.map(x => x.v)), htop = hours.reduce((a, x) => x.v > a.v ? x : a, hours[0]);
  const hr = h => `${(h % 12) || 12} ${h < 12 ? L("ص", "AM") : L("م", "PM")}`;
  const hbase = htop.v ? `${L("أكثر وقت", "Busiest time")}: ${hr(htop.h)}` : "";
  const split = (o, names) => { const t = Object.values(o || {}).reduce((a, b) => a + b, 0); return t ? Object.entries(o).sort((a, b) => b[1] - a[1]).map(([k, v], i) => html`${i ? " · " : ""}<bdi>${names[k] || k} ${Math.round(v / t * 100)}%</bdi>`) : "—"; };
  put(box, html`
    <div class="grid g4 vtiles">
      <div class="stat"><b>${num((d.today || {}).visitors)}</b><span>${L("زائر اليوم", "Visitors today")}</span></div>
      <div class="stat"><b>${num(tot.visitors)}</b><span>${L(`زائر في آخر ${n} يوم`, `Visitors in the last ${n} days`)}</span>${delta}</div>
      <div class="stat"><b>${num(tot.views)}</b><span>${L("مرة انفتح الموقع", "Times the site was opened")}</span></div>
      <div class="stat"><b>${num(qr)}</b><span>${L("جوا من الكود المطبوع (QR)", "Came from the printed QR code")}</span></div>
    </div>
    <h3 class="vh">${L("الزوار كل يوم", "Visitors per day")}</h3>
    <p class="vread" id="vread1">${base}</p>
    ${bars(d.by_day, max)}
    <div class="vaxis"><span>${day(d.by_day[0].d, { day: "numeric", month: "short" })}</span>${d.by_day.length > 10 ? html`<span>${day(d.by_day[Math.floor(d.by_day.length / 2)].d, { day: "numeric", month: "short" })}</span>` : ""}<span>${day(d.by_day[d.by_day.length - 1].d, { day: "numeric", month: "short" })}</span></div>
    <div class="grid g2 vcols">
      <div><h3 class="vh">${L("أكثر الأصناف اللي ضغطوا عليها", "Most tapped items")}</h3><p class="hint vsub">${L("عدد الأشخاص اللي فتحوا الصنف أو صورته", "People who opened the item or its photo")}</p>
        ${list(d.items || [], r => html`${nm(r)}${r.available ? "" : html` <span class="pill warn">${L("خلص", "Sold out")}</span>`}`, L("ما أحد ضغط على صنف في هالفترة.", "Nobody tapped an item in this period."))}</div>
      <div><h3 class="vh">${L("أكثر الأقسام", "Most opened sections")}</h3><p class="hint vsub">${L("عدد الأشخاص اللي اختاروا القسم من الشريط", "People who picked the section from the bar")}</p>
        ${list(d.cats || [], nm, L("ما فيه بيانات بعد.", "No data yet."))}</div>
      <div><h3 class="vh">${L("من وين يجون", "Where visitors come from")}</h3><p class="hint vsub">${L("عدد الزوار من كل مصدر", "Visitors from each source")}</p>
        ${list(d.src || [], srcName, L("ما فيه بيانات بعد.", "No data yet."))}</div>
      <div><h3 class="vh">${L("ضغطات الأزرار", "Button taps")}</h3><p class="hint vsub">${L("التوصيل، الولاء، الاتصال، الخريطة…", "Delivery, loyalty, call, map…")}</p>
        ${list(d.cta || [], ctaName, L("ما أحد ضغط على زر في هالفترة.", "Nobody tapped a button in this period."))}</div>
    </div>
    <h3 class="vh">${L("أوقات الزيارة (بتوقيت الإمارات)", "Visit times (UAE time)")}</h3>
    <p class="vread" id="vread2">${hbase || " "}</p>
    ${bars(hours, hmax, "sm")}
    <div class="vaxis"><span>${hr(0)}</span><span>${hr(6)}</span><span>${hr(12)}</span><span>${hr(18)}</span><span>${hr(23)}</span></div>
    <p class="hint vfoot">${L("الأجهزة", "Devices")}: ${split(d.dev, { m: L("جوال", "Phone"), d: L("كمبيوتر", "Computer") })}  ·  ${L("اللغة", "Language")}: ${split(d.lang, { ar: "عربي", en: "English" })}
      ${(d.search || []).length ? html`<br>${L("كلمات بحثوا عنها", "Words they searched for")}: ${d.search.map((x, i) => html`${i ? L("، ", ", ") : ""}<bdi>${x.q}</bdi> (${num(x.people)})`)}` : ""}</p>`);
  const hook = (chart, read, text, idle) => {
    if (!chart) return;
    const show = e => { const b = e.target.closest("i[data-i]"); chart.querySelectorAll("i.on").forEach(x => x.classList.remove("on")); if (!b) { read.textContent = idle; return; } b.classList.add("on"); read.textContent = text(+b.dataset.i); };
    chart.addEventListener("pointerover", show); chart.addEventListener("click", show);
    chart.addEventListener("pointerleave", e => { if (e.pointerType !== "mouse") return; chart.querySelectorAll("i.on").forEach(x => x.classList.remove("on")); read.textContent = idle; });   // on a phone the tapped day stays selected
  };
  const charts = box.querySelectorAll(".vchart");
  hook(charts[0], $("#vread1"), i => { const x = d.by_day[i]; return `${day(x.d)} · ${num(x.v)} ${L("زائر", "visitors")} · ${num(x.p)} ${L("مرة انفتح الموقع", "opens")}`; }, base);
  hook(charts[1], $("#vread2"), i => `${hr(hours[i].h)} · ${num(hours[i].v)} ${L("زيارة", "visits")}`, hbase || " ");
}

/* ---------- gifts & discounts: one random code per NFC sticker / QR ----------
   The customer taps a sticker → pressio.ae/g/?c=CODE shows the gift (with a QR the barista scans).
   Staff confirm it on the verify screen (#/scan, short link pressio.ae/scan). A code can be used 1–100 times (set per group). */
const giftLink = code => new URL("g/?c=" + code, location.href).href;
const scanLink = () => new URL("scan", location.href).href.replace(/^https?:\/\//, "");
const giftPretty = c => c && c.length === 8 ? c.slice(0, 4) + "-" + c.slice(4) : (c || "");
const giftClean = v => String(v || "").replace(/[^A-Za-z0-9]/g, "").toUpperCase();
const giftKind = g => g.kind === "discount" ? `${L("خصم", "Discount")} ${g.percent || ""}%` : L("هدية", "Gift");
const giftName = g => UI_LANG === "en" ? (g.title_en || g.title_ar) : (g.title_ar || g.title_en);
const giftNote = g => UI_LANG === "en" ? (g.note_en || g.note_ar) : (g.note_ar || g.note_en);
const giftDay = d => d ? new Date(String(d).length <= 10 ? d + "T12:00:00" : d).toLocaleDateString(UI_LANG === "en" ? "en-GB" : "ar-AE", { day: "numeric", month: "short", year: "numeric", timeZone: C.tz }) : "";
const giftWhen = d => d ? new Date(d).toLocaleString(UI_LANG === "en" ? "en-GB" : "ar-AE", { timeZone: C.tz, day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }) : "";
// days left counting today (UAE time): ends today → 1, ends tomorrow → 2 …
const giftDaysLeft = exp => exp ? Math.round((Date.parse(String(exp).slice(0, 10) + "T00:00:00Z") - Date.parse(new Date().toLocaleDateString("en-CA", { timeZone: C.tz }) + "T00:00:00Z")) / 864e5) + 1 : 0;
const giftRemain = n => UI_LANG === "en" ? (n <= 1 ? "last day today" : `${n} days left`) : (n <= 1 ? "آخر يوم اليوم" : n === 2 ? "باقي يومين" : n <= 10 ? `باقي ${n} أيام` : `باقي ${n} يوم`);
const vIco = {
  cal: raw('<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/></svg>'),
  uses: raw('<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12a8 8 0 0 1 14-5.3M20 12a8 8 0 0 1-14 5.3M18 3v4h-4M6 21v-4h4"/></svg>'),
  next: raw('<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg>')
};
const giftLeft = (left, max) => L(`باقي ${left} من ${max}`, `${left} of ${max} left`);
const copyText = async (t, msg) => { try { await navigator.clipboard.writeText(t); toast(msg, "ok"); } catch (e) { toast(L("ما قدرنا ننسخ — انسخها يدوياً", "Couldn't copy — copy it by hand"), "bad"); } };
// reads a gift code out of whatever was scanned: a gift link, a panel link, or the bare 8-character code
const giftFromText = s => {
  s = String(s || "").trim();
  const m = /[?&#]c=([A-Za-z0-9-]{8,12})/.exec(s); if (m) return giftClean(m[1]).slice(0, 8);
  const k = giftClean(s); return /^[A-Z2-9]{8}$/.test(k) ? k : "";
};
const loadScript = src => new Promise((res, rej) => { const s = document.createElement("script"); s.src = src; s.onload = res; s.onerror = () => rej(new Error("script")); document.head.appendChild(s); });

/* ---- verify screen for the counter (Arabic / English) ---- */
const CAM = { stream: null, timer: 0, det: null, mode: "", nfc: null };
function stopCam() {
  clearTimeout(CAM.timer); CAM.timer = 0;
  if (CAM.stream) { CAM.stream.getTracks().forEach(t => t.stop()); CAM.stream = null; }
  const v = $("#v-video"); if (v) v.srcObject = null;
  const box = $("#v-cam"); if (box) box.hidden = true;
  const b = $("#v-camb"); if (b) b.hidden = false;
}
function stopNfc() { if (CAM.nfc) { try { CAM.nfc.abort(); } catch (e) {} CAM.nfc = null; } }
window.addEventListener("hashchange", () => { stopCam(); stopNfc(); });
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") stopCam(); });

VIEWS.scan = async el => {
  const mgr = can("site"), redeemer = can("gifts") || mgr;
  const pre = giftClean((/[?&]c=([A-Za-z0-9-]+)/.exec(location.hash) || [])[1]);
  if (pre) history.replaceState(null, "", location.pathname + "#/scan");
  const hasNfc = "NDEFReader" in window;
  put(el, html`<div data-notr class="vpage">
    ${head(L("التحقق من الهدايا", "Verify gifts"), L("امسح كود العميل أو ستيكر الهدية، أو اكتب الكود", "Scan the customer's code or the gift sticker, or type the code"), raw(langBtn("vlang")))}
    <div class="vbox is-idle" id="v-box" aria-live="polite"></div>
    <div class="card vtools">
      <div class="vcam" id="v-cam" hidden><video id="v-video" playsinline muted autoplay></video><i class="vcam__frame" aria-hidden="true"></i>
        <p class="vcam__msg" id="v-cammsg">${L("وجّه الكاميرا على كود العميل", "Point the camera at the customer's code")}</p>
        <button type="button" class="btn sm vcam__x" id="v-camx">${L("إغلاق الكاميرا", "Close camera")}</button></div>
      <div class="vbtns">
        <button type="button" class="btn primary vbig" id="v-camb">${ico("camera")} ${L("افتح الكاميرا وامسح", "Open camera & scan")}</button>
        ${hasNfc ? html`<button type="button" class="btn vbig" id="v-nfc">${ico("nfc")} ${L("قراءة ستيكر NFC", "Read NFC sticker")}</button>` : ""}
      </div>
      <form class="row vform" id="v-form"><input type="text" id="v-code" class="gcode" dir="ltr" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="200" placeholder="ABCD-2345" aria-label="${L("كود الهدية", "Gift code")}">
        <button class="btn" type="submit">${L("تحقق", "Check")}</button></form>
      <p class="hint vtip">${hasNfc
        ? L("ستيكر NFC: اضغط «قراءة ستيكر NFC» وقرّب الجوال من الستيكر.", "NFC sticker: press “Read NFC sticker” and hold the phone to the sticker.")
        : L("ستيكر NFC على الآيفون: قرّب الجوال من الستيكر واضغط الإشعار — تنفتح هالصفحة وتتحقق لحالها (لازم تكون مسجّل دخول في Safari).", "NFC sticker on iPhone: hold the phone to the sticker and tap the notification — this page opens and checks it by itself (you must be signed in in Safari).")}</p>
    </div></div>`);
  const box = $("#v-box");
  const icon = { ok: '<path d="m5 12.5 4.5 4.5L19 7.5"/>', x: '<path d="M7 7l10 10M17 7 7 17"/>', clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>', pause: '<path d="M9 6v12M15 6v12"/>', q: '<path d="M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.7v.5M12 17h.01"/>', scan: '<path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M7 12h10"/>' };
  const big = (name, cls) => raw(`<span class="vic ${cls || ""}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icon[name]}</svg></span>`);
  const idle = () => {
    box.className = "vbox is-idle";
    put(box, html`${big("scan")}<p class="vstate">${L("جاهز", "Ready")}</p><p class="vsub">${L("امسح كود العميل أو ستيكر الهدية، أو اكتب الكود تحت", "Scan the customer's code or the gift sticker, or type the code below")}</p>`);
  };
  const giftInfo = g => html`<div class="vgift"><b>${giftName(g)}</b> <span class="pill">${giftKind(g)}</span>${g.code ? html` <span class="num vcode">${giftPretty(g.code)}</span>` : ""}</div>${giftNote(g) ? html`<p class="vnote">${giftNote(g)}</p>` : ""}`;
  const hist = g => (g.history || []).length ? html`<ul class="vhist">${g.history.map(h => html`<li>${giftWhen(h.at)}${h.by ? " · " + h.by : ""}</li>`)}</ul>` : "";
  const nextBtn = html`<button type="button" class="btn wide vnext" id="v-next">${CAM.mode === "cam" ? ico("camera") : ""} ${L("تحقق من هدية ثانية", "Check another gift")}</button>`;
  const show = g => {
    const max = g.max_uses || 1, left = g.left == null ? max : g.left;
    let cls = "is-bad", h;
    // the facts the barista needs: uses left, once-a-day rule and next use, how long it stays valid
    const dl = giftDaysLeft(g.expires_on), lastDay = g.expires_on && dl <= 1;
    const validRow = g.expires_on ? html`<li>${vIco.cal}<span>${L("صالحة لين", "Valid until")} ${giftDay(g.expires_on)}</span><b>${giftRemain(dl)}</b></li>`
      : html`<li>${vIco.cal}<span>${L("بدون تاريخ انتهاء", "No expiry date")}</span></li>`;
    const usesRow = max > 1 ? html`<li>${vIco.uses}<span>${L(`باقي ${left} من ${max} مرات`, `${left} of ${max} uses left`)}</span>${g.once_per_day ? html`<b>${L("مرة في اليوم", "once a day")}</b>` : ""}</li>`
      : html`<li>${vIco.uses}<span>${L("تنستخدم مرة وحدة", "Single use")}</span></li>`;
    const nextRow = (left > 0 && max > 1 && g.once_per_day && (g.status === "today" || g.status === "done"))
      ? html`<li>${vIco.next}<span>${lastDay ? L("ما يقدر يستخدمها مرة ثانية — آخر يوم صلاحيتها اليوم", "No further use — today is the last valid day") : L("الاستخدام الجاي: من بكرة", "Next use: from tomorrow")}</span></li>` : "";
    const facts = rows => html`<ul class="vfacts">${rows}</ul>`;
    if (g.status === "ok") {
      cls = "is-ok";
      h = html`${big("ok")}<p class="vstate">${L("مسموح الاستخدام", "Can be redeemed")}</p>${giftInfo(g)}${facts([usesRow, validRow])}
        ${redeemer ? html`<button type="button" class="btn vgo" id="v-redeem">${L("تأكيد الاستخدام", "Confirm redemption")}</button>`
          : html`<p class="banner warn vperm">${L("ما عندك صلاحية «تأكيد الهدايا» — اطلب من المالك يفعّلها لك من صفحة الفريق.", "You don't have the “Confirm gifts” permission — ask the owner to turn it on for you on the Team page.")}</p>`}
        ${hist(g)}<button type="button" class="btn ghost wide vnext" id="v-next">${L("إلغاء", "Cancel")}</button>`;
    } else if (g.status === "done") {
      cls = "is-done";
      h = html`${big("ok", "solid")}<p class="vstate">${L("تم الاستخدام ✓", "Redeemed ✓")}</p>${giftInfo(g)}
        ${max > 1 && left > 0 ? facts([usesRow, nextRow, validRow]) : html`<p class="vsub">${max > 1 ? L("هذي كانت آخر مرة", "That was the last use") : L("الكود صار مستخدم", "The code is now used")}</p>`}${nextBtn}`;
    } else if (g.status === "today") {
      h = html`${big("clock")}<p class="vstate">${L("غير مسموح اليوم", "Not allowed today")}</p>${giftInfo(g)}
        <p class="vsub">${L("العميل استخدمها اليوم — مسموح مرة وحدة في اليوم", "The customer used it today — allowed once a day")}</p>
        ${facts([usesRow, nextRow, validRow])}
        ${hist(g)}${mgr ? html`<button type="button" class="btn sm" id="v-undo">${L("تراجع عن آخر استخدام", "Undo last use")}</button>` : ""}${nextBtn}`;
    } else if (g.status === "used") {
      h = html`${big("x")}<p class="vstate">${L("غير مسموح — مستخدمة", "Not allowed — used")}</p>${giftInfo(g)}
        <p class="vsub">${max > 1 ? L(`انستخدمت كل المرات (${max})`, `All ${max} uses are used`) : L("انستخدمت من قبل", "It was used before")}${g.redeemed_at && !(g.history || []).length ? ` · ${giftWhen(g.redeemed_at)}${g.by ? " · " + g.by : ""}` : ""}</p>
        ${hist(g)}${mgr ? html`<button type="button" class="btn sm" id="v-undo">${L("تراجع عن آخر استخدام", "Undo last use")}</button>` : ""}${nextBtn}`;
    } else if (g.status === "expired") {
      h = html`${big("clock")}<p class="vstate">${L("غير مسموح — منتهية", "Not allowed — expired")}</p>${giftInfo(g)}<p class="vsub">${L("كانت صالحة لين", "It was valid until")} ${giftDay(g.expires_on)}</p>${nextBtn}`;
    } else if (g.status === "paused") {
      h = html`${big("pause")}<p class="vstate">${L("غير مسموح — موقوفة", "Not allowed — paused")}</p>${giftInfo(g)}<p class="vsub">${L("المجموعة موقوفة من اللوحة — ما تنستخدم الحين", "This group is paused in the panel — it can't be used now")}</p>${nextBtn}`;
    } else {
      h = html`${big("q")}<p class="vstate">${L("كود غير موجود", "Code not found")}</p><p class="vsub">${L("تأكد من الحروف أو امسح مرة ثانية", "Check the letters or scan again")}</p>${nextBtn}`;
    }
    box.className = "vbox " + cls; put(box, h);
    try { navigator.vibrate && navigator.vibrate(cls === "is-bad" ? [80, 60, 80] : 60); } catch (e) {}
    box.scrollIntoView({ block: "start", behavior: "smooth" });
    if ($("#v-redeem")) $("#v-redeem").onclick = e => busy(e.target, async () => {
      const r = await api.rpc("gift_redeem", { p_code: g.code });
      show({ ...g, ...r, history: r.status === "done" ? [] : g.history });
    });
    if ($("#v-undo")) $("#v-undo").onclick = async e => {
      if (!(await confirmBox(L("تراجع عن آخر استخدام", "Undo last use"), L("بنرجّع مرة وحدة للكود ويقدر العميل يستخدمها. متأكد؟", "One use goes back to the code and the customer can use it again. Are you sure?"), { danger: false, yes: L("تراجع", "Undo"), cancel: L("إلغاء", "Cancel") }))) return;
      await busy(e.target, async () => { await api.rpc("gift_unredeem", { p_code: g.code }); await check(g.code); });
    };
    if ($("#v-next")) $("#v-next").onclick = () => { idle(); $("#v-code").value = ""; if (CAM.mode === "cam" && g.status !== "ok") openCam(); };
  };
  const check = async k => {
    k = giftFromText(k);
    if (!k) { box.className = "vbox is-bad"; put(box, html`${big("q")}<p class="vstate">${L("الكود غير صحيح", "Invalid code")}</p><p class="vsub">${L("الكود 8 حروف وأرقام، مثل ABCD-2345", "The code is 8 letters and digits, like ABCD-2345")}</p>`); return; }
    box.className = "vbox is-idle"; put(box, html`<div class="vspin" role="status"></div><p class="vsub">${L("نتحقق…", "Checking…")}</p>`);
    try { show(await api.rpc("gift_view", { p_code: k, p_count: false })); }
    catch (e) { box.className = "vbox is-bad"; put(box, html`${big("x")}<p class="vstate">${L("ما قدرنا نتحقق", "Couldn't check")}</p><p class="vsub">${errText(e)}</p><button type="button" class="btn wide" id="v-retry">${L("حاول مرة ثانية", "Try again")}</button>`); $("#v-retry").onclick = () => check(k); }
  };

  /* camera: the phone's own QR reader when it has one, otherwise a small built-in reader (assets/jsqr.js) */
  async function openCam() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { toast(L("المتصفح ما يدعم الكاميرا — اكتب الكود", "This browser can't open the camera — type the code"), "bad"); return; }
    stopCam(); CAM.mode = "cam";
    const v = $("#v-video"), msg = $("#v-cammsg");
    $("#v-cam").hidden = false; $("#v-camb").hidden = true; msg.textContent = L("نفتح الكاميرا…", "Opening the camera…");
    try {
      CAM.stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
      v.srcObject = CAM.stream; await v.play();
    } catch (e) {
      stopCam();
      toast(e && e.name === "NotAllowedError" ? L("ما سمحت للكاميرا — فعّلها من إعدادات المتصفح للموقع", "Camera permission was denied — allow it in the browser settings for this site") : L("ما قدرنا نفتح الكاميرا", "Couldn't open the camera"), "bad");
      return;
    }
    msg.textContent = L("وجّه الكاميرا على كود العميل", "Point the camera at the customer's code");
    if (!CAM.det && "BarcodeDetector" in window) { try { const f = await BarcodeDetector.getSupportedFormats(); if (f.includes("qr_code")) CAM.det = new BarcodeDetector({ formats: ["qr_code"] }); } catch (e) {} }
    if (!CAM.det && !window.jsQR) { try { await loadScript("assets/jsqr.js?v=1"); } catch (e) { msg.textContent = L("ما قدرنا نحمّل قارئ الكود — اكتب الكود", "Couldn't load the code reader — type the code"); return; } }
    const cv = document.createElement("canvas"), cx = cv.getContext("2d", { willReadFrequently: true });
    let bad = 0;
    const tick = async () => {
      if (!CAM.stream || !v.isConnected) return stopCam();
      let text = "";
      try {
        if (v.readyState >= 2 && v.videoWidth) {
          if (CAM.det) { const r = await CAM.det.detect(v); text = r[0] && r[0].rawValue; }
          else {
            const s = Math.min(1, 720 / Math.max(v.videoWidth, v.videoHeight)); cv.width = Math.round(v.videoWidth * s); cv.height = Math.round(v.videoHeight * s);
            cx.drawImage(v, 0, 0, cv.width, cv.height);
            const r = window.jsQR(cx.getImageData(0, 0, cv.width, cv.height).data, cv.width, cv.height, { inversionAttempts: "attemptBoth" });
            text = r && r.data;
          }
        }
      } catch (e) {}
      if (text) {
        const k = giftFromText(text);
        if (k) { stopCam(); $("#v-code").value = giftPretty(k); return check(k); }
        if (++bad % 8 === 1) msg.textContent = L("هذا مب كود هدية من pressio", "That isn't a pressio gift code");
      }
      CAM.timer = setTimeout(tick, CAM.det ? 150 : 120);
    };
    tick();
  }
  $("#v-camb").onclick = openCam;
  $("#v-camx").onclick = () => { stopCam(); CAM.mode = ""; };
  $("#v-form").onsubmit = e => { e.preventDefault(); stopCam(); CAM.mode = "type"; check($("#v-code").value); };
  if ($("#v-nfc")) $("#v-nfc").onclick = async e => {
    stopNfc(); stopCam(); CAM.mode = "nfc";
    try {
      const ctl = new AbortController(), r = new NDEFReader(); CAM.nfc = ctl;
      await r.scan({ signal: ctl.signal });
      e.target.classList.add("on"); toast(L("قرّب الجوال من الستيكر", "Hold the phone to the sticker"), "ok");
      r.onreading = ev => {
        for (const rec of ev.message.records) {
          let t = ""; try { t = new TextDecoder(rec.encoding || "utf-8").decode(rec.data); } catch (x) {}
          const k = giftFromText(t); if (k) { $("#v-code").value = giftPretty(k); check(k); return; }
        }
        toast(L("الستيكر ما فيه كود هدية", "This sticker has no gift code"), "bad");
      };
    } catch (err) { toast(L("ما قدرنا نشغّل قراءة NFC — فعّل NFC في الجوال", "Couldn't start NFC reading — turn NFC on in the phone"), "bad"); }
  };
  idle();
  if (!redeemer) box.insertAdjacentHTML("beforeend", out(html`<p class="banner warn vperm">${L("تقدر تتحقق من الهدايا، بس التأكيد يحتاج صلاحية «تأكيد الهدايا» من المالك.", "You can check gifts, but confirming needs the “Confirm gifts” permission from the owner.")}</p>`));
  if (pre) { $("#v-code").value = giftPretty(pre); check(pre); }
};

/* ---- who confirmed what: every use is logged with the staff member's name (undoing a use removes it) ---- */
async function giftWho(box, groups) {
  if (!box) return;
  let rows;
  try { rows = await api.select("gift_redemptions", "select=at,by,by_name,code,gift_codes(batch_id)&order=at.desc&limit=5000"); }
  catch (e) { put(box, html`<h2>${L("تأكيدات الموظفين", "Confirmations by staff")}</h2><p class="hint" style="margin:0">${errText(e)}</p>`); return; }
  if (!box.isConnected) return;
  const day = d => new Date(d).toLocaleDateString("en-CA", { timeZone: C.tz });
  const today = day(Date.now()), d7 = day(Date.now() - 6 * 864e5), d30 = day(Date.now() - 29 * 864e5);
  const per = new Map();
  rows.forEach(r => {
    const k = r.by || r.by_name || "?", x = per.get(k) || { name: r.by_name || "—", today: 0, w: 0, m: 0, all: 0, last: r.at };
    const d = day(r.at); x.all++; if (d === today) x.today++; if (d >= d7) x.w++; if (d >= d30) x.m++;
    per.set(k, x);
  });
  const list = [...per.values()].sort((a, b) => b.m - a.m || b.all - a.all);
  const gname = id => { const g = groups.find(x => x.id === id); return g ? giftName(g) : "—"; };
  const recent = rows.slice(0, 40);
  put(box, html`<div class="row between"><h2>${L("تأكيدات الموظفين", "Confirmations by staff")}</h2>
      ${rows.length ? html`<button type="button" class="btn sm" id="g-whorec">${L("آخر التأكيدات", "Latest confirmations")}</button>` : ""}</div>
    <p class="hint">${L("كم هدية أكّد كل موظف (بتوقيت الإمارات). لو تراجعت عن استخدام، ينشال من العدد.", "How many gifts each staff member confirmed (UAE time). Undoing a use removes it from the count.")}</p>
    ${list.length ? html`<div class="tbl-wrap"><table class="gwho"><thead><tr><th>${L("الموظف", "Staff")}</th><th>${L("اليوم", "Today")}</th><th>${L("آخر 7 أيام", "Last 7 days")}</th><th>${L("آخر 30 يوم", "Last 30 days")}</th><th>${L("الكل", "All time")}</th><th>${L("آخر تأكيد", "Last confirmed")}</th></tr></thead>
        <tbody>${list.map(x => html`<tr><td><b data-notr>${x.name}</b></td><td class="num">${x.today}</td><td class="num">${x.w}</td><td class="num">${x.m}</td><td class="num"><b>${x.all}</b></td><td class="hint">${giftWhen(x.last)}</td></tr>`)}</tbody></table></div>`
      : html`<p class="empty" style="padding:14px 0">${L("ما أحد أكّد هدية بعد.", "No gift has been confirmed yet.")}</p>`}`);
  if ($("#g-whorec")) $("#g-whorec").onclick = () => modal(L("آخر التأكيدات", "Latest confirmations"), html`<div data-notr class="tbl-wrap gcodes"><table><thead><tr><th>${L("الوقت", "When")}</th><th>${L("الموظف", "Staff")}</th><th>${L("الهدية", "Gift")}</th><th>${L("الكود", "Code")}</th></tr></thead>
      <tbody>${recent.map(r => html`<tr><td>${giftWhen(r.at)}</td><td>${r.by_name || "—"}</td><td>${gname(r.gift_codes && r.gift_codes.batch_id)}</td><td class="num">${giftPretty(r.code)}</td></tr>`)}</tbody></table></div>`,
    { wide: true, submit: "", cancel: L("إغلاق", "Close") });
}

/* ---- groups (owner / managers) ---- */
const GIFT_POS = { top: "50% 0%", center: "50% 50%", bottom: "50% 100%" };
VIEWS.gifts = async el => {
  const oldLink = (/[?&]c=([A-Za-z0-9-]+)/.exec(location.hash) || [])[1];
  if (oldLink) { location.replace("#/scan?c=" + giftClean(oldLink)); return; }      // old links from the first version of the gift page
  const mgr = can("site");
  const groups = await api.rpc("gift_summary");
  const again = () => VIEWS.gifts(el);
  put(el, html`<div data-notr>${head(L("الهدايا والخصومات", "Gifts & discounts"),
      L("كل ستيكر له كود عشوائي خاص — العميل يسوي تاب ويشوف هديته، والموظف يمسح الكود ويأكد الاستخدام", "Every sticker has its own random code — the customer taps to see the gift, staff scan it and confirm"),
      html`<a class="btn" href="#/scan">${ico("scan")} ${L("صفحة التحقق", "Verify screen")}</a>${mgr ? html`<button class="btn primary" id="g-new">${ico("plus")} ${L("مجموعة جديدة", "New group")}</button>` : ""}`)}
    <div class="card gstaff"><div class="row between"><div><h2>${L("رابط التحقق للموظفين", "Verify link for staff")}</h2>
      <p class="hint" style="margin:0">${L("الموظف يفتحه من جواله ويسجّل دخول مرة وحدة (مع «تذكّرني») — بعدها يفتح على صفحة التحقق مباشرة. لازم تعطيه صلاحية «تأكيد الهدايا» من صفحة الفريق.", "Staff open it on their phone and sign in once (with “Remember me”) — after that it opens straight on the verify screen. Give them the “Confirm gifts” permission on the Team page.")}</p></div>
      <div class="row"><span class="num gscan">${scanLink()}</span><button type="button" class="btn sm" id="g-copyscan">${L("نسخ", "Copy")}</button></div></div></div>
    <div class="card" id="g-who"><h2>${L("تأكيدات الموظفين", "Confirmations by staff")}</h2><p class="hint" style="margin:0">${L("نحمّل…", "Loading…")}</p></div>
    <div class="card"><h2>${L("المجموعات", "Groups")}</h2>
      <p class="hint">${L("كل مجموعة = فكرة (خصم أو هدية) ولها عدد من الأكواد. مثال: «خصم 20%» × 30 كود، أو «5 قهاوي» × 10 أكواد كل واحد ينستخدم 5 مرات.", "Each group is one idea (a discount or a gift) with a number of codes. Example: “20% off” × 30 codes, or “5 coffees” × 10 codes usable 5 times each.")}</p>
      ${groups.length ? html`<div class="glist">${groups.map(g => {
          const left = g.total - g.used, st = !g.active ? ["موقوفة", "Paused", "warn"] : g.expired ? ["منتهية", "Expired", "bad"] : ["شغّالة", "Active", "ok"];
          return html`<div class="gcard" data-g="${g.id}">
            <div class="row between"><div class="gt">${g.image ? html`<img class="gthumb" src="${g.image}" alt="" style="object-position:${GIFT_POS[g.image_pos] || GIFT_POS.center}">` : html`<span class="gthumb gthumb--ic">${ico("gift")}</span>`}
                <b>${giftName(g)}</b> <span class="pill">${giftKind(g)}</span>${g.max_uses > 1 ? html` <span class="pill">${L(`كل كود × ${g.max_uses} مرات`, `${g.max_uses} uses per code`)}${g.once_per_day ? L(" · مرة في اليوم", " · once a day") : ""}</span>` : ""} <span class="pill ${st[2]}">${L(st[0], st[1])}</span></div>
              <div class="row">
                <button class="btn sm" data-ga="preview">${ico("eye")} ${L("معاينة", "Preview")}</button>
                <button class="btn sm" data-ga="codes">${L("الأكواد والروابط", "Codes & links")}</button>
                ${mgr ? html`<button class="btn sm" data-ga="add">${ico("plus")} ${L("أكواد", "Codes")}</button>
                <button class="btn sm" data-ga="edit">${ico("edit")} ${L("تعديل", "Edit")}</button>
                <button class="btn sm" data-ga="toggle">${g.active ? L("إيقاف", "Pause") : L("تشغيل", "Resume")}</button>
                <button class="btn sm danger" data-ga="del" aria-label="${L("حذف المجموعة", "Delete group")}">${ico("trash")}</button>` : ""}
              </div></div>
            <div class="gnums"><span><b class="num">${g.total}</b> ${L("كود", "codes")}</span><span><b class="num">${g.seen}</b> ${L("انفتح", "opened")}</span>${g.max_uses > 1 ? html`<span><b class="num">${g.redemptions}</b> ${L("مرة استخدام", "uses")}</span>` : ""}<span><b class="num">${g.used}</b> ${L("مستخدم بالكامل", "fully used")}</span><span><b class="num">${left}</b> ${L("باقي", "left")}</span></div>
            <div class="progress"><i style="width:${g.total ? Math.round(g.used / g.total * 100) : 0}%"></i></div>
            ${giftNote(g) || g.expires_on ? html`<p class="hint" style="margin:8px 0 0">${giftNote(g)}${giftNote(g) && g.expires_on ? " · " : ""}${g.expires_on ? `${L("صالحة لين", "Valid until")} ${giftDay(g.expires_on)}` : ""}</p>` : ""}
          </div>`; })}</div>`
        : html`<p class="empty">${L("ما فيه مجموعات بعد — اضغط «مجموعة جديدة» وسوِّ أول هدية.", "No groups yet — press “New group” to make the first gift.")}</p>`}</div></div>`);
  giftWho($("#g-who"), groups);
  $("#g-copyscan").onclick = () => copyText(new URL("scan", location.href).href, L("انتسخ رابط التحقق", "Verify link copied"));

  const form = g => html`<div class="grid" data-notr>
      <div class="grid g2">
        <div class="f"><label>${L("النوع", "Type")}</label><select name="kind"><option value="discount" ${g.kind === "discount" ? "selected" : ""}>${L("خصم بنسبة %", "Percent discount")}</option><option value="gift" ${g.kind !== "discount" ? "selected" : ""}>${L("هدية (مشروب، سويت، …)", "Gift (drink, sweet, …)")}</option></select></div>
        <div class="f" data-pct><label>${L("نسبة الخصم %", "Discount %")}</label><input type="number" name="percent" class="num" min="1" max="100" inputmode="numeric" value="${g.percent ?? 20}"></div>
      </div>
      <div class="grid g2">
        <div class="f"><label>${L("اسم الهدية (عربي)", "Gift name (Arabic)")}</label><input type="text" name="title_ar" dir="rtl" maxlength="80" value="${g.title_ar || ""}" placeholder="خصم 20% على طلبك"></div>
        <div class="f"><label>${L("اسم الهدية (إنجليزي)", "Gift name (English)")}</label><input type="text" name="title_en" dir="ltr" maxlength="80" value="${g.title_en || ""}" placeholder="20% off your order"></div>
      </div>
      <div class="grid g2">
        <div class="f"><label>${L("تفاصيل أو شروط (عربي) — اختياري", "Details or terms (Arabic) — optional")}</label><textarea name="note_ar" dir="rtl" rows="2" maxlength="240">${g.note_ar || ""}</textarea></div>
        <div class="f"><label>${L("تفاصيل أو شروط (إنجليزي) — اختياري", "Details or terms (English) — optional")}</label><textarea name="note_en" dir="ltr" rows="2" maxlength="240">${g.note_en || ""}</textarea></div>
      </div>
      <div class="grid g3">
        <div class="f"><label>${L("كم مرة ينستخدم كل كود؟", "How many times can each code be used?")}</label><input type="number" name="max_uses" class="num" min="1" max="100" inputmode="numeric" value="${g.max_uses || 1}">
          <small>${L("1 = مرة وحدة. مثلاً 5 لبطاقة «5 قهاوي».", "1 = once. For example 5 for a “5 coffees” card.")}</small>
          <label class="check" data-daily style="margin-top:6px"><input type="checkbox" name="once_per_day" ${g.once_per_day === false ? "" : "checked"}> ${L("مرة وحدة في اليوم بس", "Only once a day")}</label></div>
        <div class="f"><label>${L("آخر يوم صالحة فيه — اختياري", "Last valid day — optional")}</label><input type="date" name="expires_on" value="${g.expires_on || ""}"></div>
        ${g.id ? "" : html`<div class="f"><label>${L("كم كود (ستيكر) تبي؟", "How many codes (stickers)?")}</label><input type="number" name="count" class="num" min="1" max="500" inputmode="numeric" value="10"></div>`}
      </div>
      <div class="f"><label>${L("صورة أعلى صفحة الهدية (هيدر) — اختياري", "Header photo on the gift page — optional")}</label>
        <div class="gimg">
          <div class="gimg__pv" data-pv></div>
          <div class="gimg__side">
            <div class="row"><label class="btn sm">${ico("upl")} <span data-upl>${g.image ? L("تغيير الصورة", "Change photo") : L("رفع صورة", "Upload photo")}</span><input type="file" name="imgfile" accept="image/jpeg,image/png,image/webp,image/heic,image/heif" hidden></label>
              <button type="button" class="btn sm" data-imgrm ${g.image ? "" : "hidden"}>${L("إزالة (الشكل الافتراضي)", "Remove (default look)")}</button></div>
            <div class="f"><label>${L("الجزء الظاهر من الصورة", "Part of the photo to show")}</label><select name="image_pos">
              ${[["top", "فوق", "Top"], ["center", "الوسط", "Middle"], ["bottom", "تحت", "Bottom"]].map(o => html`<option value="${o[0]}" ${(g.image_pos || "center") === o[0] ? "selected" : ""}>${L(o[1], o[2])}</option>`)}</select></div>
            <p class="hint gspec">${L("المقاس المقترح: 1600 × 900 بكسل (أفقية 16:9) · JPG أو PNG أو WEBP · لين 10 ميجا (اللوحة تصغّرها تلقائياً). خل الشي المهم في نص الصورة لأن الأطراف تنقص على الشاشات الصغيرة. بدون صورة تطلع أيقونة الهدية (الشكل الافتراضي).",
              "Suggested size: 1600 × 900 px (landscape 16:9) · JPG, PNG or WEBP · up to 10 MB (the panel shrinks it). Keep the important part in the middle — the edges are trimmed on small screens. Without a photo the gift icon shows (default look).")}</p>
          </div></div></div>
    </div>`;
  const wireForm = (d, g) => {
    const f = $("form", d), pv = $("[data-pv]", f), rm = $("[data-imgrm]", f);
    const st = { file: null, url: g.image || "", local: "" };
    f._img = st;
    const paint = () => {
      const src = st.local || st.url, pos = GIFT_POS[f.image_pos.value] || GIFT_POS.center;
      put(pv, src ? html`<img src="${src}" alt="" style="object-position:${pos}">` : html`<span class="gimg__def">${ico("gift")}<small>${L("الشكل الافتراضي", "Default look")}</small></span>`);
      rm.hidden = !src; $("[data-upl]", f).textContent = src ? L("تغيير الصورة", "Change photo") : L("رفع صورة", "Upload photo");
    };
    const sync = () => { $("[data-pct]", f).hidden = f.kind.value !== "discount"; $("[data-daily]", f).hidden = !(Number(f.max_uses.value) > 1); };
    f.kind.onchange = sync; f.max_uses.oninput = sync; sync();
    f.image_pos.onchange = paint;
    f.imgfile.onchange = () => {
      const file = f.imgfile.files[0]; if (!file) return;
      if (!/^image\//.test(file.type)) { toast(L("اختر صورة (JPG أو PNG أو WEBP)", "Choose a photo (JPG, PNG or WEBP)"), "bad"); f.imgfile.value = ""; return; }
      if (file.size > 10 * 1048576) { toast(L("الصورة أكبر من 10 ميجا", "The photo is larger than 10 MB"), "bad"); f.imgfile.value = ""; return; }
      if (st.local) URL.revokeObjectURL(st.local);
      st.file = file; st.local = URL.createObjectURL(file); paint();
    };
    rm.onclick = () => { if (st.local) URL.revokeObjectURL(st.local); st.file = null; st.local = ""; st.url = ""; f.imgfile.value = ""; paint(); };
    paint();
  };
  const readForm = f => {
    const kind = f.kind.value, pct = Math.round(Number(f.percent.value)), uses = Math.round(Number(f.max_uses.value));
    if (kind === "discount" && !(pct >= 1 && pct <= 100)) { toast(L("اكتب نسبة الخصم من 1 إلى 100", "Enter a discount from 1 to 100"), "bad"); return null; }
    if (!(uses >= 1 && uses <= 100)) { toast(L("عدد مرات الاستخدام من 1 إلى 100", "Uses per code must be 1 to 100"), "bad"); return null; }
    let ar = f.title_ar.value.trim(), en = f.title_en.value.trim();
    if (!ar && !en) { if (kind === "discount") { ar = `خصم ${pct}%`; en = `${pct}% off`; } else { toast(L("اكتب اسم الهدية", "Enter the gift name"), "bad"); return null; } }
    return { kind, percent: kind === "discount" ? pct : null, title_ar: ar, title_en: en, note_ar: f.note_ar.value.trim(), note_en: f.note_en.value.trim(),
      expires_on: f.expires_on.value || null, max_uses: uses, once_per_day: f.once_per_day.checked, image_pos: f.image_pos.value };
  };
  const saveImage = async (f, row) => {      // uploads the new header photo (if one was chosen) into the Library → "gifts" folder
    const st = f._img;
    if (st.file) { const m = await uploadMedia(st.file, "brand", "gifts"); row.image = m.url; }
    else row.image = st.url || "";
    return row;
  };
  if ($("#g-new")) $("#g-new").onclick = () => { const d = modal(L("مجموعة جديدة", "New group"), form({ kind: "discount", max_uses: 1 }), { wide: true, submit: L("إنشاء الأكواد", "Create codes"), cancel: L("إلغاء", "Cancel"), onSubmit: async f => {
    const row = readForm(f); if (!row) return false;
    const n = Math.round(Number(f.count.value));
    if (!(n >= 1 && n <= 500)) { toast(L("العدد من 1 إلى 500", "Count must be 1 to 500"), "bad"); return false; }
    await saveImage(f, row);
    const b = await api.insert("gift_batches", row);
    const made = await api.rpc("gift_codes_add", { p_batch: b.id, p_count: n });
    toast(L(`جهزت ${made} كود ✓`, `${made} codes ready ✓`), "ok"); await again(); setTimeout(() => openCodes({ ...b, total: made }).catch(e => toast(errText(e), "bad")), 80); return true;
  } }); wireForm(d, {}); };

  async function openCodes(g) {
    const rows = await api.select("gift_codes", `select=*&batch_id=eq.${enc(g.id)}&order=n.asc&limit=1000`);
    const max = g.max_uses || 1;
    const st = c => c.uses >= max ? html`<span class="pill ink">${L("مستخدم", "Used")}${max > 1 ? ` ${c.uses}/${max}` : ""}</span> <span class="hint">${giftDay(c.redeemed_at)}${c.redeemed_by_name ? " · " + c.redeemed_by_name : ""}</span>`
      : c.uses > 0 ? html`<span class="pill ok">${L("استُخدم", "Used")} ${c.uses}/${max}</span> <span class="hint">${giftDay(c.redeemed_at)}${c.redeemed_by_name ? " · " + c.redeemed_by_name : ""}</span>`
      : c.seen_count ? html`<span class="pill warn">${L("انفتح", "Opened")}</span> <span class="hint num">×${c.seen_count}</span>` : html`<span class="pill">${L("جديد", "New")}</span>`;
    const d = modal(`${giftName(g)} — ${rows.length} ${L("كود", "codes")}`, html`<div data-notr>
        <p class="hint" style="margin:0 0 10px">${L("كل رابط ينكتب على ستيكر واحد. أسهل طريقة: نزّل «ملف NFC Tools» وافتحه في التطبيق (Write ← More options ← Import from CSV) ويكتب لك الستيكرات واحد ورا الثاني بالترتيب. الرقم # يساعدك تعرف أي ستيكر كتبته.", "Write each link to one sticker. Easiest: download the “NFC Tools file” and open it in the app (Write → More options → Import from CSV); it writes the stickers one after another in order. The # helps you keep track of which sticker you wrote.")}</p>
        <div class="row" style="margin-bottom:10px"><button type="button" class="btn sm" data-ca="all">${L("نسخ كل الروابط", "Copy all links")}</button><button type="button" class="btn sm" data-ca="csv">${L("تنزيل ملف (CSV)", "Download file (CSV)")}</button><button type="button" class="btn sm" data-ca="nfc">${L("ملف NFC Tools", "NFC Tools file")}</button></div>
        ${rows.length ? html`<div class="tbl-wrap gcodes"><table><thead><tr><th>#</th><th>${L("الكود", "Code")}</th><th>${L("الحالة", "Status")}</th><th></th></tr></thead><tbody>
          ${rows.map(c => html`<tr data-c="${c.code}"><td class="num">${c.n}</td><td class="num">${giftPretty(c.code)}</td><td>${st(c)}</td>
            <td><div class="row end"><button type="button" class="btn sm" data-ca="copy">${L("نسخ الرابط", "Copy link")}</button>
              ${mgr && c.uses > 0 ? html`<button type="button" class="btn sm" data-ca="undo">${L("تراجع", "Undo")}</button>` : ""}
              ${mgr && !c.uses ? html`<button type="button" class="btn sm danger" data-ca="del" aria-label="${L("حذف الكود", "Delete code")}">${ico("trash")}</button>` : ""}</div></td></tr>`)}
        </tbody></table></div>` : html`<p class="empty">${L("ما فيه أكواد في هالمجموعة.", "No codes in this group.")}</p>`}</div>`,
      { wide: true, submit: "", cancel: L("إغلاق", "Close") });
    d.querySelector(".mb").onclick = async e => {
      const b = e.target.closest("[data-ca]"); if (!b) return;
      const tr = b.closest("tr"), code = tr && tr.dataset.c, a = b.dataset.ca;
      if (a === "copy") return copyText(giftLink(code), L("انتسخ الرابط", "Link copied"));
      if (a === "all") return copyText(rows.map(c => giftLink(c.code)).join("\n"), L(`انتسخ ${rows.length} رابط`, `${rows.length} links copied`));
      if (a === "nfc") {
        const csv = ["link"].concat(rows.map(c => giftLink(c.code))).join("\r\n") + "\r\n";
        const u = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" })), x = document.createElement("a");
        x.href = u; x.download = `nfc-tools-${(g.title_en || g.title_ar || "codes").replace(/[^\w؀-ۿ]+/g, "-").slice(0, 30)}.csv`; document.body.appendChild(x); x.click(); x.remove(); setTimeout(() => URL.revokeObjectURL(u), 2000);
        return toast(L(`نزل ملف فيه ${rows.length} رابط — في NFC Tools: Write ← More options ← Import from CSV`, `Downloaded ${rows.length} links — in NFC Tools: Write → More options → Import from CSV`));
      }
      if (a === "csv") {
        const q = v => `"${String(v ?? "").replace(/"/g, '""')}"`;
        const csv = "﻿" + [["#", "code", "link", "status", "uses", "max_uses", "last_used_on", "last_used_by"]].concat(rows.map(c => [c.n, c.code, giftLink(c.code), c.uses >= max ? "used" : c.uses ? "partly used" : c.seen_count ? "opened" : "new", c.uses, max, c.redeemed_at ? String(c.redeemed_at).slice(0, 10) : "", c.redeemed_by_name || ""])).map(r => r.map(q).join(",")).join("\r\n");
        const u = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" })), x = document.createElement("a");
        x.href = u; x.download = `pressio-gifts-${(g.title_en || g.title_ar || "codes").replace(/[^\w؀-ۿ]+/g, "-").slice(0, 30)}.csv`; document.body.appendChild(x); x.click(); x.remove(); setTimeout(() => URL.revokeObjectURL(u), 2000); return;
      }
      if (a === "undo") {
        if (!(await confirmBox(L("تراجع عن آخر استخدام", "Undo last use"), L("بنرجّع مرة وحدة للكود. متأكد؟", "One use goes back to the code. Are you sure?"), { danger: false, yes: L("تراجع", "Undo"), cancel: L("إلغاء", "Cancel") }))) return;
        await api.rpc("gift_unredeem", { p_code: code }); await again(); return openCodes(g);
      }
      if (a === "del") {
        if (!(await confirmBox(L("حذف الكود", "Delete code"), L(`الكود ${giftPretty(code)} بينحذف والستيكر اللي عليه ما راح يشتغل. متأكد؟`, `Code ${giftPretty(code)} will be deleted and its sticker will stop working. Are you sure?`), { yes: L("حذف", "Delete"), cancel: L("إلغاء", "Cancel") }))) return;
        await api.remove("gift_codes", `code=eq.${enc(code)}`); await again(); return openCodes(g);
      }
    };
  }
  el.querySelectorAll(".gcard").forEach(card => card.onclick = async e => {
    const b = e.target.closest("[data-ga]"); if (!b) return;
    const g = groups.find(x => x.id === card.dataset.g), a = b.dataset.ga;
    try {
      if (a === "preview") { if (!g.sample) return toast(L("المجموعة ما فيها أكواد", "This group has no codes"), "bad"); window.open(giftLink(g.sample) + "&preview=1", "_blank", "noopener"); return; }
      if (a === "codes") return await openCodes(g);
      if (a === "add") return modal(L("أكواد إضافية", "More codes"), html`<div class="f" data-notr><label>${L(`كم كود تضيف على «${giftName(g)}»؟`, `How many codes to add to “${giftName(g)}”?`)}</label><input type="number" name="count" class="num" min="1" max="500" inputmode="numeric" value="10"></div>`,
        { submit: L("إضافة", "Add"), cancel: L("إلغاء", "Cancel"), onSubmit: async f => {
          const n = Math.round(Number(f.count.value));
          if (!(n >= 1 && n <= 500)) { toast(L("العدد من 1 إلى 500", "Count must be 1 to 500"), "bad"); return false; }
          const made = await api.rpc("gift_codes_add", { p_batch: g.id, p_count: n });
          toast(L(`انضاف ${made} كود ✓`, `${made} codes added ✓`), "ok"); await again(); return true;
        } });
      if (a === "edit") { const d = modal(L("تعديل المجموعة", "Edit group"), form(g), { wide: true, submit: L("حفظ", "Save"), cancel: L("إلغاء", "Cancel"), onSubmit: async f => {
          const row = readForm(f); if (!row) return false;
          await saveImage(f, row);
          await api.update("gift_batches", `id=eq.${enc(g.id)}`, row); toast(L("انحفظ", "Saved"), "ok"); await again(); return true;
        } }); wireForm(d, g); return; }
      if (a === "toggle") { await busy(b, async () => { await api.update("gift_batches", `id=eq.${enc(g.id)}`, { active: !g.active }); toast(g.active ? L("المجموعة موقوفة — أكوادها ما تشتغل لين تشغّلها", "Group paused — its codes won't work until resumed") : L("المجموعة شغّالة", "Group is active"), "ok"); await again(); }); return; }
      if (a === "del") {
        if (!(await confirmBox(L("حذف المجموعة", "Delete group"), L(`«${giftName(g)}» وكل أكوادها (${g.total}) بتنحذف، والستيكرات المكتوبة عليها ما راح تشتغل. إذا تبي توقفها مؤقتاً استخدم «إيقاف».`, `“${giftName(g)}” and all its codes (${g.total}) will be deleted, and stickers written with them will stop working. To stop it for a while, use “Pause”.`), { typed: g.total ? L("حذف", "delete") : null, yes: L("حذف", "Delete"), cancel: L("إلغاء", "Cancel") }))) return;
        await api.remove("gift_batches", `id=eq.${enc(g.id)}`); toast(L("انحذفت المجموعة", "Group deleted"), "ok"); await again();
      }
    } catch (err) { toast(errText(err), "bad"); }
  });
};

/* ---------- menu ---------- */
// menu names follow the panel language: English panel → English names first (Arabic underneath), Arabic panel → the other way round
const nameOf = o => o ? (UI_LANG === "en" ? (o.name_en || o.name_ar) : (o.name_ar || o.name_en)) || "" : "";
const nameOther = o => { if (!o) return ""; const a = UI_LANG === "en" ? o.name_ar : o.name_en; return a && a !== nameOf(o) ? a : ""; };
let selCat = null;
VIEWS.menu = async el => {
  if (!selCat || !S.cats.find(c => c.id === selCat)) selCat = S.cats[0] && S.cats[0].id;
  const cat = S.cats.find(c => c.id === selCat);
  const items = S.items.filter(i => i.category_id === selCat).sort((a, b) => a.sort - b.sort);
  const snoozed = i => i.snooze_until && new Date(i.snooze_until) > new Date();
  const ed = can("site"), st = can("stock") || ed;
  put(el, html`${head("المنيو", ed ? "التعديلات تظهر للزوار خلال ثواني — وكل تغيير ينحفظ في السجل وتقدر تتراجع عنه"
      : st ? "صنف خلص؟ طفّي «متوفر» أو اضغط ⏱ عشان تخفيه لمدة ويرجع تلقائياً" : "عرض فقط",
      ed ? html`<button class="btn" id="add-cat">${ico("plus")} قسم جديد</button><button class="btn primary" id="add-it" ${cat ? "" : "disabled"}>${ico("plus")} صنف جديد</button>` : "")}
    <div class="menu-ed">
      <div class="card" style="padding:10px"><div class="cats">${S.cats.map(c => html`<div class="cat ${c.id === selCat ? "on" : ""} ${c.visible ? "" : "hid"}" data-c="${c.id}">
          <b data-notr>${nameOf(c)}</b><small class="num">${S.items.filter(i => i.category_id === c.id).length}</small></div>`)}</div></div>
      <div class="card">${cat ? html`
        <div class="row between" style="margin-bottom:10px"><div><h2><bdi data-notr>${nameOf(cat)}</bdi>${nameOther(cat) ? html` <span class="muted" style="font-weight:400">· <bdi data-notr>${nameOther(cat)}</bdi></span>` : ""}</h2>
          <p class="hint">${cat.hours_from != null ? `يُقدّم من ${cat.hours_from}:00 إلى ${cat.hours_to}:00 · ` : ""}${cat.visible ? "ظاهر للزوار" : "مخفي عن الزوار"}</p></div>
          ${ed ? html`<div class="row"><button class="btn icon" data-cm="up" title="تحريك لفوق">${ico("up")}</button><button class="btn icon" data-cm="down" title="تحريك لتحت">${ico("down")}</button>
          <button class="btn sm" data-cm="edit">${ico("edit")} تعديل القسم</button></div>` : ""}</div>
        <div class="items">${items.length ? items.map((i, n) => html`<div class="it ${i.available && !snoozed(i) ? "" : "off"}" data-i="${i.id}">
            <div class="it__img">${thumb(i.images && i.images[0], nameOf(i))}</div>
            <div class="it__t"><b><bdi data-notr>${nameOf(i)}</bdi>${i.featured ? " ★" : ""}${i.hidden ? html` · <bdi>مخفي</bdi>` : ""}</b>
              <span>${nameOther(i) ? html`<bdi data-notr>${nameOther(i)}</bdi>` : ""}${snoozed(i) ? html`${nameOther(i) ? " · " : ""}<bdi>${"يرجع " + fmtDate(i.snooze_until)}</bdi>` : !i.available ? html`${nameOther(i) ? " · " : ""}<bdi>غير متوفر</bdi>` : ""}</span></div>
            <input class="price-in num" type="number" min="0" step="0.5" value="${i.price}" data-price aria-label="السعر" ${ed ? "" : "disabled"}>
            <div class="it__acts"><label class="switch" title="متوفر"><input type="checkbox" data-av ${i.available ? "checked" : ""} ${st ? "" : "disabled"}></label>
              ${st ? html`<button class="btn icon" data-snz title="إخفاء لمدة">${ico("clock")}</button>` : ""}
              ${ed ? html`<button class="btn icon" data-im="up" ${n ? "" : "disabled"}>${ico("up")}</button>
              <button class="btn icon" data-im="down" ${n < items.length - 1 ? "" : "disabled"}>${ico("down")}</button>
              <button class="btn icon" data-im="edit" title="تعديل">${ico("edit")}</button>` : ""}</div>
          </div>`) : html`<p class="empty">ما فيه أصناف في هذا القسم بعد</p>`}</div>` : html`<p class="empty">أضف أول قسم</p>`}
      </div>
    </div>`);

  el.onclick = async e => {
    const c = e.target.closest("[data-c]"); if (c) { selCat = c.dataset.c; return VIEWS.menu(el); }
    const cm = e.target.closest("[data-cm]");
    if (cm) {
      if (cm.dataset.cm === "edit") return editCat(cat, el);
      const sorted = S.cats.slice().sort((a, b) => a.sort - b.sort);
      return busy(cm, async () => { await reorder("categories", sorted, sorted.findIndex(x => x.id === cat.id), cm.dataset.cm === "up" ? -1 : 1); VIEWS.menu(el); });
    }
    const row = e.target.closest("[data-i]"); const im = e.target.closest("[data-im]");
    const sz = e.target.closest("[data-snz]");
    if (row && sz) return snoozeItem(S.items.find(x => x.id === row.dataset.i), el);
    if (row && im) {
      const it = S.items.find(x => x.id === row.dataset.i);
      if (im.dataset.im === "edit") return editItem(it, el);
      return busy(im, async () => { await reorder("items", items, items.indexOf(it), im.dataset.im === "up" ? -1 : 1); VIEWS.menu(el); });
    }
  };
  el.onchange = async e => {
    const row = e.target.closest("[data-i]"); if (!row) return;
    const it = S.items.find(x => x.id === row.dataset.i);
    if (e.target.matches("[data-av]")) {
      await busy(null, async () => { Object.assign(it, await api.rpc("set_item_stock", { p_id: it.id, p_available: e.target.checked, p_until: null })); toast(e.target.checked ? "صار متوفر" : "صار غير متوفر", "ok"); });
      VIEWS.menu(el);
    }
    if (e.target.matches("[data-price]")) {
      const v = Number(e.target.value); if (!(v >= 0)) return toast("سعر غير صحيح", "bad");
      await busy(null, async () => { Object.assign(it, await api.update("items", `id=eq.${enc(it.id)}`, { price: v })); toast("انحفظ السعر", "ok"); });
    }
  };
  const ac = $("#add-cat"); if (ac) ac.onclick = () => editCat(null, el);
  const ai = $("#add-it"); if (ai) ai.onclick = () => editItem(null, el);
};
const enc = encodeURIComponent;

async function reorder(table, list, idx, dir) {
  const j = idx + dir; if (j < 0 || j >= list.length) return;
  const arr = list.slice(); [arr[idx], arr[j]] = [arr[j], arr[idx]];
  const jobs = [];
  arr.forEach((row, n) => { const s = n * 10; if (row.sort !== s) { row.sort = s; jobs.push(api.update(table, `id=eq.${enc(row.id)}`, { sort: s })); } });
  await Promise.all(jobs);
}

function editCat(cat, el) {
  const isNew = !cat; const c = cat || { name_ar: "", name_en: "", visible: true, hours_from: null, hours_to: null };
  const count = cat ? S.items.filter(i => i.category_id === cat.id).length : 0;
  modal(isNew ? "قسم جديد" : "تعديل القسم", html`
    <div class="bi"><div class="f"><label>الاسم بالعربي</label><input type="text" name="name_ar" value="${c.name_ar}" required></div>
      <div class="f"><label>الاسم بالإنجليزي</label><input type="text" name="name_en" value="${c.name_en}" dir="ltr"></div></div>
    <div class="bi"><div class="f"><label>يُقدّم من الساعة (اختياري)</label><input type="number" name="hours_from" min="0" max="24" value="${c.hours_from ?? ""}" placeholder="مثلاً 7"></div>
      <div class="f"><label>إلى الساعة</label><input type="number" name="hours_to" min="0" max="24" value="${c.hours_to ?? ""}" placeholder="مثلاً 12"></div></div>
    <label class="check"><input type="checkbox" name="visible" ${c.visible ? "checked" : ""}> ظاهر للزوار</label>`,
    { extra: isNew ? "" : `<button type="button" class="btn danger" id="del-cat">${ico("trash").__raw} حذف القسم</button>`,
      onSubmit: async f => {
        const row = { name_ar: f.name_ar.value.trim(), name_en: f.name_en.value.trim(), visible: f.visible.checked,
          hours_from: f.hours_from.value === "" ? null : +f.hours_from.value, hours_to: f.hours_to.value === "" ? null : +f.hours_to.value };
        if (!row.name_ar && !row.name_en) { toast("اكتب اسم القسم", "bad"); return false; }
        if (isNew) {
          row.sort = (Math.max(0, ...S.cats.map(x => x.sort)) || 0) + 10; row.id = "c" + uid();
          const r = await api.insert("categories", row); S.cats.push(r); selCat = r.id;
        } else Object.assign(cat, await api.update("categories", `id=eq.${enc(cat.id)}`, row));
        toast("انحفظ", "ok"); VIEWS.menu(el); return true;
      } });
  const del = $("#del-cat");
  if (del) del.onclick = async () => {
    if (count) return toast(`القسم فيه ${count} صنف — انقلهم أو احذفهم أول`, "bad");
    if (!(await confirmBox("حذف القسم", `تحذف «${nameOf(cat)}»؟ تقدر ترجعه من السجل.`))) return;
    await busy(null, async () => { await api.remove("categories", `id=eq.${enc(cat.id)}`); S.cats = S.cats.filter(x => x.id !== cat.id); selCat = null; toast("انحذف", "ok"); VIEWS.menu(el); });
  };
}

function snoozeUntil(v) {
  if (!v) return null;
  const t = new Date();
  if (v === "eod") { const dd = new Date(new Date().toLocaleString("en-US", { timeZone: C.tz })); t.setTime(t.getTime() + ((24 - dd.getHours()) * 60 - dd.getMinutes()) * 60000); }
  else if (v === "tmr") { const dd = new Date(new Date().toLocaleString("en-US", { timeZone: C.tz })); t.setTime(t.getTime() + ((24 - dd.getHours() + 7) * 60 - dd.getMinutes()) * 60000); }
  else t.setTime(t.getTime() + Number(v) * 3600000);
  return t.toISOString();
}
function snoozeItem(it, el) {
  const on = it.snooze_until && new Date(it.snooze_until) > new Date();
  modal("إخفاء «" + nameOf(it) + "» لمدة", html`
    ${on ? html`<p class="banner warn">مخفي حالياً لين ${fmtDate(it.snooze_until)}</p>` : ""}
    <p class="hint">الصنف يختفي من المنيو للزوار، ويرجع لحاله بعد المدة — ما يحتاج أحد يرجعه.</p>
    <div class="f"><label>المدة</label><select name="d">
      <option value="2">ساعتين</option><option value="4">٤ ساعات</option><option value="eod" selected>لين آخر اليوم</option>
      <option value="tmr">لين بكرة ٧ الصبح</option><option value="24">٢٤ ساعة</option><option value="48">يومين</option><option value="168">أسبوع</option>
      ${on ? html`<option value="">رجّعه الحين</option>` : ""}</select></div>`,
    { submit: "تطبيق", onSubmit: async f => {
        const until = snoozeUntil(f.d.value);
        Object.assign(it, await api.rpc("set_item_stock", { p_id: it.id, p_available: true, p_until: until }));
        toast(until ? "انخفى لين " + fmtDate(until) : "رجع للمنيو", "ok"); VIEWS.menu(el); return true; } });
}

function editItem(item, el) {
  const isNew = !item;
  const it = item ? clone(item) : { name_ar: "", name_en: "", desc_ar: "", desc_en: "", price: 0, available: true, hidden: false, featured: false, images: [], category_id: selCat, snooze_until: null };
  const d = modal(isNew ? "صنف جديد" : "تعديل الصنف", html`
    <div class="bi"><div class="f"><label>الاسم بالعربي</label><input type="text" name="name_ar" value="${it.name_ar}"></div>
      <div class="f"><label>الاسم بالإنجليزي</label><input type="text" name="name_en" value="${it.name_en}" dir="ltr"></div></div>
    <div class="bi"><div class="f"><label>الوصف بالعربي</label><textarea name="desc_ar">${it.desc_ar}</textarea></div>
      <div class="f"><label>الوصف بالإنجليزي</label><textarea name="desc_en" dir="ltr">${it.desc_en}</textarea></div></div>
    <div class="bi"><div class="f"><label>السعر (${S.settings.cur?.ar || "درهم"})</label><input type="number" name="price" min="0" step="0.5" value="${it.price}" class="num"></div>
      <div class="f"><label>القسم</label><select name="category_id">${S.cats.map(c => html`<option value="${c.id}" ${c.id === it.category_id ? "selected" : ""} data-notr>${nameOf(c)}</option>`)}</select></div></div>
    <div class="f"><span class="lbl">الصور — الأولى هي الرئيسية</span><div class="thumbs" id="thumbs"></div></div>
    <div class="row"><label class="check"><input type="checkbox" name="available" ${it.available ? "checked" : ""}> متوفر</label>
      <label class="check"><input type="checkbox" name="featured" ${it.featured ? "checked" : ""}> ضمن «المفضّلة عندنا»</label>
      <label class="check"><input type="checkbox" name="hidden" ${it.hidden ? "checked" : ""}> مخفي نهائياً</label></div>
    <div class="f"><label>إخفاء مؤقت (يرجع تلقائياً)</label><select name="snooze">
      <option value="">— بدون —</option><option value="2">ساعتين</option><option value="4">٤ ساعات</option><option value="eod">لين آخر اليوم</option><option value="24">٢٤ ساعة</option><option value="48">٤٨ ساعة</option>
      ${it.snooze_until && new Date(it.snooze_until) > new Date() ? html`<option value="keep" selected>مخفي لين ${fmtDate(it.snooze_until)}</option>` : ""}</select></div>`,
    { wide: true, extra: isNew ? "" : `<button type="button" class="btn danger" id="del-it">${ico("trash").__raw} حذف</button>`,
      onSubmit: async f => {
        const row = { name_ar: f.name_ar.value.trim(), name_en: f.name_en.value.trim(), desc_ar: f.desc_ar.value.trim(), desc_en: f.desc_en.value.trim(),
          price: Number(f.price.value || 0), category_id: f.category_id.value, available: f.available.checked, featured: f.featured.checked, hidden: f.hidden.checked, images: it.images };
        if (!row.name_ar && !row.name_en) { toast("اكتب اسم الصنف", "bad"); return false; }
        const sz = f.snooze.value;
        if (sz === "") row.snooze_until = null;
        else if (sz !== "keep") {
          const t = new Date();
          if (sz === "eod") { const dd = new Date(new Date().toLocaleString("en-US", { timeZone: C.tz })); t.setTime(t.getTime() + ((24 - dd.getHours()) * 60 - dd.getMinutes()) * 60000); }
          else t.setTime(t.getTime() + Number(sz) * 3600000);
          row.snooze_until = t.toISOString();
        }
        if (isNew) {
          row.id = "i" + uid(); row.sort = Math.max(0, ...S.items.filter(x => x.category_id === row.category_id).map(x => x.sort)) + 10;
          S.items.push(await api.insert("items", row));
        } else Object.assign(item, await api.update("items", `id=eq.${enc(item.id)}`, row));
        selCat = row.category_id; toast("انحفظ", "ok"); VIEWS.menu(el); return true;
      } });
  const paintThumbs = () => put($("#thumbs", d), html`${it.images.map((m, n) => html`<div class="t" data-n="${n}">${thumb(m)}${n === 0 ? html`<span class="main">رئيسية</span>` : ""}<button type="button" data-rm="${n}" aria-label="شيل">×</button></div>`)}
      <button type="button" class="btn" id="add-img" style="height:72px;border-radius:12px">${ico("plus")} صورة</button>`);
  paintThumbs();
  $("#thumbs", d).onclick = async e => {
    const rm = e.target.closest("[data-rm]"); if (rm) { it.images.splice(+rm.dataset.rm, 1); return paintThumbs(); }
    const t = e.target.closest(".t"); if (t && +t.dataset.n > 0) { const [x] = it.images.splice(+t.dataset.n, 1); it.images.unshift(x); return paintThumbs(); }
    if (e.target.closest("#add-img")) {
      const id = await pickMedia({ kinds: ["menu", "venue", "brand"] });
      if (id && !it.images.includes(id)) { it.images.push(id); paintThumbs(); }
    }
  };
  const del = $("#del-it");
  if (del) del.onclick = async () => {
    if (!(await confirmBox("حذف الصنف", `تحذف «${nameOf(item)}»؟ تقدر ترجعه من السجل.`))) return;
    await busy(null, async () => { await api.remove("items", `id=eq.${enc(item.id)}`); S.items = S.items.filter(x => x.id !== item.id); toast("انحذف", "ok"); dlg().close(); VIEWS.menu(el); });
  };
}

/* ---------- media library ---------- */
let mKind = "menu", mFolder = "*", mQ = "";
VIEWS.media = async el => {
  if (mKind === "docs" && !S.media.some(m => m.kind === "docs") && isAdmin()) {
    // documents are private; the owner loads them on demand
  }
  const usage = usageMap();
  const inKind = S.media.filter(m => m.kind === mKind);
  const folders = Array.from(new Set(inKind.map(m => m.folder || ""))).sort();
  const list = inKind.filter(m => (mFolder === "*" || (m.folder || "") === mFolder) && (!mQ || (m.alt_ar + " " + m.alt_en + " " + m.id).toLowerCase().includes(mQ)));
  const kinds = ["menu", "venue", "brand", "video", "docs"];
  put(el, html`${head("المكتبة", "كل الصور والفيديو والمستندات في مكان واحد — مرتّبة حسب النوع والمجلد")}
    <div class="row" style="margin-bottom:12px"><div class="chips">${kinds.map(k => html`<button class="chip ${k === mKind ? "on" : ""}" data-k="${k}">${KIND_AR[k]} <span class="num muted">${S.media.filter(m => m.kind === k).length}</span></button>`)}</div></div>
    <div class="card">
      <div class="row" style="margin-bottom:12px"><div class="chips">
        <button class="chip ${mFolder === "*" ? "on" : ""}" data-f="*">كل المجلدات</button>
        ${folders.map(f => html`<button class="chip ${f === mFolder ? "on" : ""}" data-f="${f}">${f || "عام"}</button>`)}
        <button class="chip" id="new-f">${ico("plus")} مجلد</button></div><span class="sp"></span>
        <input type="search" id="mq" placeholder="ابحث…" value="${mQ}" style="max-width:220px"></div>
      <label class="drop" id="drop"><input type="file" id="mup" multiple hidden accept="${mKind === "video" ? "video/*" : mKind === "docs" ? "image/*,application/pdf" : "image/*"}">
        <b>${ico("upl")} اسحب الملفات هنا أو اضغط للرفع</b><br><span class="hint">تنرفع إلى «${KIND_AR[mKind]}» · المجلد: ${mFolder === "*" || !mFolder ? "عام" : mFolder}${mKind === "menu" || mKind === "venue" ? " · الصور تنضغط تلقائياً للسرعة" : ""}</span>
        <div class="progress" hidden><i></i></div></label>
      <div class="mgrid" style="margin-top:16px">${list.length ? list.map(m => html`<div class="mcard" data-m="${m.id}">
          <div class="mthumb">${m.kind === "docs" ? html`<div class="doc">${/pdf/.test(m.mime || "") ? "PDF" : "صورة"}<br>${kb(m.bytes)}</div>` : m.kind === "video" ? html`<video src="${m.url}" muted preload="metadata"></video>` : thumb(m.id)}</div>
          <div class="mmeta"><b>${m.alt_ar || m.id}</b><span>${m.folder || "عام"} · ${usage[m.id] ? "مستخدمة " + usage[m.id] : "غير مستخدمة"}</span></div>
          <div class="acts"><button class="btn icon" data-ma="edit" title="تعديل">${ico("edit")}</button>
            ${m.kind === "docs" ? html`<button class="btn icon" data-ma="open" title="فتح">${ico("eye")}</button>` : html`<button class="btn icon" data-ma="copy" title="نسخ الرابط">${ico("link")}</button>`}
            <button class="btn icon" data-ma="del" title="حذف">${ico("trash")}</button></div></div>`) : html`<p class="empty" style="grid-column:1/-1">ما فيه ملفات هنا</p>`}</div>
    </div>`);

  el.onclick = async e => {
    const k = e.target.closest("[data-k]"); if (k) { mKind = k.dataset.k; mFolder = "*"; return VIEWS.media(el); }
    const f = e.target.closest("[data-f]"); if (f) { mFolder = f.dataset.f; return VIEWS.media(el); }
    if (e.target.closest("#new-f")) {
      return modal("مجلد جديد", html`<div class="f"><label>اسم المجلد</label><input type="text" name="n" required placeholder="مثلاً: عروض رمضان"></div><p class="hint">المجلد يظهر أول ما ترفع فيه ملف.</p>`,
        { submit: "إنشاء", onSubmit: async fm => { const n = fm.n.value.trim(); if (!n) return false; mFolder = n; VIEWS.media(el); return true; } });
    }
    const card = e.target.closest("[data-m]"), a = e.target.closest("[data-ma]"); if (!card || !a) return;
    const m = S.media.find(x => x.id === card.dataset.m);
    if (a.dataset.ma === "open") return openDoc(m.path, a);
    if (a.dataset.ma === "copy") { const u = new URL(m.url, location.href).href; navigator.clipboard?.writeText(u); return toast("انتسخ الرابط", "ok"); }
    if (a.dataset.ma === "edit") return editMedia(m, el);
    if (a.dataset.ma === "del") {
      if (usage[m.id]) return toast(`الملف مستخدم في ${usage[m.id]} مكان — شيله منها أول`, "bad");
      if (!(await confirmBox("حذف الملف", "يحذف من المكتبة ومن التخزين نهائياً."))) return;
      await busy(a, async () => {
        await api.remove("media", `id=eq.${enc(m.id)}`);
        if (m.bucket && m.path) { try { await api.removeObj(m.bucket, m.path); } catch (err) { /* row is gone; storage cleanup is best effort */ } }
        S.media = S.media.filter(x => x.id !== m.id); toast("انحذف", "ok"); VIEWS.media(el);
      });
    }
  };
  $("#mq").oninput = e => { mQ = e.target.value.toLowerCase(); clearTimeout(VIEWS.media.t); VIEWS.media.t = setTimeout(() => { VIEWS.media(el); const q = $("#mq"); q.focus(); q.setSelectionRange(q.value.length, q.value.length); }, 250); };
  const drop = $("#drop");
  ["dragenter", "dragover"].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.add("over"); }));
  ["dragleave", "drop"].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.remove("over"); }));
  drop.addEventListener("drop", e => doUploads(Array.from(e.dataTransfer.files || []), el));
  $("#mup").onchange = e => doUploads(Array.from(e.target.files || []), el);
};
async function doUploads(files, el) {
  if (!files.length) return;
  const bar = $("#drop .progress"), fill = $("#drop .progress i"); bar.hidden = false;
  let done = 0, failed = 0;
  for (const f of files) {
    try { await uploadMedia(f, mKind, mFolder === "*" ? "" : mFolder); } catch (e) { failed++; toast(errText(e), "bad"); }
    done++; fill.style.width = (done / files.length * 100) + "%";
  }
  toast(`انرفع ${done - failed} من ${files.length}`, failed ? "bad" : "ok");
  VIEWS.media(el);
}
function usageMap() {
  const u = {};
  const add = id => { if (id) u[id] = (u[id] || 0) + 1; };
  S.items.forEach(i => (i.images || []).forEach(add));
  const st = S.settings || {}, h = st.home || {};
  add(h.hero && h.hero.image); (h.space || []).forEach(x => add(x.img)); (h.gallery || []).forEach(x => add(x.img));
  add(st.loyalty && st.loyalty.stamp_full); add(st.loyalty && st.loyalty.stamp_empty);
  ["logo", "og", "hero-800"].forEach(add);
  return u;
}
function editMedia(m, el) {
  const kinds = m.kind === "docs" ? ["docs"] : ["menu", "venue", "brand", "video"].filter(k => m.kind === "video" ? k === "video" : k !== "video");
  modal("تعديل الملف", html`
    ${m.kind !== "docs" && m.kind !== "video" ? html`<div style="max-width:220px;border-radius:14px;overflow:hidden">${thumb(m.id)}</div>` : ""}
    <div class="bi"><div class="f"><label>الاسم / الوصف بالعربي</label><input type="text" name="alt_ar" value="${m.alt_ar}"></div>
      <div class="f"><label>بالإنجليزي</label><input type="text" name="alt_en" value="${m.alt_en}" dir="ltr"></div></div>
    <div class="bi"><div class="f"><label>المجلد</label><input type="text" name="folder" value="${m.folder}" list="fl"><datalist id="fl">${Array.from(new Set(S.media.map(x => x.folder).filter(Boolean))).map(f => html`<option value="${f}">`)}</datalist></div>
      <div class="f"><label>النوع</label><select name="kind">${kinds.map(k => html`<option value="${k}" ${k === m.kind ? "selected" : ""}>${KIND_AR[k]}</option>`)}</select></div></div>
    <p class="hint">المعرّف: <span class="ltr">${m.id}</span> · ${kb(m.bytes)}${m.width ? ` · ${m.width}×${m.height}` : ""} · ${fmtDate(m.created_at)}${m.created_by_name ? " · " + m.created_by_name : ""}</p>`,
    { onSubmit: async f => {
      Object.assign(m, await api.update("media", `id=eq.${enc(m.id)}`, { alt_ar: f.alt_ar.value.trim(), alt_en: f.alt_en.value.trim(), folder: f.folder.value.trim(), kind: f.kind.value }));
      toast("انحفظ", "ok"); VIEWS.media(el); return true;
    } });
}

/* ---------- site content ---------- */
let draft = null;
const SECTIONS = [
  { id: "maint", t: "وضع الصيانة", paths: ["maint"], render: d => html`
      <label class="check"><span class="switch"><input type="checkbox" data-p="maint.on" data-t="bool" ${d.maint?.on ? "checked" : ""}></span> الموقع تحت الصيانة (الزوار يشوفون هذي الشاشة)</label>
      ${bi("maint.title", "العنوان", d)}${bi("maint.body", "النص", d, true)}` },
  { id: "langs", t: L("لغة الموقع", "Site language"), paths: ["langs"], render: d => html`<div data-notr>
      <div class="f" style="max-width:340px"><label>${L("الزوار يشوفون الموقع بـ", "Visitors see the site in")}</label>
        <select data-p="langs">${[["both", L("عربي وإنجليزي (الزائر يختار)", "Arabic and English (visitor chooses)")], ["ar", L("عربي فقط", "Arabic only")], ["en", L("إنجليزي فقط", "English only")]].map(o => html`<option value="${o[0]}" ${(d.langs || "both") === o[0] ? "selected" : ""}>${o[1]}</option>`)}</select></div>
      <p class="hint" style="margin:8px 0 0">${L("لو اخترت لغة وحدة يختفي زر تغيير اللغة من الموقع وصفحة الهدايا. لوحة التحكم ما تتأثر.", "With one language, the language button disappears from the site and the gift page. This panel is not affected.")}</p></div>` },
  { id: "hero", t: "الواجهة الرئيسية", paths: ["home.hero"], render: d => html`
      ${biK("home.hero", "title", "العنوان الكبير", d)}${biK("home.hero", "sub", "السطر التعريفي", d, true)}
      ${imgField("home.hero.image", "صورة الواجهة", d)}` },
  { id: "about", t: "عن pressio", paths: ["home.about", "home.points"], render: d => html`
      ${bi("home.about", "النبذة", d, true)}
      ${listEd("home.points", "النقاط", d, (p, n) => html`${bi(`home.points.${n}`, "العنوان", d)}${biD(`home.points.${n}`, "الوصف", d)}`, { ar: "", en: "", dar: "", den: "" })}` },
  { id: "space", t: "المكان", paths: ["home.space"], render: d => listEd("home.space", "صور المكان", d, (p, n) => html`${imgField(`home.space.${n}.img`, "الصورة", d)}${bi(`home.space.${n}`, "التعليق", d)}`, { img: "", ar: "", en: "" }) },
  { id: "gallery", t: "لقطات من يومنا", paths: ["home.gallery"], render: d => listEd("home.gallery", "الصور", d, (p, n) => html`${imgField(`home.gallery.${n}.img`, "الصورة", d)}${bi(`home.gallery.${n}`, "التعليق", d)}`, { img: "", ar: "", en: "" }) },
  { id: "delivery", t: "التوصيل", paths: ["home.delivery"], render: d => listEd("home.delivery", "منصات التوصيل", d, (p, n) => html`${bi(`home.delivery.${n}`, "الاسم", d)}${biD(`home.delivery.${n}`, "وصف قصير", d)}
      ${txt(`home.delivery.${n}.url`, "رابط صفحتكم في المنصة", d, "url", "https://…")}`, { ar: "", en: "", dar: "", den: "", url: "" }) },
  { id: "info", t: "معلومات الزيارة", paths: ["home.info"], render: d => html`
      ${bi("home.info.area", "المنطقة (تطلع في الواجهة: نشوفك في …)", d)}
      ${bi("home.info.addr", "العنوان الكامل", d)}
      <div class="f"><span class="lbl">أوقات الدوام لكل يوم</span>
        <p class="hint">إذا وقت السكّر بعد منتصف الليل (مثلاً ١ الفجر) اكتبه عادي 01:00 — الموقع يفهم إنه اليوم الثاني. الموقع يحسب «مفتوح الحين» من هذا الجدول.</p>
        <div class="wk">${[1, 2, 3, 4, 5, 6, 0].map(n => html`<div class="wk__row"><b>${DAYS_AR[n]}</b>
          <input type="time" data-p="home.info.week.${n}.from" value="${getPath(d, `home.info.week.${n}.from`) ?? ""}" dir="ltr" aria-label="${DAYS_AR[n]} من">
          <span>–</span>
          <input type="time" data-p="home.info.week.${n}.to" value="${getPath(d, `home.info.week.${n}.to`) ?? ""}" dir="ltr" aria-label="${DAYS_AR[n]} إلى">
          ${chk(`home.info.week.${n}.closed`, "مسكّر", d)}</div>`)}</div></div>
      ${bi("home.info.hours_note", "ملاحظة تحت الأوقات (اختياري)", d)}
      ${bi("home.info.hours", "الأوقات كنص (تُستخدم بس إذا الجدول فاضي)", d)}
      <div class="bi">${txt("home.info.phone", "الهاتف", d, "tel")}${txt("home.info.ig", "إنستغرام", d, "text", "@pressio.ae")}</div>
      <div class="bi">${txt("home.info.map", "رابط Google Maps", d, "url", "https://maps.app.goo.gl/…")}${txt("home.info.whatsapp", "واتساب (اختياري)", d, "tel")}</div>
      <div class="bi">${num("home.info.rating.value", "تقييم Google (مثلاً 5.0)", d)}${num("home.info.rating.count", "عدد التقييمات", d)}</div>
      ${txt("home.info.rating.url", "رابط التقييمات (اختياري — الافتراضي رابط الخريطة)", d, "url")}
      ${listEd("home.info.features", "الخدمات (جلسات داخلية، درايف ثرو، مواقف…)", d, (p, n) => bi(`home.info.features.${n}`, "الخدمة", d), { ar: "", en: "" })}` },
  { id: "loyalty", t: "برنامج الولاء", paths: ["loyalty"], render: d => html`
      ${txt("loyalty.url", "رابط الانضمام", d, "url")}${bi("loyalty.title", "العنوان", d)}${bi("loyalty.body", "الشرح", d, true)}
      ${bi("loyalty.cta", "نص الزر", d)}${bi("loyalty.scan", "تحت البطاقة", d)}
      ${listEd("loyalty.steps", "الخطوات", d, (p, n) => html`${bi(`loyalty.steps.${n}`, "الخطوة", d)}${biD(`loyalty.steps.${n}`, "الشرح", d)}`, { ar: "", en: "", dar: "", den: "" })}` },
  { id: "brand", t: "الهوية والعملة", paths: ["brand", "cur"], render: d => html`
      <div class="bi">${txt("brand.tagline", "السطر تحت الشعار", d)}${txt("brand.foot", "جملة الفوتر", d)}</div>
      ${bi("cur", "العملة", d)}` },
  { id: "rf", t: "خانات التقرير اليومي", paths: ["report_fields"], render: d => html`
      <p class="hint">الخانات الإضافية اللي يعبّيها الموظف كل يوم (طرق دفع، منصات توصيل…). الخانة الموقوفة تختفي من الفورم الجديد بس تبقى في التقارير القديمة.</p>
      ${listEd("report_fields", "الخانات", d, (p, n) => html`
        <div class="bi">${txt(`report_fields.${n}.ar`, "الاسم بالعربي", d)}${txt(`report_fields.${n}.en`, "بالإنجليزي", d)}</div>
        <div class="bi">${sel(`report_fields.${n}.kind`, "النوع", d, [["amount", "مبلغ"], ["number", "رقم"], ["text", "نص"], ["bool", "نعم / لا"]])}
          ${sel(`report_fields.${n}.group`, "المجموعة", d, [["card", "دفع بالبطاقة"], ["delivery", "منصة توصيل"], ["other", "أخرى"]])}</div>
        <div class="row">${chk(`report_fields.${n}.in_sales`, "يدخل في إجمالي المبيعات", d)}${chk(`report_fields.${n}.active`, "فعّالة", d)}</div>`,
        { key: "", ar: "", en: "", kind: "amount", group: "other", in_sales: true, active: true })}` }
];
const DAYS_AR = ["الأحد", "الإثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];
const bi = (p, label, d, area = false) => html`<div class="bi">${field(p + ".ar", label + " — عربي", d, area)}${field(p + ".en", label + " — English", d, area, "ltr")}</div>`;
const biK = (p, k, label, d, area = false) => html`<div class="bi">${field(`${p}.${k}_ar`, label + " — عربي", d, area)}${field(`${p}.${k}_en`, label + " — English", d, area, "ltr")}</div>`;
const biD = (p, label, d) => html`<div class="bi">${field(p + ".dar", label + " — عربي", d, true)}${field(p + ".den", label + " — English", d, true, "ltr")}</div>`;
const field = (p, label, d, area, dir) => html`<div class="f"><label>${label}</label>${area
  ? html`<textarea data-p="${p}" ${dir ? raw(`dir="${dir}"`) : ""}>${getPath(d, p) ?? ""}</textarea>`
  : html`<input type="text" data-p="${p}" value="${getPath(d, p) ?? ""}" ${dir ? raw(`dir="${dir}"`) : ""}>`}</div>`;
const txt = (p, label, d, type = "text", ph = "") => html`<div class="f"><label>${label}</label><input type="${type}" data-p="${p}" value="${getPath(d, p) ?? ""}" placeholder="${ph}" ${["url", "tel"].includes(type) ? raw('dir="ltr"') : ""}></div>`;
const num = (p, label, d) => html`<div class="f"><label>${label}</label><input type="number" data-p="${p}" data-t="num" value="${getPath(d, p) ?? ""}" class="num"></div>`;
const chk = (p, label, d) => html`<label class="check"><input type="checkbox" data-p="${p}" data-t="bool" ${getPath(d, p) ? "checked" : ""}> ${label}</label>`;
const sel = (p, label, d, opts) => html`<div class="f"><label>${label}</label><select data-p="${p}">${opts.map(([v, t]) => html`<option value="${v}" ${getPath(d, p) === v ? "selected" : ""}>${t}</option>`)}</select></div>`;
const imgField = (p, label, d) => html`<div class="f"><label>${label}</label><div class="imgpick"><div class="th">${thumb(getPath(d, p))}</div>
  <button type="button" class="btn sm" data-pick="${p}">${ico("media")} اختر من المكتبة</button><span class="hint ltr">${getPath(d, p) || ""}</span></div></div>`;
function listEd(p, label, d, rowFn, blank) {
  const arr = getPath(d, p) || [];
  return html`<div class="f"><span class="lbl">${label}</span><div class="lst">${arr.map((x, n) => html`<div class="lst__row">
      <div class="lst__bar"><span class="n">#${n + 1}</span>
        <button type="button" class="btn icon" data-lm="up" data-l="${p}" data-n="${n}" ${n ? "" : "disabled"}>${ico("up")}</button>
        <button type="button" class="btn icon" data-lm="down" data-l="${p}" data-n="${n}" ${n < arr.length - 1 ? "" : "disabled"}>${ico("down")}</button>
        <button type="button" class="btn icon" data-lm="del" data-l="${p}" data-n="${n}">${ico("trash")}</button></div>
      ${rowFn(x, n)}</div>`)}
    <button type="button" class="btn sm" data-lm="add" data-l="${p}" data-blank='${raw(esc(JSON.stringify(blank)))}'>${ico("plus")} إضافة</button></div></div>`;
}

VIEWS.content = async el => {
  draft = clone(S.settings);
  put(el, html`${head("محتوى الموقع", "كل نص وصورة في الموقع — احفظ كل قسم لحاله")}
    <div class="grid" style="grid-template-columns:minmax(0,1fr)">${SECTIONS.map(s => html`<section class="card" data-s="${s.id}"></section>`)}</div>`);
  SECTIONS.forEach(s => paintSection(s, el));
  el.oninput = el.onchange = e => {
    const x = e.target.closest("[data-p]"); if (!x) return;
    let v = x.type === "checkbox" ? x.checked : x.value;
    if (x.dataset.t === "num") v = x.value === "" ? null : Number(x.value);
    setPath(draft, x.dataset.p, v);
    const sec = x.closest("[data-s]"); if (sec) sec.querySelector("[data-save]").classList.add("primary");
  };
  el.onclick = async e => {
    const sec = e.target.closest("[data-s]"); if (!sec) return;
    const s = SECTIONS.find(x => x.id === sec.dataset.s);
    const lm = e.target.closest("[data-lm]");
    if (lm) {
      const arr = getPath(draft, lm.dataset.l) || []; const n = +lm.dataset.n;
      if (lm.dataset.lm === "add") arr.push(JSON.parse(lm.dataset.blank));
      if (lm.dataset.lm === "del") arr.splice(n, 1);
      if (lm.dataset.lm === "up" && n > 0) [arr[n - 1], arr[n]] = [arr[n], arr[n - 1]];
      if (lm.dataset.lm === "down" && n < arr.length - 1) [arr[n + 1], arr[n]] = [arr[n], arr[n + 1]];
      setPath(draft, lm.dataset.l, arr); paintSection(s, el, true); return;
    }
    const pk = e.target.closest("[data-pick]");
    if (pk) { const id = await pickMedia(); if (id) { setPath(draft, pk.dataset.pick, id); paintSection(s, el, true); } return; }
    const sv = e.target.closest("[data-save]");
    if (sv) {
      if (s.id === "rf") (getPath(draft, "report_fields") || []).forEach(f => { if (!f.key) f.key = slug(f.en || f.ar) || "f" + uid(); });
      await busy(sv, async () => { await saveSettingsPart(s.paths, draft); draft = Object.assign(clone(S.settings), draft); toast("انحفظ «" + s.t + "»", "ok"); paintSection(s, el); });
    }
  };
};
function paintSection(s, el, dirty = false) {
  const box = $(`[data-s="${s.id}"]`, el);
  put(box, html`<div class="row between" style="margin-bottom:12px"><h2>${s.t}</h2><button class="btn sm ${dirty ? "primary" : ""}" data-save>حفظ</button></div><div class="grid">${s.render(draft)}</div>`);
}

/* ---------- invoices ---------- */
const INV_CATS = [["raw", "مواد خام"], ["drinks", "مشروبات وحليب"], ["bakery", "مخبوزات وحلا"], ["packaging", "تغليف"], ["ops", "تشغيل وخدمات"], ["maint", "صيانة"], ["other", "أخرى"]];
const INV_CAT_AR = Object.fromEntries(INV_CATS);
const ST_AR = { pending: ["بانتظار المراجعة", "warn"], approved: ["مقبولة", "ok"], rejected: ["مرفوضة", "bad"] };
let invF = { status: "", from: "", to: "", q: "" };
VIEWS.invoices = async el => {
  let qs = "select=*&order=created_at.desc&limit=300";
  if (invF.status) qs += `&status=eq.${invF.status}`;
  if (invF.from) qs += `&invoice_date=gte.${invF.from}`;
  if (invF.to) qs += `&invoice_date=lte.${invF.to}`;
  if (invF.q) qs += `&supplier=ilike.*${enc(invF.q)}*`;
  const rows = await api.select("invoices", qs);
  const sum = rows.reduce((a, r) => a + Number(r.total || 0), 0);
  const all = can("inv_review") || can("view_all"), rev = can("inv_review"), up = can("inv_upload");
  put(el, html`${head("الفواتير", rev ? "كل فواتير الفريق — راجع واقبل أو ارفض" : all ? "كل فواتير الفريق — عرض فقط" : "الفواتير اللي رفعتها — بعد الإرسال ما تنعدّل")}
    ${up ? html`<details class="card" ${rows.length ? "" : "open"} id="newinv"><summary style="cursor:pointer;font-weight:600">${ico("plus")} فاتورة جديدة</summary>
      <form id="invf" class="grid" style="margin-top:14px" novalidate>
        <div class="f"><label>صورة الفاتورة أو PDF *</label><input type="file" name="file" accept="image/*,application/pdf" capture="environment" required></div>
        <div class="aibox" id="aibox" hidden>
          <div class="aibox__prev" id="aiprev"></div>
          <div class="aibox__body">
            <button type="button" class="btn ai" id="aigo">${ico("spark")} <span>تعبئة تلقائية بالذكاء الاصطناعي</span></button>
            <p class="hint" id="aimsg">يقرأ الفاتورة ويعبّي الخانات تحت — وأنت تتأكد منها قبل الإرسال.</p>
            <div class="aibar" id="aibar" hidden><i></i></div>
            <details class="aitext" id="aitext" hidden><summary>النص اللي انقرأ من الفاتورة</summary><pre dir="auto" data-notr></pre></details>
          </div>
        </div>
        <div class="bi"><div class="f"><label>المورّد</label><input type="text" name="supplier" list="sup"></div>
          <div class="f"><label>رقم الفاتورة</label><input type="text" name="invoice_no" dir="ltr"></div></div>
        <div class="bi"><div class="f"><label>تاريخ الفاتورة</label><input type="date" name="invoice_date" value="${today()}"></div>
          <div class="f"><label>المبلغ الإجمالي (مع الضريبة)</label><input type="number" name="total" step="0.01" min="0" class="num"></div></div>
        <div class="bi"><div class="f"><label>التصنيف</label><select name="category">${INV_CATS.map(([v, t]) => html`<option value="${v}">${t}</option>`)}</select></div>
          <div class="f"><label>ملاحظات</label><input type="text" name="notes"></div></div>
        <datalist id="sup">${Array.from(new Set(rows.map(r => r.supplier).filter(Boolean))).map(s => html`<option value="${s}">`)}</datalist>
        <div class="row end"><button class="btn primary" type="submit">${ico("upl")} إرسال الفاتورة</button></div>
      </form></details>` : ""}
    <div class="card"><div class="row" style="margin-bottom:12px">
      <select id="fs" style="max-width:180px"><option value="">كل الحالات</option>${Object.entries(ST_AR).map(([k, v]) => html`<option value="${k}" ${invF.status === k ? "selected" : ""}>${v[0]}</option>`)}</select>
      <input type="date" id="ff" value="${invF.from}" style="max-width:170px" title="من"><input type="date" id="ft" value="${invF.to}" style="max-width:170px" title="إلى">
      <input type="search" id="fq" value="${invF.q}" placeholder="المورّد…" style="max-width:180px"><button class="btn sm" id="fgo">تطبيق</button>
      <span class="sp"></span><span class="hint">${rows.length} فاتورة · المجموع <b class="num">${fmtMoney(sum)}</b></span></div>
      ${rows.length ? html`<div class="tbl-wrap"><table><thead><tr><th>التاريخ</th><th>المورّد</th><th>الرقم</th><th>التصنيف</th><th>المبلغ</th>${all ? html`<th>رفعها</th>` : ""}<th>الحالة</th><th></th></tr></thead>
        <tbody>${rows.map(r => html`<tr data-r="${r.id}"><td>${fmtDay(r.invoice_date || r.created_at.slice(0, 10))}</td><td class="wrap">${r.supplier || "—"}${r.notes ? html`<br><span class="hint">${r.notes}</span>` : ""}</td>
          <td class="num">${r.invoice_no || "—"}</td><td>${INV_CAT_AR[r.category] || "—"}</td><td class="num">${fmtMoney(r.total)}</td>
          ${all ? html`<td>${r.created_by_name || "—"}</td>` : ""}<td><span class="pill ${ST_AR[r.status][1]}" title="${r.reviewed_by_name ? "بواسطة " + r.reviewed_by_name + " · " + fmtDate(r.reviewed_at) : ""}">${ST_AR[r.status][0]}</span>${r.reviewed_by_name ? html`<br><span class="hint">${r.reviewed_by_name}</span>` : ""}</td>
          <td><div class="row" style="flex-wrap:nowrap">${r.file_path ? html`<button class="btn sm" data-open="${r.file_path}">${ico("eye")} الملف</button>` : ""}
            ${rev && r.status !== "approved" ? html`<button class="btn sm ok" data-st="approved">قبول</button>` : ""}
            ${rev && r.status !== "rejected" ? html`<button class="btn sm danger" data-st="rejected">رفض</button>` : ""}</div></td></tr>`)}</tbody></table></div>`
        : html`<p class="empty">ما فيه فواتير${invF.status || invF.from || invF.to || invF.q ? " بهذي الفلاتر" : " بعد"}</p>`}</div>`);

  $("#fgo").onclick = () => { invF = { status: $("#fs").value, from: $("#ff").value, to: $("#ft").value, q: $("#fq").value.trim() }; VIEWS.invoices(el); };
  el.onclick = async e => {
    const o = e.target.closest("[data-open]"); if (o) return openDoc(o.dataset.open, o);
    const st = e.target.closest("[data-st]");
    if (st) {
      const id = st.closest("[data-r]").dataset.r, ok = st.dataset.st === "approved";
      if (ok) return busy(st, async () => { await api.rpc("review_invoice", { p_id: id, p_status: "approved" }); toast("انقبلت", "ok"); VIEWS.invoices(el); });
      modal("رفض الفاتورة", html`<div class="f"><label>السبب (يوصل للي رفعها)</label><input type="text" name="n" placeholder="مثلاً: الصورة مب واضحة"></div>`,
        { submit: "رفض", onSubmit: async f => { await api.rpc("review_invoice", { p_id: id, p_status: "rejected", p_note: f.n.value.trim() ? "سبب الرفض: " + f.n.value.trim() : null }); toast("انرفضت", "ok"); VIEWS.invoices(el); return true; } });
    }
  };
  if ($("#invf")) invAutoFill($("#invf"), rows);
  if ($("#invf")) $("#invf").onsubmit = async e => {
    e.preventDefault(); const f = e.target;
    const file = f.file.files[0]; if (!file) return toast("أرفق صورة الفاتورة أو PDF", "bad");
    await busy($('button[type=submit]', f), async () => {
      const month = (f.invoice_date.value || today()).slice(0, 7);
      const doc = await uploadDoc(file, `invoices/${month}`, `invoices/${month}`, (f.supplier.value.trim() || "فاتورة") + " " + (f.invoice_no.value.trim() || ""));
      await api.insert("invoices", { created_by: api.sess.uid, supplier: f.supplier.value.trim() || null, invoice_no: f.invoice_no.value.trim() || null,
        invoice_date: f.invoice_date.value || null, total: f.total.value === "" ? null : Number(f.total.value), category: f.category.value, notes: f.notes.value.trim() || null, file_path: doc.path });
      toast("انرسلت الفاتورة", "ok"); VIEWS.invoices(el);
    });
  };
};

/* Gemini reader on the server (supabase/functions/doc-ai). The key never reaches the browser.
   Throws Error("no_key") until the owner adds GEMINI_API_KEY in Supabase. */
async function docAI(file, kind, extra = {}) {
  const prep = await window.PressioInvoiceAI.prepare(file);
  let r;
  try {
    r = await xfetch(`${C.url}/functions/v1/doc-ai`, { method: "POST",
      headers: { apikey: C.key, Authorization: `Bearer ${await api.token()}`, "Content-Type": "application/json" },
      body: JSON.stringify({ kind, mime: prep.mime, data: prep.data, ...extra }) }, 60000);
  } catch (e) { throw new Error("net"); }
  const j = await r.json().catch(() => ({}));
  if (r.status === 404) throw new Error("no_fn");
  if (!r.ok || !j.ok) throw new Error(j.error || "ai");
  return j.fields || {};
}
const AI_ERR = {
  no_key: "القراءة بالذكاء الاصطناعي تحتاج مفتاح Gemini — المالك يضيفه مرة وحدة في Supabase.",
  bad_key: "مفتاح Gemini غير صحيح — المالك يتأكد منه في Supabase.",
  no_fn: "خدمة القراءة مب مفعّلة على السيرفر بعد.",
  busy: "Gemini مشغول الحين (وصلنا حد الاستخدام المجاني لهالدقيقة) — جرّب بعد دقيقة.",
  net: "تعذّر الاتصال — تأكد من الإنترنت وجرّب مرة ثانية.",
  size: "الملف كبير — صوّر الورقة بس أو ارفع ملف أصغر من ٦ ميغا.",
  type: "نوع الملف مب مدعوم — ارفع صورة أو PDF."
};

/* invoice auto-fill: Gemini on the server first; if it isn't available, the free reader on this device (assets/inv-ai.js) */
function invAutoFill(f, rows) {
  const box = $("#aibox", f), prev = $("#aiprev", f), go = $("#aigo", f), msg = $("#aimsg", f), bar = $("#aibar", f), txt = $("#aitext", f);
  const fields = ["supplier", "invoice_no", "invoice_date", "total", "category", "notes"];
  const unmark = () => fields.forEach(n => f[n].closest(".f").classList.remove("ai-filled"));
  fields.forEach(n => f[n].addEventListener("input", () => f[n].closest(".f").classList.remove("ai-filled")));
  let url = "";
  f.file.addEventListener("change", () => {
    const file = f.file.files[0]; unmark();
    if (url) { URL.revokeObjectURL(url); url = ""; }
    if (!file) { box.hidden = true; return; }
    box.hidden = false; bar.hidden = true; txt.hidden = true; go.disabled = false; box.classList.remove("is-busy", "is-done");
    msg.textContent = "يقرأ الفاتورة ويعبّي الخانات تحت — وأنت تتأكد منها قبل الإرسال.";
    if (/^image\//.test(file.type)) { url = URL.createObjectURL(file); put(prev, html`<img src="${url}" alt="">`); }
    else put(prev, html`<span class="aibox__pdf">PDF</span>`);
  });
  const STEP = { cloud: "Gemini يقرأ الفاتورة…", pdf: "نفتح ملف الـ PDF…", engine: "نجهّز قارئ الفواتير… (أول مرة بس ياخذ شوي)", read: "نقرأ الفاتورة…", parse: "نرتّب البيانات…" };
  go.onclick = async () => {
    const file = f.file.files[0]; if (!file) return toast("أرفق صورة الفاتورة أو PDF أول", "bad");
    if (!window.PressioInvoiceAI) return toast("قارئ الفواتير ما تحمّل — حدّث الصفحة", "bad");
    go.disabled = true; box.classList.add("is-busy"); box.classList.remove("is-done"); bar.hidden = false; unmark();
    const setP = (stage, p) => {
      const pct = stage === "cloud" ? 35 : stage === "engine" ? 5 + p * 25 : stage === "read" ? 30 + p * 65 : stage === "parse" ? 100 : 3;
      $("i", bar).style.width = Math.round(pct) + "%";
      msg.textContent = STEP[stage] + (stage === "read" ? " " + Math.round(p * 100) + "٪" : "");
    };
    const names = Array.from(new Set(rows.map(r => r.supplier).filter(Boolean)));
    const catOf = {}; rows.forEach(r => { if (r.supplier && r.category && !catOf[r.supplier]) catOf[r.supplier] = r.category; });
    try {
      let r, text = "", via = "gemini";
      try {
        setP("cloud", .3);
        const g = await docAI(file, "invoice", { suppliers: names });
        r = { supplier: g.supplier || "", invoice_no: g.invoice_no || "", invoice_date: /^\d{4}-\d{2}-\d{2}$/.test(g.invoice_date || "") ? g.invoice_date : "",
          total: typeof g.total === "number" ? g.total : null, category: g.category && g.category !== "other" ? g.category : "", trn: (g.supplier_trn || "").replace(/\D/g, "") };
        if (!r.category && r.supplier && catOf[r.supplier]) r.category = catOf[r.supplier];
        text = "";
      } catch (ge) {
        if (!/no_key|bad_key|no_fn|net|busy|ai|server/.test(ge.message || "")) throw ge;
        via = "local";
        const res = await window.PressioInvoiceAI.read(file, { names, catOf }, setP);
        r = res.fields; text = res.text;
      }
      let n = 0;
      const set = (name, v) => { if (v == null || v === "") return; f[name].value = v; f[name].closest(".f").classList.add("ai-filled"); n++; };
      set("supplier", r.supplier); set("invoice_no", r.invoice_no); set("invoice_date", r.invoice_date);
      set("total", r.total != null ? r.total.toFixed(2) : "");
      if (r.category && INV_CAT_AR[r.category]) set("category", r.category);
      if (r.trn && !f.notes.value.trim()) set("notes", "TRN المورّد: " + r.trn);
      put($("pre", txt), text.trim() || "—"); txt.hidden = !text.trim();
      box.classList.remove("is-busy"); box.classList.add("is-done");
      msg.textContent = n ? `عبّينا ${n} خانات ✓ — راجع الخانات المظلّلة وصحّح أي شي قبل ما ترسل.` : "ما قدرنا نطلّع بيانات واضحة — جرّب صورة أوضح (قريبة ومستقيمة) أو عبّيها بيدك.";
      box.dataset.via = via;
      const first = $(".ai-filled input, .ai-filled select", f); if (first) first.scrollIntoView({ block: "center", behavior: "smooth" });
    } catch (e) {
      box.classList.remove("is-busy");
      msg.textContent = AI_ERR[e.message] || (/load/.test(e.message || "") ? "تعذّر تحميل قارئ الفواتير — تأكد من الإنترنت وجرّب مرة ثانية." : "ما قدرنا نقرأ الملف — جرّب صورة ثانية أو عبّيها بيدك.");
    } finally { go.disabled = false; setTimeout(() => { bar.hidden = true; }, 800); }
  };
}

/* daily report auto-fill from a photo of the (handwritten) sheet — Gemini on the server */
function reportAutoFill(f, fields, state, redraw) {
  const box = $("#raibox", f), prev = $("#raiprev", f), go = $("#raigo", f), msg = $("#raimsg", f), bar = $("#raibar", f);
  const HINT = "Gemini يقرأ الورقة حتى لو مكتوبة بخط اليد ويعبّي الخانات تحت — وأنت تتأكد منها قبل الإرسال.";
  const unmark = () => $$(".f.ai-filled, .rows.ai-filled", f).forEach(x => x.classList.remove("ai-filled"));
  f.addEventListener("input", e => { const w = e.target.closest(".f, .rows"); if (w) w.classList.remove("ai-filled"); });
  let url = "";
  f.file.addEventListener("change", () => {
    const file = f.file.files[0]; unmark();
    if (url) { URL.revokeObjectURL(url); url = ""; }
    if (!file) { box.hidden = true; return; }
    box.hidden = false; bar.hidden = true; go.disabled = false; box.classList.remove("is-busy", "is-done"); msg.textContent = HINT;
    if (/^image\//.test(file.type)) { url = URL.createObjectURL(file); put(prev, html`<img src="${url}" alt="">`); }
    else put(prev, html`<span class="aibox__pdf">PDF</span>`);
  });
  go.onclick = async () => {
    const file = f.file.files[0]; if (!file) return;
    if (!window.PressioInvoiceAI) return toast("قارئ الملفات ما تحمّل — حدّث الصفحة", "bad");
    go.disabled = true; box.classList.add("is-busy"); box.classList.remove("is-done"); bar.hidden = false; unmark();
    $("i", bar).style.width = "35%"; msg.textContent = "Gemini يقرأ ورقة التقرير…";
    try {
      const g = await docAI(file, "report", { fields: fields.map(x => ({ key: x.key, ar: x.ar, en: x.en, kind: x.kind })) });
      $("i", bar).style.width = "100%";
      let n = 0;
      const num = v => typeof v === "number" && isFinite(v) ? v : null;
      const set = (name, v) => { if (v == null || v === "" || !f[name]) return; f[name].value = v; f[name].closest(".f").classList.add("ai-filled"); n++; };
      if (/^\d{4}-\d{2}-\d{2}$/.test(g.report_date || "")) set("report_date", g.report_date);
      set("orders_count", num(g.orders_count)); set("cash", num(g.cash)); set("open_float", num(g.open_float)); set("drawer_count", num(g.drawer_count));
      const ex = g.extras || {};
      fields.forEach(fd => {
        const v = ex[fd.key]; if (v == null) return;
        set("x_" + fd.key, fd.kind === "bool" ? (v ? "1" : "0") : fd.kind === "text" ? String(v) : num(v));
      });
      const exps = (g.expenses || []).filter(x => x && (x.desc || num(x.amount) != null)).map(x => ({ desc: String(x.desc || ""), amount: num(x.amount) ?? "", cash: x.cash !== false }));
      const wst = (g.waste || []).filter(x => x && x.item).map(x => ({ item: String(x.item), qty: num(x.qty) ?? "", reason: String(x.reason || "") }));
      if (exps.length) { state.expenses = exps; n += exps.length; }
      if (wst.length) { state.waste = wst; n += wst.length; }
      if (g.notes && !f.notes.value.trim()) set("notes", String(g.notes).slice(0, 500));
      redraw();
      if (exps.length) $("#exp", f).classList.add("rows", "ai-filled");
      if (wst.length) $("#wst", f).classList.add("rows", "ai-filled");
      box.classList.remove("is-busy"); box.classList.add("is-done");
      msg.textContent = n ? `عبّينا ${n} خانات ✓ — راجع الخانات المظلّلة وصحّح أي شي قبل ما ترسل.` : "ما قدرنا نطلّع بيانات واضحة — جرّب صورة أوضح (قريبة ومستقيمة) أو عبّيها بيدك.";
      const first = $(".ai-filled input, .ai-filled select, .ai-filled textarea", f); if (first) first.scrollIntoView({ block: "center", behavior: "smooth" });
    } catch (e) {
      box.classList.remove("is-busy");
      msg.textContent = AI_ERR[e.message] || "ما قدرنا نقرأ الورقة — جرّب صورة ثانية أو عبّيها بيدك.";
    } finally { go.disabled = false; setTimeout(() => { bar.hidden = true; }, 800); }
  };
}

/* ---------- daily report ---------- */
VIEWS.reports = async el => {
  const fields = (S.settings.report_fields || []).filter(f => f.active !== false);
  const rows = await api.select("reports", "select=*&order=report_date.desc,created_at.desc&limit=120");
  const state = { expenses: [], waste: [] };
  const up = can("inv_upload"), all = can("reports") || can("view_all");
  put(el, html`${head("التقرير اليومي", all ? (up ? "تقارير الفريق — والفورم لتقرير اليوم" : "تقارير الفريق") : "اكتبه قبل ما تسكّر — بعد الإرسال ما ينعدّل")}
    ${up ? html`<details class="card" id="newrep" ${rows.some(r => r.report_date === today() && r.created_by === api.sess.uid) ? "" : "open"}><summary style="cursor:pointer;font-weight:600">${ico("plus")} تقرير جديد</summary>
    <form id="rf" class="grid" style="margin-top:14px" novalidate>
      <div class="f"><label>صورة ورقة التقرير (اختياري)</label><input type="file" name="file" accept="image/*,application/pdf" capture="environment"></div>
      <div class="aibox" id="raibox" hidden>
        <div class="aibox__prev" id="raiprev"></div>
        <div class="aibox__body">
          <button type="button" class="btn ai" id="raigo">${ico("spark")} <span>عبّي التقرير من الصورة</span></button>
          <p class="hint" id="raimsg">Gemini يقرأ الورقة حتى لو مكتوبة بخط اليد ويعبّي الخانات تحت — وأنت تتأكد منها قبل الإرسال.</p>
          <div class="aibar" id="raibar" hidden><i></i></div>
        </div>
      </div>
      <div class="bi"><div class="f"><label>اليوم</label><input type="date" name="report_date" value="${today()}" required></div>
        <div class="f"><label>عدد الطلبات</label><input type="number" name="orders_count" min="0" class="num"></div></div>
      <h3 class="lbl" style="font-size:14px">المبيعات</h3>
      <div class="grid g3"><div class="f"><label>كاش</label><input type="number" name="cash" step="0.01" min="0" class="num" data-c></div>
        ${fields.map(f => html`<div class="f"><label>${UI_LANG === "en" && f.en ? f.en : f.ar}</label>${f.kind === "bool" ? html`<select name="x_${f.key}" data-c><option value="">—</option><option value="1">نعم</option><option value="0">لا</option></select>`
          : html`<input type="${f.kind === "text" ? "text" : "number"}" name="x_${f.key}" step="0.01" min="0" class="${f.kind === "text" ? "" : "num"}" data-c>`}</div>`)}</div>
      <h3 class="lbl" style="font-size:14px">الدرج</h3>
      <div class="bi"><div class="f"><label>رصيد الافتتاح</label><input type="number" name="open_float" step="0.01" min="0" class="num" data-c></div>
        <div class="f"><label>الكاش الموجود في الدرج عند الإغلاق</label><input type="number" name="drawer_count" step="0.01" min="0" class="num" data-c></div></div>
      <div class="f"><span class="lbl">مصاريف اليوم</span><div class="rows" id="exp"></div><button type="button" class="btn sm" data-add="expenses" style="width:max-content">${ico("plus")} مصروف</button></div>
      <div class="f"><span class="lbl">الهالك</span><div class="rows" id="wst"></div><button type="button" class="btn sm" data-add="waste" style="width:max-content">${ico("plus")} هالك</button></div>
      <div class="calc" id="calc"></div>
      <div class="f"><label>ملاحظات</label><textarea name="notes"></textarea></div>
      <div class="row end"><button class="btn primary" type="submit">إرسال التقرير</button></div>
    </form></details>` : ""}
    <div class="card"><h2 style="margin-bottom:12px">التقارير</h2>${rows.length ? html`<div class="tbl-wrap"><table><thead><tr><th>اليوم</th><th>المبيعات</th><th>كاش</th><th>بطاقة</th><th>توصيل</th><th>فرق الدرج</th><th>كتبه</th><th></th></tr></thead>
      <tbody>${rows.map(r => { const c = repCalc(r, fields); return html`<tr data-rp="${r.id}"><td>${fmtDay(r.report_date)}</td><td class="num"><b>${fmtMoney(c.sales)}</b></td><td class="num">${fmtMoney(r.cash)}</td><td class="num">${fmtMoney(c.card)}</td><td class="num">${fmtMoney(c.delivery)}</td>
        <td>${r.drawer_count == null ? "—" : html`<span class="pill ${c.verdict[1]}"><span class="num">${fmtMoney(c.variance)}</span></span>`}</td><td>${r.created_by_name || "—"}</td>
        <td><button class="btn sm" data-view>${ico("eye")} تفاصيل</button></td></tr>`; })}</tbody></table></div>` : html`<p class="empty">ما فيه تقارير بعد</p>`}</div>`);

  const f = $("#rf");
  if (f) {
  const rowsUi = () => {
    put($("#exp"), state.expenses.map((x, n) => html`<div class="r"><input type="text" placeholder="البند" value="${x.desc}" data-e="expenses.${n}.desc"><input type="number" step="0.01" placeholder="المبلغ" value="${x.amount}" class="num" data-e="expenses.${n}.amount">
      <label class="check"><input type="checkbox" data-e="expenses.${n}.cash" ${x.cash ? "checked" : ""}> من الدرج</label><button type="button" class="btn icon" data-rm="expenses.${n}">×</button></div>`));
    put($("#wst"), state.waste.map((x, n) => html`<div class="r"><input type="text" placeholder="الصنف" value="${x.item}" data-e="waste.${n}.item"><input type="number" step="1" placeholder="الكمية" value="${x.qty}" class="num" data-e="waste.${n}.qty">
      <input type="text" placeholder="السبب" value="${x.reason}" data-e="waste.${n}.reason"><button type="button" class="btn icon" data-rm="waste.${n}">×</button></div>`));
  };
  const collect = () => {
    const extras = {};
    fields.forEach(fd => { const v = f["x_" + fd.key].value; extras[fd.key] = v === "" ? null : fd.kind === "text" ? v : fd.kind === "bool" ? v === "1" : Number(v); });
    const card = fields.filter(x => x.group === "card" && x.kind === "amount").reduce((a, x) => a + Number(extras[x.key] || 0), 0);
    const n = name => f[name].value === "" ? null : Number(f[name].value);
    return { report_date: f.report_date.value, cash: n("cash") || 0, card, orders_count: n("orders_count"), open_float: n("open_float") || 0, drawer_count: n("drawer_count"),
      extras, expenses: state.expenses.filter(x => x.desc || x.amount).map(x => ({ desc: x.desc, amount: Number(x.amount || 0), cash: !!x.cash })),
      waste: state.waste.filter(x => x.item).map(x => ({ item: x.item, qty: Number(x.qty || 0), reason: x.reason })), notes: f.notes.value.trim() || null };
  };
  const paintCalc = () => {
    const c = repCalc(collect(), fields);
    put($("#calc"), html`<div><span>إجمالي المبيعات</span><b class="num">${fmtMoney(c.sales)}</b></div><div><span>المتوقع في الدرج</span><b class="num">${fmtMoney(c.expected)}</b></div>
      <div><span>مصاريف من الدرج</span><b class="num">${fmtMoney(c.cashExp)}</b></div><div><span>الفرق</span><b class="num">${f.drawer_count.value === "" ? "—" : fmtMoney(c.variance)}</b>${f.drawer_count.value === "" ? "" : html`<span class="pill ${c.verdict[1]}">${c.verdict[0]}</span>`}</div>`);
  };
  rowsUi(); paintCalc();
  reportAutoFill(f, fields, state, () => { rowsUi(); paintCalc(); });
  f.oninput = e => { const x = e.target.closest("[data-e]"); if (x) setPath(state, x.dataset.e, x.type === "checkbox" ? x.checked : x.value); paintCalc(); };
  f.onclick = e => {
    const a = e.target.closest("[data-add]"); if (a) { state[a.dataset.add].push(a.dataset.add === "expenses" ? { desc: "", amount: "", cash: true } : { item: "", qty: "", reason: "" }); rowsUi(); }
    const rm = e.target.closest("[data-rm]"); if (rm) { const [k, n] = rm.dataset.rm.split("."); state[k].splice(+n, 1); rowsUi(); paintCalc(); }
  };
  f.onsubmit = async e => {
    e.preventDefault();
    const row = collect(); if (!row.report_date) return toast("اختر اليوم", "bad");
    await busy($('button[type=submit]', f), async () => {
      const file = f.file.files[0];
      if (file) row.file_path = (await uploadDoc(file, `reports/${row.report_date.slice(0, 7)}`, `reports/${row.report_date.slice(0, 7)}`, "تقرير " + row.report_date)).path;
      row.created_by = api.sess.uid;
      await api.insert("reports", row); toast("انرسل التقرير", "ok"); VIEWS.reports(el);
    });
  };
  }
  el.onclick = e => {
    const v = e.target.closest("[data-view]"); if (!v) return;
    const r = rows.find(x => x.id === v.closest("[data-rp]").dataset.rp), c = repCalc(r, fields);
    modal("تقرير " + fmtDay(r.report_date), html`
      <div class="calc"><div><span>المبيعات</span><b class="num">${fmtMoney(c.sales)}</b></div><div><span>المتوقع في الدرج</span><b class="num">${fmtMoney(c.expected)}</b></div>
        <div><span>الموجود</span><b class="num">${r.drawer_count == null ? "—" : fmtMoney(r.drawer_count)}</b></div><div><span>الفرق</span><b class="num">${fmtMoney(c.variance)}</b><span class="pill ${c.verdict[1]}">${c.verdict[0]}</span></div></div>
      <div class="tbl-wrap"><table><tbody><tr><td>كاش</td><td class="num">${fmtMoney(r.cash)}</td></tr>
        ${(S.settings.report_fields || []).filter(fd => r.extras && r.extras[fd.key] != null).map(fd => html`<tr><td>${UI_LANG === "en" && fd.en ? fd.en : fd.ar}</td><td class="num">${typeof r.extras[fd.key] === "number" ? fmtMoney(r.extras[fd.key]) : String(r.extras[fd.key])}</td></tr>`)}
        <tr><td>رصيد الافتتاح</td><td class="num">${fmtMoney(r.open_float)}</td></tr><tr><td>عدد الطلبات</td><td class="num">${r.orders_count ?? "—"}</td></tr></tbody></table></div>
      ${(r.expenses || []).length ? html`<h3 class="lbl">المصاريف</h3><div class="tbl-wrap"><table><tbody>${r.expenses.map(x => html`<tr><td>${x.desc}</td><td class="num">${fmtMoney(x.amount)}</td><td>${x.cash ? "من الدرج" : ""}</td></tr>`)}</tbody></table></div>` : ""}
      ${(r.waste || []).length ? html`<h3 class="lbl">الهالك</h3><div class="tbl-wrap"><table><tbody>${r.waste.map(x => html`<tr><td>${x.item}</td><td class="num">${x.qty}</td><td>${x.reason || ""}</td></tr>`)}</tbody></table></div>` : ""}
      ${r.notes ? html`<p>${r.notes}</p>` : ""}<p class="hint">كتبه ${r.created_by_name || "—"} · ${fmtDate(r.created_at)}</p>`,
      { submit: "", cancel: "إغلاق", extra: r.file_path ? `<button type="button" class="btn" id="rfile">الورقة المرفقة</button>` : "" });
    const rb = $("#rfile"); if (rb) rb.onclick = () => openDoc(r.file_path, rb);
  };
  if (can("hr")) {
    const from = new Date(Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth() - 5, 1)).toISOString().slice(0, 10);
    const ps = await api.select("payslips", `select=month,total&status=eq.issued&month=gte.${from}`).catch(() => []);
    const by = {}; ps.forEach(p => { const k = p.month.slice(0, 7); by[k] = (by[k] || 0) + Number(p.total); });
    const card = document.createElement("div"); card.className = "card";
    put(card, html`<div class="row between"><h2>الرواتب المصروفة — آخر ٦ شهور</h2><a class="btn sm" href="#/hr">${ico("id")} الموظفين والرواتب</a></div>
      ${Object.keys(by).length ? html`<div class="tbl-wrap"><table><tbody>${Object.keys(by).sort().reverse().map(k => html`<tr><td>${monthLabel(k, UI_LANG)}</td><td class="num">${fmtMoney(by[k])}</td></tr>`)}</tbody></table></div>` : html`<p class="hint">ما انصرفت رواتب من النظام بعد</p>`}`);
    el.appendChild(card);
  }
};
function repCalc(r, fields) {
  const ex = r.extras || {};
  const inSales = (fields || []).filter(f => f.in_sales && f.kind === "amount").reduce((a, f) => a + Number(ex[f.key] || 0), 0);
  const card = (fields || []).filter(f => f.group === "card" && f.kind === "amount").reduce((a, f) => a + Number(ex[f.key] || 0), 0) || Number(r.card || 0);
  const delivery = (fields || []).filter(f => f.group === "delivery" && f.kind === "amount").reduce((a, f) => a + Number(ex[f.key] || 0), 0);
  const cashExp = (r.expenses || []).filter(x => x.cash).reduce((a, x) => a + Number(x.amount || 0), 0);
  const expected = Number(r.open_float || 0) + Number(r.cash || 0) - cashExp;
  const variance = r.drawer_count == null ? 0 : Number(r.drawer_count) - expected;
  const av = Math.abs(variance);
  const verdict = r.drawer_count == null ? ["ما انعدّ", ""] : av < 1 ? ["مضبوط", "ok"] : av <= 20 ? ["فرق بسيط", "warn"] : ["يحتاج تحقيق", "bad"];
  return { sales: Number(r.cash || 0) + inSales, card, delivery, cashExp, expected, variance, verdict };
}

/* ---------- DIMS sales history (admins only) ----------
   Read-only page. Each row is one reading of the DIMS POS for one day:
   "full_day" = the whole day, "so_far" = part of the day at read time.
   The table itself only lets admins read it, so this page shows nothing to anyone else. */
const salesList = v => Array.isArray(v) ? v.filter(x => x && typeof x === "object") : [];
const salesName = x => x.name ?? x.item ?? x.item_name ?? x.cashier ?? x.user ?? x.method ?? x.type ?? x.payment ?? "—";
const salesQty = x => x.qty ?? x.quantity ?? x.count ?? x.orders ?? null;
const salesAmt = x => x.amount ?? x.total ?? x.net ?? x.net_sales ?? x.sales ?? null;
const salesPeriod = p => p === "full_day" ? html`<span class="pill ok">${L("اليوم كامل", "Full day")}</span>` : html`<span class="pill">${L("لحد وقت القراءة", "So far")}</span>`;
VIEWS.sales = async el => {
  if (!isAdmin()) { put(el, html`<div class="banner bad">${L("هذي الصفحة للمدير فقط", "This page is for admins only")}</div>`); return; }
  const rows = await api.select("dims_daily_sales", "select=*&order=sales_date.desc,read_at.desc&limit=400");
  const full = rows.filter(r => r.period === "full_day");
  const sum = full.reduce((a, r) => a + Number(r.net_sales || 0), 0);
  const orders = full.reduce((a, r) => a + Number(r.orders_count || 0), 0);
  put(el, html`${head(L("المبيعات", "Sales"), L("سجل مبيعات كل يوم من نظام الكاشير DIMS — للعرض فقط", "Daily sales history from the DIMS POS — view only"))}
    <div class="grid g4" data-notr>
      <div class="stat"><b class="num">${full.length}</b><span>${L("يوم كامل مسجّل", "Full days recorded")}</span></div>
      <div class="stat"><b class="num">${fmtMoney(sum)}</b><span>${L("صافي المبيعات للأيام الكاملة (درهم)", "Net sales, full days (AED)")}</span></div>
      <div class="stat"><b class="num">${full.length ? fmtMoney(sum / full.length) : "—"}</b><span>${L("متوسط اليوم (درهم)", "Average per day (AED)")}</span></div>
      <div class="stat"><b class="num">${orders}</b><span>${L("طلبات الأيام الكاملة", "Orders, full days")}</span></div>
    </div>
    <div class="card" style="margin-top:16px" data-notr><h2 style="margin-bottom:12px">${L("السجل اليومي", "Daily record")}</h2>${rows.length ? html`<div class="tbl-wrap"><table><thead><tr>
      <th>${L("اليوم", "Day")}</th><th>${L("الفترة", "Period")}</th><th>${L("صافي المبيعات", "Net sales")}</th><th>${L("المحصّل", "Collected")}</th><th>${L("الطلبات", "Orders")}</th><th>${L("وقت القراءة", "Read at")}</th><th></th></tr></thead>
      <tbody>${rows.map(r => html`<tr data-ds="${r.id}"><td>${fmtDay(r.sales_date)}</td><td>${salesPeriod(r.period)}</td><td class="num"><b>${r.net_sales == null ? "—" : fmtMoney(r.net_sales)}</b></td>
        <td class="num">${r.total_collected == null ? "—" : fmtMoney(r.total_collected)}</td><td class="num">${r.orders_count ?? "—"}</td><td>${fmtDate(r.read_at)}</td>
        <td><button class="btn sm" data-view>${ico("eye")} ${L("تفاصيل", "Details")}</button></td></tr>`)}</tbody></table></div>`
      : html`<p class="empty">${L("ما فيه مبيعات مسجّلة بعد", "No sales recorded yet")}</p>`}</div>`);
  el.onclick = e => {
    const v = e.target.closest("[data-view]"); if (!v) return;
    const r = rows.find(x => x.id === v.closest("[data-ds]").dataset.ds); if (!r) return;
    const money = n => n == null ? "—" : fmtMoney(n);
    const list = (title, arr, first, qtyHead) => arr.length ? html`<h3 class="lbl">${title}</h3><div class="tbl-wrap"><table><thead><tr><th>${first}</th><th>${qtyHead}</th><th>${L("المبلغ", "Amount")}</th></tr></thead>
      <tbody>${arr.map(x => html`<tr><td>${String(salesName(x))}</td><td class="num">${salesQty(x) ?? "—"}</td><td class="num">${money(salesAmt(x))}</td></tr>`)}</tbody></table></div>` : "";
    const items = salesList(r.items), cashiers = salesList(r.by_cashier), pays = salesList(r.by_payment);
    modal(L("مبيعات ", "Sales, ") + fmtDay(r.sales_date), html`<div data-notr>
      <div class="calc"><div><span>${L("صافي المبيعات", "Net sales")}</span><b class="num">${money(r.net_sales)}</b></div><div><span>${L("المحصّل", "Collected")}</span><b class="num">${money(r.total_collected)}</b></div>
        <div><span>${L("الطلبات", "Orders")}</span><b class="num">${r.orders_count ?? "—"}</b></div><div><span>${L("الفترة", "Period")}</span>${salesPeriod(r.period)}</div></div>
      <div class="tbl-wrap"><table><tbody>
        <tr><td>${L("إجمالي قبل الخصم", "Gross sales")}</td><td class="num">${money(r.gross_sales)}</td></tr>
        <tr><td>${L("الخصومات", "Discounts")}</td><td class="num">${money(r.discounts)}</td></tr>
        <tr><td>${L("الضريبة", "Tax")}</td><td class="num">${money(r.tax)}</td></tr>
        <tr><td>${L("طلبات ملغية", "Cancelled orders")}</td><td class="num">${r.cancelled_orders ?? "—"}</td></tr>
        <tr><td>${L("طلبات مسترجعة", "Refunded orders")}</td><td class="num">${r.refunded_orders ?? "—"}</td></tr></tbody></table></div>
      ${list(L("الأصناف المباعة", "Items sold"), items, L("الصنف", "Item"), L("الكمية", "Qty"))}
      ${list(L("حسب الكاشير", "By cashier"), cashiers, L("الكاشير", "Cashier"), L("الطلبات", "Orders"))}
      ${list(L("حسب طريقة الدفع", "By payment type"), pays, L("الطريقة", "Method"), L("العدد", "Count"))}
      ${!items.length && !cashiers.length && !pays.length ? html`<p class="hint">${L("تفاصيل الأصناف والكاشير وطرق الدفع ما انسحبت لهذا اليوم بعد.", "Item, cashier and payment detail hasn't been pulled for this day yet.")}</p>` : ""}
      ${r.notes ? html`<p>${r.notes}</p>` : ""}<p class="hint">${r.source || "DIMS POS"} · ${L("انقرأ", "Read")} ${fmtDate(r.read_at)}</p></div>`,
      { submit: "", cancel: L("إغلاق", "Close") });
  };
};

/* ---------- backups & history ---------- */
const KIND_SNAP = { auto: ["تلقائية", ""], manual: ["يدوية", "ink"], "pre-restore": ["قبل استرجاع", "warn"], import: ["مستوردة", "ok"] };
/* ---------- neighbour-shop orders ----------
   Shops near the café order from their own private link (order/#CODE) at the discount set here.
   Baristas receive the orders on the barista screen (barista/) with a loud alert and move them along.
   Orders are not sent to DIMS: staff enter each one there with the discount shown. */
const shopName = s => UI_LANG === "en" ? s.name_en : (s.name_ar || s.name_en);
const shopLink = s => new URL("order/#" + s.token, location.href).href;
const ORDER_ST = { new: ["جديد", "New", "warn"], accepted: ["قيد التحضير", "Being made", "warn"], ready: ["جاهز", "Ready", "ok"], done: ["تم التسليم", "Handed over", "ok"], cancelled: ["ألغاه المحل", "Cancelled by shop", "bad"], rejected: ["مرفوض", "Rejected", "bad"] };
VIEWS.shops = async el => {
  const mgr = can("site");
  const since = new Date(Date.now() - 7 * 864e5).toISOString();
  const [shops, orders, stats, menuItems, menuCats] = await Promise.all([
    api.select("partner_shops", "select=*&order=created_at"),
    api.rpc("shop_stats").catch(() => ({})),
    api.select("items", "select=id,name_ar,name_en,category_id,price,sort&order=sort"),
    api.select("categories", "select=id,name_ar,name_en,sort&order=sort"),
    api.select("shop_orders", `select=id,shop_id,shop_name,items,subtotal,discount_percent,discount,total,customer,status,created_at,updated_by_name&created_at=gte.${encodeURIComponent(since)}&order=id.desc&limit=300`)
  ]);
  const again = () => VIEWS.shops(el);
  const dayOf = d => new Date(d).toLocaleDateString("en-CA", { timeZone: C.tz });
  const counted = orders.filter(o => !["cancelled", "rejected"].includes(o.status));
  const todays = counted.filter(o => dayOf(o.created_at) === today());
  const sum = (l, k) => l.reduce((a, o) => a + Number(o[k] || 0), 0);
  const per = {}; counted.forEach(o => { const p = per[o.shop_id] || (per[o.shop_id] = { n: 0, total: 0, disc: 0 }); p.n++; p.total += Number(o.total); p.disc += Number(o.discount); });
  const discText = s => !s.discount_percent ? L("بدون خصم", "No discount")
    : s.discount_mode === "only" ? L(`${s.discount_percent}% على ${(s.discount_items || []).length} صنف بس`, `${s.discount_percent}% on ${(s.discount_items || []).length} chosen items only`)
    : s.discount_mode === "except" ? L(`${s.discount_percent}% على الكل ما عدا ${(s.discount_items || []).length} صنف`, `${s.discount_percent}% on all except ${(s.discount_items || []).length} items`)
    : L(`${s.discount_percent}% على كل المنيو`, `${s.discount_percent}% on the whole menu`);
  const hrs = s => s.allowed_from && s.allowed_to ? `${s.allowed_from.slice(0, 5)}–${s.allowed_to.slice(0, 5)}` : L("كل الوقت", "Any time");
  put(el, html`<div data-notr>${head(L("طلبات الجيران", "Neighbour orders"),
      L("المحلات اللي جنبك تطلب من رابط خاص بكل محل، بالخصم اللي تحدده هنا. الباريستا يستلم الطلب على شاشة الطلبات بتنبيه صوتي، ويغيّر حالته والمحل يشوفها.",
        "Shops next to you order from their own private link, at the discount you set here. The barista receives each order on the orders screen with an alert sound and moves it along, and the shop sees the status."),
      html`<a class="btn primary" href="barista/" target="_blank" rel="noopener">${ico("ext")} ${L("شاشة الباريستا", "Barista screen")}</a>${mgr ? html`<button class="btn" id="s-new">${ico("plus")} ${L("محل جديد", "New shop")}</button>` : ""}`)}
    <div class="grid g4">
      <div class="stat"><b>${todays.length}</b><span>${L("طلبات اليوم", "Orders today")}</span></div>
      <div class="stat"><b>${fmtMoney(sum(todays, "total"))}</b><span>${L("مبيعات اليوم بعد الخصم (درهم)", "Today after discount (AED)")}</span></div>
      <div class="stat"><b>${fmtMoney(sum(todays, "discount"))}</b><span>${L("خصومات اليوم (درهم)", "Discounts today (AED)")}</span></div>
      <div class="stat"><b>${counted.length}</b><span>${L("طلبات آخر ٧ أيام", "Orders, last 7 days")}</span></div>
    </div>
    <div class="card" style="margin-top:16px"><h2>${L("المحلات", "Shops")}</h2>
      <p class="hint">${L("كل محل له رابط سري خاص فيه — أرسله للمحل بس. إذا انتشر الرابط اضغط «رابط جديد» والقديم يوقف فوراً. المحل الموقوف ما يقدر يطلب.",
        "Each shop has its own secret link — send it only to that shop. If the link gets out, press “New link” and the old one stops at once. A paused shop can't order.")}</p>
      ${shops.length ? html`<div class="tbl-wrap"><table><thead><tr><th>${L("المحل", "Shop")}</th><th>${L("الجوال", "Phone")}</th><th>${L("الخصم", "Discount")}</th><th>${L("أوقات الطلب", "Order hours")}</th><th>${L("حد يومي", "Daily limit")}</th><th>${L("عدد الطلبات", "Orders placed")}</th><th>${L("فعّال", "Active")}</th><th></th></tr></thead><tbody>
        ${shops.map(s => { const st = stats[s.id] || { today: 0, month: 0, all: 0, month_total: 0, month_disc: 0 }; return html`<tr data-s="${s.id}">
          <td><b>${shopName(s)}</b>${s.note ? html`<div class="hint" style="margin:2px 0 0">${s.note}</div>` : ""}</td>
          <td>${s.phone ? html`<a class="ltr" href="tel:${s.phone.replace(/[^0-9+]/g, "")}">${s.phone}</a>` : "—"}</td>
          <td><span class="pill ink">${s.discount_percent}%</span><div class="hint" style="margin:2px 0 0">${discText(s)}</div></td>
          <td>${hrs(s)}</td>
          <td class="num">${s.daily_limit || "—"}</td>
          <td>${L("اليوم", "Today")} <b class="num">${st.today}</b> · ${L("هالشهر", "This month")} <b class="num">${st.month}</b> · ${L("الكل", "All time")} <b class="num">${st.all}</b>
            <div class="hint" style="margin:0">${L("هالشهر", "This month")} ${fmtMoney(st.month_total)} · ${L("خصم", "discount")} ${fmtMoney(st.month_disc)}</div></td>
          <td>${mgr ? html`<label class="switch"><input type="checkbox" data-act ${s.active ? "checked" : ""}></label>` : html`<span class="pill ${s.active ? "ok" : "warn"}">${s.active ? L("فعّال", "Active") : L("موقوف", "Paused")}</span>`}</td>
          <td><div class="row">
            <button class="btn sm" data-sa="copy">${ico("link")} ${L("نسخ الرابط", "Copy link")}</button>
            <a class="btn sm" href="${shopLink(s)}" target="_blank" rel="noopener noreferrer">${ico("eye")} ${L("فتح", "Open")}</a>
            ${mgr ? html`<button class="btn sm" data-sa="edit">${ico("edit")} ${L("تعديل", "Edit")}</button>
            <button class="btn sm" data-sa="reset">${ico("key")} ${L("رابط جديد", "New link")}</button>
            <button class="btn sm danger" data-sa="del" aria-label="${L("حذف المحل", "Delete shop")}">${ico("trash")}</button>` : ""}
          </div></td></tr>`; })}
      </tbody></table></div>` : html`<p class="empty">${L("ما فيه محلات بعد — اضغط «محل جديد».", "No shops yet — press “New shop”.")}</p>`}
    </div>
    <div class="card"><h2>${L("الطلبات — آخر ٧ أيام", "Orders — last 7 days")}</h2>
      ${orders.length ? html`<div class="tbl-wrap"><table><thead><tr><th>#</th><th>${L("الوقت", "Time")}</th><th>${L("المحل", "Shop")}</th><th>${L("الأصناف", "Items")}</th><th>${L("المجموع", "Subtotal")}</th><th>${L("الخصم", "Discount")}</th><th>${L("المطلوب", "To charge")}</th><th>${L("الحالة", "Status")}</th></tr></thead><tbody>
        ${orders.map(o => { const st = ORDER_ST[o.status] || [o.status, o.status, ""]; return html`<tr>
          <td class="num">${o.id}</td><td>${fmtDate(o.created_at)}</td>
          <td>${o.shop_name}${o.customer ? html`<div class="hint" style="margin:0">${o.customer}</div>` : ""}</td>
          <td>${(o.items || []).map(x => `${x.qty}× ${UI_LANG === "en" ? x.name_en : (x.name_ar || x.name_en)}`).join("، ")}</td>
          <td class="num">${fmtMoney(o.subtotal)}</td><td class="num">${o.discount_percent}% · ${fmtMoney(o.discount)}</td><td class="num"><b>${fmtMoney(o.total)}</b></td>
          <td><span class="pill ${st[2]}">${L(st[0], st[1])}</span>${o.updated_by_name ? html`<div class="hint" style="margin:0">${o.updated_by_name}</div>` : ""}</td></tr>`; })}
      </tbody></table></div>` : html`<p class="empty">${L("ما فيه طلبات بعد.", "No orders yet.")}</p>`}
    </div>
    <div class="card"><h2>${L("طريقة الاستخدام", "How it works")}</h2><ol class="hint" style="margin:0;padding-inline-start:18px;line-height:1.9">
      <li>${L("على جهاز الأندرويد عند الكاونتر: افتح «شاشة الباريستا»، سجّل دخول، واضغط «ابدأ استقبال الطلبات». من قائمة كروم اختر «إضافة إلى الشاشة الرئيسية» عشان تنفتح مثل التطبيق. خل الجهاز على الشاحن والصوت عالي.",
        "On the Android device at the counter: open the barista screen, sign in, and press “Start receiving orders”. In Chrome's menu choose “Add to Home screen” so it opens like an app. Keep it charging with the volume up.")}</li>
      <li>${L("الباريستا لازم يكون عنده صلاحية «استقبال طلبات الجيران» من صفحة الفريق.", "The barista needs the “Receive neighbour orders” permission on the Team page.")}</li>
      <li>${L("الطلب الجديد يرن بصوت عالي لين أحد يضغط «استلام». بعدها «جاهز» ثم «تم التسليم»، والمحل يشوف كل خطوة. إذا المحل ألغى الطلب يطلع صوت مختلف.", "A new order rings loudly until someone presses “Accept”. Then “Ready”, then “Handed over”, and the shop sees each step. If the shop cancels, a different sound plays.")}</li>
      <li>${L("سجّل كل طلب في DIMS مع الخصم المكتوب على الطلب.", "Enter each order in DIMS with the discount shown on it.")}</li>
    </ol></div></div>`);

  const form = s => html`<div class="grid" data-notr>
      <div class="grid g2">
        <div class="f"><label>${L("اسم المحل (إنجليزي) *", "Shop name (English) *")}</label><input type="text" name="name_en" dir="ltr" maxlength="80" required value="${s.name_en || ""}"></div>
        <div class="f"><label>${L("اسم المحل (عربي)", "Shop name (Arabic)")}</label><input type="text" name="name_ar" dir="rtl" maxlength="80" value="${s.name_ar || ""}"></div>
      </div>
      <div class="grid g2">
        <div class="f"><label>${L("رقم جوال المحل", "Shop phone number")}</label><input type="tel" name="phone" dir="ltr" maxlength="20" inputmode="tel" placeholder="05X XXX XXXX" value="${s.phone || ""}"></div>
        <div class="f"><label>${L("نسبة الخصم %", "Discount %")}</label><input type="number" name="discount_percent" class="num" min="0" max="90" inputmode="numeric" value="${s.discount_percent ?? 10}"></div>
      </div>
      <div class="f"><label>${L("الخصم يشمل", "The discount covers")}</label><select name="discount_mode">
        <option value="all" ${(s.discount_mode || "all") === "all" ? "selected" : ""}>${L("كل المنيو", "The whole menu")}</option>
        <option value="only" ${s.discount_mode === "only" ? "selected" : ""}>${L("أصناف أختارها بس", "Only items I choose")}</option>
        <option value="except" ${s.discount_mode === "except" ? "selected" : ""}>${L("كل المنيو ما عدا أصناف أختارها", "Everything except items I choose")}</option></select></div>
      <div class="f" data-pickbox><label data-picklbl></label>
        <div class="row"><input type="search" data-pickq placeholder="${L("ابحث عن صنف…", "Search items…")}" style="flex:1"><span class="pill" data-pickn></span></div>
        <div data-picklist style="max-height:260px;overflow:auto;border:1px solid var(--line-soft);border-radius:12px;padding:6px 10px;margin-top:6px">
          ${menuCats.map(c => { const list = menuItems.filter(i => i.category_id === c.id); return list.length ? html`<div data-pcat><p class="hint" style="margin:8px 0 2px;font-weight:600">${UI_LANG === "en" ? c.name_en : (c.name_ar || c.name_en)}</p>
            ${list.map(i => html`<label class="check" data-pitem="${(i.name_en + " " + (i.name_ar || "")).toLowerCase()}" style="margin:2px 0"><input type="checkbox" name="pick" value="${i.id}" ${(s.discount_items || []).includes(i.id) ? "checked" : ""}> ${UI_LANG === "en" ? i.name_en : (i.name_ar || i.name_en)} <span class="hint num">${fmtMoney(i.price)}</span></label>`)}</div>` : ""; })}
        </div></div>
      <div class="grid g3">
        <div class="f"><label>${L("الطلب من الساعة — اختياري", "Ordering from — optional")}</label><input type="time" name="allowed_from" value="${(s.allowed_from || "").slice(0, 5)}"></div>
        <div class="f"><label>${L("إلى الساعة — اختياري", "Until — optional")}</label><input type="time" name="allowed_to" value="${(s.allowed_to || "").slice(0, 5)}"></div>
      </div>
      <div class="grid g2">
        <div class="f"><label>${L("أقصى عدد طلبات في اليوم — اختياري", "Most orders per day — optional")}</label><input type="number" name="daily_limit" class="num" min="1" max="500" inputmode="numeric" value="${s.daily_limit || ""}"></div>
        <div class="f"><label>${L("ملاحظة (للفريق فقط)", "Note (team only)")}</label><input type="text" name="note" maxlength="500" value="${s.note || ""}"></div>
      </div>
      <label class="check"><span class="switch"><input type="checkbox" name="active" ${s.active ? "checked" : ""}></span> ${L("فعّال — المحل يقدر يطلب الحين", "Active — the shop can order now")}</label>
    </div>`;
  const read = f => {
    const n = v => v === "" ? null : Number(v);
    const phone = f.phone.value.trim(), mode = f.discount_mode.value, picks = $$("input[name=pick]:checked", f).map(x => x.value);
    if (phone && !/^[0-9+() -]{6,20}$/.test(phone)) throw new Error(L("رقم الجوال غير صحيح", "The phone number doesn't look right"));
    if (mode !== "all" && !picks.length) throw new Error(L("اختر صنف واحد على الأقل، أو خل الخصم على كل المنيو", "Choose at least one item, or set the discount to the whole menu"));
    const row = { name_en: f.name_en.value.trim(), name_ar: f.name_ar.value.trim() || null, discount_percent: n(f.discount_percent.value) ?? 0,
      phone: phone || null, discount_mode: mode, discount_items: mode === "all" ? [] : picks,
      allowed_from: f.allowed_from.value || null, allowed_to: f.allowed_to.value || null, daily_limit: n(f.daily_limit.value), note: f.note.value.trim() || null, active: f.active.checked };
    if (!row.name_en) throw new Error(L("اكتب اسم المحل بالإنجليزي", "Enter the shop name in English"));
    if (!(row.discount_percent >= 0 && row.discount_percent <= 90)) throw new Error(L("الخصم بين 0 و 90", "Discount must be 0 to 90"));
    if (!!row.allowed_from !== !!row.allowed_to) throw new Error(L("اكتب وقت البداية والنهاية مع بعض أو خلهم فاضيين", "Fill in both times or leave both empty"));
    return row;
  };
  const wire = d => {
    const f = $("form", d), box = $("[data-pickbox]", f);
    const sync = () => {
      const m = f.discount_mode.value; box.hidden = m === "all";
      $("[data-picklbl]", f).textContent = m === "only" ? L("اختر الأصناف اللي عليها الخصم", "Choose the items that get the discount") : L("اختر الأصناف اللي ما يشملها الخصم", "Choose the items the discount doesn't cover");
      const n = $$("input[name=pick]:checked", f).length;
      $("[data-pickn]", f).textContent = L(`${n} مختار`, `${n} chosen`);
    };
    f.discount_mode.onchange = sync; f.addEventListener("change", e => { if (e.target.name === "pick") sync(); });
    $("[data-pickq]", f).oninput = e => { const q = e.target.value.trim().toLowerCase();
      $$("[data-pitem]", f).forEach(l => { l.hidden = !!q && !l.dataset.pitem.includes(q); });
      $$("[data-pcat]", f).forEach(c => { c.hidden = !$$("[data-pitem]", c).some(l => !l.hidden); }); };
    sync(); return d;
  };
  if (mgr) $("#s-new").onclick = () => wire(modal(L("محل جديد", "New shop"), form({}), { wide: true, submit: L("إضافة", "Add"), onSubmit: async f => {
    const s = await api.insert("partner_shops", read(f)); toast(L("انضاف المحل — انسخ الرابط وأرسله له", "Shop added — copy its link and send it to them"), "ok"); again(); return !!s; } }));
  el.onclick = async e => {
    const b = e.target.closest("[data-sa]"); if (!b) return;
    const s = shops.find(x => x.id === b.closest("[data-s]").dataset.s); if (!s) return;
    const a = b.dataset.sa;
    if (a === "copy") return copyText(shopLink(s), L("انتسخ رابط المحل", "Shop link copied"));
    if (a === "edit") return wire(modal(L("تعديل المحل", "Edit shop"), form(s), { wide: true, onSubmit: async f => { await api.update("partner_shops", `id=eq.${s.id}`, read(f)); toast(L("انحفظ", "Saved"), "ok"); again(); return true; } }));
    if (a === "reset") {
      if (!await confirmBox(L("رابط جديد", "New link"), L("الرابط القديم يوقف فوراً، ولازم ترسل الرابط الجديد للمحل. تكمل؟", "The old link stops working at once, and you'll need to send the new link to the shop. Continue?"), { danger: false, yes: L("رابط جديد", "New link") })) return;
      await busy(b, async () => { await api.rpc("shop_reset_link", { p_id: s.id }); toast(L("صار للمحل رابط جديد — انسخه وأرسله", "The shop has a new link — copy and send it"), "ok"); again(); });
      return;
    }
    if (a === "del") {
      if ((stats[s.id] || {}).all || orders.some(o => o.shop_id === s.id)) return toast(L("المحل عنده طلبات — أوقفه بدل الحذف عشان يبقى السجل", "This shop has orders — pause it instead so the record stays"), "bad");
      if (!await confirmBox(L("حذف المحل", "Delete shop"), L("يختفي المحل ورابطه يوقف. تكمل؟", "The shop is removed and its link stops. Continue?"))) return;
      await busy(b, async () => { await api.remove("partner_shops", `id=eq.${s.id}`); toast(L("انحذف", "Deleted"), "ok"); again(); });
    }
  };
  el.onchange = async e => {
    const c = e.target.closest("[data-act]"); if (!c) return;
    const s = shops.find(x => x.id === c.closest("[data-s]").dataset.s);
    await busy(null, async () => { await api.update("partner_shops", `id=eq.${s.id}`, { active: c.checked }); toast(c.checked ? L("المحل يقدر يطلب الحين", "The shop can order now") : L("المحل موقوف", "Shop paused"), "ok"); });
    again();
  };
};

VIEWS.backups = async el => {
  const [snaps, hist] = await Promise.all([
    api.select("snapshots", "select=id,label,kind,bytes,created_at,created_by_name&order=created_at.desc&limit=200"),
    api.select("content_history", "select=id,table_name,row_id,action,old_data,new_data,changed_by_name,changed_at&order=changed_at.desc&limit=150")
  ]);
  const TBL = { items: "صنف", categories: "قسم", settings: "محتوى الموقع", media: "ملف", staff: "الفريق", invoices: "فاتورة", reports: "تقرير", snapshots: "نسخة" };
  const ACT = { INSERT: ["إضافة", "ok"], UPDATE: ["تعديل", ""], DELETE: ["حذف", "bad"], RESTORE: ["استرجاع", "warn"] };
  const label = h => { const d = h.new_data || h.old_data || {}; return (d.name_ar || d.name_en ? nameOf(d) : "") || d.full_name || d.alt_ar || d.supplier || (d.report_date ? "يوم " + d.report_date : "") || d.note || (h.table_name === "settings" ? "" : h.row_id); };
  put(el, html`${head("النسخ الاحتياطية والسجل", "نسخة تلقائية كل يوم على السيرفر (تنحفظ ٦٠ يوم)، وتقدر تحفظ نسخة يدوية قبل أي تعديل كبير. تحتاج بس متصفح — ما يحتاج جهازك.")}
    <div class="card"><div class="row">
      ${can("backups") || can("site") ? html`<button class="btn primary" id="snap">${ico("backup")} احفظ نسخة الآن</button>` : html`<span class="hint">عرض فقط</span>`}
      ${isAdmin() ? html`<label class="btn">${ico("upl")} استيراد نسخة من ملف<input type="file" id="imp" accept="application/json,.json" hidden></label>
        <button class="btn" id="expall">${ico("dl")} تصدير كل البيانات</button>` : ""}
      <span class="sp"></span><span class="hint">المنيو والمحتوى والصور محفوظة. الفواتير والتقارير ما تنمسح أصلاً — محد يقدر يحذفها من الموقع.</span></div></div>
    <div class="card"><h2 style="margin-bottom:12px">النسخ المحفوظة (${snaps.length})</h2>${snaps.length ? html`<div class="tbl-wrap"><table><thead><tr><th>#</th><th>التاريخ</th><th>الوصف</th><th>النوع</th><th>الحجم</th><th>بواسطة</th><th></th></tr></thead>
      <tbody>${snaps.map(s => html`<tr data-sn="${s.id}"><td class="num">${s.id}</td><td>${fmtDate(s.created_at)}</td><td class="wrap">${s.label}</td><td><span class="pill ${KIND_SNAP[s.kind][1]}">${KIND_SNAP[s.kind][0]}</span></td>
        <td class="num">${kb(s.bytes)}</td><td>${s.created_by_name || "النظام"}</td><td><div class="row" style="flex-wrap:nowrap">
        <button class="btn sm" data-sa="dl">${ico("dl")} تنزيل</button>${isAdmin() || can("backups") ? html`<button class="btn sm" data-sa="restore">${ico("undo")} استرجاع</button>` : ""}${isAdmin() ? html`<button class="btn icon" data-sa="del" title="حذف">${ico("trash")}</button>` : ""}</div></td></tr>`)}</tbody></table></div>`
      : html`<p class="empty">ما فيه نسخ بعد</p>`}</div>
    <div class="card"><h2 style="margin-bottom:4px">سجل التعديلات</h2><p class="hint">كل تعديل على المنيو والمحتوى والصور مسجّل هنا باسم اللي سوّاه. «تراجع» يرجّع العنصر لحالته قبل التعديل.</p>
      ${hist.length ? html`<div class="tbl-wrap"><table><thead><tr><th>الوقت</th><th>بواسطة</th><th>العملية</th><th>العنصر</th><th></th></tr></thead>
      <tbody>${hist.map(h => html`<tr data-h="${h.id}"><td>${fmtDate(h.changed_at)}</td><td>${h.changed_by_name || "النظام"}</td><td><span class="pill ${(ACT[h.action] || ["", ""])[1]}">${(ACT[h.action] || [h.action])[0]}</span></td>
        <td class="wrap">${TBL[h.table_name] || h.table_name}${label(h) ? " · " + label(h) : ""}</td>
        <td>${(can("site") || can("backups")) && ["items", "categories", "settings", "media"].includes(h.table_name) && h.action !== "RESTORE" ? html`<button class="btn sm" data-undo>${ico("undo")} تراجع</button>` : ""}</td></tr>`)}</tbody></table></div>`
      : html`<p class="empty">ما فيه تعديلات بعد</p>`}</div>`);

  if ($("#snap")) $("#snap").onclick = e => modal("حفظ نسخة", html`<div class="f"><label>وصف قصير (اختياري)</label><input type="text" name="l" placeholder="مثلاً: قبل تحديث أسعار الشتاء"></div>`,
    { submit: "حفظ", onSubmit: async f => { await api.rpc("save_snapshot", { p_label: f.l.value.trim() || "نسخة يدوية" }); toast("انحفظت النسخة", "ok"); VIEWS.backups(el); return true; } });
  const imp = $("#imp");
  if (imp) imp.onchange = async e => {
    const file = e.target.files[0]; if (!file) return;
    let data; try { data = JSON.parse(await file.text()); } catch (err) { return toast("الملف مب JSON صحيح", "bad"); }
    if (data.format !== "pressio-backup") return toast("هذا الملف مب نسخة pressio", "bad");
    const n = (data.items || []).length;
    if (!(await confirmBox("استيراد نسخة", `الملف فيه ${n} صنف و${(data.categories || []).length} قسم (${fmtDate(data.taken_at)}). بيستبدل المنيو والمحتوى الحالي — وبنحفظ نسخة من الوضع الحالي قبلها تلقائياً.`, { typed: "استيراد" }))) return;
    await busy(null, async () => { await api.rpc("import_snapshot", { p_data: data, p_label: file.name }); S.loaded = false; await Promise.all([loadContent(), loadSettings()]); S.loaded = true; toast("تم الاستيراد", "ok"); VIEWS.backups(el); });
  };
  const ex = $("#expall");
  if (ex) ex.onclick = () => busy(ex, async () => {
    const [inv, rep, staff, hr] = await Promise.all([api.select("invoices", "select=*&order=created_at"), api.select("reports", "select=*&order=report_date"), api.select("staff", "select=*"),
      Promise.all(["employees", "payslips", "certificates", "doc_templates"].map(t => api.select(t, "select=*").catch(() => [])))]);
    await Promise.all([loadContent(), loadSettings()]);
    download(`pressio-full-export-${today()}.json`, { format: "pressio-backup", version: 2, taken_at: new Date().toISOString(), settings: S.settings,
      categories: S.cats, items: S.items, media: S.media.filter(m => m.kind !== "docs"), documents: S.media.filter(m => m.kind === "docs"), invoices: inv, reports: rep, staff,
      employees: hr[0], payslips: hr[1], certificates: hr[2], doc_templates: hr[3] });
    toast("انحفظ الملف", "ok");
  });
  el.onclick = async e => {
    const sa = e.target.closest("[data-sa]");
    if (sa) {
      const id = +sa.closest("[data-sn]").dataset.sn, s = snaps.find(x => x.id === id);
      if (sa.dataset.sa === "dl") return busy(sa, async () => { const r = await api.select("snapshots", `select=data&id=eq.${id}`); download(`pressio-backup-${s.created_at.slice(0, 10)}-${id}.json`, r[0].data); });
      if (sa.dataset.sa === "restore") {
        if (!(await confirmBox("استرجاع نسخة", `بيرجع المنيو والمحتوى لحالته في ${fmtDate(s.created_at)} (${s.label}). الوضع الحالي ينحفظ كنسخة قبلها، فتقدر ترجع له.`, { typed: "استرجاع" }))) return;
        return busy(sa, async () => { await api.rpc("restore_snapshot", { p_id: id }); await Promise.all([loadContent(), loadSettings()]); S.loaded = true; toast("تم الاسترجاع", "ok"); VIEWS.backups(el); });
      }
      if (sa.dataset.sa === "del") {
        if (!(await confirmBox("حذف النسخة", "تحذف هذي النسخة نهائياً؟"))) return;
        return busy(sa, async () => { await api.remove("snapshots", `id=eq.${id}`); toast("انحذفت", "ok"); VIEWS.backups(el); });
      }
    }
    const u = e.target.closest("[data-undo]");
    if (u) {
      const id = +u.closest("[data-h]").dataset.h;
      if (!(await confirmBox("تراجع عن التعديل", "يرجّع العنصر لحالته قبل هذا التعديل.", { danger: false, yes: "تراجع" }))) return;
      await busy(u, async () => { await api.rpc("revert_change", { p_history_id: id }); await Promise.all([loadContent(), loadSettings()]); toast("تم التراجع", "ok"); VIEWS.backups(el); });
    }
  };
};

/* ---------- team ---------- */
const ROLE_OPTS = [["staff", "موظف"], ["accountant", "المحاسب"], ["manager", "مدير المشروع"], ["admin", "مالك — كل شي"]];
const permBoxes = (sel, name = "pm") => html`<div class="perms">${PERMS.map(([k, t, d]) => html`<label class="check perm"><input type="checkbox" name="${name}" value="${k}" ${sel.includes(k) ? "checked" : ""}>
  <span><b>${t}</b><small>${d}</small></span></label>`)}</div>`;
const permList = (r) => r.role === "admin" ? html`<span class="pill ok">كل شي</span>` : (r.perms || []).length
  ? html`${(r.perms || []).map(k => html`<span class="pill">${PERM_AR[k] || k}</span> `)}` : html`<span class="hint">بدون صلاحيات</span>`;

async function staffAdmin(body) {
  const r = await xfetch(`${C.url}/functions/v1/staff-admin`, { method: "POST",
    headers: { apikey: C.key, Authorization: `Bearer ${await api.token()}`, "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.ok) throw new Error(j.error || (r.status === 404 ? "خدمة إضافة المستخدمين مب مفعّلة بعد على السيرفر" : "تعذّر التنفيذ"));
  return j;
}
const codeField = () => html`<div class="codebox"><div class="f"><label>كلمة سرك أنت (للتأكيد)</label>
  <input type="password" name="confirm" autocomplete="current-password" dir="ltr"></div>
  <p class="hint" style="flex-basis:100%;margin:0">للأمان: أي إضافة أو تغيير كلمة سر يحتاج كلمة سر المالك. ما تنحفظ في أي مكان.</p></div>`;
const genPass = () => { const c = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789"; const a = new Uint32Array(12); crypto.getRandomValues(a); return Array.from(a, x => c[x % c.length]).join(""); };

VIEWS.team = async el => {
  const rows = await api.select("staff", "select=*&order=created_at.asc");
  put(el, html`${head("الفريق", "أضف الأشخاص وحدد وش يقدر يسوي كل واحد", html`<button class="btn primary" id="add-u">${ico("plus")} إضافة شخص</button>`)}
    <div class="tbl-wrap card" style="padding:0"><table><thead><tr><th>الاسم</th><th>الإيميل</th><th>الدور</th><th>الصلاحيات</th><th>مفعّل</th><th></th></tr></thead>
    <tbody>${rows.map(r => { const me = r.id === S.me.id; return html`<tr data-u="${r.id}"><td><input type="text" value="${r.full_name}" data-n style="min-width:150px"></td><td class="ltr">${r.email || "—"}</td>
      <td><select data-r ${me ? "disabled" : ""}>${ROLE_OPTS.map(([v, t]) => html`<option value="${v}" ${r.role === v ? "selected" : ""}>${t}</option>`)}</select></td>
      <td class="wrap" data-pl>${permList(r)} ${r.role !== "admin" ? html`<button class="btn sm" data-perm>${ico("edit")} تعديل</button>` : ""}</td>
      <td><label class="switch"><input type="checkbox" data-a ${r.active ? "checked" : ""} ${me ? "disabled" : ""}></label></td>
      <td><div class="row" style="flex-wrap:nowrap"><button class="btn sm" data-save>حفظ</button>${me ? "" : html`<button class="btn icon" data-pw title="كلمة سر جديدة">${ico("key")}</button>`}</div></td></tr>`; })}</tbody></table></div>
    <div class="card" style="margin-top:16px"><h2>الأدوار الجاهزة</h2><ul class="hint" style="margin:6px 0 0;padding-inline-start:18px">
      <li><b>مدير المشروع:</b> يطّلع على كل شي (المنيو، الفواتير، التقارير، السجل) بدون تعديل، ويدير ملفات الموظفين والرواتب والشهادات.</li>
      <li><b>المحاسب:</b> يشوف كل الفواتير ويعتمدها أو يرفضها، ويشوف التقارير اليومية.</li>
      <li><b>موظف:</b> يرفع الفواتير والتقرير اليومي، ويخفي الصنف اللي خلص لمدة ويرجع تلقائياً.</li>
      <li><b>المالك:</b> كل شي + إدارة الفريق.</li></ul>
      <p class="hint" style="margin-top:8px">الدور يعبّي الصلاحيات تلقائياً، وتقدر تزيد أو تنقص لكل شخص من «تعديل». الإيقاف يمنع الدخول فوراً، وكل شي رفعه الشخص يبقى محفوظ.</p></div>`);
  const state = Object.fromEntries(rows.map(r => [r.id, { role: r.role, perms: (r.perms || []).slice() }]));
  const paint = tr => { const st = state[tr.dataset.u]; put($("[data-pl]", tr), html`${permList(st)} ${st.role !== "admin" ? html`<button class="btn sm" data-perm>${ico("edit")} تعديل</button>` : ""}`); $("[data-save]", tr).classList.add("primary"); };

  el.onchange = e => {
    const tr = e.target.closest("[data-u]"); if (!tr) return;
    if (e.target.matches("[data-r]")) { const st = state[tr.dataset.u]; st.role = e.target.value; st.perms = (ROLE_PRESET[st.role] || []).slice(); paint(tr); }
    else $("[data-save]", tr).classList.add("primary");
  };
  el.onclick = async e => {
    if (e.target.closest("#add-u")) return addUser(el);
    const tr = e.target.closest("[data-u]"); if (!tr) return;
    const st = state[tr.dataset.u], r = rows.find(x => x.id === tr.dataset.u);
    if (e.target.closest("[data-perm]")) {
      return modal("صلاحيات " + r.full_name, permBoxes(st.perms), { submit: "تم", onSubmit: async f => {
        st.perms = $$("input[name=pm]:checked", f).map(x => x.value); paint(tr); toast("اضغط «حفظ» في الصف عشان تنحفظ", ""); return true; } });
    }
    if (e.target.closest("[data-pw]")) {
      const d = modal("كلمة سر جديدة — " + r.full_name, html`<div class="f"><label>كلمة السر الجديدة</label><div class="row" style="flex-wrap:nowrap">
          <input type="text" name="pw" dir="ltr" value="${genPass()}" minlength="8" autocomplete="off"></div><p class="hint">انسخها وأرسلها له — يقدر يدخل فيها على طول.</p></div>${codeField()}`,
        { submit: "تغيير", onSubmit: async f => { await staffAdmin({ action: "password", user_id: r.id, password: f.pw.value, confirm: f.confirm.value }); toast("تغيّرت كلمة السر", "ok"); return true; } });
      return;
    }
    const b = e.target.closest("[data-save]"); if (!b) return;
    const patch = { full_name: $("[data-n]", tr).value.trim() };
    if (tr.dataset.u !== S.me.id) { patch.role = st.role; patch.perms = st.role === "admin" ? [] : st.perms; patch.active = $("[data-a]", tr).checked; }
    await busy(b, async () => { await api.update("staff", `id=eq.${tr.dataset.u}`, patch); b.classList.remove("primary"); toast("انحفظ", "ok"); if (tr.dataset.u === S.me.id) await loadMe(); });
  };
};

function addUser(el) {
  const d = modal("إضافة شخص للفريق", html`
    <div class="bi"><div class="f"><label>الاسم</label><input type="text" name="full_name" required></div>
      <div class="f"><label>الإيميل (يدخل فيه)</label><input type="email" name="email" dir="ltr" required></div></div>
    <div class="bi"><div class="f"><label>كلمة السر (انسخها وأرسلها له)</label><input type="text" name="password" dir="ltr" value="${genPass()}" autocomplete="off"></div>
      <div class="f"><label>الدور</label><select name="role">${ROLE_OPTS.map(([v, t]) => html`<option value="${v}" ${v === "staff" ? "selected" : ""}>${t}</option>`)}</select></div></div>
    <div class="f" id="pmw"><span class="lbl">الصلاحيات</span>${permBoxes(ROLE_PRESET.staff)}</div>
    ${codeField()}`,
    { wide: true, submit: "إضافة", onSubmit: async f => {
      const body = { action: "create", full_name: f.full_name.value.trim(), email: f.email.value.trim(), password: f.password.value, role: f.role.value,
        perms: $$("input[name=pm]:checked", f).map(x => x.value), confirm: f.confirm.value };
      if (!body.email) { toast("اكتب الإيميل", "bad"); return false; }
      if (!body.confirm) { toast("اكتب كلمة سرك للتأكيد", "bad"); return false; }
      await staffAdmin(body);
      toast("انضاف " + (body.full_name || body.email) + " — أرسل له الإيميل وكلمة السر", "ok");
      VIEWS.team(el); return true; } });
  const f = $("form", d);
  f.role.onchange = () => { put($("#pmw", d), html`<span class="lbl">الصلاحيات</span>${f.role.value === "admin" ? html`<p class="hint">المالك يقدر يسوي كل شي.</p>` : permBoxes(ROLE_PRESET[f.role.value] || [])}`); };
}

/* ------------------------------------------------------------------
   People & payroll: employee files, salary receipts, salary certificates
------------------------------------------------------------------ */
const HR = { emps: [], tpls: [], settings: {}, loaded: false };
const EMP_FIELDS = ["full_name_ar", "full_name_en", "gender", "birth_date", "nationality_ar", "nationality_en", "passport_no", "passport_expiry", "id_no",
  "job_title_ar", "job_title_en", "department", "join_date", "phone", "email", "basic_salary", "housing_allowance", "transport_allowance", "other_allowance",
  "status", "leave_date", "notes", "user_id"];
const SAL_PARTS = [["basic_salary", "الراتب الأساسي", "Basic salary"], ["housing_allowance", "بدل السكن", "Housing allowance"],
  ["transport_allowance", "بدل المواصلات", "Transport allowance"], ["other_allowance", "بدلات أخرى", "Other allowance"]];
const MONTHS_EN = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const MONTHS_AR = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"];
const empName = (e, lang = "ar") => (lang === "en" ? (e.full_name_en || e.full_name_ar) : (e.full_name_ar || e.full_name_en)) || "—";
const gross = e => SAL_PARTS.reduce((a, [k]) => a + Number(e[k] || 0), 0);
const dmy = d => d ? String(d).slice(0, 10).split("-").reverse().join("/") : "";
const monthKey = d => String(d || today()).slice(0, 7);
const monthLabel = (ym, lang) => { const [y, m] = String(ym).slice(0, 7).split("-").map(Number); return (lang === "en" ? MONTHS_EN : MONTHS_AR)[m - 1] + " " + y; };
const lastDay = ym => { const [y, m] = ym.split("-").map(Number); return new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10); };

/* amounts in words (UAE dirhams) */
function wordsEn(n) {
  const a = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen"];
  const t = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];
  const h = x => { let s = ""; if (x >= 100) { s += a[Math.floor(x / 100)] + " Hundred"; x %= 100; if (x) s += " "; }
    if (x >= 20) { s += t[Math.floor(x / 10)]; if (x % 10) s += "-" + a[x % 10]; } else if (x) s += a[x]; return s; };
  const int = x => { if (!x) return "Zero"; const parts = []; [[1e9, "Billion"], [1e6, "Million"], [1e3, "Thousand"], [1, ""]].forEach(([v, w]) => {
      const q = Math.floor(x / v); if (q) { parts.push(h(q) + (w ? " " + w : "")); x -= q * v; } }); return parts.join(" "); };
  n = Math.round(Number(n || 0) * 100) / 100;
  const d = Math.floor(n), f = Math.round((n - d) * 100);
  return int(d) + " UAE Dirhams" + (f ? " and " + int(f) + " Fils" : "") + " Only";
}
function wordsAr(n) {
  const ones = ["", "واحد", "اثنان", "ثلاثة", "أربعة", "خمسة", "ستة", "سبعة", "ثمانية", "تسعة", "عشرة", "أحد عشر", "اثنا عشر", "ثلاثة عشر", "أربعة عشر", "خمسة عشر", "ستة عشر", "سبعة عشر", "ثمانية عشر", "تسعة عشر"];
  const tens = ["", "", "عشرون", "ثلاثون", "أربعون", "خمسون", "ستون", "سبعون", "ثمانون", "تسعون"];
  const hund = ["", "مائة", "مئتان", "ثلاثمائة", "أربعمائة", "خمسمائة", "ستمائة", "سبعمائة", "ثمانمائة", "تسعمائة"];
  const h = x => { const p = []; if (x >= 100) { p.push(hund[Math.floor(x / 100)]); x %= 100; }
    if (x >= 20) p.push(x % 10 ? ones[x % 10] + " و" + tens[Math.floor(x / 10)] : tens[Math.floor(x / 10)]); else if (x) p.push(ones[x]); return p.join(" و"); };
  const scale = (q, one, two, few, many) => q === 1 ? one : q === 2 ? two : q <= 10 ? h(q) + " " + few : h(q) + " " + many;
  const int = x => { if (!x) return "صفر"; const p = [];
    const m = Math.floor(x / 1e6); if (m) { p.push(scale(m, "مليون", "مليونان", "ملايين", "مليون")); x %= 1e6; }
    const k = Math.floor(x / 1e3); if (k) { p.push(scale(k, "ألف", "ألفان", "آلاف", "ألف")); x %= 1e3; }
    if (x) p.push(h(x)); return p.join(" و"); };
  n = Math.round(Number(n || 0) * 100) / 100;
  const d = Math.floor(n), f = Math.round((n - d) * 100);
  return "فقط " + int(d) + " درهم إماراتي" + (f ? " و" + int(f) + " فلس" : "") + " لا غير";
}

async function hrLoad(force = false) {
  if (HR.loaded && !force) return;
  const [emps, tpls, hs] = await Promise.all([
    api.select("employees", "select=*&order=emp_no.asc"),
    api.select("doc_templates", "select=*&order=kind.asc,lang.asc,created_at.asc"),
    api.select("hr_settings", "select=data&id=eq.1")
  ]);
  HR.emps = emps; HR.tpls = tpls; HR.settings = (hs[0] && hs[0].data) || {}; HR.loaded = true;
}
const tplFor = (kind, lang) => HR.tpls.filter(t => t.kind === kind && t.active && (!lang || t.lang === lang)).sort((a, b) => (b.is_default - a.is_default))[0];

/* ---------- document rendering (same code for screen, print and re-print) ---------- */
function payslipValues(p) {
  const e = p.emp || {}, adds = (p.lines || []).filter(l => l.type !== "deduct"), deds = (p.lines || []).filter(l => l.type === "deduct");
  const part = l => `${l.label} ${fmtMoney(l.amount)}`;
  return {
    receipt_no: p.receipt_no || "—", receipt_date: dmy(p.receipt_date), employee_name: empName(e, "en") + (e.code ? `  (${e.code})` : ""),
    salary_month: monthLabel(p.month, "en"), id_passport: e.passport_no || e.id_no || "", period_from: dmy(p.period_from), period_to: dmy(p.period_to),
    job_title: e.job_title_en || e.job_title_ar || "", department: e.department || "", amount_aed: fmtMoney(p.total), amount_in_words: p.words_en || wordsEn(p.total),
    being_for: p.being_for || ("Salary for " + monthLabel(p.month, "en") + ": " + adds.map(part).join(" + ") + (deds.length ? " − " + deds.map(part).join(" − ") : ""))
  };
}
function certValues(e, lang, f) {
  const en = lang === "en";
  const total = gross(e);
  return {
    cert_no: (en ? "Ref: " : "رقم: ") + (f.cert_no || "—"), certificate_date: dmy(f.cert_date || today()),
    recipient_name: f.recipient_name || "", recipient_entity: f.recipient_entity || "", employee_name: empName(e, lang),
    nationality: en ? (e.nationality_en || e.nationality_ar) : (e.nationality_ar || e.nationality_en), passport_id: e.passport_no || e.id_no || "",
    job_title: en ? (e.job_title_en || e.job_title_ar) : (e.job_title_ar || e.job_title_en), employment_start_date: dmy(e.join_date),
    basic_salary: fmtMoney(e.basic_salary), housing_allowance: fmtMoney(e.housing_allowance), transport_allowance: fmtMoney(e.transport_allowance),
    other_allowance: fmtMoney(e.other_allowance), total_salary: fmtMoney(total), salary_in_words: en ? wordsEn(total) : wordsAr(total),
    certificate_purpose: f.purpose || ""
  };
}
function docPage(tpl, vals) {
  const pg = tpl.page || { w: 595.28, h: 841.89 };
  const fill = s => String(s || "").replace(/\{\{(\w+)\}\}/g, (m, k) => esc(HR.settings[k] ?? ""));
  const bg = tpl.bg_html ? fill(tpl.bg_html) : tpl.bg_url ? `<img class="bg" src="${esc(tpl.bg_url)}" alt="">` : "";
  const fields = Object.entries(tpl.fields || {}).map(([k, f]) => {
    const v = vals[k]; if (v == null || v === "") return "";
    const st = `left:${f.x}pt;top:${f.y}pt;width:${f.w}pt;height:${f.h}pt;font-size:${f.size || 10}pt;` + (f.color ? `color:${f.color};` : "") + (f.bold ? "font-weight:600;" : "")
      + `text-align:${f.align || (f.dir === "rtl" ? "right" : "left")};justify-content:${(f.align || (f.dir === "rtl" ? "right" : "left")) === "right" ? "flex-end" : (f.align === "center" ? "center" : "flex-start")}`;
    return `<div class="df${f.multi ? " ml" : ""}" dir="${f.dir || "auto"}" style="${st}"><span>${esc(v)}</span></div>`;
  }).join("");
  return `<div class="docpage" style="width:${pg.w}pt;height:${pg.h}pt">${bg}${fields}</div>`;
}
const DOC_CSS = `.docpage{position:relative;overflow:hidden;background:#fff;color:#241814;font-family:'IBM Plex Sans Arabic','Jost',Helvetica,Arial,sans-serif}
.docpage .bg{position:absolute;inset:0;width:100%;height:100%}
.docpage .df{position:absolute;display:flex;align-items:center;white-space:nowrap;overflow:hidden;line-height:1.15;padding:0 3pt;box-sizing:border-box}
.docpage .df.ml{white-space:normal;align-items:flex-start;line-height:1.3}
.docpage .df span{unicode-bidi:plaintext}`;
function fitFields(root) {
  root.querySelectorAll(".df").forEach(el => {
    let s = parseFloat(el.style.fontSize); const min = s * 0.55;
    while (s > min && (el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1)) { s -= 0.25; el.style.fontSize = s + "pt"; }
  });
}
function printDocs(pages, title) {
  // print.html (same site) picks the documents up from this window, lays them out and opens the print dialog
  window.__pressioPrint = { title, page: pages[0].tpl.page, css: DOC_CSS, html: pages.map(p => docPage(p.tpl, p.vals)).join("") };
  const w = window.open("print.html?v=1", "_blank");
  if (!w) toast("المتصفح منع النافذة — اسمح بالنوافذ المنبثقة لهذا الموقع", "bad");
}

/* ---------- the page ---------- */
let hrTab = "emps", hrQ = "", hrMonth = monthKey();
VIEWS.hr = async el => {
  await hrLoad(true);
  const tabs = [["emps", "الموظفين"], ["pay", "الرواتب"], ["certs", "الشهادات"], ["tpl", "القوالب والإعدادات"]];
  put(el, html`${head("الموظفين والرواتب", "ملفات الموظفين، إيصالات الرواتب وشهادات الراتب — كل مستند ينحفظ ويقدر ينطبع مرة ثانية بنفس الشكل")}
    <div class="chips" style="margin-bottom:14px">${tabs.map(([k, t]) => html`<button class="chip ${hrTab === k ? "on" : ""}" data-tab="${k}">${t}</button>`)}</div>
    <div id="hrbody"><div class="empty">لحظة…</div></div>`);
  $$("[data-tab]", el).forEach(b => b.onclick = () => { hrTab = b.dataset.tab; VIEWS.hr(el); });
  const body = $("#hrbody", el);
  if (hrTab === "emps") return hrEmployees(body, el);
  if (hrTab === "pay") return hrPayroll(body, el);
  if (hrTab === "certs") return hrCerts(body, el);
  return hrTemplates(body, el);
};

function hrEmployees(body, el) {
  const q = hrQ.trim().toLowerCase();
  const list = HR.emps.filter(e => !q || [e.code, e.full_name_ar, e.full_name_en, e.passport_no, e.job_title_ar, e.job_title_en, e.department].join(" ").toLowerCase().includes(q));
  const active = HR.emps.filter(e => e.status === "active");
  put(body, html`<div class="card"><div class="row" style="margin-bottom:12px">
      <input type="search" id="hq" value="${hrQ}" placeholder="بحث بالاسم أو الرقم أو الجواز…" style="max-width:280px">
      <span class="sp"></span><span class="hint">${active.length} موظف فعّال · إجمالي الرواتب الشهرية <b class="num">${fmtMoney(active.reduce((a, e) => a + gross(e), 0))}</b></span>
      <button class="btn primary" id="add-emp">${ico("plus")} موظف جديد</button></div>
    ${list.length ? html`<div class="tbl-wrap"><table><thead><tr><th>الرقم</th><th>الاسم</th><th>المسمى</th><th>القسم</th><th>الالتحاق</th><th>الراتب الإجمالي</th><th>الحالة</th><th></th></tr></thead>
      <tbody>${list.map(e => html`<tr data-e="${e.id}"><td class="num">${e.code}</td><td class="wrap"><b>${empName(e)}</b>${e.full_name_en && e.full_name_ar ? html`<br><span class="hint ltr">${e.full_name_en}</span>` : ""}</td>
        <td>${e.job_title_ar || e.job_title_en || "—"}</td><td>${e.department || "—"}</td><td>${e.join_date ? fmtDay(e.join_date) : "—"}</td>
        <td class="num">${fmtMoney(gross(e))}</td><td><span class="pill ${e.status === "active" ? "ok" : ""}">${e.status === "active" ? "على رأس العمل" : "غادر"}</span></td>
        <td><div class="row" style="flex-wrap:nowrap"><button class="btn sm" data-ea="view">${ico("eye")} الملف</button><button class="btn sm" data-ea="slip">${ico("inv")} إيصال</button><button class="btn sm" data-ea="cert">${ico("content")} شهادة</button></div></td></tr>`)}</tbody></table></div>`
      : html`<p class="empty">${HR.emps.length ? "ما فيه نتائج" : "أضف أول موظف"}</p>`}</div>`);
  $("#hq", body).oninput = e => { hrQ = e.target.value; clearTimeout(hrEmployees.t); hrEmployees.t = setTimeout(() => { hrEmployees(body, el); const i = $("#hq", body); i.focus(); i.setSelectionRange(i.value.length, i.value.length); }, 250); };
  $("#add-emp", body).onclick = () => editEmployee(null, el);
  body.onclick = e => {
    const b = e.target.closest("[data-ea]"); if (!b) return;
    const emp = HR.emps.find(x => x.id === b.closest("[data-e]").dataset.e);
    if (b.dataset.ea === "view") return viewEmployee(emp, el);
    if (b.dataset.ea === "slip") return newPayslip(emp, el);
    if (b.dataset.ea === "cert") return newCertificate(emp, el);
  };
}

async function editEmployee(emp, el) {
  const e = emp ? clone(emp) : { gender: "male", status: "active", basic_salary: 0, housing_allowance: 0, transport_allowance: 0, other_allowance: 0, join_date: today() };
  let accounts = []; try { accounts = await api.rpc("staff_accounts"); } catch (x) {}
  const deps = HR.settings.departments || [];
  const t = (k, label, type = "text", attrs = "") => html`<div class="f"><label>${label}</label><input type="${type}" name="${k}" value="${e[k] ?? ""}" ${raw(attrs)}></div>`;
  modal(emp ? `ملف ${emp.code} — ${empName(emp)}` : "موظف جديد", html`
    <h3 class="lbl">البيانات الشخصية</h3>
    <div class="bi">${t("full_name_ar", "الاسم بالعربي *")}${t("full_name_en", "الاسم بالإنجليزي (كما في الجواز)", "text", 'dir="ltr"')}</div>
    <div class="bi"><div class="f"><label>الجنس</label><select name="gender"><option value="male" ${e.gender === "male" ? "selected" : ""}>ذكر</option><option value="female" ${e.gender === "female" ? "selected" : ""}>أنثى</option></select></div>
      ${t("birth_date", "تاريخ الميلاد", "date")}</div>
    <div class="bi">${t("nationality_ar", "الجنسية بالعربي")}${t("nationality_en", "الجنسية بالإنجليزي", "text", 'dir="ltr"')}</div>
    <div class="bi">${t("passport_no", "رقم الجواز", "text", 'dir="ltr"')}${t("passport_expiry", "انتهاء الجواز", "date")}</div>
    <div class="bi">${t("id_no", "رقم الهوية (اختياري)", "text", 'dir="ltr"')}${t("phone", "الجوال", "tel", 'dir="ltr"')}</div>
    <h3 class="lbl">العمل</h3>
    <div class="bi">${t("job_title_ar", "المسمى الوظيفي بالعربي")}${t("job_title_en", "المسمى الوظيفي بالإنجليزي", "text", 'dir="ltr"')}</div>
    <div class="bi"><div class="f"><label>القسم</label><input type="text" name="department" list="deps" value="${e.department || ""}"><datalist id="deps">${deps.map(d => html`<option value="${d}">`)}</datalist></div>
      ${t("join_date", "تاريخ الالتحاق", "date")}</div>
    <div class="bi"><div class="f"><label>الحالة</label><select name="status"><option value="active" ${e.status === "active" ? "selected" : ""}>على رأس العمل</option><option value="left" ${e.status === "left" ? "selected" : ""}>غادر</option></select></div>
      ${t("leave_date", "تاريخ المغادرة (إذا غادر)", "date")}</div>
    <h3 class="lbl">الراتب الشهري (درهم)</h3>
    <div class="grid g4">${SAL_PARTS.map(([k, ar]) => html`<div class="f"><label>${ar}</label><input type="number" name="${k}" min="0" step="0.01" class="num" value="${e[k] ?? 0}"></div>`)}</div>
    <p class="hint">الإجمالي: <b class="num" id="gtot">${fmtMoney(gross(e))}</b></p>
    <h3 class="lbl">أخرى</h3>
    <div class="bi">${t("email", "الإيميل", "email", 'dir="ltr"')}
      <div class="f"><label>ربط بحساب دخول (عشان يشوف ملفه لاحقاً)</label><select name="user_id"><option value="">— بدون —</option>
        ${accounts.map(a => html`<option value="${a.id}" ${e.user_id === a.id ? "selected" : ""}>${a.full_name} · ${a.email || ""}</option>`)}</select></div></div>
    <div class="f"><label>ملاحظات</label><textarea name="notes">${e.notes || ""}</textarea></div>`,
    { wide: true, onSubmit: async f => {
      const row = {};
      EMP_FIELDS.forEach(k => { if (!f[k]) return; let v = f[k].value; if (f[k].type === "number") v = Number(v || 0); else if (f[k].type === "date" || k === "user_id" || k === "gender") v = v || null; else v = v.trim(); row[k] = v; });
      if (!row.full_name_ar && !row.full_name_en) { toast("اكتب اسم الموظف", "bad"); return false; }
      if (emp) Object.assign(emp, await api.update("employees", `id=eq.${emp.id}`, row));
      else { const n = await api.insert("employees", row); HR.emps.push(n); toast("انضاف برقم " + n.code, "ok"); }
      if (emp) toast("انحفظ", "ok");
      VIEWS.hr(el); return true;
    } });
  const f = $("#modal form");
  f.oninput = () => { $("#gtot").textContent = fmtMoney(SAL_PARTS.reduce((a, [k]) => a + Number(f[k].value || 0), 0)); };
}

async function viewEmployee(emp, el) {
  const [slips, certs] = await Promise.all([
    api.select("payslips", `select=*&employee_id=eq.${emp.id}&order=month.desc,seq.desc`),
    api.select("certificates", `select=*&employee_id=eq.${emp.id}&order=seq.desc`)
  ]);
  const row = (a, b) => b ? html`<tr><td class="hint">${a}</td><td>${b}</td></tr>` : "";
  modal(`${emp.code} — ${empName(emp)}`, html`
    <div class="grid g2"><div class="tbl-wrap"><table><tbody>
      ${row("الاسم بالإنجليزي", emp.full_name_en)}${row("الجنس", emp.gender === "female" ? "أنثى" : emp.gender === "male" ? "ذكر" : "")}
      ${row("تاريخ الميلاد", emp.birth_date && fmtDay(emp.birth_date))}${row("الجنسية", emp.nationality_ar || emp.nationality_en)}
      ${row("رقم الجواز", emp.passport_no)}${row("انتهاء الجواز", emp.passport_expiry && fmtDay(emp.passport_expiry))}${row("رقم الهوية", emp.id_no)}
      ${row("المسمى", emp.job_title_ar || emp.job_title_en)}${row("القسم", emp.department)}${row("الالتحاق", emp.join_date && fmtDay(emp.join_date))}
      ${row("الجوال", emp.phone)}${row("الإيميل", emp.email)}</tbody></table></div>
      <div class="tbl-wrap"><table><tbody>${SAL_PARTS.map(([k, ar]) => html`<tr><td class="hint">${ar}</td><td class="num">${fmtMoney(emp[k])}</td></tr>`)}
        <tr><td><b>الإجمالي</b></td><td class="num"><b>${fmtMoney(gross(emp))}</b></td></tr></tbody></table>
        ${emp.notes ? html`<p class="hint" style="margin-top:8px">${emp.notes}</p>` : ""}</div></div>
    <h3 class="lbl" style="margin-top:14px">إيصالات الرواتب (${slips.length})</h3>
    ${slips.length ? html`<div class="tbl-wrap"><table><tbody>${slips.map(p => html`<tr data-p="${p.id}" class="${p.status === "void" ? "void" : ""}"><td class="num">${p.receipt_no}</td><td>${monthLabel(p.month, UI_LANG)}</td><td class="num">${fmtMoney(p.total)}</td>
      <td>${p.status === "void" ? html`<span class="pill bad" title="${p.void_reason || ""}">ملغي</span>` : ""}</td><td><button class="btn sm" data-pp>${ico("dl")} طباعة</button></td></tr>`)}</tbody></table></div>` : html`<p class="hint">ما فيه إيصالات بعد</p>`}
    <h3 class="lbl" style="margin-top:14px">شهادات الراتب (${certs.length})</h3>
    ${certs.length ? html`<div class="tbl-wrap"><table><tbody>${certs.map(c => html`<tr data-c="${c.id}" class="${c.status === "void" ? "void" : ""}"><td class="num">${c.cert_no}</td><td>${fmtDay(c.cert_date)}</td><td class="wrap">${c.recipient_entity || c.recipient_name || "—"}</td><td>${c.lang === "ar" ? "عربي" : "English"}</td>
      <td>${c.status === "void" ? html`<span class="pill bad">ملغية</span>` : ""}</td><td><button class="btn sm" data-cp>${ico("dl")} طباعة</button></td></tr>`)}</tbody></table></div>` : html`<p class="hint">ما فيه شهادات بعد</p>`}`,
    { wide: true, submit: "", cancel: "إغلاق",
      extra: `<button type="button" class="btn" id="ve-edit">${ico("edit").__raw} تعديل الملف</button><button type="button" class="btn" id="ve-slip">${ico("inv").__raw} إيصال راتب</button><button type="button" class="btn" id="ve-cert">${ico("content").__raw} شهادة راتب</button>` });
  const d = $("#modal");
  $("#ve-edit").onclick = () => editEmployee(emp, el);
  $("#ve-slip").onclick = () => newPayslip(emp, el);
  $("#ve-cert").onclick = () => newCertificate(emp, el);
  d.querySelector(".mb").onclick = e => {
    const pp = e.target.closest("[data-pp]"); if (pp) return printPayslips([slips.find(x => x.id === pp.closest("[data-p]").dataset.p)]);
    const cp = e.target.closest("[data-cp]"); if (cp) return printCert(certs.find(x => x.id === cp.closest("[data-c]").dataset.c));
  };
}

function printPayslips(list) {
  const pages = list.map(p => { const tpl = HR.tpls.find(t => t.id === p.template_id) || tplFor("receipt"); return tpl && { tpl, vals: payslipValues(p) }; }).filter(Boolean);
  if (!pages.length) return toast("ما فيه قالب إيصال فعّال", "bad");
  printDocs(pages, list.length === 1 ? list[0].receipt_no : "إيصالات الرواتب");
}
function printCert(c) {
  const tpl = HR.tpls.find(t => t.id === c.template_id) || tplFor("certificate", c.lang);
  if (!tpl) return toast("ما فيه قالب شهادة فعّال", "bad");
  printDocs([{ tpl, vals: c.data || {} }], c.cert_no);
}

async function newPayslip(emp, el, preMonth) {
  const ym = preMonth || monthKey();
  const lines = SAL_PARTS.filter(([k]) => Number(emp[k]) > 0).map(([k, ar]) => ({ label: ar, en: SAL_PARTS.find(s => s[0] === k)[2], amount: Number(emp[k]), type: "add" }));
  if (!lines.length) lines.push({ label: "الراتب", en: "Salary", amount: 0, type: "add" });
  const tpls = HR.tpls.filter(t => t.kind === "receipt" && t.active);
  if (!tpls.length) return toast("ما فيه قالب إيصال فعّال — أضفه من «القوالب والإعدادات»", "bad");
  const st = { lines, beingTouched: false };
  const d = modal(`إيصال راتب — ${emp.code} ${empName(emp)}`, html`
    <div class="grid g3"><div class="f"><label>شهر الراتب</label><input type="month" name="month" value="${ym}"></div>
      <div class="f"><label>الفترة من</label><input type="date" name="period_from" value="${ym}-01"></div>
      <div class="f"><label>إلى</label><input type="date" name="period_to" value="${lastDay(ym)}"></div></div>
    <div class="bi"><div class="f"><label>تاريخ الإيصال</label><input type="date" name="receipt_date" value="${today()}"></div>
      <div class="f"><label>القالب</label><select name="tpl">${tpls.map(t => html`<option value="${t.id}" ${t.is_default ? "selected" : ""}>${t.name}</option>`)}</select></div></div>
    <p id="dup" class="banner warn" hidden></p>
    <div class="f"><span class="lbl">المبالغ — عدّل أو أضف أو اخصم هالمرة بس (ملف الموظف ما يتغيّر)</span><div class="rows" id="pl"></div>
      <div class="row"><button type="button" class="btn sm" data-add="add">${ico("plus")} إضافة مبلغ</button><button type="button" class="btn sm" data-add="deduct">− خصم</button></div></div>
    <div class="calc"><div><span>الصافي</span><b class="num" id="ptot"></b></div><div style="grid-column:span 3"><span>كتابةً</span><b id="pw" style="font-size:13px;font-weight:500"></b></div></div>
    <div class="f"><label>البيان (يطلع في الإيصال) — يتعبّى تلقائياً</label><textarea name="being_for" dir="ltr" rows="2"></textarea></div>
    <div class="f"><label>ملاحظة داخلية (ما تنطبع)</label><input type="text" name="notes"></div>`,
    { wide: true, submit: "إصدار وطباعة", onSubmit: async f => {
      const clean = st.lines.filter(l => (l.label || "").trim() && Number(l.amount) > 0).map(l => ({ label: l.label.trim(), en: l.en || "", amount: Number(l.amount), type: l.type }));
      if (!clean.length) { toast("أضف مبلغ واحد على الأقل", "bad"); return false; }
      const total = calc();
      if (total < 0) { toast("الصافي بالسالب — راجع الخصومات", "bad"); return false; }
      const row = { employee_id: emp.id, month: f.month.value + "-01", period_from: f.period_from.value || null, period_to: f.period_to.value || null, receipt_date: f.receipt_date.value || today(),
        lines: clean, words_en: wordsEn(total), words_ar: wordsAr(total), being_for: f.being_for.value.trim(), notes: f.notes.value.trim(), template_id: f.tpl.value };
      const saved = await api.insert("payslips", row);
      toast(`انحفظ الإيصال ${saved.receipt_no}`, "ok");
      printPayslips([saved]);
      if (hrTab === "pay") VIEWS.hr(el);
      return true;
    } });
  const f = $("form", d);
  const lineEn = l => l.en || l.label;
  const calc = () => st.lines.reduce((a, l) => a + (l.type === "deduct" ? -1 : 1) * Number(l.amount || 0), 0);
  const autoBeing = () => { const m = f.month.value; const adds = st.lines.filter(l => l.type !== "deduct" && Number(l.amount) > 0), deds = st.lines.filter(l => l.type === "deduct" && Number(l.amount) > 0);
    return "Salary for " + monthLabel(m, "en") + ": " + adds.map(l => `${lineEn(l)} ${fmtMoney(l.amount)}`).join(" + ") + (deds.length ? " − " + deds.map(l => `${lineEn(l)} ${fmtMoney(l.amount)}`).join(" − ") : ""); };
  const paint = () => {
    put($("#pl", d), st.lines.map((l, n) => html`<div class="r pline ${l.type}"><span class="pill ${l.type === "deduct" ? "bad" : "ok"}">${l.type === "deduct" ? "خصم" : "إضافة"}</span>
      <input type="text" placeholder="البند (مثلاً: ساعات إضافية، سلفة، غياب)" value="${l.label}" data-l="${n}.label">
      <input type="text" placeholder="بالإنجليزي للإيصال (اختياري)" value="${l.en || ""}" data-l="${n}.en" dir="ltr">
      <input type="number" min="0" step="0.01" class="num" value="${l.amount}" data-l="${n}.amount">
      <button type="button" class="btn icon" data-rm="${n}">×</button></div>`));
    sums();
  };
  const sums = () => { const t = calc(); $("#ptot", d).textContent = fmtMoney(t); $("#pw", d).textContent = UI_LANG === "en" ? wordsEn(t) : wordsAr(t);
    if (!st.beingTouched) f.being_for.value = autoBeing(); };
  const dupCheck = async () => { const r = await api.select("payslips", `select=receipt_no&employee_id=eq.${emp.id}&month=eq.${f.month.value}-01&status=eq.issued`).catch(() => []);
    const b = $("#dup", d); b.hidden = !r.length; b.textContent = r.length ? `تنبيه: فيه إيصال لنفس الشهر من قبل (${r.map(x => x.receipt_no).join("، ")}). تقدر تكمل لو هذا دفعة ثانية.` : ""; };
  f.oninput = e => {
    const x = e.target.closest("[data-l]");
    if (x) { const [n, k] = x.dataset.l.split("."); st.lines[+n][k] = k === "amount" ? x.value : x.value; sums(); return; }
    if (e.target.name === "being_for") st.beingTouched = true;
    if (e.target.name === "month" && f.month.value) { f.period_from.value = f.month.value + "-01"; f.period_to.value = lastDay(f.month.value); sums(); dupCheck(); }
  };
  f.onclick = e => {
    const a = e.target.closest("[data-add]"); if (a) { st.lines.push({ label: "", en: "", amount: "", type: a.dataset.add }); paint(); $$("#pl input[type=text]", d).slice(-2)[0].focus(); }
    const r = e.target.closest("[data-rm]"); if (r) { st.lines.splice(+r.dataset.rm, 1); paint(); }
  };
  paint(); dupCheck();
}

function newCertificate(emp, el) {
  const langs = ["ar", "en"].filter(l => tplFor("certificate", l));
  if (!langs.length) return toast("ما فيه قالب شهادة فعّال", "bad");
  const d = modal(`شهادة راتب — ${emp.code} ${empName(emp)}`, html`
    <div class="bi"><div class="f"><label>اللغة</label><select name="lang">${langs.map(l => html`<option value="${l}">${l === "ar" ? "عربي" : "English"}</option>`)}</select></div>
      <div class="f"><label>تاريخ الشهادة</label><input type="date" name="cert_date" value="${today()}"></div></div>
    <div class="bi"><div class="f"><label>موجّهة إلى (التحية)</label><input type="text" name="recipient_name"></div>
      <div class="f"><label>الجهة (بنك، سفارة، …)</label><input type="text" name="recipient_entity"></div></div>
    <div class="f"><label>الغرض من الشهادة</label><input type="text" name="purpose"></div>
    <div class="f"><label>القالب</label><select name="tpl"></select></div>
    <p class="hint">الاسم والجنسية والجواز والمسمى وتاريخ الالتحاق والراتب تنسحب تلقائياً من ملف الموظف. ${gross(emp) ? "" : html`<b style="color:var(--bad)">تنبيه: الراتب في الملف صفر.</b>`}</p>`,
    { submit: "إصدار وطباعة", onSubmit: async f => {
      const lang = f.lang.value, tpl = HR.tpls.find(t => t.id === f.tpl.value);
      const form = { cert_date: f.cert_date.value || today(), recipient_name: f.recipient_name.value.trim(), recipient_entity: f.recipient_entity.value.trim(), purpose: f.purpose.value.trim() };
      // the database writes the final certificate number into the stored copy
      const saved = await api.insert("certificates", { employee_id: emp.id, lang, template_id: tpl.id, ...form, data: certValues(emp, lang, form) });
      toast(`انحفظت الشهادة ${saved.cert_no}`, "ok");
      printDocs([{ tpl, vals: saved.data }], saved.cert_no);
      if (hrTab === "certs") VIEWS.hr(el);
      return true;
    } });
  const f = $("form", d);
  const sync = () => {
    const l = f.lang.value;
    put(f.tpl, HR.tpls.filter(t => t.kind === "certificate" && t.active && t.lang === l).map(t => html`<option value="${t.id}" ${t.is_default ? "selected" : ""}>${t.name}</option>`));
    if (!f.recipient_name.dataset.touched) f.recipient_name.value = l === "ar" ? "إلى من يهمه الأمر" : "To Whom It May Concern";
  };
  f.lang.onchange = sync; f.recipient_name.oninput = () => f.recipient_name.dataset.touched = "1"; f.purpose.oninput = () => f.purpose.dataset.touched = "1";
  sync();
}

async function hrPayroll(body, el) {
  const rows = await api.select("payslips", `select=*&month=eq.${hrMonth}-01&order=seq.asc`);
  const issued = rows.filter(r => r.status === "issued");
  const done = new Set(issued.map(r => r.employee_id));
  const missing = HR.emps.filter(e => e.status === "active" && !done.has(e.id));
  const [y, m] = hrMonth.split("-").map(Number);
  const hist = await api.select("payslips", `select=month,total,status&month=gte.${new Date(Date.UTC(y, m - 12, 1)).toISOString().slice(0, 10)}&status=eq.issued`).catch(() => []);
  const byMonth = {}; hist.forEach(r => { const k = r.month.slice(0, 7); byMonth[k] = (byMonth[k] || 0) + Number(r.total); });
  put(body, html`<div class="card"><div class="row" style="margin-bottom:12px">
      <input type="month" id="pm" value="${hrMonth}" style="max-width:200px"><span class="hint">${monthLabel(hrMonth, UI_LANG)}</span>
      <span class="sp"></span><span class="hint">${issued.length} إيصال · المجموع <b class="num">${fmtMoney(issued.reduce((a, r) => a + Number(r.total), 0))}</b></span>
      ${issued.length ? html`<button class="btn" id="pall">${ico("dl")} طباعة الكل</button><button class="btn" id="pcsv">${ico("dl")} Excel (CSV)</button>` : ""}</div>
    ${rows.length ? html`<div class="tbl-wrap"><table><thead><tr><th>الإيصال</th><th>الموظف</th><th>الإضافات</th><th>الخصومات</th><th>الصافي</th><th>أصدره</th><th>الحالة</th><th></th></tr></thead>
      <tbody>${rows.map(r => { const a = r.lines.filter(l => l.type !== "deduct").reduce((s, l) => s + Number(l.amount), 0), dd = r.lines.filter(l => l.type === "deduct").reduce((s, l) => s + Number(l.amount), 0);
        return html`<tr data-p="${r.id}" class="${r.status === "void" ? "void" : ""}"><td class="num">${r.receipt_no}</td><td class="wrap">${(r.emp && r.emp.code) || ""} ${empName(r.emp || {})}</td>
        <td class="num">${fmtMoney(a)}</td><td class="num">${dd ? fmtMoney(dd) : "—"}</td><td class="num"><b>${fmtMoney(r.total)}</b></td><td>${r.created_by_name || "—"}<br><span class="hint">${fmtDate(r.created_at)}</span></td>
        <td>${r.status === "void" ? html`<span class="pill bad" title="${r.void_reason || ""}">ملغي — ${r.void_reason || ""}</span>` : html`<span class="pill ok">صادر</span>`}</td>
        <td><div class="row" style="flex-wrap:nowrap"><button class="btn sm" data-pa="print">${ico("dl")} طباعة</button>${r.status === "issued" ? html`<button class="btn sm danger" data-pa="void">إلغاء</button>` : ""}</div></td></tr>`; })}</tbody></table></div>`
      : html`<p class="empty">ما فيه إيصالات لهذا الشهر بعد</p>`}
    ${missing.length ? html`<div class="banner warn" style="margin-top:12px">ما انصرف لهم إيصال هذا الشهر: ${missing.map(e => html`<button class="btn sm" data-miss="${e.id}" style="margin:2px">${e.code} ${empName(e)}</button>`)}</div>` : ""}</div>
    <div class="card"><h2>الرواتب آخر ١٢ شهر</h2>${Object.keys(byMonth).length ? html`<div class="tbl-wrap"><table><tbody>${Object.keys(byMonth).sort().reverse().map(k => html`<tr><td>${monthLabel(k, UI_LANG)}</td><td class="num">${fmtMoney(byMonth[k])}</td></tr>`)}</tbody></table></div>` : html`<p class="hint">ما فيه بيانات بعد</p>`}</div>`);
  $("#pm", body).onchange = e => { if (e.target.value) { hrMonth = e.target.value; VIEWS.hr(el); } };
  const pa = $("#pall", body); if (pa) pa.onclick = () => printPayslips(issued);
  const pc = $("#pcsv", body); if (pc) pc.onclick = () => {
    const lines = [["Receipt", "Code", "Name", "Month", "Additions", "Deductions", "Net", "Status", "Issued by", "Issued at"]].concat(rows.map(r => {
      const a = r.lines.filter(l => l.type !== "deduct").reduce((s, l) => s + Number(l.amount), 0), dd = r.lines.filter(l => l.type === "deduct").reduce((s, l) => s + Number(l.amount), 0);
      return [r.receipt_no, (r.emp || {}).code, empName(r.emp || {}), hrMonth, a, dd, r.total, r.status, r.created_by_name || "", r.created_at]; }));
    const csv = "﻿" + lines.map(l => l.map(v => `"${String(v ?? "").replace(/"/g, '""')}"`).join(",")).join("\r\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" }); const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = `pressio-payroll-${hrMonth}.csv`; document.body.appendChild(a); a.click(); setTimeout(() => a.remove(), 500);
  };
  body.onclick = async e => {
    const ms = e.target.closest("[data-miss]"); if (ms) return newPayslip(HR.emps.find(x => x.id === ms.dataset.miss), el, hrMonth);
    const b = e.target.closest("[data-pa]"); if (!b) return;
    const r = rows.find(x => x.id === b.closest("[data-p]").dataset.p);
    if (b.dataset.pa === "print") return printPayslips([r]);
    modal("إلغاء الإيصال " + r.receipt_no, html`<p class="hint">الإيصال يبقى محفوظ في السجل ومكتوب عليه «ملغي» مع السبب — ما ينحذف.</p><div class="f"><label>السبب *</label><input type="text" name="why" required></div>`,
      { submit: "إلغاء الإيصال", layer: "#modal", onSubmit: async f => { if (!f.why.value.trim()) { toast("اكتب السبب", "bad"); return false; }
        await api.rpc("void_hr_doc", { p_kind: "payslip", p_id: r.id, p_reason: f.why.value.trim() }); toast("انلغى", "ok"); VIEWS.hr(el); return true; } });
  };
}

async function hrCerts(body, el) {
  const rows = await api.select("certificates", "select=*&order=seq.desc&limit=300");
  put(body, html`<div class="card">${rows.length ? html`<div class="tbl-wrap"><table><thead><tr><th>الرقم</th><th>التاريخ</th><th>الموظف</th><th>الجهة / الغرض</th><th>اللغة</th><th>أصدرها</th><th>الحالة</th><th></th></tr></thead>
      <tbody>${rows.map(c => { const e = HR.emps.find(x => x.id === c.employee_id) || {}; return html`<tr data-c="${c.id}" class="${c.status === "void" ? "void" : ""}"><td class="num">${c.cert_no}</td><td>${fmtDay(c.cert_date)}</td>
        <td class="wrap">${e.code || ""} ${empName(e)}</td><td class="wrap">${c.recipient_entity || c.recipient_name || "—"}${c.purpose ? html`<br><span class="hint">${c.purpose}</span>` : ""}</td><td>${c.lang === "ar" ? "عربي" : "English"}</td>
        <td>${c.created_by_name || "—"}</td><td>${c.status === "void" ? html`<span class="pill bad">ملغية — ${c.void_reason || ""}</span>` : html`<span class="pill ok">صادرة</span>`}</td>
        <td><div class="row" style="flex-wrap:nowrap"><button class="btn sm" data-ca="print">${ico("dl")} طباعة</button>${c.status === "issued" ? html`<button class="btn sm danger" data-ca="void">إلغاء</button>` : ""}</div></td></tr>`; })}</tbody></table></div>`
    : html`<p class="empty">ما فيه شهادات بعد — افتح ملف الموظف واضغط «شهادة»</p>`}</div>`);
  body.onclick = e => {
    const b = e.target.closest("[data-ca]"); if (!b) return;
    const c = rows.find(x => x.id === b.closest("[data-c]").dataset.c);
    if (b.dataset.ca === "print") return printCert(c);
    modal("إلغاء الشهادة " + c.cert_no, html`<p class="hint">تبقى محفوظة في السجل ومكتوب عليها «ملغية» مع السبب.</p><div class="f"><label>السبب *</label><input type="text" name="why"></div>`,
      { submit: "إلغاء الشهادة", onSubmit: async f => { if (!f.why.value.trim()) { toast("اكتب السبب", "bad"); return false; }
        await api.rpc("void_hr_doc", { p_kind: "certificate", p_id: c.id, p_reason: f.why.value.trim() }); toast("انلغت", "ok"); VIEWS.hr(el); return true; } });
  };
}

const TPL_KEYS = {
  receipt: [["receipt_no", "رقم الإيصال"], ["receipt_date", "التاريخ"], ["employee_name", "اسم الموظف"], ["salary_month", "شهر الراتب"], ["id_passport", "الجواز / الهوية"],
    ["period_from", "الفترة من"], ["period_to", "إلى"], ["job_title", "المسمى"], ["department", "القسم"], ["amount_aed", "المبلغ"], ["amount_in_words", "المبلغ كتابةً"], ["being_for", "البيان"]],
  certificate: [["cert_no", "رقم الشهادة"], ["certificate_date", "التاريخ"], ["recipient_name", "التحية"], ["recipient_entity", "الجهة"], ["employee_name", "اسم الموظف"], ["nationality", "الجنسية"],
    ["passport_id", "الجواز"], ["job_title", "المسمى"], ["employment_start_date", "تاريخ الالتحاق"], ["basic_salary", "الأساسي"], ["housing_allowance", "السكن"],
    ["transport_allowance", "المواصلات"], ["other_allowance", "أخرى"], ["total_salary", "الإجمالي"], ["salary_in_words", "الإجمالي كتابةً"], ["certificate_purpose", "الغرض"]]
};
function sampleValues(kind, lang) {
  const e = { code: "PR-000", full_name_ar: "اسم الموظف", full_name_en: "Employee Name", nationality_ar: "الجنسية", nationality_en: "Nationality", passport_no: "A1234567",
    job_title_ar: "باريستا", job_title_en: "Barista", department: "البار", join_date: "2025-01-01", basic_salary: 2500, housing_allowance: 500, transport_allowance: 200, other_allowance: 0 };
  if (kind === "receipt") return payslipValues({ receipt_no: "SR-00000", receipt_date: today(), month: monthKey() + "-01", period_from: monthKey() + "-01", period_to: lastDay(monthKey()), emp: e,
    lines: [{ label: "Basic", en: "Basic", amount: 2500, type: "add" }, { label: "Housing", en: "Housing", amount: 500, type: "add" }, { label: "Advance", en: "Advance", amount: 100, type: "deduct" }], total: 2900 });
  return certValues(e, lang, { cert_no: "SC-00000", recipient_name: lang === "ar" ? "إلى من يهمه الأمر" : "To Whom It May Concern", recipient_entity: lang === "ar" ? "البنك" : "Bank", purpose: lang === "ar" ? "فتح حساب" : "Opening a bank account" });
}

async function hrTemplates(body, el) {
  const hs = HR.settings;
  put(body, html`<div class="card"><h2 style="margin-bottom:10px">القوالب</h2>
      <div class="tbl-wrap"><table><thead><tr><th>القالب</th><th>النوع</th><th>اللغة</th><th>الحالة</th><th></th></tr></thead>
      <tbody>${HR.tpls.map(t => html`<tr data-t="${t.id}"><td>${t.name}${t.is_default ? html` <span class="pill ok">الأساسي</span>` : ""}</td><td>${t.kind === "receipt" ? "إيصال راتب" : "شهادة راتب"}</td><td>${t.lang === "ar" ? "عربي" : "English"}</td>
        <td>${t.active ? "فعّال" : html`<span class="hint">موقوف</span>`}</td><td><div class="row" style="flex-wrap:nowrap"><button class="btn sm" data-ta="preview">${ico("eye")} معاينة</button>
        ${isAdmin() ? html`${t.is_default ? "" : html`<button class="btn sm" data-ta="default">اجعله الأساسي</button>`}<button class="btn sm" data-ta="toggle">${t.active ? "إيقاف" : "تفعيل"}</button>` : ""}</div></td></tr>`)}</tbody></table></div>
      ${isAdmin() ? html`<div class="banner" style="margin-top:12px"><b>رفع قالب جديد:</b> صمّم القالب (Canva / Word / Acrobat) واحفظه PDF <b>قابل للتعبئة</b>، وسمِّ الخانات بنفس أسماء الخانات تحت. الموقع يقرأ مكان كل خانة ويعبّيها تلقائياً.
        <div class="row" style="margin-top:10px"><select id="nk" style="max-width:160px"><option value="receipt">إيصال راتب</option><option value="certificate">شهادة راتب</option></select>
        <select id="nl" style="max-width:120px"><option value="en">English</option><option value="ar">عربي</option></select>
        <label class="btn primary">${ico("upl")} اختر ملف PDF<input type="file" id="npdf" accept="application/pdf" hidden></label></div>
        <details style="margin-top:8px"><summary class="hint" style="cursor:pointer">أسماء الخانات</summary><p class="hint ltr" style="direction:ltr;text-align:left">
          receipt: ${TPL_KEYS.receipt.map(k => k[0]).join(", ")}<br>certificate: ${TPL_KEYS.certificate.map(k => k[0]).join(", ")}</p></details></div>` : ""}</div>
    <div class="card"><h2>بيانات الشركة في المستندات</h2>
      <form id="hsf" class="grid" novalidate>
        <div class="bi"><div class="f"><label>اسم الشركة بالعربي</label><input name="company_ar" value="${hs.company_ar || ""}"></div><div class="f"><label>Company name (English)</label><input name="company_en" dir="ltr" value="${hs.company_en || ""}"></div></div>
        <div class="bi"><div class="f"><label>العنوان بالعربي</label><input name="address_ar" value="${hs.address_ar || ""}"></div><div class="f"><label>الهاتف</label><input name="phone" dir="ltr" value="${hs.phone || ""}"></div></div>
        <div class="bi"><div class="f"><label>اسم المفوّض بالتوقيع (عربي)</label><input name="signatory_ar" value="${hs.signatory_ar || ""}"></div><div class="f"><label>المنصب (عربي)</label><input name="signatory_title_ar" value="${hs.signatory_title_ar || ""}"></div></div>
        <div class="f"><label>الأقسام (افصل بفاصلة)</label><input name="departments" value="${(hs.departments || []).join("، ")}"></div>
        <div class="row end"><button class="btn primary" type="submit">حفظ</button></div></form>
      <p class="hint">القالب الإنجليزي الحالي مطبوع فيه اسم الشركة والتوقيع كما هي في ملف الـ PDF.</p></div>
    ${isAdmin() ? html`<div class="card"><div class="row between"><div><h2>نسخة احتياطية لبيانات الموظفين</h2><p class="hint">تنحفظ نسخة تلقائية كل يوم على السيرفر (٩٠ يوم). هنا تقدر تنزّل نسخة على جهازك.</p></div>
      <button class="btn" id="hrbk">${ico("dl")} تنزيل نسخة الآن</button></div></div>` : ""}`);
  $("#hsf", body).onsubmit = async e => {
    e.preventDefault(); const f = e.target;
    const data = { ...HR.settings }; ["company_ar", "company_en", "address_ar", "phone", "signatory_ar", "signatory_title_ar"].forEach(k => data[k] = f[k].value.trim());
    data.departments = f.departments.value.split(/[،,]/).map(s => s.trim()).filter(Boolean);
    await busy($("button[type=submit]", f), async () => { await api.update("hr_settings", "id=eq.1", { data }); HR.settings = data; toast("انحفظ", "ok"); });
  };
  const bk = $("#hrbk", body); if (bk) bk.onclick = () => busy(bk, async () => {
    const id = await api.rpc("save_hr_backup"); const r = await api.select("hr_backups", `select=data&id=eq.${id}`);
    download(`pressio-hr-backup-${today()}.json`, r[0].data); toast("انحفظ الملف", "ok"); });
  const np = $("#npdf", body); if (np) np.onchange = e => { const file = e.target.files[0]; e.target.value = ""; if (file) uploadTemplate(file, $("#nk", body).value, $("#nl", body).value, el); };
  body.onclick = async e => {
    const b = e.target.closest("[data-ta]"); if (!b) return;
    const t = HR.tpls.find(x => x.id === b.closest("[data-t]").dataset.t);
    if (b.dataset.ta === "preview") return printDocs([{ tpl: t, vals: sampleValues(t.kind, t.lang) }], "معاينة — " + t.name);
    if (b.dataset.ta === "toggle") return busy(b, async () => { await api.update("doc_templates", `id=eq.${enc(t.id)}`, { active: !t.active }); VIEWS.hr(el); });
    if (b.dataset.ta === "default") return busy(b, async () => {
      for (const o of HR.tpls.filter(x => x.kind === t.kind && x.lang === t.lang && x.is_default)) await api.update("doc_templates", `id=eq.${enc(o.id)}`, { is_default: false });
      await api.update("doc_templates", `id=eq.${enc(t.id)}`, { is_default: true, active: true }); VIEWS.hr(el); });
  };
}

/* a new fillable PDF becomes a template: page 1 is drawn as the background, each form field's box becomes a slot */
async function uploadTemplate(file, kind, lang, el) {
  await busy(null, async () => {
    if (!window.pdfjsLib) {
      await new Promise((res, rej) => { const s = document.createElement("script"); s.src = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js"; s.onload = res; s.onerror = () => rej(new Error("تعذّر تحميل قارئ PDF")); document.head.appendChild(s); });
      window.pdfjsLib.GlobalWorkerOptions.workerSrc = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
    }
    const pdf = await window.pdfjsLib.getDocument({ data: await file.arrayBuffer() }).promise;
    const page = await pdf.getPage(1);
    const vp1 = page.getViewport({ scale: 1 });
    const annots = await page.getAnnotations();
    const known = new Set(TPL_KEYS[kind].map(k => k[0]));
    const fields = {}, unknown = [];
    annots.filter(a => a.subtype === "Widget" && a.fieldName).forEach(a => {
      const name = a.fieldName.split(".").pop();
      const [x1, y1, x2, y2] = a.rect;
      const size = Number((String(a.defaultAppearanceData && a.defaultAppearanceData.fontSize) || "").trim()) || Math.min(11, (y2 - y1) * 0.6);
      if (known.has(name)) fields[name] = { x: +x1.toFixed(1), y: +(vp1.height - y2).toFixed(1), w: +(x2 - x1).toFixed(1), h: +(y2 - y1).toFixed(1), size: +size.toFixed(1), ...(lang === "ar" ? { dir: "rtl" } : {}), ...(a.multiLine ? { multi: true } : {}) };
      else unknown.push(name);
    });
    if (!Object.keys(fields).length) throw new Error("ما لقيت خانات بأسماء معروفة في الملف — تأكد إنه PDF قابل للتعبئة وأسماء الخانات صحيحة");
    const scale = 200 / 72, vp = page.getViewport({ scale });
    const canvas = document.createElement("canvas"); canvas.width = Math.round(vp.width); canvas.height = Math.round(vp.height);
    const ctx = canvas.getContext("2d"); ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({ canvasContext: ctx, viewport: vp, annotationMode: window.pdfjsLib.AnnotationMode ? window.pdfjsLib.AnnotationMode.DISABLE : 0 }).promise;
    const blob = await new Promise(r => canvas.toBlob(r, "image/png"));
    const path = `templates/${kind}-${lang}-${uid()}.png`;
    await api.upload("media", path, blob);
    const missing = TPL_KEYS[kind].filter(k => !fields[k[0]]).map(k => k[1]);
    const t = await api.insert("doc_templates", { kind, lang, name: file.name.replace(/\.pdf$/i, ""), page: { w: +vp1.width.toFixed(2), h: +vp1.height.toFixed(2) }, bg_url: api.publicUrl(path), fields, active: true, is_default: false });
    toast(`انضاف القالب (${Object.keys(fields).length} خانة)` + (missing.length ? ` — خانات ناقصة: ${missing.join("، ")}` : "") + (unknown.length ? ` — تم تجاهل: ${unknown.join(", ")}` : ""), "ok");
    await hrLoad(true); VIEWS.hr(el);
    printDocs([{ tpl: t, vals: sampleValues(kind, lang) }], "معاينة القالب الجديد");
  });
}

start();
})();
