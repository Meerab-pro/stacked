# Stacked

**Pay later adds up.** Stacked puts all your Buy Now, Pay Later plans in one place, shows the day they all land at once, and tells you before a payment fails.

**Try it:** https://meerab-pro.github.io/stacked/

## The problem

"Pay in 4" makes a $130 pair of shoes feel like $32.50. But people rarely have just one plan. Four small plans can all take money out in the same week, sometimes days before payday. A payment fails, and a late fee gets added. Each app only shows its own plans, so nobody sees the whole picture.

## What it does

- **Paste a confirmation email**, and Stacked reads the store, payment amount, payments left, how often, next date and late fee.
- Add your **pay, payday and monthly bills**.
- See your **crunch day**: the day you owe the most, and how many days it is before payday.
- See **every pay period** as a bar: green means OK, amber means tight, red means short.
- Get a list of **payments that might fail**, and the late fees they could cost.
- **"Can I afford one more?"**: type a price and see what a new Pay-in-4 plan would do to your weeks *before* you buy.
- Download a **calendar file** with a reminder the day before every payment.
- Two examples and a sample email, so you can try it in one click.

## How it works

Money is stored in whole cents, so nothing is lost when a price is split into 4. Time is cut into pay periods (from one payday to the next). In each period, Stacked takes the money you have and pays each due payment in date order. Any payment it can't cover is marked "might fail".

## Privacy and security

- No account, no server, no tracking. Everything stays in your browser (localStorage).
- A strict Content Security Policy: the page can only load its own files and can't send data anywhere.
- Nothing a person types is ever inserted as HTML.

## Tests

Open `tests/test.html`: 28 checks for the maths, the dates and the email reader.

## Built with

HTML, CSS, JavaScript, localStorage, GitHub Pages.

**AI assistance:** I built this with Claude Code (an AI coding assistant). I chose the problem, tested every feature, and checked the results. The examples and the sample email are made up; "SplitPay" is not a real company.

Stacked is a planning tool, not financial advice.
