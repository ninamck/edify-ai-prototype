# Cash at a Pret shop: a primer

Cash management is making sure every pound the tills take ends up in the bank, and being able to prove who handled it at each step. Pret takes little cash, so the job is mostly counting, bagging and handing over. What makes it hard is the audit trail, not the money.

Pret confirmed on 10 November that it doesn't want another cash provider, so Edify builds this. Natalia's test for it: "I've got this many tills, this is my takings for the day, I count it with X, Y and Z people, I see my Joy of Pret and my wastage, and I close the day and do my banking." Her cash process maps set out how each step works today, and this primer follows them.

## The words

**Float.** The fixed amount of change a till starts with, say £100. It isn't takings. It stays in the shop. Pret sets floats per shop by how much it trades.

**Safe float.** The change kept in the safe to refill tills, say £400 in notes and coin bags. It's counted when the shop opens, at every handover and at close.

**PIN sign-off.** The manager on duty enters their PIN to authorise every cash action. A handover safe count needs both managers' PINs. Nobody else witnesses.

**X-read and Z-read.** Till printouts. An X-read shows what the till has taken so far and leaves it running. A Z-read is the end-of-day total and resets the till.

**End of Shift (910) and End of Day (909).** Codes Pret's Oracle tills send. End of Shift starts a skim; End of Day starts that till's close.

**Tellermate.** A machine that counts a drawer's notes and coins by denomination, so the manager doesn't count by hand.

**Expected and counted.** Edify works out what should be there (float, plus cash sales from the till, minus what's been taken out). The manager counts what is there. The gap is the **variance**. A **tolerance** is the variance Pret accepts before someone has to explain it: £10 on a till or the safe, after which the manager comments and Ops and Audit are told.

**Denominations.** Counting by note and coin (three £20s, eleven £1 coins) rather than one total. It's slower, but mistakes jump out.

**Skim.** Taking excess notes out of a busy till during the day, so there's never much cash at the counter. At Pret the manager prints an X-read first, and each skim is banked in its own inner bag with its own paying-in slip.

**Spot check.** A count of one till mid-shift, with an X-read, to check it matches what's expected. At least twice a week.

**Handover.** A safe count when one manager hands the shop to another, signed by both. An airport shop open 04:30 to 22:00 can have four or five.

**Till close.** At close: Z-read, count the drawer on the Tellermate, reconcile it against everything the till took (cash, card, Pret card, deliveries, iCoupon, vouchers), check the key indicators (cancels, refunds, voids, discounts), then put the float back and fill in the till slip. Older screens call this a cash-out.

**Banking.** Sealing cash in a numbered, tamper-evident **inner bag** with a **paying-in slip**, and recording both numbers and the value.

**Charity banking.** Coins from the Pret Foundation box, banked every two weeks in a coin-only bag with their own paying-in slip. Pret records it as £1; the bank counts the coins.

**Collection.** Loomis calls, the manager checks every inner bag's number and total, and the bags go in a numbered **outer bag**. A bag that doesn't match still goes, with a note and a photo for Audit. Until collection the bags sit in the safe, and that cash is the shop's **exposure**.

**Change order and payback.** Coins and small notes ordered in the Loomis portal by 11:00 for next-day delivery. The shop counts the delivery against the receipt and Loomis debits Pret. The shop then banks the same value back in notes, in a **payback** bag, and Finance checks the debits against the paybacks each week.

**Audit and OTC.** Audit sees every shortage over £10, every incomplete close and every bag that didn't match, and agrees an action. OTC, in Finance, matches each shop's bankings to the bank and follows up any shop day £50 or more out.

**Till activity.** Everything the till records: every sale and delivery order, plus the exceptions. The exceptions are the drawer opening without a sale, voids, refunds, discounts, and **Joy of Pret**, where staff give a customer a free drink or food. Each exception changes the cash, and each one is where money can go missing, so the screen can narrow to exceptions only.

## One shop's cash day: Priya at King's Cross

1. At 05:45 Priya counts the safe float and signs with her PIN. It should be £450. She counts £448.50, a variance of £1.50, inside the £10 tolerance.
2. Each of the three tills starts with its £120 float. Anyone on shift can use any till.
3. At 10:00 Loomis delivers £95 of coins. Priya counts the bags against the receipt; the safe should now hold £95 more until she banks the payback.
4. At 11:25 Till 1 sends End of Shift. Priya prints an X-read, takes out £200, seals it in inner bag 47309 with slip 655318, and signs.
5. At 13:30 Tom takes over. They count the safe together and both enter their PINs: that's the handover.
6. On Wednesday Tom does the week's second spot check on Till 2, with an X-read.
7. At 21:02 Till 1 sends End of Day. Tom prints the Z-read, counts the drawer on the Tellermate, checks it against the till's sales and key indicators, puts the £120 float back and signs. Then Tills 2 and 3.
8. He counts the safe at close, then closes the day: every section of the daily reconciliation complete, the takings in inner bag 40812 with its slip, signed with his PIN.
9. On Tuesday Loomis calls. Priya checks each inner bag's number and total, puts them in outer bag 7730 and signs. The next day OTC sees the money land in the bank.

## What Fourth does and what Natalia wants

Fourth ties a till to a cashier, then moves each cashier's money through fixed stages: open, closed, counted, authorised, banked. Auditors like it. Shop managers find it a burden, because Pret staff share tills and a manager may have to settle five cashiers who all used the same drawer.

Natalia wants:

- **Shared tills.** Accountability sits on the manager who signed with their PIN, and on both managers at a handover. It doesn't sit on whoever was logged into the till.
- **Flexible counts.** As many handovers and checks as the shop needs, with no fixed number.
- **Lighter banking.** All tills' takings can go in one bag at close. Skims and charity have their own bags because the bank and Finance need them apart.
- **Traceable till activity.** Voids, discounts, Joy of Pret and waste in one place, without heavy data entry.
- **The balance.** Enough control that audit signs it off, but light enough that ops will use it.

## The 20 requirements in one sentence each

| Row | In plain words |
| --- | --- |
| CAS-001 | Any number of shifts, handovers and counts in a day, not a fixed set. |
| CAS-002 | Tills are shared; accountability sits on who counted and who checked. |
| CAS-003 | Show expected, counted and the gap for every till and the safe, and how fresh the till data is. |
| CAS-004 | One person counts and a second checks, and the same person can't do both when the rule is on. |
| CAS-005 | Cash-outs, skims and spot checks are separate events, counted by denomination. |
| CAS-006 | Record cash, vouchers and other currencies (airports) separately. |
| CAS-007 | Count the safe float by denomination with the gap updating as you type. |
| CAS-008 | Bank one or more bags with numbers and values, and correct them under control. |
| CAS-009 | Bank charity cash separately with its slip and bag, and report it to Finance. |
| CAS-010 | Record who collected which bags, when, in which outer bag. |
| CAS-011 | Support Centre sets collection days, instructions and the maximum value per outer bag. |
| CAS-012 | Petty cash. Pret doesn't use it; we propose removing the row. |
| CAS-013 | Show the day's cash tasks and block or flag closing with any missing. |
| CAS-014 | Report till activity: drawer opens, voids, refunds, discounts, giveaways, skims, cash-outs. |
| CAS-015 | Corrections keep the original, the new value, who, when, why and who approved it; nothing is deleted. |
| CAS-016 | When till data is late, still allow the count and reconcile when it arrives. |
| CAS-017 | Shops and Support Centre see banking, collection, variance and safe history, and can export it. |
| CAS-018 | Support Centre sees every shop's safe exposure, uncollected bags, missed counts, stale data and big variances. |
| CAS-019 | Support Centre sets floats, checks, tolerances and schedules by shop or shop type, from a date. |
| CAS-020 | Alerts for unusual till patterns and big variances; Pret investigates. Not in the trial. |

Two Musts from Pret's 2024 RFI are missing from the sheet, and we propose adding them: ordering change for the tills (CM035), and seeing live and past till transactions (CM053 and CM054).

## What the process maps answered

- Tolerances: £10 on a till or safe needs a comment and tells Ops and Audit; Finance follows up £50 or more per shop per day at the bank.
- Who signs: the manager on duty with a PIN on every action, and two managers at a handover safe count. No witness at collection.
- Charity: fortnightly, coin-only, its own slip, recorded as £1.
- Change: Loomis portal, 11:00 cut-off, payback banking, weekly debit check.
- Tills: Oracle, sending End of Shift (910) and End of Day (909); counts on a Tellermate.
- Finance: NetSuite and Blackline.

## Questions for Natalia

- Is charity really recorded as £1, and how does Finance reconcile the real coin value?
- Do Pret's tills record paid outs at all? The maps don't mention them.
- Can the Tellermate and Oracle send their data to Edify as it happens?
- Should Edify place Loomis orders, or does ordering stay in the portal?
- Can Finance share a sample Banking Summary and Blackline import?
- Who collects on which days, and what's the most per outer bag?
- How does Joy of Pret show on the till: a button, a discount, or a void?
