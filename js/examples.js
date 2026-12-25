// examples.js — made-up people and a made-up confirmation email, so judges can try it in one click.
// Dates are worked out from today, so the examples always look current.

const COLORS = ["#0071e3", "#ff9f0a", "#af52de", "#34c759", "#ff375f", "#5ac8fa", "#ffcc00", "#64d2ff"];

function exampleState(name, today) {
  const d = n => iso(addDays(today, n));
  if (name === "sam") {
    return {
      currency: "$",
      balance: 8500, bills: 32000,
      income: { amount: 48000, freq: "biweekly", next: d(5) },
      plans: [
        { id: "e1", store: "Stride Shoes", each: 3250, left: 3, freq: "biweekly", next: d(3), lateFee: 700, color: COLORS[0] },
        { id: "e2", store: "GameVault console", each: 8750, left: 3, freq: "biweekly", next: d(3), lateFee: 700, color: COLORS[1] },
        { id: "e3", store: "Holiday gifts", each: 4500, left: 4, freq: "biweekly", next: d(3), lateFee: 700, color: COLORS[2] },
        { id: "e4", store: "Glow Beauty", each: 1875, left: 2, freq: "biweekly", next: d(4), lateFee: 500, color: COLORS[3] },
      ],
    };
  }
  return {
    currency: "$",
    balance: 26000, bills: 45000,
    income: { amount: 160000, freq: "monthly", next: d(9) },
    plans: [
      { id: "e5", store: "Laptop", each: 12500, left: 3, freq: "monthly", next: d(12), lateFee: 800, color: COLORS[0] },
      { id: "e6", store: "Winter jacket", each: 2999, left: 2, freq: "biweekly", next: d(6), lateFee: 500, color: COLORS[3] },
    ],
  };
}

function sampleEmail(today) {
  const d = addDays(today, 14);
  const mon = d.toLocaleDateString("en-US", { month: "long" });
  return `SplitPay - Your purchase is confirmed

Thanks for your order at Stride Shoes.
Order total: $130.00

You'll pay in 4 interest-free payments of $32.50, every 2 weeks.
Payment 1 of 4 paid today.

Next payment: ${mon} ${d.getDate()}, ${d.getFullYear()}
Late fee if a payment fails: up to $7.00`;
}
