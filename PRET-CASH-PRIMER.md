# Cash at a Pret shop: a primer

Cash management is making sure every pound the tills take ends up in the bank, and being able to prove who handled it at each step. Pret takes little cash, so the job is mostly counting, bagging and handing over. What makes it hard is the audit trail, not the money.

Pret confirmed on 10 November that it doesn't want another cash provider, so Edify builds this. Natalia's test for it: "I've got this many tills, this is my takings for the day, I count it with X, Y and Z people, I see my Joy of Pret and my wastage, and I close the day and do my banking."

## The words

**Float.** The fixed amount of change a till starts with, say £100. It isn't takings. It stays in the shop.

**Safe float.** The change kept in the safe to refill tills, say £400 in notes and coin bags. It's counted at the start of every shift.

**Expected and counted.** Edify works out what should be there (float, plus cash sales from the till, minus what's been taken out). The manager counts what is there. The gap is the **variance**. A **tolerance** is the variance Pret accepts before someone has to explain it.

**Denominations.** Counting by note and coin (three £20s, eleven £1 coins) rather than one total. It's slower, but mistakes jump out.

**Skim.** Taking excess notes out of a busy till during the day and moving them to the safe, so there's never much cash at the counter.

**Spot check.** A surprise count of one till mid-shift to check it matches what's expected.

**Handover.** A safe count when one manager hands the shop to another. An airport shop open 04:30 to 22:00 can have four or five.

**Cash-out.** Counting a till at close and taking everything above its float out for banking.

**Banking.** Adding up the day's cash takings, sealing them in a numbered, tamper-evident **inner bag**, and recording the bag number and value.

**Charity banking.** Cash given for Pret's charity is banked separately, with its own paying-in slip and bag, so it reaches the charity account and not Pret's.

**Collection.** A cash-in-transit company calls, takes the sealed inner bags in a numbered **outer bag**, and signs for them. Until then the bags sit in the safe, and that cash is the shop's **exposure**.

**Change order.** Asking for coins and small notes so the tills don't run out.

**Till activity.** Everything the till records besides sales: the drawer opening without a sale, voids, refunds, discounts, and **Joy of Pret**, where staff give a customer a free drink or food. Each one changes the cash, and each one is where money can go missing.

## One shop's cash day: Priya at King's Cross

1. At 06:00 Priya counts the safe float with Ade checking. It should be £400. They count £398.50, a variance of £1.50 inside tolerance.
2. Each of the three tills starts with its £100 float. Anyone on shift can use any till.
3. By 11:30 till 1 holds £260 in notes, so Priya skims £200 into the safe.
4. At 14:00 the area's rules ask for two spot checks a day. She checks till 2.
5. At 15:00 Tom takes over. They count the safe together: that's the handover.
6. At close Tom cashes out each till, leaving £100 float in each.
7. He closes the day: three tills, £612 cash and £8,140 card, counted by Tom and checked by Ade, 23 Joy of Pret items worth £61, £44 of waste, variance −£3.20.
8. He seals the day's cash in inner bag 40812, and the £18 charity cash in its own bag with slip 2291.
9. Bags wait in the safe until the collector calls on Tuesday, takes bags 40812 and 40799 in outer bag 7730, and signs for them.

## What Fourth does and what Natalia wants

Fourth ties a till to a cashier, then moves each cashier's money through fixed stages: open, closed, counted, authorised, banked. Auditors like it. Shop managers find it a burden, because Pret staff share tills and a manager may have to settle five cashiers who all used the same drawer.

Natalia wants:

- **Shared tills.** Accountability sits on the count: who counted, who checked, when. It doesn't sit on whoever was logged into the till.
- **Flexible counts.** As many handovers and checks as the shop needs, with no fixed number.
- **Lighter banking.** All tills can go in one bag. Charity is a line on the same screen, not a separate process.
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

## Questions for Natalia

- Can we have the process maps before the walkthrough, and which audit controls are mandatory rather than inherited from Fourth?
- What tolerances does Pret use, and which events need a second person?
- Who collects the cash, on which days, and what's the maximum per outer bag?
- How is charity cash collected in the shop today?
- Does the till float stay in the till overnight or go back to the safe?
- Which till system feeds the data, and how late does it run on a bad day?
- How does Joy of Pret show on the till: a button, a discount, or a void?
