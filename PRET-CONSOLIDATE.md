# Pret prep: spreadsheet updates and engineering handover (draft)

Both halves are drafts made from the build, before the live walks. Each line marked "confirm on walk" depends on a decision in `PRET-SCOPE.md`. Nothing here has been written to Pret's sheet yet, and it shouldn't be until the walks are done.

## Part 1: Updates to the requirements sheet

Sheet: Pret_Edify_Requirements_1_1_Edify_draft_response, Work Packages tab. The "Shown in prototype" column records what Pret can now see working. "Proposed change" is what to edit on the row after the walk.

### Forecast (WP01, WP02, WP03)

| Req ID | Shown in prototype | Proposed change |
| --- | --- | --- |
| FOR-002 | 13 weekly totals on Friday-start weeks | Add "13-week weekly view shown in prototype"; Fit stays Extension |
| FOR-007, FOR-025 | Same weekday last year in "Why this number?" | Note that comparators show; choosing them is still to build |
| FOR-009 | Named events and closures by shop or postcode, shown in "Why this number?" | Confirm on walk: explain only, or change the number |
| FOR-013 | Edify's figure kept beside the manager's, with reason, name and time | Add the reason rule decided on the walk |
| FOR-016, FOR-027 | Forecast, made and sold per product, and whether the manager's change helped | Note "made" is now in the comparison |
| FOR-020, FOR-021 | Hub plan lists its own shop and each Spoke, with share and source | Add Hub own-shop demand to the wording |
| FOR-031, SUG-009 | Product routes from a date; plan shows lines not made here | Add the route owner once Natalia confirms |
| FOR-001 (and FOR-006) | Sold-out uplift: "Sold out at 12:52, Edify added 2" | Tie to the 10 Nov note on constrained sales |

### Suggested order (WP05, WP06, WP07)

| Req ID | Shown in prototype | Proposed change |
| --- | --- | --- |
| SUG-002, UX-003 | Coming in, about N a day, used on the last 3 same weekdays, and the sum behind the number | Replace "past orders" wording with "use on the last three same weekdays" |
| SUG-004, ORD-007 | Edify's figure stays visible after a change; reason needed at 50% or more; Send blocked without it | Add the threshold decided on the walk |
| ORD-007 | Review approvals: a line over 3 times Edify's figure waits for the shop manager unless the manager placed it, with a countdown to cut-off. If nobody approves, those lines go at Edify's figure and the rest goes | Replace the money limit in Edify's approval rules with Pret's rule; confirm the 3 times figure with Natalia |
| SUG-010, SUG-012 | Save for later, come back, see what changed since | None |
| SUG-015 | Two people in one order: who else is in it, "Ade changed this at 14:12" on the line, and a choice of both figures when two people change the same line; checkout waits for the choice | Replace "single-person drafts only": SUG-015 is P0 Must |
| SUG-005, SUG-016 | Not built: the order goes at cut-off without anyone pressing Send | Add as still to show; Pret picks which version goes (latest draft or Edify's) |
| ORD-006 | Frozen lines added after cut-off go on the order that just closed, listed under it as additions with their own BFL status | Confirm with Natalia how late BFL takes them and whether they're separate orders |
| ORD-018, ORD-020, SC-001 | Support Centre Orders: every shop's next order (not started, draft, being edited, waiting for approval) and last order (acknowledged, waiting, failed), exceptions first, with nudge and send again | Add allocations and short supply (ORD-011, ORD-023) as still to show |
| ORD-019 | Says cancel or move depends on BFL; not built | Mark "depends on BFL's interface"; Dave and Gio to confirm |
| SUG-011, SUG-013, SUG-014 | "Worked out at… from stock at…", recalculates on return | Note the stamp and the forecast it's based on |
| ORD-003 | Pack contents on every line, whole packs only | None |
| ORD-017 | "Closes in 2h 10m" per supplier and an orders-due-today list | Note reminder shows in the order; notifications still to build |
| ORD-013, ORD-018 | Sent orders show in Placed with a PO number | None |

### Counting and units (WP08, WP10, WP12, WP18)

| Req ID | Shown in prototype | Proposed change |
| --- | --- | --- |
| CNT-001 | Count plan: monthly window, key lines daily or weekly, chosen shops | Replace "fixed every 7 days" in any wording; add the key lines once agreed |
| CNT-004 | Edify raises a count when the tills sell with no stock showing | Add the second trigger (production short of an ingredient) as still to show |
| CNT-005 | Support Centre pushes a count, stock check or recall check; it lands on To do and opens into the count | Confirm task types on walk |
| CNT-010, CNT-011 | Submit lands in review; recount prompt at 25% and 2 units | Add the threshold decided on the walk |
| CNT-013, INV-024 | Tracker per shop: done, to do, overdue, what each count found, monthly sign-off | None |
| INV-011 | Not shown: taken off Stock on 15 December. Each count in the count list shows its variances and net £ | Confirm with Pret that the count list is enough |
| INV-013, INV-028 | "Estimated now" vs "Last counted", with movements since and the next step | None |
| INV-018, CNT-008 | Units table: BFL pack, count unit, recipe unit for all 357 products | Add the owner once Natalia confirms |
| ORD-012, ORD-022 | Pack change flagged with its effect; "Use the new pack" | Confirm on walk: Support Centre accepts, or applies on the date |

### Cash management (CAS rows)

All P0 Must for the UK trial, except CAS-020 (P1 Should, after the trial).

| Req ID | Shown in prototype | Proposed change |
| --- | --- | --- |
| CAS-001 | Today's task list from the shop's rota; any number of extra handovers, spot checks and skims | None |
| CAS-002 | Counts record counted by and checked by; till logins shown but never used for accountability | Note that shared tills are the default |
| CAS-003 | Expected, counted and variance on every till and safe count, with how far behind the till data is | None |
| CAS-004 | Second person required when the rule is on; the counter can't also check | Confirm on walk: every count, or safe and banking only |
| CAS-005 | One count screen for cash-outs, skims and spot checks, by note and coin; skims and cash-outs change the till's expected cash | None |
| CAS-006 | Sterling, Euro, US dollar and voucher tabs where the shop takes them, each with its own variance | Add the tenders once Natalia confirms per market |
| CAS-007 | Safe float by note and coin with live variance against the agreed float and tolerance | None |
| CAS-008 | One inner bag for all tills, prefilled; split into a second bag; bag number and value corrections kept | Add "one bag for all tills" from the 10 Nov call |
| CAS-009 | Charity value, slip and bag on the close screen; corrections kept | Add the Finance report once its format is known |
| CAS-010 | Tick inner bags, outer bag number, collector, handed over and witnessed by; past collections listed | None |
| CAS-011 | Collection days, outer bag limit and instructions set by the Support Centre; over-limit collections blocked | Confirm the collection company and limits |
| CAS-012 | Not built | Mark "Not required: Pret doesn't use petty cash (10 Nov call)" |
| CAS-013 | Required and overdue tasks; closing blocked or allowed with a reason, set per shop type or shop | Confirm on walk which shops block |
| CAS-014 | Till activity: drawer opens without a sale, voids, refunds, staff and customer discounts, Joy of Pret, skims, cash-outs; filter by till, type and time | Confirm how Joy of Pret shows on the till |
| CAS-015 | Corrections keep original, new value, who, when, reason, and an approver for money; nothing deleted | None |
| CAS-016 | Counts save while till data is late, marked "waiting for till data", and reconcile when it arrives | Add the real lag once the till feed is known |
| CAS-017 | Bankings, collections, variances and safe counts by day or week, export and print; shops see their own | None |
| CAS-018 | Estate view: safe against limit, bags and oldest, overdue counts, handovers, till data, large variances; filter, drill into a shop's day, ask for a recount, book an extra collection | None |
| CAS-019 | Rules by shop type or shop, from a date, with a change log | Confirm the grouping (shop type, market or franchise) |
| CAS-020 | Four alert rules, each shown with the rule that raised it; Pret investigates | Keep as P1; state "rule-based, not analytical" in the response |

Proposed additions, from the 2024 RFI Musts the sheet doesn't cover:

| RFI ref | What it is | Shown in prototype | Proposed change |
| --- | --- | --- | --- |
| CM035 | Order small change | Order change screen, arriving with the next collection | Add as a new CAS row, P0 Must |
| CM053, CM054 | Live and past till transactions | Till activity, today live and the last 14 days | Fold into CAS-014 wording, or add as a new row |

## Part 2: Engineering handover outline

An outline for Nina to approve before it's written in full. It carries the business logic. How to build it is for Gio, Dave and the engineers to decide.

1. **Who uses it and when.** Priya at the Spoke, Tom at the Hub, Ade counting on a phone, Leah in Support Centre, Marta and Jo running cash at their shops, Ruth in the Support Centre cash office. What each does in a normal day.
2. **Forecast adjustments.**
   - A change keeps Edify's figure, the manager's figure, the reason, who and when.
   - A saved change flows to the Spoke order and the Hub plan.
   - After cut-off, a change is listed on the Hub plan and only applied when the Hub unlocks that shop.
   - Sold-out uplift: when a product sold out, Edify adds an estimate of the demand it missed, and says so.
3. **Product routes and events.** The four routes, effective from a date, and what each route does to the plan and the order. Events by shop or postcode and dates, shown by name in the explanation.
4. **The suggested order sum.**
   - Need until the next delivery, minus on hand, minus coming, plus half a day's safety stock, rounded up to whole packs.
   - Unknown stock is guessed at 1.5 days' use and labelled as a guess.
   - A quick count replaces the estimate. A late delivery that arrives adds to on hand.
   - Lines that work out at zero are left off.
5. **Reasons and checkout.** Reason needed at 50% or more of Edify's figure, Send blocked until given, Edify vs You kept on the placed order.
6. **Drafts, approvals and Support Centre Orders.** Save, come back, recalculate, list what changed.
   - Two people can be in one order. Nobody is locked out, because a lock left open at 13:55 stops the order going.
   - Each person sees who else is in it, and which lines the other person changed and when.
   - If both change the same line, the second save doesn't overwrite: Edify shows both figures and asks which goes. Checkout waits until every clash is settled.
   - **Approvals.** A line over 3 times Edify's figure waits for the shop manager. A manager's or Hub kitchen leader's own order never waits. At cut-off, unapproved lines go at Edify's figure, the rest goes, and the approver is told.
   - **Support Centre Orders.** One row per shop: the next order and its state, what changed from Edify, the last order and BFL's answer, and what needs someone. Failed sends retry, then tell supply chain.
7. **Count tasks.**
   - Three sources: Edify when stock looks wrong, the count plan's key lines each morning, and Support Centre one-offs.
   - Three types: count, stock check, recall check.
   - Each task holds its lines, due time, why, who raised it and, when done, what the count found.
8. **Finishing a count.**
   - A line counts as off when it differs from expected by 0.5 units or more. Any line off sends the count to review.
   - The recount prompt fires at 25% and at least 2 units off.
   - Uncounted lines are never recorded as zero.
9. **What the shop and Support Centre see after a count.** Top variances by value, the tracker, and monthly full count sign-off.
10. **Units table.** One record per product: supplier pack, count unit, recipe unit and cost. Counting, ordering and recipe costs read from it. A pack change under a new code flags every affected product.
11. **Cash.**
   - Tills are shared. Every count records who counted and who checked; the till login is never used for accountability.
   - Expected till cash = float + cash sales from the till data − skims − cash-outs. The safe float count compares against the agreed float.
   - Till data can run late. A count always saves; until the data reaches the count's time, the variance is marked "waiting for till data", then reconciles.
   - Tolerance: over the flag amount shows as flagged; over the reason amount needs a written reason before saving.
   - The day's tasks come from rules: safe float count at open, N spot checks spread through the day, a handover count per shift change on the rota, a cash-out per till, close the day, and the collection on collection days. Closing with tasks open is blocked or allowed with a reason, per rule.
   - Banking prefills one inner bag: cash-outs above the floats plus skims. Charity goes in its own bag with its own slip, on the same screen.
   - Collections take ticked inner bags in one outer bag, never over the outer bag limit, with collector, handed over by and witness.
   - Corrections keep the original, the new value, who, when and why; money corrections need an approver. Nothing is deleted.
   - Rules (floats, safe limit, spot checks, tolerances, second person, closing rule, collection days, outer bag limit, tenders) are set by shop type or shop, from a date, and logged.
   - Alerts come from fixed, named rules. Edify flags; Pret investigates.
12. **Decisions from the walks.** Filled in after each segment.
13. **Open questions with owners.** Carried over from `PRET-SCOPE.md`.
