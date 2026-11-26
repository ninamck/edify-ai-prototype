# Pret prep: walkthrough guide

This branch (`prep/pret-scope`) is a private Pret version of the AI prototype covering Natalia's top three priorities (production forecast, suggested order, and counting with sensible units) plus cash management and the tasks and checklists each shop works through. It lives on this machine only. Never push it: the remote pushes to both the ninamck and edify-systems GitHub accounts.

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
| Pret Gatwick Hub | Dan Kerr | Hub kitchen leader |
| All sites | Leah Morgan | Support Centre supply chain |

Ade Okoro is the team member counting on a phone at King's Cross. On the cash screens, All sites plays Ruth Adeyemi from the Support Centre cash office.

Before each walk, open the demo controls panel (bottom of the left sidebar), check that **Walkthrough** is on (it hides demo shortcuts like "skip to cutoff") and press **Reset walkthrough**.

Timing matters. Count tasks are due at 10:00 and 11:00 today, and order cut-offs count down from the real clock, so a morning walk shows "Due" and "Closes in 3h". After 11:00 the counts show as overdue, which is also worth seeing. Cash runs on the real clock too: walk it between about 10:45 and 12:00 to see King's Cross waiting on late till data, Islington's missed spot check and Heathrow's drawer-open alert all at once.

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

1. **Product routes**: not on screen at the moment. Routes and Hub supply are reference data, so they belong on the product and site records (see `RULES-CATALOGUE.md`, section 1), and those screens aren't built yet. The routes still drive the Hub plan and the Spoke order.
2. **Events and closures** (`/forecast/events`, a tab beside the forecast): add an event or closure for a shop or postcode and dates. It appears by name in that shop's "Why this number?".

Decisions on the walk:

- Should an event change the forecast number on its own, or only explain it? It only explains it now.
- Can shop managers add events for their own shop, or only the Support Centre? The tab now sits in the forecast area, where shop managers work.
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
2. BFL is one order with Pret's 14:00 cut-off, two days before delivery (ORD-016). Before 14:00 the card counts down ("closes in 2h 10m"). After 14:00 the order moves to the next delivery. Frozen lines can still go on the delivery that just closed and fresh lines can't (ORD-006), so there's no separate frozen step: when the manager adds a frozen product, Add offers both days ("Add to Sat 28 Nov · Mon 30 Nov"). It's for what the forecast couldn't see, like a catering order or a binned freezer, so it only shows when someone goes looking. Each line shows the pack ("Tray of 8 loaves · £x") in whole packs.
3. Expand Bread - Fosters Bloomer. **How we got to N** reads like a sum: need until the next delivery, minus on hand, minus coming, plus safety stock, rounded up to whole packs. **Used, last 3 Wednesdays** shows the three figures and "about N a day". For lines the shop makes, tomorrow's bar is marked **From the plan**: tomorrow's use is the production plan, not the forecast. At the Hub the chart covers the Hub shop and its three Spokes, and tomorrow's bar splits into shop and Spokes, linking to the Hub plan's sources.

Decisions on the walk:

- There's one basket. Edify's orders are the starting point, anything added goes onto that supplier's order ("Adding to BFL · arrives Mon 30 Nov"), and **Clear Edify's suggestions** is a quiet link on each order that keeps what the shop added. Do any managers need a blank sheet more prominently than that?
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

### Workflow 2.5: Priya and Ade are in the same order

As Pret King's Cross, open **Ordering** in the evening, after the 14:00 cut-off.

1. Under the due list, **Sat 28 Nov's order went at 2pm today** shows the PO, BFL's answer and what went. Frozen products in **Add** can still go on it (ORD-006).
2. At the top: "Ade Okoro is in this order too". Crisps - Salt says "Ade changed this at…" (SUG-015).
3. Change any quantity. About eight seconds later Ade changes the same line. Edify doesn't overwrite either figure: the line shows both and asks which goes to BFL, and Checkout waits until Priya chooses.

Decisions on the walk:

- Nobody is locked out of an order, because a lock left open at 13:55 would stop it going. Is "show both and choose" right for Pret?
- Who places orders in a Pret shop: the manager only, or team members too?

Notes:

### Workflow 2.6: Marta approves Luis's order

Switch to Pret Heathrow T5 and open **Review approvals** (`/approvals`).

1. Luis sent two lines over 3 times Edify's figure: Coca-Cola 8 cases against 2, Still Water 10 against 3. The card says when it goes to BFL and what the extra costs.
2. If nobody approves by cut-off, those two lines go at Edify's figure and the rest goes as it is, so the shop still gets its delivery. Marta is told either way.
3. Press **Approve** or **Use Edify's figures**. The order moves to Reviewed. Switch to Pret King's Cross: Priya has nothing waiting, because a manager's own orders never wait.

Decisions on the walk:

- Is 3 times Edify's figure the right line? Edify's current rules use money, which doesn't fit Pret.

Notes:

### Workflow 2.7: Leah checks every shop's order

As All sites, open **Support Centre**, then **Orders** (`/support-centre/orders`).

1. One row per shop, the ones that need someone first: Islington hasn't started and its last order failed after three tries, Heathrow is waiting for Marta, King's Cross has two people in it (ORD-020, SC-001).
2. Open Heathrow: the held lines, what happens at cut-off and **Nudge Marta**. Open Islington: BFL's timeline and **Send to BFL again** (ORD-018). Open the Hub: the frozen addition made after cut-off because the Spokes' forecast went up.
3. Approve as Marta (workflow 2.6) and come back: Heathrow no longer needs anyone.

Decisions on the walk:

- Does Support Centre need to cancel or move a sent order (ORD-019)? That depends on BFL's interface.
- Allocations and short supply (ORD-011, ORD-023) aren't shown yet. Do they belong in this view?

Notes:

### Open questions for segment 2

| Question | Who answers | By when |
| --- | --- | --- |
| What size of change should need a reason? | Natalia | Working group |
| Which lines does a Spoke order direct beyond drinks? | Natalia (Nina to ask, from the 10 Nov call) | Working group |
| What safety stock rule does Pret use today? | Natalia | Working group |
| Does BFL deliver chilled, ambient and frozen to a shop as one drop with one cut-off, or as separate drops? The prototype assumes one | Natalia | Working group |
| How late after cut-off can a shop add frozen lines, and does BFL take them as separate orders linked to the first? | Natalia | Working group |
| At cut-off, which version goes without anyone pressing Send: the latest draft or Edify's? (SUG-005, SUG-016) | Natalia | Working group |
| Can BFL's interface cancel, move or amend a sent order, and does it acknowledge? | Dave and Gio, with BFL | Before the build plan |

## Segment 3: Counting and units

**What Pret wants:** quick, simple counting in sensible units, one monthly full count plus key lines, tasks pushed to shops instead of alerts, and one units table so supplier pack, count unit and recipe unit agree.

### Workflow 3.1: Leah sets the count plan and sends a one-off count

As All sites, open **Support Centre → Rules** (`/support-centre/rules`) and the **Counting and stock** tab.

1. **Schedules**: the full count on the last Sunday of the month with 36 hours to finish, and the key lines (six every day, three once a week). Each shop on the count plan gets "Today's key lines" on its day plan every morning.
2. **Rules**: the £50 recount rule at station and airport shops, Edify asking for a count when stock looks wrong, corrections needing approval, the recall block and the month-end lock. **How it works** on any row shows the When, If, Then, Where and From Edify runs.
3. **Send a one-off count** from the **Count tracker** (`/support-centre/counts`): choose Count, Stock check or Recall check, the products, the shops and the due time. It lands on each shop's day plan.

Decisions on the walk:

- Which key lines go on the standing list?
- Are three task types (count, stock check, recall check) the right set?

Notes:

### Workflow 3.2: Priya picks up a count task

As Pret King's Cross, open **Checklists → Complete tasks** (`/checklists/complete`).

1. The day plan holds "Today's key lines" from the count plan and "Count bread and cucumbers before 11:00" from Edify, with why: "The tills sold 4 Fosters Bloomer sandwiches yesterday while stock showed no bloomer, so the stock figure is wrong."
2. Open the Edify task. It opens straight into a count of just those 3 lines, by voice. **Count on a list instead** switches to the list.
3. On the list, enter 60 loaves for the Bloomer. The line asks "That's 50 loaves above what we expected. Count it again?" with **Count again** and **It's right**.
4. Press **Submit**. The count lands in review with its variances: Accept count, Log as waste or Recount.
5. Back on the day plan, the task shows as done with what the count found.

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

## Segment 4: Cash

**What Pret wants:** Natalia's words: "I've got this many tills. This is my takings for the day. I need to count it with X, Y and Z people so I have visibility of who's actually opened the till, what my Joy of Pret was, what my wastage was, and I can just close the day and do my banking." Tills are shared, so accountability sits on who counted and who checked, not on a till login. Auditors like Fourth's controls and ops find them heavy; the job is a balance both accept.

`PRET-CASH-PRIMER.md` explains the terms (float, skim, spot check, handover, inner and outer bags) in plain English. Read it first.

The four shops tell different stories:

| Shop | Tills | What's going on |
| --- | --- | --- |
| King's Cross (station) | 3 | Till data runs 47 minutes late, so counts save now and reconcile later |
| Heathrow T5 (airport) | 5 | Euro, US dollar and vouchers; four handovers on the rota; a missed collection left bags in the safe for 3 days; 6 drawer opens without a sale at Till 3 this morning |
| Pret Victoria Hub (high street) | 4 | A £27.40 short day last week, with the shop's reason |
| Islington (high street) | 2 | Missed yesterday's second spot check and today's first; refunds spiked yesterday |

### Workflow 4.1: Priya runs her cash day

As Pret King's Cross, open **Cash** in the sidebar (`/cash/today`).

1. The top strip shows cash in the safe against its £3,500 limit, the bags waiting and the next collection day, and how far behind the till data is (47 minutes).
2. **Today's cash tasks** lists everything in order: safe float count (done 05:45 by Priya and Ade), spot checks 1 and 2, the 13:30 handover, a cash-out per till, and close the day. Each one is Done, Due now, Overdue or Later.
3. Before about 11:05, the 10:30 spot check on Till 2 shows its variance "so far, waiting for till data". The variance settles once the data catches up.
4. Press **Count now** on spot check 2. Pick a till, enter notes and coins, and watch counted, expected and variance update. Save without choosing who checked: it's blocked ("Station shops need a second person on every count"). The checker list never offers the person who counted.
5. Try **Add a handover count** and **Skim a till**. Any number of handovers can be added on top of the rota.
6. On **Counts so far today**, press **Correct** on a count. Enter a new value, a reason and an approver. The original stays, struck through, with who changed it and why.

Decisions on the walk:

- Should the count screen show the expected figure while counting, or only after the count is entered? Auditors often prefer a blind count; managers find it slower. It shows throughout now.
- Is a second person on every count right, or only on safe counts and banking?
- Spot checks are spread evenly through the day. Should Pret set the times, or leave them to the manager?

Notes:

### Workflow 4.2: Priya closes the day and banks

Still as King's Cross. Open **Close the day** from the task list (`/cash/close`).

1. Before the tills are cashed out, the page says what's still open and refuses to close: station shops are set to block. Each till shows "Not cashed out" with a link to its cash-out.
2. **The day in numbers** comes from the till data: cash and card takings, Joy of Pret items and value, waste, voids and discounts.
3. **Banking** prefills one inner bag for all tills: cash-outs above the floats, plus skims. Priya adds the bag number from the seal. **Split into a second bag** covers a second banking.
4. **Charity** sits on the same screen: value, paying-in slip and its own bag number.
5. After closing, the page shows the closed day with **Correct bag number**, **Correct value** and **Correct slip** on each bag.

Decisions on the walk:

- Is a variance over £20 needing a reason the right line, and £5 the right flag?
- Is the prefilled banking figure what Pret's managers would trust, or should they count the bag separately?

Notes:

### Workflow 4.3: Marta counts currencies and hands bags to the collector

As Pret Heathrow T5.

1. **Today** shows four handover counts on the rota (08:30, 12:30, 16:30, 20:30) and three spot checks. The safe total shows against its £6,000 limit, swollen by the missed collection.
2. Open a spot check or cash-out. Sterling, Euro, US dollar and Vouchers each have a tab with their own total and variance.
3. Open **Collection** (`/cash/collection`). Every bag in the safe is ticked, with "3 days in the safe" on the oldest. When the ticked bags come to more than the £7,000 outer bag limit (they do on a Thursday walk), Edify blocks the collection and says to untick the newest bags.
4. Untick the newest bags, add the outer bag number (OB-7731), the collector's name and who witnessed it, and **Record collection**. The collection shows under **Past collections**, and the bags drop out of the safe total.

Decisions on the walk:

- Do Pret's collectors take everything in one outer bag, or one per day?
- Should foreign cash go in the same inner bag as sterling?

Notes:

### Workflow 4.4: Jo closes with a task missed and checks her history

As Pret Islington.

1. **Today** shows "Spot check 1 of 2" overdue.
2. Cash out both tills, then **Close the day**. High street shops can close with tasks open, but Jo has to say why. The reason goes to the Support Centre.
3. Open **History** (`/cash/history`). Bankings, collections, variances and safe counts by day or week. **Details** opens a closed day, with corrections. **Export CSV** and **Print** work on every view.
4. Open **Till activity** (`/cash/activity`). Drawer opens without a sale, voids, refunds, discounts, Joy of Pret, skims and cash-outs, filtered by till, type and time, today live or any of the last 14 days. Yesterday shows the refund spike.

Decisions on the walk:

- Which shops should block closing with tasks open, and which should only flag it?
- Is the till login worth showing at all, given tills are shared?

Notes:

### Workflow 4.5: Ruth checks the estate and follows up

As All sites, open **Support Centre**, then **Cash** (`/support-centre/cash`).

1. The top shows cash in safes across the estate, bags waiting, shops needing attention and alerts this week.
2. Each shop row shows cash in the safe against its limit, bags waiting and the oldest, overdue counts, handovers done, till data freshness and large variances in the last 7 days. Filter by shop type or to shops needing attention. **Export CSV** takes the table.
3. **Open day** on Heathrow shows its tasks, counts, bags in the safe and last close.
4. **Ask for a safe recount** with a note. Switch to King's Cross: it's on Cash > Today as a Support Centre request and on the day plan.
5. **Book an extra collection for tomorrow** for Heathrow. Marta sees it on Today.
6. **Alerts** lists each one with the rule that raised it: "Five or more drawer opens without a sale at one till within an hour", "Refunds over £40 at a shop in a day", "Day variance over the reason threshold at banking", "Bags in the safe for three days or more". Edify flags the pattern; Pret's cash office decides whether to investigate.

Decisions on the walk:

- Which of these does the cash office look at daily, and which weekly?
- Are these the right alert rules for the first version, and the right thresholds?

Notes:

### Workflow 4.6: Ruth changes a cash rule

As All sites, open **Rules** (`/support-centre/rules`) and the **Cash** tab.

1. Rules, values and schedules for cash, each as a sentence with where it applies, since when, who set it and how often it fired last week. The airport reason threshold moving to £25 shows "Starts Tue 17 Nov".
2. Set **Applies at** to Heathrow T5 to see only what applies there, or search for "safe" or "CAS-004".
3. Ask Edify, for example "Notify the cash office if a safe holds over £5,000 at airport shops". The Command Centre shows the sentence, how Edify reads it, the similar safe-limit rule with **Replace it**, and how often it would have fired in the last four weeks (demo figures). Ruth adds why and confirms. **Show me** opens the new rule on the Cash tab.
4. On a cash count screen, the line under **Checked by** says which rule asks for a second person and links to it.

This is a design mock-up: the Rules page doesn't drive the cash screens yet. They still read the old cash rules, and asking only creates rules, not values or schedules.

Decisions on the walk:

- Is shop type (airport, station, high street) the right grouping, or does Pret group by market or franchise?

Notes:

### Workflow 4.7: Priya orders change

As King's Cross, open **Order change** (`/cash/change`). This is RFI CM035, a Must in 2024 that isn't on the sheet, flagged on screen as a proposed addition.

1. Enter bags of coins and bundles of £5 notes. The total updates.
2. **Order** sends it to arrive with the next collection. Past orders show as arriving or arrived.

Decisions on the walk:

- Does change come with the cash collector at Pret, or from the bank?

Notes:

### Open questions for segment 4

| Question | Who answers | By when |
| --- | --- | --- |
| Can we have the cash process maps Natalia mentioned on 10 Nov? | Natalia (Nina to ask) | Before the cash walk |
| Which audit controls are mandatory, and which are inherited from Fourth? | Natalia, with Pret's auditors | Working group |
| What tolerances does Pret use, and which events need a second person? | Natalia | Working group |
| Who collects the cash, on which days, and what's the maximum per outer bag? | Natalia | Working group |
| How is charity cash gathered in the shop, and how does Finance want it reported? | Natalia | Working group |
| Do till floats stay in the till overnight or go back to the safe? | Natalia | Working group |
| Which till system feeds the data, and how late does it run on a bad day? | Natalia, with Michael on the data | Working group |
| How does Joy of Pret show on the till: a button, a discount or a void? | Natalia | Working group |
| Blind count or show the expected figure while counting? | Nina, after the walk | Before handover |

## Segment 5: Tasks and checklists

**What Pret wants:** one list of what each shop has to do today, whoever asked for it, that works on a phone without signal. The Support Centre sends a task in a sentence and sees which shops have done it.

The model is in `SHOP-DAY.md`. Everything a shop has to do is a task, and every task is a checklist, even with one step. Schedules, the Support Centre, shop managers and Edify all create tasks the same way. Tasks belong to the shop: a task for a named person goes to the shop when they aren't on shift, and anyone there can do it.

The demo day is built when you first open it. Anything already due is marked done by someone who was on shift, except at King's Cross, which is running behind on whatever fell due in the last three hours. Shifts are the same every day.

### Workflow 5.1: Priya works her day plan

As Pret King's Cross, open **Checklists**, then **Day plan** (`/checklists/complete`). The day plan replaces the To do list and the shop briefing: the top reads like a briefing, and the rest is the shift in time order. The dashed **Demo clock** box sets the time of day and makes things happen. It isn't part of the product.

1. At **09:40** the headline is "Four things to do before the lunch rush." The paragraph under it covers sales against forecast, what Edify moved before Priya started and the order cut-off. Three numbers follow: sales so far, when the lunch rush starts and when the order closes.
2. The strip shows the whole day: the breakfast and lunch rushes shaded, every task as a dot, deliveries, and a bar for each person on shift, with a line at now.
3. **Now**, **Next**, **Later on your shift** and **After you** hold everything: tasks, checklists, counts, cash, deliveries and the order. "After you" shows what Lena picks up at 14:30. Before Priya started, Edify moved "Essentials on the order" and the order out of the lunch rush. Each moved row says so, with **Undo**.
4. Press **Sales 18% ahead**. Edify adds "Bake two more trays of croissants" for Ade, asks Victoria Hub for 14 more sandwiches on the 10:30 run, moves the key lines count to 11:15 (still before the order) and raises tomorrow's suggested order by 6%.
5. **Reset the day**, then press **Sales 15% behind**. Edify asks the hub for 10 fewer sandwiches, pulls the allergen card change forward while the shop is quiet, and lowers the order by 4%.
6. **Reset the day**, then press **Leah sends a recall**. A real recall check from Leah goes to the top of Now, due in 30 minutes. Edify gives Priya's key lines count to Ade so she can do the recall, and Victoria Hub takes Egg & Cress off the 10:30 run. The recall shows in Leah's Sent view.
7. **What Edify changed** lists every change under what caused it, each with **Undo**. Undoing puts the plan back. Move the clock to see the same plan at other times, or switch to **In email** for the plan as it was at 06:00, sent when Priya's shift starts.
8. Open **Allergen card change**, from Leah. The top shows who sent it, when it's due and why. One step is "Read and confirm": Priya reads the new card text and presses **I've read this**.
9. Open **Pret closing checks**. "Log today's waste" and "Close the day" are "Do it in Edify" steps: each links to the screen where the work happens, and ticks itself once the work is done there. **Mark as done** covers work done outside Edify.
10. **Save progress**, leave, and come back: the answers are still there.
11. Switch **Offline** on and submit. The record says it's saved on this phone and sends when the phone is back online. Each step keeps the time it was answered, not the time it synced.

Rushes, today's sales pace, the recall and the hub's replies are demo data. Tasks, counts, cash, deliveries and shifts come from the same stores as the rest of the prototype.

Decisions on the walk:

- Which changes may Edify make without asking: moving a task, giving it to someone else, changing a hub run, changing the order?
- Does a team member see the same plan, or only their own rows?
- Which tasks should a team member be able to skip, and which need a reason?

Notes:

### Workflow 5.2: Leah sends a task by asking

As All sites, on the home screen.

The one-sentence version, which fills the whole card with no questions: "Ask Priya, Jo and Marta to check the allergen cards, photograph the wrap shelf and bin any old labels by 3pm tomorrow, a manager needs to do it, because the wrap recipe now contains mustard". It shows three people at three shops, Priya's fallback to the shop, three steps with a photo step, the due time, "Needs a manager", the why, and a warning that no manager is on at King's Cross at 15:00. That one only works as All sites. As Pret Victoria Hub, use: "Ask Grace and Femi to check the allergen cards, photograph the wrap shelf and bin any old labels by 1pm tomorrow, a manager needs to do it, because the wrap recipe now contains mustard". It fills the card with no questions and no warnings.

1. Or build it up: type "Send a task to Priya, Jo and Marta". Edify asks what needs doing: "check the allergen cards and photograph the wrap shelf". Then when: "by 3pm tomorrow".
2. The card shows the task, who gets it and, for each shop, what happens. Priya isn't on shift at 15:00, so it goes to King's Cross for whoever is on. Each shop shows how many other things are open that day, and flags a busy day.
3. Change the steps, the step types, the due time, the repeat, "Needs a manager" or the why. Nothing goes out until **Send to 3 shops**.
4. Try "ask the shift leads at every shop to check the fridge door seals by 3pm tomorrow". Heathrow and Islington have no shift lead on at 15:00, so Marta and Jo cover it.
5. Try "send just the probe check from the opening checks to every shop by 10am tomorrow". Edify sends one step from the checklist and offers to add it to the opening checks already on each list, instead of sending it twice.
6. Try "send a task to Heathrow to count the oat milk by 6pm". Heathrow already has "Count alt milks" open from Edify, and the card says so.
7. Try "send the deep clean to airport shops every Monday at 10". That's a schedule, not a one-off.
8. After sending, **Save as a checklist to send again** turns the typed task into a checklist.

Decisions on the walk:

- Should tasks for a named person go to the shop when they're off, or wait for them?
- Is "N other things open that day" enough to stop the Support Centre overloading a shop?

Notes:

### Workflow 5.3: Leah sends part of a checklist

As All sites, open **Checklists** (`/checklists`).

1. Pret's checklists come first. Each shows its schedule ("Every day, by 10:00", or "Sent when needed") and its version once it has changed.
2. **Send** on **Weekly deep clean**. Choose **Just the kitchen section**, add **Every shop**, then send. It lands on every shop's day plan, due when you said.
3. **Edit** a checklist: two new step types, **Read and confirm** (with the text to read) and **Do it in Edify** (with where in Edify). Saving makes a new version. Tasks already sent keep the version they were sent with.

Decisions on the walk:

- Who at Pret can change a checklist, and does a change need sign-off?

Notes:

### Workflow 5.4: Leah follows up

As All sites, open **Support Centre**, then **Tasks** (`/support-centre/tasks`).

1. **Needs you** shows only the exceptions: the allergen card change, late at 3 shops, and the 15:00 fridge temperatures, late at King's Cross. **Heads up** shows what starts soon and the forecast.
2. Under **Sent**, each task shows how many shops have done it. Open one for each shop's progress, who it went to and why, corrective actions raised, and **See answers** for finished shops.
3. **Send a reminder** to one shop, or **Remind the 3 shops not done**. The shop sees the reminder on its list and on the task.
4. **Change when it's due**, or **Cancel the task**. Cancelling takes it off every shop's list. Finished ones stay in history.
5. **Today's scheduled checklists** shows each schedule against each shop.
6. Open **Rules**, then **Tasks and checklists**: the schedules sit with the other rules, with where they apply and who set them.

Decisions on the walk:

- Should a reminder notify the phone, or only show on the list?
- When most shops miss a schedule, who changes it?

Notes:

### Workflow 5.5: Marta picks up a task sent while she was off

As Pret Heathrow T5, open **Day plan** and set the clock to **15:30**.

1. Leah's allergen card change went to the shop because Marta wasn't on until 13:00. It's on the shop's plan, and anyone on shift could have done it.
2. The headline says four things from earlier are late, and Now starts with "Count alt milks" from yesterday.
3. A cash threshold change for airport shops shows under Starting today on the day it starts.

Notes:

### Workflow 5.6: Priya sends to her own team

As Pret King's Cross, on the home screen.

1. Type "ask Ade to restock the crisps and wipe the chiller by 11am". It goes to Ade at King's Cross.
2. Type "send a task to Marta to count milk by 2pm". Edify leaves Marta off: she's at another shop, and the Support Centre sends to other shops.

Decisions on the walk:

- Can a shop manager send to another shop, for example when lending stock or staff?

Notes:

### Workflow 5.7: Leah reads her morning briefing

As All sites, open **Support Centre > Briefing** (`/support-centre/briefing`). Use **In Edify**, **On a phone** and **In email** at the top to see how it arrives. Shops don't get a separate briefing: the top of their day plan is the briefing (Workflow 5.1).

1. Leah's briefing is a snapshot at 08:00. It opens with a headline and a short paragraph on the morning, four numbers from yesterday, then three things that need her: Fresh Direct missing at Gatwick Hub (and what that means for Heathrow's 11:00 run), Islington's Hub run 18 items short, and Bidfood missing at King's Cross. The button in each does the job from the briefing.
2. Below that: every shop's deliveries on one timeline with a line at now, suppliers on time over four weeks (Fresh Direct slipping), every shop in one table, what's coming up, and what Edify already handled, with Undo.
3. The last line says when it comes, what it reads and what Edify may do on its own. **See a shop's day plan** opens King's Cross's plan.

Deliveries, supplier history, waste and yesterday's sales spread are demo data. Tasks, counts, changes starting, cash alerts and banking come from the same stores as the rest of the prototype.

Decisions on the walk:

- Is 08:00 right for the Support Centre?
- Should Leah get a day plan of her own, or is the briefing the right shape for someone who doesn't work through a list?
- Which of Leah's sections would she open every day, and which belong in a weekly email?
- Should Ruth in the cash office get her own briefing, or a cash section in Leah's?

Notes:

### Open questions for segment 5

| Question | Who answers | By when |
| --- | --- | --- |
| Does Pret have a rota Edify can read, or do tasks stay with the shop? | Natalia | Working group |
| Which checklists does Pret run today, and on what paper or app? | Natalia (Nina to ask) | Before the tasks walk |
| Who can send tasks to franchise shops, and what can they send? | Natalia | Working group |
| Which tasks must work offline, and for how long? | Natalia, with Dave on the build | Before handover |
| Which day plan changes can Edify make on its own, and which need a manager to accept? | Natalia, with Nina | Day plan walk |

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
- Cash figures are generated demo data: till sales, till activity, 14 days of closes, bags and collections. Exchange rates are fixed.
- Only today's cash tasks go on the day plan; later ones stay on Cash > Today.
- A cash rule change from the Support Centre applies to Today, close and collection screens straight away once its date arrives, but past closes keep the figures they were closed with.
- Rule changes don't notify shops yet.
- Petty cash (CAS-012) is left out: Pret said on 10 Nov they don't use it.
- Shifts are fixed in the demo and the same every day. There's no rota.
- Reminders show on the shop's list and on the task. Nothing reaches a phone.
- Adding a task to a checklist already on the list adds its why as a note. It doesn't add the steps.
- An open count can't take a sent count line. The send card only flags it.
- The day plan runs on its demo clock, not the real time, so the story reads the same whenever you walk it. Tasks finished during the walk show as done whatever the clock says.
- Changes Edify makes to a hub run or the order show on the day plan only. The hub's plan and the order screen don't change.
- The day plan's sales figures come from the forecast's fixed demo date. The home screen briefing is still the old written one.
- Asking on the Rules page doesn't create task schedules. Ask on the home screen instead.
- The offline switch is a demo control. Answers save to the browser either way.
