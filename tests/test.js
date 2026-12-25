// Checks the maths and the email reader. Open tests/test.html in a browser.
const results = [];
function check(name, got, want) {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  results.push({ name, ok, got, want });
}
const T = new Date(2027, 0, 10); // a fixed "today": Sun Jan 10, 2027

// 1. Splitting money never loses a cent
check("Split $100 into 3 adds up exactly", splitCents(10000, 3).reduce((a, b) => a + b, 0), 10000);
check("Split $100 into 3 gives 33.34, 33.33, 33.33", splitCents(10000, 3), [3334, 3333, 3333]);

// 2. Dates
check("Every 2 weeks steps 14 days", iso(stepDate(parseISO("2027-01-10"), "biweekly", 2)), "2027-02-07");
check("Monthly from Jan 31 lands on Feb 28", iso(stepDate(parseISO("2027-01-31"), "monthly", 1)), "2027-02-28");

// 3. Installments
const plan = { id: "a", store: "Shoes", each: 3250, left: 3, freq: "biweekly", next: "2027-01-12", lateFee: 700 };
check("A 3-payment plan makes 3 payments", installments(plan).length, 3);
check("Last payment is 4 weeks after the first", iso(installments(plan)[2].date), "2027-02-09");

// 4. The analysis: not enough money before payday means payments at risk
const tight = {
  currency: "$", balance: 5000, bills: 0,
  income: { amount: 50000, freq: "biweekly", next: "2027-01-15" },
  plans: [plan, { id: "b", store: "Console", each: 8000, left: 2, freq: "biweekly", next: "2027-01-12", lateFee: 700 }],
};
const a = analyze(tight, T);
check("Total owed adds every payment", a.totalOwed, 3250 * 3 + 8000 * 2);
check("Crunch day is Jan 12", iso(a.crunch.date), "2027-01-12");
check("Crunch day is 3 days before payday", a.crunch.daysBeforePayday, 3);
check("$50 can pay the $32.50 but not the $80", a.risky.map(p => p.store), ["Console"]);
check("Late fees at risk = $7", a.riskFees, 700);
check("Debt-free date is the last payment", iso(a.freeBy), "2027-02-09");

// 5. Plenty of money: nothing at risk
const fine = { ...tight, balance: 100000 };
check("With $1,000 nothing is at risk", analyze(fine, T).risky.length, 0);

// 6. Can I afford one more?
check("Adding a $400 purchase when short says red", checkPurchase(tight, T, 40000, "Phone").level, "red");
check("Adding a $20 purchase with plenty of money says green", checkPurchase(fine, T, 2000, "Book").level, "green");

check("Already short + any purchase is never 'safe'", checkPurchase(exampleState("sam", T), T, 12000, "Sneakers").level, "red");
check("Sam example has payments at risk", analyze(exampleState("sam", T), T).risky.length > 0, true);
check("Maya example has nothing at risk", analyze(exampleState("maya", T), T).risky.length, 0);

// 7. Reading a confirmation email
const email = `SplitPay - Your purchase is confirmed
Thanks for your order at Stride Shoes.
Order total: $130.00
You'll pay in 4 interest-free payments of $32.50, every 2 weeks.
Payment 1 of 4 paid today.
Next payment: January 24, 2027
Late fee if a payment fails: up to $7.00`;
const r = parseConfirmation(email, T);
check("Email: store", r.store, "Stride Shoes");
check("Email: each payment", r.each, 3250);
check("Email: payments left (1 of 4 paid)", r.left, 3);
check("Email: every 2 weeks", r.freq, "biweekly");
check("Email: next payment date", r.next, "2027-01-24");
check("Email: late fee", r.lateFee, 700);

const email2 = "Purchase from GameVault. Total: $240.00. 3 monthly payments of $80.00. Next payment due 2/10/2027.";
const r2 = parseConfirmation(email2, T);
check("Email 2: monthly", r2.freq, "monthly");
check("Email 2: number date", r2.next, "2027-02-10");
check("Email 2: store", r2.store, "GameVault");
check("Email 2: amount", r2.each, 8000);

// Show results
const out = document.getElementById("out");
for (const x of results) {
  const li = document.createElement("li");
  li.className = x.ok ? "pass" : "fail";
  li.textContent = (x.ok ? "✓ " : "✗ ") + x.name + (x.ok ? "" : ` — got ${JSON.stringify(x.got)}, wanted ${JSON.stringify(x.want)}`);
  out.append(li);
}
const passed = results.filter(x => x.ok).length;
document.getElementById("sum").textContent = `${passed} / ${results.length} passed`;
document.title = `${passed}/${results.length} passed`;
