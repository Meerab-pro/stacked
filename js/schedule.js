// schedule.js — the maths. Money is always whole cents (integers), so nothing gets lost in rounding.

const PER_YEAR = { weekly: 52, biweekly: 26, monthly: 12 };

function parseISO(s) { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); }
function iso(d) { return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; }
function addDays(d, n) { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); x.setDate(x.getDate() + n); return x; }
function addMonths(d, n) {
  const x = new Date(d.getFullYear(), d.getMonth() + n, 1);
  const last = new Date(x.getFullYear(), x.getMonth() + 1, 0).getDate();
  x.setDate(Math.min(d.getDate(), last));
  return x;
}
function stepDate(d, freq, k) { return freq === "monthly" ? addMonths(d, k) : addDays(d, k * (freq === "weekly" ? 7 : 14)); }
function daysBetween(a, b) { return Math.round((b - a) / 86400000); }
function startOfDay(d) { return new Date(d.getFullYear(), d.getMonth(), d.getDate()); }

// Split a price into n payments that add up exactly (the first ones get the leftover cents).
function splitCents(total, n) {
  const base = Math.floor(total / n), extra = total - base * n;
  return Array.from({ length: n }, (_, i) => base + (i < extra ? 1 : 0));
}

// Every upcoming payment of one plan.
function installments(plan) {
  const start = parseISO(plan.next);
  const amounts = plan.amounts || Array(plan.left).fill(plan.each);
  return amounts.map((amount, k) => ({
    planId: plan.id, store: plan.store, color: plan.color,
    date: stepDate(start, plan.freq, k), amount, lateFee: plan.lateFee || 0,
  }));
}

// Paydays from `from` up to `to` (inclusive).
function paydays(income, from, to) {
  const anchor = parseISO(income.next), out = [];
  for (let k = -60; k < 400; k++) {
    const d = stepDate(anchor, income.freq, k);
    if (d > to) break;
    if (d >= from) out.push(d);
  }
  return out;
}

// The main analysis: split time into pay periods and check whether each period's money covers its payments.
function analyze(state, today, extraPlan) {
  today = startOfDay(today);
  const plans = extraPlan ? [...state.plans, extraPlan] : state.plans;
  const pays = plans.flatMap(installments).filter(p => p.date >= today).sort((a, b) => a.date - b.date);
  const inc = state.income;
  const lastDue = pays.length ? pays[pays.length - 1].date : today;
  const horizon = addDays(lastDue > addDays(today, 56) ? lastDue : addDays(today, 56), 1);
  const pd = paydays(inc, today, addDays(horizon, 35));
  const billsShare = Math.round((state.bills || 0) * 12 / PER_YEAR[inc.freq]);

  // Build the periods
  const periods = [];
  if (!pd.length || pd[0] > today) periods.push({ start: today, end: pd.length ? addDays(pd[0], -1) : horizon, income: 0, kind: "now" });
  for (let i = 0; i < pd.length && pd[i] <= horizon; i++) {
    periods.push({ start: pd[i], end: pd[i + 1] ? addDays(pd[i + 1], -1) : addDays(pd[i], 13), income: inc.amount - billsShare, kind: "pay" });
  }

  let carry = state.balance || 0;
  for (const per of periods) {
    per.available = per.kind === "now" ? carry : carry + per.income;
    per.payments = pays.filter(p => p.date >= per.start && p.date <= per.end);
    per.due = per.payments.reduce((s, p) => s + p.amount, 0);
    let money = per.available;
    per.risk = [];
    for (const p of per.payments) {
      if (money >= p.amount) { money -= p.amount; p.atRisk = false; }
      else { p.atRisk = true; per.risk.push(p); }
    }
    per.left = money;
    per.status = per.risk.length ? "red" : (per.available > 0 && per.due / per.available > 0.25 ? "amber" : "green");
    carry = Math.max(0, money);
  }

  // Crunch day: the single day with the most to pay
  const byDay = new Map();
  for (const p of pays) byDay.set(iso(p.date), (byDay.get(iso(p.date)) || 0) + p.amount);
  let crunch = null;
  for (const [day, amount] of byDay) if (!crunch || amount > crunch.amount) crunch = { day, amount };
  if (crunch) {
    const d = parseISO(crunch.day);
    const next = pd.find(x => x >= d);
    crunch.date = d;
    crunch.daysBeforePayday = next ? daysBetween(d, next) : null;
    crunch.count = pays.filter(p => iso(p.date) === crunch.day).length;
  }

  const risky = pays.filter(p => p.atRisk);
  const in90 = addDays(today, 90);
  const due90 = pays.filter(p => p.date <= in90).reduce((s, p) => s + p.amount, 0);
  const pay90 = pd.filter(d => d <= in90).length * inc.amount;
  const relevant = periods.filter(p => p.payments.length || p.start <= lastDue);

  return {
    payments: pays,
    periods: relevant.length ? relevant : periods.slice(0, 1),
    totalOwed: pays.reduce((s, p) => s + p.amount, 0),
    freeBy: pays.length ? lastDue : null,
    crunch,
    risky,
    riskFees: risky.reduce((s, p) => s + p.lateFee, 0),
    share90: pay90 ? due90 / pay90 : 0,
    tightest: periods.filter(p => p.payments.length).reduce((m, p) => (m === null || p.left < m.left ? p : m), null),
  };
}

// "Can I afford one more?" — compare the picture with and without a new Pay-in-4 purchase.
function checkPurchase(state, today, price, store) {
  const before = analyze(state, today);
  const plan = { id: "ghost", store: store || "New purchase", color: "#8e8e93", freq: "biweekly", next: iso(startOfDay(today)), left: 4, amounts: splitCents(price, 4), lateFee: 0 };
  const after = analyze(state, today, plan);
  const sum = a => a.risky.reduce((s, p) => s + p.amount, 0);
  let verdict;
  if (sum(after) > sum(before)) {
    const first = after.risky[0];
    verdict = { level: "red", short: "Not right now", date: first.date, amount: first.amount, fees: after.riskFees - before.riskFees, already: before.risky.length > 0 };
  } else if (before.risky.length) {
    verdict = { level: "red", short: "Not yet", date: before.risky[0].date, already: true, fees: 0 };
  } else if (after.tightest && after.tightest.status === "amber" && (!before.tightest || before.tightest.left - after.tightest.left > 0)) {
    verdict = { level: "amber", short: "You can, but it gets tight", date: after.tightest.start, left: after.tightest.left };
  } else {
    verdict = { level: "green", short: "Looks safe", left: after.tightest ? after.tightest.left : null };
  }
  verdict.each = plan.amounts[0];
  return verdict;
}
