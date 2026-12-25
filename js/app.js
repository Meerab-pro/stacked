// app.js — wires the page together. Never uses innerHTML with anything a person typed (safer).

const KEY = "stacked.v1";
const $ = id => document.getElementById(id);

function el(tag, attrs, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === "class") n.className = v;
    else if (k.startsWith("on")) n.addEventListener(k.slice(2), v);
    else n.setAttribute(k, v);
  }
  for (const c of kids.flat()) if (c != null && c !== false) n.append(c);
  return n;
}

const today = () => startOfDay(new Date());

function blankState() {
  return { currency: "$", balance: 0, bills: 0, income: { amount: 0, freq: "biweekly", next: iso(addDays(today(), 7)) }, plans: [] };
}
function load() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY));
    if (s && Array.isArray(s.plans) && s.income) return s;
  } catch {}
  return blankState();
}
let state = load();
function save() { localStorage.setItem(KEY, JSON.stringify(state)); }

// ---------- formatting ----------
const money = c => {
  const neg = c < 0, v = Math.abs(c) / 100;
  const s = v.toLocaleString("en-US", { minimumFractionDigits: v % 1 ? 2 : 0, maximumFractionDigits: 2 });
  return (neg ? "−" : "") + state.currency + s;
};
const day = d => d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
const shortDay = d => d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
const toCentsInput = v => { const n = parseFloat(v); return isFinite(n) && n >= 0 ? Math.round(n * 100) : 0; };
const fromCents = c => (c ? (c / 100).toFixed(2).replace(/\.00$/, "") : "");

function toast(msg) {
  const t = $("toast");
  t.textContent = msg; t.hidden = false;
  clearTimeout(toast.t); toast.t = setTimeout(() => (t.hidden = true), 2800);
}

// ---------- money form ----------
function fillMoneyForm() {
  $("mBalance").value = fromCents(state.balance);
  $("mPay").value = fromCents(state.income.amount);
  $("mFreq").value = state.income.freq;
  $("mNext").value = state.income.next;
  $("mBills").value = fromCents(state.bills);
  $("mCur").value = state.currency;
  document.querySelectorAll(".cur").forEach(s => (s.textContent = state.currency));
}
function readMoneyForm() {
  state.balance = toCentsInput($("mBalance").value);
  state.income.amount = toCentsInput($("mPay").value);
  state.income.freq = $("mFreq").value;
  if ($("mNext").value) state.income.next = $("mNext").value;
  state.bills = toCentsInput($("mBills").value);
  state.currency = $("mCur").value;
  document.querySelectorAll(".cur").forEach(s => (s.textContent = state.currency));
  save(); render();
}
$("moneyForm").addEventListener("input", readMoneyForm);
$("moneyForm").addEventListener("submit", e => e.preventDefault());

// ---------- plans ----------
function nextColor() {
  const used = new Set(state.plans.map(p => p.color));
  return COLORS.find(c => !used.has(c)) || COLORS[state.plans.length % COLORS.length];
}
function freqWord(f) { return f === "weekly" ? "every week" : f === "monthly" ? "every month" : "every 2 weeks"; }

$("planForm").addEventListener("submit", e => {
  e.preventDefault();
  const store = $("pStore").value.trim();
  const each = toCentsInput($("pEach").value);
  const left = parseInt($("pLeft").value, 10);
  const next = $("pNext").value;
  const msg = $("formMsg");
  if (!store) return (msg.textContent = "Add the store or item name.");
  if (!each) return (msg.textContent = "Add how much each payment is.");
  if (!(left >= 1 && left <= 48)) return (msg.textContent = "Payments left should be between 1 and 48.");
  if (!next) return (msg.textContent = "Add the next payment date.");
  msg.textContent = "";
  state.plans.push({ id: "p" + Date.now().toString(36), store, each, left, freq: $("pFreq").value, next, lateFee: toCentsInput($("pFee").value), color: nextColor() });
  save();
  $("planForm").reset(); $("pFreq").value = "biweekly";
  $("formTitle").textContent = "Or type it in";
  render();
  toast(`Added ${store}.`);
  if (!state.income.amount) $("money").scrollIntoView({ behavior: "smooth" });
});

function removePlan(id) {
  const p = state.plans.find(x => x.id === id);
  state.plans = state.plans.filter(x => x.id !== id);
  save(); render();
  if (p) toast(`Removed ${p.store}.`);
}

function renderPlans() {
  const list = $("planList");
  list.replaceChildren();
  $("noPlans").hidden = state.plans.length > 0;
  for (const p of state.plans) {
    const remaining = p.each * p.left;
    const sw = el("span", { class: "swatch" }); sw.style.background = p.color;
    list.append(el("li", { class: "plan" },
      sw,
      el("div", { class: "plan-main" },
        el("strong", {}, p.store),
        el("span", { class: "muted small" }, `${money(p.each)} ${freqWord(p.freq)} · ${p.left} left · next ${shortDay(parseISO(p.next))}`)),
      el("span", { class: "plan-total" }, money(remaining)),
      el("button", { class: "btn icon", type: "button", "aria-label": `Remove ${p.store}`, onclick: () => removePlan(p.id) }, "✕")));
  }
}

// ---------- paste an email ----------
$("readBtn").addEventListener("click", () => {
  const text = $("paste").value.trim();
  if (!text) return toast("Paste an email first.");
  const r = parseConfirmation(text, today());
  const found = [];
  if (r.store) { $("pStore").value = r.store; found.push("store"); }
  if (r.each) { $("pEach").value = fromCents(r.each); found.push("amount"); }
  if (r.left) { $("pLeft").value = r.left; found.push("payments left"); }
  if (r.freq) { $("pFreq").value = r.freq; found.push("how often"); }
  if (r.next) { $("pNext").value = r.next; found.push("next date"); }
  if (r.lateFee) { $("pFee").value = fromCents(r.lateFee); found.push("late fee"); }
  if (!found.length) return toast("Couldn't find plan details. Type them in below.");
  $("formTitle").textContent = `Found: ${found.join(", ")}. Check it, then add.`;
  $("planForm").scrollIntoView({ behavior: "smooth", block: "center" });
  $("addBtn").focus({ preventScroll: true });
});
$("sampleBtn").addEventListener("click", () => { $("paste").value = sampleEmail(today()); });

// ---------- the picture ----------
function renderPicture() {
  const ready = state.plans.length > 0 && state.income.amount > 0;
  $("picture").hidden = !ready;
  $("checkSec").hidden = !ready;
  if (!ready) return;
  const a = analyze(state, today());

  // Headline
  const h = $("headline");
  h.className = "headline " + (a.risky.length ? "red" : a.periods.some(p => p.status === "amber") ? "amber" : "green");
  if (a.crunch && a.risky.length) {
    const c = a.crunch;
    const when = c.daysBeforePayday ? `${c.daysBeforePayday} day${c.daysBeforePayday > 1 ? "s" : ""} before payday` : "on payday";
    h.textContent = `On ${day(c.date)} you owe ${money(c.amount)} in one day, ${when}. ${a.risky.length} payment${a.risky.length > 1 ? "s" : ""} might fail${a.riskFees ? `, which could cost ${money(a.riskFees)} in late fees` : ""}.`;
  } else if (a.periods.some(p => p.status === "amber")) {
    h.textContent = `You can cover everything, but some weeks are tight. Your tightest one leaves ${money(a.tightest.left)}.`;
  } else {
    h.textContent = `You're on track. Every payment is covered, and your tightest week still leaves ${money(a.tightest ? a.tightest.left : state.balance)}.`;
  }

  $("tOwed").textContent = money(a.totalOwed);
  $("tCrunch").textContent = a.crunch ? shortDay(a.crunch.date) : "—";
  $("tCrunchSub").textContent = a.crunch ? `${money(a.crunch.amount)} · ${a.crunch.count} payment${a.crunch.count > 1 ? "s" : ""}` : "";
  $("tFree").textContent = a.freeBy ? shortDay(a.freeBy) : "—";
  $("tShare").textContent = Math.round(a.share90 * 100) + "%";

  // Periods
  const ol = $("periods");
  ol.replaceChildren();
  const scale = Math.max(1, ...a.periods.map(p => Math.max(p.available, p.due)));
  for (const p of a.periods) {
    const track = el("div", { class: "track" });
    const cap = el("div", { class: "cap" }); cap.style.width = (Math.max(0, p.available) / scale * 100) + "%";
    track.append(cap);
    let x = 0;
    for (const pay of p.payments) {
      const seg = el("div", { class: "seg" + (pay.atRisk ? " over" : ""), title: `${pay.store}: ${money(pay.amount)} on ${day(pay.date)}` });
      seg.style.left = (x / scale * 100) + "%";
      seg.style.width = (pay.amount / scale * 100) + "%";
      if (!pay.atRisk) seg.style.background = pay.color;
      track.append(seg);
      x += pay.amount;
    }
    const label = p.kind === "now" ? `Now → ${shortDay(p.end)}` : `Payday ${shortDay(p.start)}`;
    const word = { green: "OK", amber: "Tight", red: "Short" }[p.status];
    ol.append(el("li", { class: "period " + p.status },
      el("div", { class: "per-top" },
        el("strong", {}, label),
        el("span", { class: "pill " + p.status }, word)),
      track,
      el("div", { class: "per-nums muted small" },
        el("span", {}, `Money: ${money(p.available)}`),
        el("span", {}, `Pay-later due: ${money(p.due)}`),
        el("span", {}, p.risk.length ? `Short by ${money(p.risk.reduce((s, r) => s + r.amount, 0) - p.left)}` : `Left: ${money(p.left)}`))));
  }

  // Risk list
  $("riskCard").hidden = !a.risky.length;
  const rl = $("riskList");
  rl.replaceChildren();
  for (const r of a.risky) {
    rl.append(el("li", {},
      el("span", {}, el("strong", {}, r.store), ` · ${day(r.date)}`),
      el("span", {}, money(r.amount), r.lateFee ? el("span", { class: "muted small" }, ` + up to ${money(r.lateFee)} fee`) : null)));
  }
}

// ---------- can I afford one more? ----------
$("checkForm").addEventListener("submit", e => {
  e.preventDefault();
  const price = toCentsInput($("ckPrice").value);
  const v = $("verdict");
  if (!price) { v.hidden = false; v.className = "verdict"; v.textContent = "Type a price first."; return; }
  const store = $("ckStore").value.trim() || "this";
  const r = checkPurchase(state, today(), price, store);
  v.hidden = false;
  v.className = "verdict " + r.level;
  let detail;
  if (r.level === "red" && r.short === "Not yet") detail = `You're already short on ${day(r.date)}, before buying anything new. Sort out the payments above first, then check again.`;
  else if (r.level === "red") detail = `Buying ${store} (${money(r.each)} today, then 3 more every 2 weeks) would leave you short on ${day(r.date)}${r.fees > 0 ? `, and could cost ${money(r.fees)} in late fees` : ""}. Wait until after your next payday, or pay off a plan first.`;
  else if (r.level === "amber") detail = `You'd still cover everything, but the week of ${shortDay(r.date)} would only leave ${money(r.left)}.`;
  else detail = `Every payment would still be covered.${r.left != null ? ` Your tightest week would leave ${money(r.left)}.` : ""}`;
  v.replaceChildren(el("strong", {}, r.short + ". "), detail);
});

// ---------- calendar file ----------
function icsEscape(s) { return String(s).replace(/[\\;,]/g, m => "\\" + m).replace(/\n/g, "\\n"); }
$("icsBtn").addEventListener("click", () => {
  const a = analyze(state, today());
  const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+/, "");
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Stacked//Pay later planner//EN", "CALSCALE:GREGORIAN"];
  a.payments.forEach((p, i) => {
    const d = iso(p.date).replace(/-/g, ""), d2 = iso(addDays(p.date, 1)).replace(/-/g, "");
    lines.push("BEGIN:VEVENT", `UID:stacked-${d}-${i}@stacked.local`, `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${d}`, `DTEND;VALUE=DATE:${d2}`,
      `SUMMARY:${icsEscape(`Pay later: ${p.store} ${money(p.amount)}`)}`,
      `DESCRIPTION:${icsEscape("Make sure the money is in your account today. Added by Stacked.")}`,
      "BEGIN:VALARM", "TRIGGER:-P1D", "ACTION:DISPLAY", `DESCRIPTION:${icsEscape(`Tomorrow: ${p.store} ${money(p.amount)}`)}`, "END:VALARM",
      "END:VEVENT");
  });
  lines.push("END:VCALENDAR");
  const blob = new Blob([lines.join("\r\n") + "\r\n"], { type: "text/calendar" });
  const url = URL.createObjectURL(blob);
  const link = el("a", { href: url, download: "pay-later-payments.ics" });
  document.body.append(link); link.click(); link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  toast(`Calendar file with ${a.payments.length} payments downloaded.`);
});

// ---------- examples & reset ----------
function loadExample(name) {
  state = exampleState(name, today());
  save(); fillMoneyForm(); render();
  $("picture").scrollIntoView({ behavior: "smooth" });
  toast(name === "sam" ? "Example: Sam, 19, has 4 pay-later plans." : "Example: Maya has 2 plans and a monthly salary.");
}
$("exSam").addEventListener("click", () => loadExample("sam"));
$("heroExample").addEventListener("click", () => loadExample("sam"));
$("exMaya").addEventListener("click", () => loadExample("maya"));
$("resetBtn").addEventListener("click", () => {
  if (!confirm("Delete everything and start over?")) return;
  state = blankState(); save(); fillMoneyForm(); render();
  $("verdict").hidden = true;
  window.scrollTo({ top: 0, behavior: "smooth" });
});

function render() { renderPlans(); renderPicture(); }

$("pNext").min = iso(today());
fillMoneyForm();
render();
