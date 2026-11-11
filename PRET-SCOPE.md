# Pret prep: walkthrough guide

This branch (`prep/pret-scope`) is a private Pret version of the AI prototype covering Natalia's top three priorities: production forecast, suggested order, and counting with sensible units. It lives on this machine only. Never push it: the remote pushes to both the ninamck and edify-systems GitHub accounts.

Each segment below is a set of workflows to walk as the person doing the job. The decision and note slots are empty on purpose. They get filled in when Nina walks each segment live, and those notes become the spreadsheet update and the engineering handover (see `PRET-CONSOLIDATE.md`).

## Running it

From this folder: `npm run dev -- -p 3210`, then open http://127.0.0.1:3210.

Switch person with the shop switcher at the top left. Everything you change (forecast edits, orders, counts, units) is kept in the browser until you reset it.

| Shop in the switcher | Person | Role |
| --- | --- | --- |
| Pret King's Cross | Priya Shah | Spoke shop manager |
| Pret Victoria Hub | Tom Bailey | Hub kitchen leader |
| Pret Heathrow T5 | Marta Silva | Shop manager |
| Pret Islington | Jo Evans | Shop manager |
| All sites | Leah Morgan | Support Centre supply chain |

Ade Okoro is the team member counting on a phone at King's Cross.

Before each walk, open the demo controls panel (bottom of the left sidebar), check that **Walkthrough** is on (it hides demo shortcuts like "skip to cutoff") and press **Reset walkthrough**.

Timing matters. Count tasks are due at 10:00 and 11:00 today, and order cut-offs count down from the real clock, so a morning walk shows "Due" and "Closes in 3h". After 11:00 the counts show as overdue, which is also worth seeing.

## Segment 1: Production forecast

**What Pret wants:** a per-shop forecast they can make food from, based on real demand rather than what was made, with the manager's changes recorded and only made items flowing into production.

### Workflow 1.1: Priya adjusts tomorrow's forecast

As Pret King's Cross, open **Forecast** (`/forecast`).

1. Open **View by menu item**. The grid shows the next 5 days per product. Tuna & sweetcorn sandwich carries a "Sold out 12:52 · +2" pill.
2. Expand Classic club sandwich, raise it from Edify's 36 to 39, pick **Weather** as the reason and save.
3. The row now reads "Edify 36 · Priya Shah changed it to 39 · Weather · Thu 23 Apr at 22:01. Sent to the order for the Hub and the Hub's plan." **Back to Edify's 36** undoes it.
4. Open **Why this number?** It shows sales on the last 3 Thursdays, the same Thursday last year, Priya's change, the signals and the morning, midday and afternoon split. **Add an event or closure** is here too.

Decisions on the walk:

- Is the reason list the right one for Pret managers?
- Should a reason be required for every change, or only above a size? It's required for every change now.

Notes:

### Workflow 1.2: Priya checks whether yesterday's changes helped

Still as King's Cross, on Forecast.

1. Open the **Result** tab. Each product shows forecast, made and sold, plus whether the manager's change beat Edify's figure.
2. Open the **13 weeks** tab. Weekly totals run on Pret's Friday-start weeks.

Decisions on the walk:

- Is "did my change help" useful to a manager, or only to Support Centre?

Notes:

### Workflow 1.3: Tom builds the Hub plan

Switch to Pret Victoria Hub and open **Production** (`/production/plan`).

1. **Where this plan comes from** lists the Hub's own shop demand and every Spoke, with units, share of the total and the source ("Confirmed by Priya Shah at 13:06" or "Not confirmed yet, using Edify's forecast").
2. **Changed after cut-off** lists late changes, including Priya's Classic club change. They are listed, not applied: Tom unlocks that shop's order to take them.
3. **4 lines not made here (ordered direct)** shows the drinks and bought-in lines left out of the plan.

Decisions on the walk:

- Should late changes reach the Hub plan on their own, or wait for the Hub to unlock? They wait now.
- Is the Hub's own shop line placed and labelled the way Tom would expect?

Notes:

### Workflow 1.4: Leah sets product routes and events

Switch to All sites and open **Support Centre**.

1. **Product routes** (`/support-centre/routes`): for each product and shop, choose Hub makes it, Spoke makes it, Spoke orders direct, or Reporting only, from a date.
2. **Events and closures** (`/support-centre/events`): add an event or closure for a shop or postcode and dates. It appears by name in that shop's "Why this number?".

Decisions on the walk:

- Should an event change the forecast number on its own, or only explain it? It only explains it now.
- Who at Pret is allowed to change a route?

Notes:

### Open questions for segment 1

| Question | Who answers | By when |
| --- | --- | --- |
| Which inputs matter for the trial: weather, delivery channels, catering, Club Pret? Weather made accuracy worse on Pret data in testing. | Natalia, with Michael on the data | Working group |
| When is the Hub's cut-off for the next-day forecast? | Natalia | Working group |
| Who decides when a product changes route, and how often does it happen? | Natalia | Working group |
| How should a late Spoke change reach the Hub plan? | Nina, after the walk | Before handover |

## Segment 2: Suggested order

**What Pret wants:** a suggestion managers accept for most lines, with a reason they get at a glance (what's coming in, average daily use, use on the last three same weekdays), based on stock right now.

### Workflow 2.1: Priya reviews the suggested order

As Pret King's Cross, open **Ordering** (`/assisted-ordering`).

1. At the top: orders due today and when each closes, and a line saying when the order was worked out, from stock at what time, and which forecast it's based on.
2. Each supplier card shows how long until it closes ("closes in 2h 10m"). Each line shows the pack ("Tray of 8 loaves · £x") in whole packs.
3. Expand Bread - Fosters Bloomer. **How we got to N** reads like a sum: need until the next delivery, minus on hand, minus coming, plus safety stock, rounded up to whole packs. **Used, last 3 Wednesdays** shows the three figures and "about N a day". For lines the shop makes, a line says what tomorrow's production uses.

Decisions on the walk:

- Does the sum read the way a manager would explain it out loud?
- Safety stock is half a day's use. Is that Pret's rule?

Notes:

### Workflow 2.2: Priya counts a line and comes back

1. On the Bloomer line, the Stock box says "X on hand · estimated from the last count and sales". Press **Count it now**, enter what's on the shelf and save.
2. The order stays open, the line recalculates from the count and edits elsewhere are kept.

Decisions on the walk:

- When stock is unknown, Edify guesses 1.5 days' use and says so. Should it ask for a count first instead?

Notes:

### Workflow 2.3: Priya changes a quantity, saves and comes back

1. Raise Sourdough by three packs. "Edify suggested N · Use it" stays under the quantity, and the reason prompt says "Needed before you send."
2. Press **Save for later** and reload the page. A banner reads "Picked up the order you saved at…" and lists what changed since.
3. As Pret Victoria Hub, do the same. On return the late chicken delivery shows as arrived and the chicken line recalculates with it.

Decisions on the walk:

- A reason is needed when the change is 50% or more of Edify's figure. Is that the right line?

Notes:

### Workflow 2.4: Priya sends the order

1. Go to **Checkout**. Every line shows the Edify and You columns. A line missing its reason says so, and Send is blocked with an **Add reasons** link.
2. Add the reason, send, and confirm. The sent screen lists a PO number per supplier.
3. Open **Order history** (`/order-history`). The order is there with its PRT- number. **View** shows Edify against ordered, with the reason.

Decisions on the walk:

- Is "Edify vs You" at checkout enough, or does the area manager need it in a report?

Notes:

### Open questions for segment 2

| Question | Who answers | By when |
| --- | --- | --- |
| What size of change should need a reason? | Natalia | Working group |
| Which lines does a Spoke order direct beyond drinks? | Natalia (Nina to ask, from the 10 Nov call) | Working group |
| What safety stock rule does Pret use today? | Natalia | Working group |

## Segment 3: Counting and units

**What Pret wants:** quick, simple counting in sensible units, one monthly full count plus key lines, tasks pushed to shops instead of alerts, and one units table so supplier pack, count unit and recipe unit agree.

### Workflow 3.1: Leah sets the count plan and sends a one-off count

As All sites, open **Support Centre → Count plan** (`/support-centre/count-plan`).

1. **Monthly full count**: last Sunday of the month, 36 hours to finish. The page states this month's start and sign-off times.
2. **Key lines**: 9 products, counted every day or once a week on a set day. Add or remove lines here. Each shop on the plan gets "Today's key lines" on its To do every morning.
3. **Shops**: which of the 4 shops follow the plan.
4. **Send a one-off count**: choose Count, Stock check or Recall check, the products, the shops and the due time. It lands on each shop's To do.

Decisions on the walk:

- Which key lines go on the standing list?
- Are three task types (count, stock check, recall check) the right set?

Notes:

### Workflow 3.2: Priya picks up a count task

As Pret King's Cross, open **Checklists → Complete tasks** (`/checklists/complete`).

1. To do holds "Today's key lines" from the count plan and "Count bread and cucumbers before 11:00" from Edify, with why: "The tills sold 4 Fosters Bloomer sandwiches yesterday while stock showed no bloomer, so the stock figure is wrong."
2. Open the Edify task. It opens straight into a count of just those 3 lines, by voice. **Count on a list instead** switches to the list.
3. On the list, enter 60 loaves for the Bloomer. The line asks "That's 50 loaves above what we expected. Count it again?" with **Count again** and **It's right**.
4. Press **Submit**. The count lands in review with its variances: Accept count, Log as waste or Recount.
5. Back on To do, the task shows as done with what the count found.

Decisions on the walk:

- The recount prompt fires when a line is 25% and at least 2 units off. Right threshold?
- Voice records a count the moment it hears it and shows the conversion afterwards. Pret's requirement says the converted total shows before confirming. Is the review step enough?

Notes:

### Workflow 3.3: Priya reads what the count found

On **Stock** (`/stock`) as King's Cross.

1. **Counts to do** lists what's still open, and the last count's result.
2. **Biggest differences from the last count** shows the top 10 by value, with **Show top 40** and **Review it**. After the monthly full count it shows **Sign off full count**, then "Signed off by…".
3. On **Live levels**, open Bread - Fosters Bloomer. The drawer reads like "Estimated now: 10.5 loaves. Last counted: 6.3 loaves on Monday at 07:10. Since then: 5.3 delivered, 1.1 sold or used" (the figures change each time the demo loads), with the next step tied to confidence ("Low confidence: count before ordering").

Decisions on the walk:

- Is top 10 by value the right default, or by quantity?

Notes:

### Workflow 3.4: Leah tracks counts and fixes a pack change

As All sites.

1. **Count tracker** (`/support-centre/counts`): per shop, counts done, to do and overdue, what the last count found and the monthly full count status. **See counts** lists each task and its result.
2. **Units** (`/support-centre/units`): all 357 Pret products with BFL pack, count unit, recipe unit and cost per count unit. The banner flags 2 BFL pack changes: Coronation Mayo (case of 6 × 1kg tubs becomes 4 × 2.5kg tubs from Mon 16 Nov) and Cucumbers (pack of 3 becomes pack of 2). **Use the new pack** applies it.
3. A count line for a product with no counting unit shows "No counting unit · set it up", which links to that product in Units.

Decisions on the walk:

- Who owns the units table at Pret?
- Should a pack change wait for Support Centre to accept it, or apply on its effective date?

Notes:

### Open questions for segment 3

| Question | Who answers | By when |
| --- | --- | --- |
| Which key lines go on the standing count list? | Natalia | Working group |
| Who owns the units table, and how are pack-size changes handled today? | Natalia | Working group |
| Which tasks beyond counts does Support Centre want to push? | Natalia | Working group |
| Converted total before confirming in voice, or is review enough? | Nina, after the walk | Before handover |

## Known limitations

These are prototype shortcuts. None of them is a product decision.

- Spoke forecasts are the Hub's forecast scaled down per shop. The real product forecasts each shop from its own history (FOR-001).
- Events show in "Why this number?" but don't change the daily figures.
- The forecast and production screens run on a fixed demo date (Thu 23 Apr 2026). Ordering and counting run on today's date.
- Submitting the Spoke order on the production page only lasts while the page is open.
- The stepper view on production uses its own daypart hours.
- The late delivery only arrives when you come back to a saved order, and only the Hub has an overdue line (chicken).
- Accepting a pack change in Units updates the units table, not the stock count lines.
- The recount prompt is off in the scripted voice demo.
- Monthly sign-off only appears for full counts submitted during the walkthrough.
- The stock history is stamped when the page loads, so the browser console can show a timing warning on Stock. It doesn't affect what you see.
- Checklists still carry some older demo items (Richmond corrective actions, a temperature log) alongside the Pret count tasks.
