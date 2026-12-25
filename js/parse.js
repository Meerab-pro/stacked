// parse.js — reads a pasted "Buy Now, Pay Later" confirmation email and pulls out the plan details.

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

function toCents(s) { return Math.round(parseFloat(String(s).replace(/,/g, "")) * 100); }

// Finds the first date in the text. Month names ("Jan 9", "9 January 2027") or numbers ("1/9/2027").
function findDate(text, today) {
  const t = text.toLowerCase();
  const m1 = t.match(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+(\d{1,2})(?:st|nd|rd|th)?(?:,?\s+(\d{4}))?/);
  const m2 = t.match(/\b(\d{1,2})(?:st|nd|rd|th)?\s+(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?(?:,?\s+(\d{4}))?/);
  const m3 = t.match(/\b(\d{1,2})\/(\d{1,2})\/(\d{2,4})\b/);
  let y, mo, d;
  if (m1) { mo = MONTHS.indexOf(m1[1]); d = +m1[2]; y = m1[3] ? +m1[3] : null; }
  else if (m2) { mo = MONTHS.indexOf(m2[2]); d = +m2[1]; y = m2[3] ? +m2[3] : null; }
  else if (m3) { mo = +m3[1] - 1; d = +m3[2]; y = +m3[3]; if (y < 100) y += 2000; }
  else return null;
  if (d < 1 || d > 31 || mo < 0 || mo > 11) return null;
  if (!y) {
    // No year: pick the next time this date comes round
    y = today.getFullYear();
    if (new Date(y, mo, d) < addDays(today, -7)) y += 1;
  }
  return iso(new Date(y, mo, d));
}

function parseConfirmation(text, today) {
  const t = text.replace(/\s+/g, " ");
  const low = t.toLowerCase();
  const out = { store: null, each: null, left: null, freq: null, next: null, total: null };

  // "4 payments of $37.50" / "4 interest-free payments of $37.50"
  const pm = low.match(/(\d{1,2})\s+(?:[a-z-]+\s+){0,2}(?:payments|installments|instalments)\s+of\s+[^\d]{0,4}([\d,]+(?:\.\d{1,2})?)/);
  if (pm) { out.left = +pm[1]; out.each = toCents(pm[2]); }

  // "$37.50 every 2 weeks"
  if (!out.each) {
    const em = low.match(/[^\d\s]{0,3}([\d,]+\.\d{2})\s*(?:every|each|\/|per)\s*(?:2 weeks|two weeks|fortnight|week|month|mo)/);
    if (em) out.each = toCents(em[1]);
  }

  // How many are left: "3 payments remaining", "payment 1 of 4 paid"
  const rem = low.match(/(\d{1,2})\s+(?:payments?\s+)?(?:remaining|left)/);
  const of = low.match(/payment\s+(\d{1,2})\s+of\s+(\d{1,2})\s+(?:paid|complete)/);
  if (of) out.left = +of[2] - +of[1];
  else if (rem) out.left = +rem[1];

  // Total
  const tm = low.match(/(?:order total|total|purchase of|order of)\s*:?\s*[^\d]{0,4}([\d,]+\.\d{2})/);
  if (tm) out.total = toCents(tm[1]);
  if (!out.each && out.total && out.left) out.each = Math.round(out.total / out.left);
  if (out.each && !out.left && out.total) out.left = Math.max(1, Math.round(out.total / out.each));

  // How often
  if (/every\s+(?:2|two)\s+weeks|bi-?weekly|fortnight/.test(low)) out.freq = "biweekly";
  else if (/monthly|every\s+month|\/\s*mo\b|per month/.test(low)) out.freq = "monthly";
  else if (/weekly|every\s+week/.test(low)) out.freq = "weekly";

  // Next payment date: prefer the date after "next payment" / "due"
  const nx = t.match(/(?:next payment|next instal?lment|due|charged on|scheduled for)[^.]{0,40}/i);
  out.next = (nx && findDate(nx[0], today)) || findDate(t, today);

  // Store: "order at Stride Shoes", "purchase from GameVault", "Merchant: X"
  const sm = t.match(/(?:merchant|store)\s*:\s*([A-Za-z0-9&' .-]{2,30}?)(?:\s{2,}|[.,\n]|$| order| total)/i)
    || t.match(/(?:[Oo]rder|[Pp]urchase|[Bb]ought)\s+(?:at|from|with)\s+([A-Z][A-Za-z0-9&'-]*(?:\s+[A-Z][A-Za-z0-9&'-]*){0,3})/);
  if (sm) out.store = sm[1].trim();

  // Late fee
  const lf = low.match(/late fee[^\d]{0,30}?([\d,]+(?:\.\d{2})?)/);
  out.lateFee = lf ? toCents(lf[1]) : null;

  return out;
}
