# Pret prep: walkthrough guide

This branch (`prep/pret-scope`) is a private Pret version of the AI prototype covering Natalia's top three priorities (production forecast, suggested order, and counting with sensible units) plus cash management, the tasks and checklists each shop works through, and a kitchen TV. It lives on this machine only. Never push it: the remote pushes to both the ninamck and edify-systems GitHub accounts.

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

Timing matters. Count tasks are due at 10:00 and 11:00 today, and order cut-offs count down from the real clock, so a morning walk shows "Due" and "Closes in 3h". After 11:00 the counts show as overdue, which is also worth seeing. Cash runs on the real clock too: walk it between about 10:45 and 12:00 to see King's Cross waiting on late till data and its Loomis change delivery, Till 1's skim and Heathrow's drawer-open alert all at once. Till closes start from each shop's closing time; in a daytime walk, open them from Close the day.

## Segment 1: Production forecast

**What Pret wants:** a per-shop forecast they can make food from, based on real demand rather than what was made, with the manager's changes recorded and only made items flowing into production.

### Workflow 1.1: Priya adjusts tomorrow's forecast

As Pret King's Cross, open **Forecast** (`/forecast`).

1. The card leads with the day's revenue forecast. **Change forecast** moves every product by the same share; **Why this number?** opens the signals, the day in three parts, order types and the last 7 days.
2. Press **Change forecast**, then **+10%**. Save stays off until Priya picks why she's raising it: Event nearby, Sold out early last time, Sales running ahead lately, Warm, sunny weather, Offices busier, Promotion or new range, Holiday or tourist crowds, Shop nearby closed, Diversion bringing people past us, Large order booked, or None of these. Pick **Event nearby** and save. Under the number the card reads "Up 10% on Edify's £x · Event nearby · Priya Shah", with **Undo** beside it.
3. Open **By product**. The grid shows the next 5 days per product. Tuna & sweetcorn sandwich carries a "Sold out 12:52 · +2" pill.
4. Expand Classic club sandwich, raise it from Edify's 36 to 39, pick **Warm, sunny weather** as the reason and save. Lowering a product shows the lowering reasons instead: Closure or roadworks, Strike or travel disruption, Too much waste last time, Sales running behind lately, Cold or wet weather, Offices quiet, or None of these.
5. The row now reads "Edify 36 · Priya Shah changed it to 39 · Warm, sunny weather · Thu 23 Apr at 22:01. Sent to the order for the Hub and the Hub's plan." **Back to Edify's 36** undoes it.
6. Open the product's **Why this number?** It shows sales on the last 3 Thursdays, the same Thursday last year, Priya's change, the signals and the morning, midday and afternoon split. **Add an event or closure** is here too.

Decisions on the walk:

- Is the reason list the right one for Pret managers? There's no free text: anything that doesn't fit goes under None of these, which Support Centre reviews weekly.
- Should a reason be required for every change, or only above a size? It's required for every change now, whole-day and product.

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

### Workflow 1.5: Leah sees what happened between the forecast and the plan

Switch to All sites and open **Support Centre**, then **Forecast to plan** (`/support-centre/forecast-plan`).

1. Five numbers lead for yesterday across all 9 shops: Edify's forecast, how much managers changed it, how much the production rules changed it, the plan, and sold. One sentence says the same in words, and on how many products a rule took back a manager's change.
2. The product list sorts by biggest change. Each row reads left to right: Edify's forecast, the managers' change (+ or −), the rules' change, the plan and what sold.
3. Pick **A rule undid a manager's change**, then open Almond croissant: at Shoreditch the manager raised it for an event and rounding to full trays took some of it back.
4. Opening a product shows how it got to the plan: Edify, then managers with the reasons and how many shops, then each rule, then plan and sold. Beside that are only the shops that changed, biggest change first.
5. Switch **Shop** to Shoreditch. Classic club sandwich shows "Rules only": Edify said 55, the shelf maximum cut it to 45, and it sold out.
6. **Day** goes back 7 days. Changes saved on `/forecast` for a past day show here too.

Decisions on the walk:

- Pret's production rules aren't known yet. The three on the page (minimum of 6 on shelf for sandwiches, wraps and salads; a Spoke shelf maximum of 45; bakery rounded to trays of 6) are placeholders.
- Should a rule that undoes a manager's change warn the manager when they make it, rather than only showing here afterwards?
- Is this a daily check or a weekly one? It defaults to yesterday.

Notes:

### Open questions for segment 1

| Question | Who answers | By when |
| --- | --- | --- |
| Which inputs matter for the trial: weather, delivery channels, catering, Club Pret? Weather made accuracy worse on Pret data in testing. | Natalia, with Michael on the data | Working group |
| When is the Hub's cut-off for the next-day forecast? | Natalia | Working group |
| Who decides when a product changes route, and how often does it happen? | Natalia | Working group |
| How should a late Spoke change reach the Hub plan? | Nina, after the walk | Before handover |
| What are Pret's production rules (minimum on shelf, maximum per shop, tray or pack rounding, stop times), and in what order do they apply? | Natalia | Working group |

## Segment 2: Suggested order

**What Pret wants:** a suggestion managers accept for most lines, with a reason they get at a glance (what's coming in, average daily use, use on the last three same weekdays), based on stock right now.

### Workflow 2.1: Priya reviews the suggested order

As Pret King's Cross, open **Ordering** (`/assisted-ordering`).

1. At the top: orders due today and when each closes, and a line saying when the order was worked out, from stock at what time, and which forecast it's based on.
2. BFL is one order a day, and each order closes two days before it arrives: "order day 1 for day 3" (GO004). Pret's documents don't give BFL's days or cut-off time (ORD-016 says they come from BFL), so the prototype assumes every day and 14:00 until Natalia confirms. Before 14:00 the card counts down ("closes in 2h 10m"). After 14:00 the order moves to the next delivery. Frozen lines can still go on the delivery that just closed and fresh lines can't (ORD-006), so there's no separate frozen step: when the manager adds a frozen product, Add offers both days ("Add to Sat 28 Nov · Sun 29 Nov"). It's for what the forecast couldn't see, like a catering order or a binned freezer, so it only shows when someone goes looking. Each line shows the pack ("Tray of 8 loaves · £x") in whole packs.
3. Expand Bread - Fosters Bloomer. **How we got to N** reads like a sum: need until the next delivery, minus on hand, minus coming, plus safety stock, rounded up to whole packs. **Used, last 3 Wednesdays** shows the three figures and "about N a day". For lines the shop makes, tomorrow's bar is marked **From the plan**: tomorrow's use is the production plan, not the forecast. At the Hub the chart covers the Hub shop and its three Spokes, and tomorrow's bar splits into shop and Spokes, linking to the Hub plan's sources.

Decisions on the walk:

- There's one basket. Edify's orders are the starting point, anything added goes onto that supplier's order ("Adding to BFL · arrives Sun 29 Nov"), and **Clear Edify's suggestions** is a quiet link on each order that keeps what the shop added. Do any managers need a blank sheet more prominently than that?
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
2. Press **Save for later** and reload the page. The header says how many lines Edify updated since the save. Each of those lines has a blue edge and the change, such as "Edify −1 tray". Opening the line says why: "Edify moved this from 2 trays to 1 tray since the save at 14:35: more in stock". A draft saved before the last cut-off belonged to the order that went, so it isn't picked up.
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

- No "Price up" flag at checkout. Pret sets prices centrally with BFL, so a shop manager can't act on a rise. Price changes belong with the buying team and GP reporting.

### Workflow 2.5: Priya and Ade are in the same order

As Pret King's Cross, open **Ordering** in the evening, after the 14:00 cut-off.

1. Under the title, one line says **Sat 28 Nov's order went at 2pm today** with BFL's answer. Open it for the PO, what went and any frozen additions. It only becomes a full card when something needs the manager: BFL hasn't taken it, or a line went at Edify's figure (Heathrow shows this). Frozen products in **Add** can still go on it (ORD-006).
2. The sales tiles highlight the days this order covers ("BFL arrives" Sunday). Saturday's rail strike doesn't show: it belongs to the order that already went.
3. Next to the title: "Ade Okoro is in this order too". Crisps - Salt says "Ade changed this at…" (SUG-015).
4. Change any quantity. About eight seconds later Ade changes the same line. Edify doesn't overwrite either figure: the line shows both and asks which goes to BFL, and Checkout waits until Priya chooses.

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
2. Open Heathrow: the held lines, what happens at cut-off and **Nudge Marta**. As Marta, the day plan now leads with **Approve Luis's order**, marked Now, and her Review approvals card says Leah asked. Open Islington: BFL's timeline and **Send to BFL again** (ORD-018). Open the Hub: the frozen addition made after cut-off because the Spokes' forecast went up.
3. Approve as Marta (workflow 2.6) and come back: Heathrow no longer needs anyone.
4. Set the demo clock to **Support Centre check, 15:00**. Shops closed at 14:00 and Edify sends to BFL at 16:00, so every last order reads "Closed for shops, goes to BFL at 16:00". This is Leah's window to check them (SUG-016). Shops see "The Support Centre checks it before it goes to BFL", never the 16:00. Both times are placeholders: Pret's requirements say 2pm against BFL's 4-5pm, Ed told Gio 3pm and 4pm.

Decisions on the walk:

- What can the Support Centre change in the window: quantities, whole lines, or only hold the order? Nothing is built yet. Confirm with Natalia.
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
| Which days does BFL deliver, and what time is the cut-off? The prototype assumes every day and 14:00 | Natalia | Working group |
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

**What Pret wants:** Natalia's words: "I've got this many tills. This is my takings for the day. I need to count it with X, Y and Z people so I have visibility of who's actually opened the till, what my Joy of Pret was, what my wastage was, and I can just close the day and do my banking." Her cash process maps set the detail, and this segment follows them: the manager on duty signs every cash action with a PIN, two managers only at a handover safe count, £10 on a till or safe needs a comment and tells Ops and Audit, and Finance follows up any shop day £50 or more out at the bank.

`PRET-CASH-PRIMER.md` explains the terms (float, skim, X-read, Z-read, Tellermate, inner and outer bags, payback) in plain English. Read it first.

**What's simulated.** Five things Pret's real systems would feed are demo data here, built as working screens so Natalia can judge the flow: the Tellermate count (**Import count from the Tellermate**), the till's End of Shift (910) and End of Day (909) events that start skims and till closes, the Loomis portal order, bank credits landing the day after collection, and NetSuite. Every PIN accepts any four digits.

The four shops tell different stories:

| Shop | Tills | What's going on |
| --- | --- | --- |
| King's Cross (station) | 3 | Till data runs 47 minutes late, so counts save now and reconcile later. Loomis change (£95) arrives today at 10:00. A takings bag landed £60 short at the bank |
| Heathrow T5 (airport) | 5 | Euro, US dollar and vouchers; four handovers on the rota; bags in the safe for 3 days after a missed collection; 6 drawer opens without a sale at Till 3 this morning. Till 3 counts £14.60 short at close. Loomis debited £60 more change than the shop paid back this week |
| Pret Victoria Hub (high street) | 4 | A £27.40 short day last week. A handover safe count £15 short two days ago, balanced from Till 2. One bag didn't match at dispatch and landed £20 short. The charity box is due. Change payback £15 short |
| Islington (high street) | 2 | Three small shortfalls in a row, none over £10 on its own. Closed yesterday without the closing safe count, reported to Audit. Its latest collection never reached NetSuite |

### Workflow 4.1: Priya runs her cash day

As Pret King's Cross, open **Cash** in the sidebar (`/cash/today`).

1. The top strip shows cash in the safe against its £3,500 limit (including Loomis change not yet paid back), the bags waiting and the next collection, and how far behind the till data is (47 minutes).
2. **Tasks** lists the day in order: opening safe count, a skim for each End of Shift (910) the tills send (Till 1 at 11:25, Till 2 at 15:10), the 13:30 handover safe count, spot checks this week (at least two, any day), receive the Loomis change, a till close for each End of Day (909), the closing safe count and close the day. Each one is Done, Due now, Overdue or Later.
3. Press **Skim now** on Till 1. Tick the X-read, enter what comes out (the screen says what the till holds above its float), then **Bank the skim**: its own inner bag number and paying-in slip. Choose the manager on duty, enter a PIN and **Authorise and save**. The skim goes straight into the bags for Loomis.
4. **Handover safe count** asks for an outgoing and an incoming manager, each with a PIN, and won't take the same person twice. Enter a count £15 out: a comment becomes required, **What did you do?** offers recounted, waiting for close or balanced from a till, and the screen says Ops and Audit are told.
5. **Spot check** needs an X-read and counts one till. The task counts the week's spot checks against two and only turns overdue when the days left run out.
6. Open **Change** (`/cash/change`). The 10:00 Loomis delivery waits under **Deliveries**: count the bags against the receipt, and any difference needs a note and goes to Audit. Once received, the safe's expected total goes up until **Bank the change payback** (notes for the coins, in their own bag with a slip) brings it back down. **Order from Loomis** places the next order, with the 11:00 cut-off for next-day delivery.
7. On **Counts today**, press **Correct** on a count. The original stays, struck through, with who changed it, why and who approved it.

Decisions on the walk:

- Is the manager's PIN on every action right, or only on safe counts and banking?
- Should the count screen hide the expected figure until the count is entered (a blind count)? It shows throughout now.
- Does Pret want Edify to place the Loomis order, or keep ordering in the portal and record it here?

Notes:

### Workflow 4.2: Marta closes the tills and the day

As Pret Heathrow T5. A till close starts when that till sends End of Day (909), two minutes after closing time. In a daytime walk, open **Close the day** (`/cash/close`), use **Close Till 1** on the Tills line and pick Till 3 at the top of the count.

1. **Step 1: Z-read.** Tick that it's printed and in the till.
2. **Step 2: Count on the Tellermate.** Press **Import count from the Tellermate**. Sterling, Euro, US dollar and vouchers fill in by denomination. Till 3 comes in £14.60 short. Counting by hand still works.
3. **Step 3: Reconcile against till sales.** Cash counted, less the float, plus foreign cash, skims, card, Pret card, deliveries, iCoupon and vouchers, against the till's sales. The difference matches the cash variance. If the till recorded a paid out, it shows here and the manager says what it was for before the close saves. There is no separate paid-outs screen for Pret, because the maps don't have one.
4. **Step 4: Key indicators.** Cancelled orders, refunds, item voids and discounts on this till today, from the till data.
5. **Step 5: Restock the till.** Tick that the float is back and the till slip filled in. Add a comment (over £10), sign with a PIN and save. Today shows "Ops and Audit have been told".
6. Back on **Close the day**, the **Daily reconciliation** lists seven sections (Sales, Tills, Skims, Safe counts, Change, Bankings, Bag and slip numbers), each Complete or Incomplete with a link to fix it. Below: each till's result, **The day in numbers** (cash and card, Joy of Pret, waste, cancelled orders, voids, discounts) and **Bankings**, where skims already sit in their own bags and the takings bag needs its inner bag and paying-in slip numbers.
7. **Final sign-off.** With sections still open, the day can still close: Marta writes what's missing and why, signs with her PIN and presses **Report to Audit and close**. The closed day shows "Reported to Audit".

Decisions on the walk:

- Is the five-step till close the order Pret's managers work in?
- Is the reconciliation against every tender what Finance wants on the shop screen, or only cash?
- Should any shop be blocked from closing with a section incomplete, or always report to Audit?

Notes:

### Workflow 4.3: Tom banks the charity box and hands bags to Loomis

As Pret Victoria Hub.

1. **Charity banking** is on Today (every 14 days). It asks for a coin-only bag number and a paying-in slip, records £1 and is signed with a PIN. The bank counts the coins.
2. Open **Collection** (`/cash/collection`). **Handover checks** set out the three steps: check every inner bag, seal the outer bag, check the Loomis badge and get a receipt.
3. Each bag in the safe has **Matches** or **Does not match** for the number and total written on it. Mark one as not matching: a note and a photo are required (**Use a sample photo**), and the bag still goes.
4. Add the outer bag number and the collector's name, sign as the manager on duty and **Record collection**. There is no witness. Under **Past collections**, the last collection shows "1 bag did not match, sent to Audit".
5. At Heathrow, when the ticked bags come to more than the £7,000 outer bag limit, Edify blocks the collection until the newest bags are unticked.

Decisions on the walk:

- Is £1 the right recorded value for charity, and how does Finance reconcile the real amount?
- Do Pret's managers check every inner bag at dispatch, or only the total?

Notes:

### Workflow 4.4: Jo checks her history

As Pret Islington.

1. Open **History** (`/cash/history`). Bankings, collections, variances, safe counts (opening, handover and closing) and change orders by day or week. **Details** opens a closed day; yesterday's shows "Reported to Audit". **Export CSV** and **Print** work on every view.
2. Open **Till activity** (`/cash/activity`). Every transaction on the till: sales with how they were paid, delivery orders with the partner (Deliveroo, Uber Eats), and the exceptions (drawer opens without a sale, voids, refunds, discounts, Joy of Pret, skims and cash-outs). **Show** narrows it to sales and deliveries or exceptions only; each type tile narrows it to one type. Filter by till and time, today live or any of the last 14 days. This covers RFI CM053 and CM054 (live and past till transactions); confirm with Natalia that "transactions" meant every sale.

Decisions on the walk:

- Is the till login worth showing at all, given tills are shared?

Notes:

### Workflow 4.5: Ruth checks the estate and follows up

As All sites, open **Support Centre**, then **Cash** (`/support-centre/cash`).

1. The top shows cash in safes across the estate, bags waiting, shops needing attention and alerts this week.
2. Each shop row shows cash in the safe against its limit, bags waiting and the oldest, overdue tasks, missed handovers, till data freshness and variances over £10 in the last 7 days. Filter by shop type or to shops needing attention.
3. **Open day** on Heathrow shows its tasks, counts, bags in the safe and last close.
4. **Ask for a safe recount** with a note. Switch to King's Cross: it's on Cash > Today as a Support Centre request.
5. **Alerts** lists each one with the rule that raised it, including Islington's three short days in a row.

Decisions on the walk:

- Which of these does Pret look at daily, and which weekly?

Notes:

### Workflow 4.6: Audit agrees an action

As All sites, open **Support Centre → Cash audit** (`/support-centre/cash-audit`). Nobody emails Audit: anything the shops report lands here.

1. The list covers the last 7 days: tills and safe counts over £10 with the shop's comment and what they did, closes reported incomplete, bags that didn't match at dispatch, change that differed from the Loomis receipt, and patterns (Islington: short three days running, £21.70 in all, none over £10 on its own).
2. A shop with a run of shortages, or three or more items in a week, shows **Pattern**.
3. **Agree an action** suggests one from Audit's map: no pattern, coach the shop; a pattern, send an investigation pack to the area Ops Manager and GM; a bag or change problem, ask the shop to check the safe and till floats. Choosing that last one puts a recount on the shop's cash tasks.
4. **Show items with an action agreed** brings back the ones already done, with who agreed what and when.

Decisions on the walk:

- Is three items in a week the right line for a pattern?
- Who at Pret works this list, and should area Ops Managers see their own shops' items?

Notes:

### Workflow 4.7: Finance matches the bank

As All sites, open **Support Centre → Bank matching** (`/support-centre/cash-finance`). This is the OTC team's daily check.

1. Each row is one shop's bankings for one day: Edify's total against what reached the bank. Only days that need work show; **Show matched days** adds the rest, plus bags still with Loomis or in the safe.
2. King's Cross is £60 short, so **Contact the shop** walks Natalia's map one button at a time: contacted the shop, then either the till report matches (tell the OTC manager) or the shop counts its float, then found (bank it in the next banking) or not found (internal audit).
3. Victoria Hub is £20 short, under £50, so it goes to the OTC manager.
4. Islington's latest collection isn't in NetSuite: **Incident raised with the data team** covers every missing day at once.
5. **Loomis change debits this week** sets each shop's paybacks against Loomis's debit. Heathrow is £60 over: check for forged notes, or the shop banks the difference. Victoria is £15 over: post it as a missed banking in NetSuite.
6. **Banking Summary** and **Blackline import** download CSV files. Their columns are our guess until Finance sends samples.

Decisions on the walk:

- Is one row per shop per day the way OTC works, or one row per bag?
- Does Finance want the steps recorded in Edify, or only the result?

Notes:

### Workflow 4.8: Ruth reads the cash rules

As All sites, open **Rules** (`/support-centre/rules`) and the **Cash** tab.

1. Each rule reads as a sentence: the manager's PIN on every action, two managers at handover, £10 needing a comment and telling Ops and Audit, £50 at the bank for Finance, closing with a section incomplete reported to Audit, at least two spot checks a week, floats set per shop, and the 11:00 Loomis cut-off.
2. Set **Applies at** to Heathrow T5 to see only what applies there, or search for "safe". On the handover safe count, the line under the two managers names the rule and links to it.

This is a design mock-up: the Rules page doesn't drive the cash screens yet. The cash screens read the same values from their own settings.

Decisions on the walk:

- Is shop type (airport, station, high street) the right grouping for limits and collection days?

Notes:

### Open questions for segment 4

| Question | Who answers | By when |
| --- | --- | --- |
| Is charity recorded as £1, and how does Finance reconcile the real coin value? | Natalia, with Finance | Working group |
| Do Pret's tills record paid outs at all? The maps don't mention them | Natalia | Working group |
| Can the Tellermate send its count to Edify (file or connection), and which model do shops use? | Dave and Gio, with Pret IT | Before the build plan |
| Can Oracle send End of Shift (910) and End of Day (909) to Edify as they happen? | Michael, with Pret's Oracle team | Before the build plan |
| Should Edify place Loomis change orders, or does ordering stay in the portal? | Natalia | Working group |
| Samples of the NetSuite Banking Summary and the Blackline import | Natalia, with Finance | Before the build plan |
| Who is "Audit" in Edify: a team inbox or named people, and do area Ops Managers see their shops? | Natalia | Working group |
| Who collects on which days, and what's the most per outer bag? | Natalia | Working group |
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
3. A rule change shows under Starting today on the day it starts.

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

## Segment 6: Kitchen TV

**What Pret wants:** a 120-inch screen on the kitchen wall that the team can read from across the room without touching it. It shows four things: any on-demand production, sales against forecast today, duties (cleaning, equipment checks and quick counts) and kitchen pace. It follows the day's production runs.

The screen follows the design direction in `pret-kitchen-screen/DESIGN.md`. Most of the time it's in steady state: five tiles, each with its own colour, so the team finds sales or duties by colour alone. Two things take over the screen, one at a time:

- **On demand.** When a job lands, the On demand tile grows to fill two thirds of the screen: how many, what, which bench, needed by when, and why. It stays until the bench marks the batch made.
- **Bench clean.** Every 30 minutes everyone stops and cleans their bench. Duties takes the screen with a countdown and a chip for each bench.
- **Recall.** When the Support Centre sends a recall, Duties takes the screen in pale pink: stop selling the product, why, and the four steps. It outranks everything else, and holds until the manager confirms on the day plan that the stock is off the shelf. Then the recall check stays in Duties until the count is in.

What goes on the screen follows one test: does someone in the kitchen act on it in the next hour? A recall changes what everyone does now, so it takes over. A quick count from the Support Centre is one person's job with a due time, so it's a row in Duties. The order cut-off is the manager's job, but the team knows what's running low, so a chip by the clock says "Order closes at 14:00. Running low? Tell the manager" for the last hour, until the order is sent. Cash, approvals and anything about one person's performance never go on the screen: it's on a wall, sometimes in view of customers.

Everything else shrinks into a rail on the right and keeps its colour. The change animates over half a second, so the arrival of the big tile is the signal. The header shows the shop, the date, the clock and a timeline of the day's six phases (Morning run, Breakfast, Lunch build, Lunch peak, Afternoon, Close).

It's for Pret Victoria Hub, which is both a shop and the Hub kitchen for King's Cross. Nothing on the screen is smaller than 24px on the 1080px screen, and every status has a shape or icon and words as well as a colour.

### Workflow 6.1: Open the screen

1. Open **Production**, then **Productivity**, and press **Open kitchen TV**. It opens `/kitchen-tv` in a new tab. On the TV itself, open `/kitchen-tv` and press **Full screen**.
2. The screen fills the window at any size and keeps its 16:9 shape.
3. Press **D** to show the demo controls. They set the clock, jump to each part of the day and make things happen. They aren't part of the product, and they're hidden when you start.

### Workflow 6.2: Walk the day

Use the jump buttons in the demo controls. The phases come from Victoria Hub's schedule: the first production run at 05:30, the breakfast rush 07:30 to 09:30, the lunch rush 12:00 to 14:00, and close at 19:00.

1. **Morning run, 06:05.** Steady state. Production run shows the morning run, made of planned, when it will finish and each bench's progress. Sales shows £0 and today's forecast before the doors open at 06:30. Pace says it shows once five batches are done.
2. **Catering order, 09:52.** The catering order for 24 club sandwiches came in at 09:50, so On demand has taken the screen: 24, Bench 2, needed by 11:00, and the reason. Sales, Duties, Production run and Pace sit in the rail.
3. **Lunch peak, 12:14.** Steady state, as in the design. Duties shows four rows: due soon, later and the most recent done, with the next bench clean in its header. On demand says there's nothing to make and watches the hot shelf item that's running lowest.
4. **Bench clean, 12:31.** Duties takes the screen: "Stop. Clean your bench.", the countdown and one chip per bench, done or cleaning. Press **Real time** to watch it count down and hand the screen back at 12:33.
5. **Tuna sold out, 12:53.** Tuna & sweetcorn sold out at 12:52, so On demand takes the screen with 10 to make by 13:07. At 13:00 the bench clean takes over and the tuna waits in the rail, then comes back.
6. **Order cut-off, 13:37.** The chip by the clock says the order closes in 23 minutes and asks the team to tell the manager if anything's running low. The timeline keeps only the current phase name to make room.
7. **Afternoon, 15:10, and Close, 17:35.** Steady state. Sales shows the day so far by hour, and Duties counts down the closing jobs.

### Workflow 6.3: Make things happen

From lunch peak, press each trigger in turn. **Reset** puts the day back.

1. **King's Cross asks for more.** On demand takes the screen: 14 sandwiches for King's Cross, needed in 25 minutes. If the tuna is also live, the one needed first leads and the other shows under **Then**.
2. **Bench marks it made.** Ends the live job, as the bench tablet would. The screen goes back to steady, and On demand says what was made and when.
3. **Fridge temps missed.** Move the clock on 10 minutes. The fridge check turns overdue: a pink disc with a warning sign, a pink row and "N min over", at the top of Duties.
4. **Leah sends a recall.** The recall takes the screen: stop selling Egg & Cress, batch L2304 may contain mustard, and the four steps. A live on-demand job waits in the rail and shows under **Then**. Press **Manager confirms recall is off**, or wait 15 minutes, and the screen goes back to steady with **Recall check** in Duties.
5. **Manager sends the order.** Between 13:00 and 14:00, this takes the cut-off chip away.
6. **Sales 18% ahead.** From now on the shop sells 18% over forecast. Press **+10 min** a few times and watch the pill climb.
7. **Tuna sold out.** Press it at any time to move the sold-out earlier in the day.

**Real time** plays the clock at normal speed. **1 min a second** plays the day fast and shows each takeover arrive and leave.

Kitchen pace is team-level only. Who is slow on what stays on the manager's Productivity page.

Decisions on the walk:

- Sales now show in pounds, as the design does. Is the kitchen team the right audience for takings, or should it be items?
- Should a takeover last until the bench marks the job made? The catering order holds the screen for over an hour.
- Duties that aren't food safety still wait for the end of a rush, so at lunch peak three of them read "Due 14:00". Keep that, or show them at their real time?
- Should an overdue food safety duty take the screen, as a recall now does?
- The recall's pale pink sits close to the Pace tile's pink. Is that clear enough from across the kitchen?
- A bench clean that falls during a recall waits until the stock is off the shelf. Is that right?
- Display only, or should the team be able to tick a duty done on a touch screen?
- Do the six phases suit every shop, or do airports and stations need their own?

Notes:

### Open questions for segment 6

| Question | Who answers | By when |
| --- | --- | --- |
| Which kitchens get a screen first, and what hardware drives it (smart TV browser, stick or small PC)? | Natalia, with Pret IT | Before the build plan |
| Does Pret's kitchen rota exist anywhere Edify can read, or do cleaning duties all come from checklists? | Natalia | Working group |
| Is there wifi at the kitchen wall, and what should the screen show when it drops? | Pret IT, with Dave | Before the build plan |
| Who decides what goes on the screen in each part of the day: the Support Centre, or each shop? | Natalia, with Nina | After first feedback |
| On demand hero colour: it's navy, the same as Duties. Keep it or change it (one token, `heroOnDemand`)? | Nina | After first feedback |
| How does Pret define kitchen pace? The screen assumes items per labour hour against the four-week average | Natalia | Working group |
| How long is the bench clean? Only the 30-minute interval is confirmed; the screen assumes three minutes | Natalia | Working group |
| Does each bench confirm its clean on its tablet? If not, the screen shows the countdown only | Natalia, with Dave | Before the build plan |
| When a bench clean starts during a live on-demand job, which wins? Today the clean takes the screen and the job waits in the rail | Natalia, with Nina | After first feedback |
| Which tile is tall in the morning run, afternoon and close? Only lunch peak is designed, so every phase uses its layout | Nina | After first feedback |
| Does Pret's recall procedure say stop selling straight away, or wait for the manager? | Natalia | Working group |
| Who does a Support Centre quick count in a shop: the kitchen or front of house? Only kitchen counts belong on the screen | Natalia | Working group |
| Does the kitchen team feed into the order today, and what's the Hub's own cut-off? The screen uses the shops' 14:00 | Natalia | Working group |

## Segment 7: Staff room screen

**What Pret wants:** a screen in the staff area with how the shop is doing today, the rota and Pret's weekly news. People look at it on a break, standing still for a few minutes, so it holds more than the kitchen screen and uses smaller type. It answers what a team member asks on a break: when am I on, who's on with me, how are we doing, and what's new.

It's one static screen for Victoria Hub, with the kitchen screen's look and colours. Nothing rotates, so nobody waits for the page they wanted. Sales show as items and percent against forecast, never pounds.

### Workflow 7.1: Read the staff room screen

1. Open `/staff-tv`, or press **Staff room screen** in the kitchen screen's demo controls. Press **D** for the demo controls.
2. **Today's rota**, top left: everyone on today as a bar across the day, with a yellow block at their break and a line at now. Bars are navy while someone's on, light blue before they start and cream once they've finished. The header says how many are on now and who starts next.
3. **Tomorrow**, bottom left: tomorrow's rota as the same bars, on the same hours as today so they line up, with who's off. A full week grid was too small to read on a TV; the whole week belongs on the phone or the printed rota.
4. **Sales today**, top right: items sold against the forecast for this time of day, the day by hour, how the last full hour went and today's best seller. Before opening it shows today's forecast.
5. **Weekly Pret**, bottom right: this week's news from the Support Centre. The demo has a product launch, a thank-you from King's Cross and a reminder about Christmas availability.
6. Use the jump buttons (Opening, Breakfast, Lunch, Afternoon, Close) to watch the rota and sales move through the day.

Decisions on the walk:

- Items and percent, or should the team see pounds?
- Is today and tomorrow enough, or does the team need to see further ahead on the wall?
- Static, or should the news rotate through more items?

### Open questions for segment 7

| Question | Who answers | By when |
| --- | --- | --- |
| Where does Pret's rota live, and can Edify read it? | Natalia | Working group |
| What are Pret's break rules? The screen assumes 30 minutes for any shift over six hours, kept out of the rushes | Natalia | Working group |
| Who writes the weekly news, how does it reach shops today, and can Edify take it from there? | Natalia | Working group |
| Does Pret mind names and hours on a screen that can be photographed? | Natalia | Before first feedback |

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
- Production run and pace on the TV replay yesterday's batches on today's clock, so both runs finish by 11:18 and lunch peak shows the lunch run as finished.
- The kitchen rota on the TV (presses, probe and slicer, bins, quick count, door seals, hot shelf, floor) is demo data. Fridge, opening and closing checks come from the checklist schedules.
- TV sales run on the forecast's fixed demo date, like the day plan. Pounds come from the prototype's made-up menu prices.
- Bench clean confirmations are demo timings, and the three-minute length is a placeholder. On-demand jobs all go to Bench 2.
- On the TV, the manager's recall confirmation and the recall count are demo timings (15 and 26 minutes). The TV's recall doesn't reach the day plan's recall.
- The pace target is the four-week average, as a stand-in until Pret define pace.
- What you trigger on the TV stays on the TV. It doesn't reach the day plan, the hot line screen or the Hub's plan.
- The Watching line reads the hot shelf, replayed from an empty morning each time, so it won't match a hot line screen you've been playing with.
- The staff room rota is demo data. Tom, Grace and Femi keep their usual shifts today, so the day plan agrees; Ola, Maya, Luca, Hana and Kwame are made up for the screen. Breaks are worked out, not planned.
- Weekly Pret on the staff room screen is demo news. Its sales are the Hub's, so the best seller can be a bakery line.
