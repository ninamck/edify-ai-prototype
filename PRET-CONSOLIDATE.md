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
| SUG-010, SUG-012 | Save for later, come back, see what changed since | Note single-person drafts only; shared drafts stay Priority 2 |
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
| INV-011 | Top 10 variances by value on each shop's Stock, top 40 option | Confirm value or quantity on walk |
| INV-013, INV-028 | "Estimated now" vs "Last counted", with movements since and the next step | None |
| INV-018, CNT-008 | Units table: BFL pack, count unit, recipe unit for all 357 products | Add the owner once Natalia confirms |
| ORD-012, ORD-022 | Pack change flagged with its effect; "Use the new pack" | Confirm on walk: Support Centre accepts, or applies on the date |

## Part 2: Engineering handover outline

An outline for Nina to approve before it's written in full. It carries the business logic. How to build it is for Gio, Dave and the engineers to decide.

1. **Who uses it and when.** Priya at the Spoke, Tom at the Hub, Ade counting on a phone, Leah in Support Centre. What each does in a normal day.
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
6. **Drafts.** Save, come back, recalculate, list what changed. One person per draft for now.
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
11. **Decisions from the walks.** Filled in after each segment.
12. **Open questions with owners.** Carried over from `PRET-SCOPE.md`.
