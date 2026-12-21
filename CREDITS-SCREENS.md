# Pret delivery credits: screens and flows

This is the build plan for delivery credits on the Pret branch (`prep/pret-scope`). It turns the 25 scenarios in Pret's credit document (Pret Delivery Credit Scenarios v0.2, Natalia Pestkowska with Khyati Parekh, 1 December 2026) into changes to the screens we already have, plus three new ones. The user flows behind it are on the FigJam board [Pret delivery credits: user flows](https://www.figma.com/board/ghIgYE4iIsSizMShUqJW3E). Scenario IDs (S01 to S25) and BFL codes (A to V) match that document.

The build runs in two phases:

- **Phase 1: the shop and the demo panel.** Screens 1 to 8. The demo panel plays BFL and stands in for the Support Centre where phase 1 needs it (seeding an ingredient recall or a 75B credit).
- **Phase 2: the Support Centre.** Screens 9 to 12. Leah gets her own view of every claim and can act on it.

## How the screens connect

```mermaid
flowchart LR
  receive["1 Receive at the door"] --> sheet["2 Claim sheet"]
  sheet --> receive
  receive --> confirm["3 Confirmation"]
  confirm --> delivery["4 Accepted delivery"]
  list["6 Accepted list"] --> delivery
  dayplan["7 Day plan cards"] --> drawer["5 Claim drawer"]
  delivery --> sheet
  delivery --> drawer
  recall["8 Recall check"] --> drawer
  demo["Demo panel: BFL responses"] -.-> drawer
  credits["9 Support Centre credits"] --> drawer
  drawer --> override["10 Override"]
  sendTask["11 Send a task: recall or 75B"] -.-> recall
  sendTask -.-> delivery
```

Every claim, wherever it starts, opens in the same claim drawer. The shop and the Support Centre see the same record with different actions.

## Join up the claims first

Today a BFL delivery accepted at the door (`app/receive/entry/page.tsx`) is saved to the generic goods-received list and its claims go straight into Credit notes. The Pret accepted list and delivery page (`components/Receiving/pret/bflDeliveries.ts`) are generated separately, with their own claim store. So Tom can raise a claim at the door and never see it on the delivery.

Phase 1 starts by making one BFL claim record that every screen reads: door claims, special credits, recall credits, the credits BFL raises itself, and anything changed by the Support Centre. How to store it is the engineers' call. The business need is that the record carries everything below and that a claim raised at the door shows on the accepted delivery.

## Rules every screen follows

### The two shop routes

- **Normal credit.** Raised at the door while accepting the delivery. It must be raised before 11:00 on the delivery day. BFL rejects anything later as Too Late.
- **Special credit.** Raised from an accepted delivery at any time. Only for:
  - quality issues, at any shop;
  - a damaged part case, at equity shops only;
  - recalls, and anything a 75B communication authorises.
  Short shelf life is never a special credit unless a live 75B allows it.

Once the delivery is accepted, every new claim is a special credit. Matching the invoice no longer closes a delivery for claims.

### What BFL already credits

These lines never need a claim. If a shop claims them anyway, BFL rejects the claim:

| Scenario | What the line shows | BFL's rejection if claimed |
| --- | --- | --- |
| S01 Not available | Not charged | Item Not Available |
| S02 Cancelled | Not charged | Item Cancelled |
| S03 Part supplied | Charged for what was supplied | Goods Missing, Stock Levels Correct |
| S04 Substituted | Original at zero, substitute charged | Substituted Item |
| S05 Driver noted missing, code A | Credited when the driver gets back to depot | Not stated in Pret's document |
| S06 Driver noted damaged, code L | Credited when the driver gets back to depot | Not stated in Pret's document |
| S07 Refused at the door, codes K, M, N, P, R | Credited when the driver gets back to depot | Not stated in Pret's document |

S08 invoice corrections (code F) and S24 investigation credits come from BFL with no action from the shop.

### Evidence by reason

Every claim is per product, and Edify fills in the product as it appears on the BFL invoice, the BFL invoice or order number, and the quantity. Each reason then needs:

| Reason | BFL code | The shop must add |
| --- | --- | --- |
| Missing (S09) | A, C, D or E, set by BFL's outcome | Nothing. The count is the evidence |
| Short (S10) | E | Nothing. The count is the evidence |
| Wrong product (S11) | C, D for fresh and chilled, K | What came instead, a photo of its label, and whether it was kept or sent back |
| Damaged (S12) | L, or U for fresh and chilled | Photo of the damage, photo of the label, use-by, batch code and a specific comment |
| Too warm (S13) | O | Photo of where the box was found, photo of the probe in the product, the reading. Frozen also needs a photo of the product |
| Short shelf life (S14) | G | Use-by date and a photo of the label |
| Poor quality (S15, S19) | H | Photos, use-by, batch code and a label photo. Underweight also needs a photo on the scales |
| Damaged part case (S20, equity only) | L or H | As Damaged |
| Price query (S16) | None agreed yet | The price on the invoice and the price expected. No photo |

Two rules need checks, not just fields:

- **Specific comment.** "Damaged", a single word or an INC number on its own is refused: "Say what's wrong, like 'tub cracked' or 'bag split'. BFL rejects 'damaged' on its own."
- **Short shelf life eligibility.** Standard lines qualify when the use-by is the day after delivery or earlier, and are credited at 100%. Ultra-fresh lines (a product flag) qualify only when dated the day of delivery. Sunday herbs, carrot juice and delisted goods never qualify. When a line doesn't qualify, the sheet says why and offers no claim.

Pret's codes have no "Something else". BFL would reject it as Insufficient Information, so it's hidden for BFL deliveries. Other suppliers keep it.

### Equity and franchise

Each shop is equity or franchise. For the demo, Pret Heathrow T5 (Marta Silva) is the franchise shop and the rest are equity. This is an assumption to confirm. The differences that touch credits:

- Special credit for a damaged part case: equity only.
- CCTV for an investigation: for equity shops, Pret Logistics gets it within 7 days. A franchise shop uploads its own, or the claim is rejected.
- Frozen stock sent back for lack of freezer space: franchise shops pay £50. This is a charge, not a credit, so it's shown as a note on the line, not a claim.

### Claim statuses

Shops and the Support Centre see the same statuses:

| Status | Means | Who moves it on |
| --- | --- | --- |
| Waiting for the manager | A team member raised a special credit after acceptance. Door claims skip this and go straight to BFL | The shop manager approves or declines |
| Sent to BFL | Sent as soon as it's submitted. The 10 working day target starts | BFL |
| BFL checking evidence | Under review, within 3 working days | BFL |
| More evidence needed | BFL republished it, with a due date 3 working days away | The shop resubmits, or it's rejected with no appeal |
| Investigating | Over 10 items, over £150, a whole commodity, or a unit fault | BFL, with CCTV if needed |
| Accepted | Credit note raised | Done, unless the Support Centre changes it |
| Rejected | One of the StarKIS reasons, shown with its meaning | Done, unless the Support Centre changes it |
| Escalated | BFL couldn't reach an outcome | The Support Centre (phase 2) |
| Changed by the Support Centre | Overridden. BFL's original response stays visible | Done |

Claims under £8 go straight to Accepted. That's also an assumption: Pret's document says claims under £8 are accepted, but not at which step.

The 10-item limit counts what's inside the case, not cases. Nina confirmed this on 10 December. Two crates of milk short is 12 bottles, so BFL investigates. The shop sees the conversion in the reason: "2 crates is 12 bottles, over the 10-item limit".

## Phase 1: the shop and the demo panel

### 1. Receive at the door

`/receive/entry?pos=`, `components/Receiving/ReceivingScreen.tsx`. The BFL order comes from `components/Receiving/pret/pretPos.ts`.

**Today:** lines start from the advance shipping notice (ASN). Short lines start as Accept short. Any line can be claimed through the claim sheet. Temperature checks run per group (chilled and frozen, from the catalogue's storage area) and sit at the top of the screen, because at Pret the shop checks the total against the delivery note, probes, then submits (Nina's shop visit, 15 December). Pret's own limit is stricter than what's safe to accept: a reading between the two is kept with a reason and raises no credit; only a reading over the safe limit sends the group back and claims it. The numbers are chilled 5°C and 8°C, frozen −18°C and −15°C, until Pret confirms them. A substitute is added by hand from the Add menu, and the accept button reads "Accept and claim £x".

**Changes:**

1. **Lines BFL has already settled (S01 to S06).** A BFL line can carry an exception from the ASN or invoice: Not available, Cancelled, Part supplied, Substituted, Driver noted missing or Driver noted damaged. These lines arrive resolved, with a chip naming the exception, and need nothing from the shop. In place of the credit action, one line explains it, for example: "BFL won't charge for this. A claim would be rejected as Item Not Available." A substitute arrives already linked to the line it replaced ("Sent instead of Free-range eggs"). If the count differs from what BFL says, the normal short or missing handling applies.
2. **Refuse at the door (S07, and S04 when the substitute isn't wanted).** A new line action, with BFL's reasons: Not needed (P), Not ordered (R), Unwanted substitute (M), Unwanted allocation (N), Another shop's order (K). The shop picks a quantity, with no photo. The line then reads "Refused, the driver took it back. BFL credits it."
3. **11:00 cut-off.** The header shows "Claims close at 11:00 · 2h 14m left", which turns amber at 10:30. After 11:00:
   - the claim sheet's reasons are switched off;
   - short and missing lines can only be Accept short or Coming in another delivery;
   - one line explains why: "Too late for a door claim. BFL rejects claims raised after 11:00. For quality or damage found in a case, raise a special credit from the accepted delivery."
4. **Whole commodity missing (S17).** The shop tells us by counting: when every line in a commodity group is counted at nought (all bread, all frozen), a banner leads the screen: "All bread is missing. Call BFL Customer Services before you accept." It shows the number and **Record what BFL said**, with three outcomes:
   - Recovering today: the lines stay open on the order.
   - Adding to tomorrow: the lines move onto tomorrow's delivery.
   - Can't recover: a claim is raised and marked "BFL will investigate".
   How products group into commodities is the engineers' call.
5. **Delivered while closed (S18).** Only in the walk with Edify, not on the classic Receive screen (Nina, 15 December). "Delivered while we were closed" is an option at the start of the walk. It asks what went wrong: left in the wrong place, fridge or freezer door open, or unit switched off. Each answer needs a photo, and a probe reading where it's chilled or frozen. The shop is then prompted to call BFL Customer Services. The affected lines are claimed and marked "BFL will investigate".
6. **Wrong product, kept or sent back (S11).** Choosing Wrong product asks "Did you keep it?" If kept, the product that came is added as a line at BFL's price (the recharge), and the claim is for the product that didn't come. If sent back, the line becomes a door refusal with code K.
7. **Which BFL deliveries show.** Every BFL delivery that has arrived and hasn't been received stays on Deliveries until someone receives it, however late in the day. The prototype gets this wrong: it shows only the shop's most recent order. At the 15:00 cut-off today's order becomes the most recent, so this morning's delivery disappears if nobody has checked it in. After 16:00 tomorrow's order takes its place. Don't copy that rule. A delivery received after 11:00 is still received; only claiming switches off.

**Done when:** Tom can receive today's BFL delivery with every exception type showing, refuse a substitute, record a missing bread delivery, and see claiming switch off at 11:01.

### 1b. The delivery walk: how shops receive BFL

`/receive/walk?pos=`, `components/Receiving/walk/DeliveryWalk.tsx`, saved by `walk/saveWalk.ts`, finished on `/receive/walk/done`.

The walk is the one way a shop receives a BFL delivery. The line-by-line screen above stays for other suppliers. Tom goes through the delivery a group at a time (chilled first, then fruit and veg, bread, drinks, dry, packaging) and tells Edify only what's wrong, by voice or by tapping a tile. Everything he doesn't flag goes into stock as it arrived.

Everything in screen 1 happens inside the walk:

- **Before you unpack:** probe readings, keep or send back a substitute, the whole commodity missing card (S17) and "It came while we were closed" (S18). The demo's closed switch turns S18 on at the start.
- **On a tile:** All here, the six claim reasons, **The price is wrong** (a price query, no photo, BFL corrects the invoice) and **Send it back with the driver** (refusal codes P, R, N and K, plus M for a substitute). Send it back still works after 11:00, because a refusal isn't a claim.
- **Wrong product:** Edify asks what came, then "Did you keep it?" Kept adds the recharge line. Sent back turns the claim into a door refusal with code K, and the tile reads "oat milk came instead".
- **Poor quality:** Edify asks "Is it underweight?" and adds the scales photo if so. It skips the question when Tom has already said it's light.
- **Review** splits claims into **Goes straight to BFL** and **BFL checks these first**, with the reason on each checked claim: over 10 items, over £150, a whole commodity BFL couldn't recover, or delivered while closed. Price queries are never checked because the shop was closed, since a price has nothing to do with how the delivery was left.
- Accept stays blocked until the commodity call is recorded, each closed problem has its photo and reading, and every claim has its evidence.

**Decision, 13 December: door claims from a team member go straight to BFL.** The 11:00 cut-off means a door claim can't wait for a manager who may not be in. Manager approval applies only to special credits raised after acceptance (screen 4).

### 2. Claim sheet

`components/Receiving/ClaimSheet.tsx`, reasons in `components/Receiving/claims.ts`.

**Today:** pick a reason, say how many, add one photo and one extra fact. Every reason except Something else needs a photo.

**Changes:**

- Each reason carries its BFL code and the evidence from the table above. The sheet shows a photo slot for each picture it needs, each with its own label ("The damage", "The label"). Today it takes one photo.
- Use-by and batch code are added where the table asks for them.
- The specific comment check and the short shelf life check, as set out above.
- Poor quality asks "Is it underweight?" and adds the scales photo if so. On sending, a copy goes to the Pret Quality Team, shown as a line on the claim.
- New reason: Query a price.
- Hide Something else for BFL.
- After acceptance, the sheet opens as **Special credit**. It offers Poor quality and, for equity shops, Damaged part case. Short shelf life appears only while a 75B allows it for that product. Franchise shops see Damaged part case greyed out, with the reason: "Franchise shops can claim special credits for recalls and quality only."
- "Fewer in the case" becomes an example under Poor quality ("fewer or lighter than the label"), since under pack weight is a quality claim (code H).
- Recall stays out of the door picker. Recall credits come from the recall check (screen 8).

**Done when:** each reason refuses to send until its evidence is complete, the message says exactly what's missing, and the claim records its BFL code.

### 3. Confirmation

`components/Receiving/ConfirmationScreen.tsx`, confirm logic in `app/receive/entry/page.tsx`.

**Today:** "Edify sent N claims, one per reason", with a link to Credit notes.

**Changes:**

- For BFL, the screen shows three groups: **Sent to BFL** (with values), **BFL credits these itself** (settled and refused lines, no action) and **BFL will investigate** (big shortages and failed units).
- The link goes to the accepted delivery (screen 4), not Credit notes.
- The delivery and its claims save to the Pret claim record (see "Join up the claims first"), so they show on the accepted list straight away.
- The person comes from the persona, not the hard-coded "Ed Barry".

### 4. Accepted delivery

`/receive/delivery/[id]`, `components/Receiving/pret/PretDeliveryPage.tsx` and `AcceptedLines.tsx`.

**Today:** a manager's claim goes straight to BFL, and a team member's claim waits for the manager. Claims close once the invoice is matched.

**Changes:**

- **Lines.** The claim column shows each line's status chip, and pressing it opens the claim drawer. Settled and refused lines show their chip with no action.
- **Claiming after acceptance.** The per-line action becomes **Raise special credit**, available at any time, with the reasons from screen 2. The invoice-matched rule goes. Manager approval stays as it is.
- **Facts at the top.** Add Waiting on BFL £x, Accepted £x and Rejected £x next to the facts already shown.
- **From BFL.** A strip lists what BFL raised itself:
  - invoice corrections (S08, code F): "BFL corrected the invoice: amending error, £12.40 credited";
  - investigation outcomes (S24): "BFL found a picking error: £18.00 credited";
  - recharges: "BFL recharged 2 cases meant for Pret King's Cross."
- **75B banner.** When a live 75B covers a product on this delivery: "The Support Centre allows short life credits for Rocket 500g until Fri 11 Dec (75B-0412)."

### 5. Claim drawer (new)

This is a side drawer, not a page. It opens from the delivery page, the accepted list, day plan cards and Credit notes. Its contents:

- Product, reason and BFL code, quantity and value.
- Evidence thumbnails, who raised the claim and who approved it.
- A timeline of every status, with dates.

What the shop can do depends on the status:

- **More evidence needed:** BFL's request, a countdown to the due date, room for photos and a comment, and **Resubmit**. Past the due date the claim reads "Rejected, the evidence wasn't resubmitted in time. No appeal."
- **Investigating:** what BFL checks. For franchise shops: "BFL needs your CCTV for 06:30 to 07:15 on Tue 8 Dec. Upload it by Tue 15 Dec or the claim is rejected." For equity shops: "Pret Logistics is getting the CCTV for BFL."
- **Rejected:** the StarKIS reason and what it means (see the rejection table), plus **Ask the Support Centre to look again**. In phase 1 this only records the request. In phase 2 it lands in Leah's escalations.
- **Changed by the Support Centre** (phase 2): both decisions, for example "BFL: rejected, Too Late. Leah Morgan: accepted, the delivery arrived after 10:30."

### 6. Accepted list

`/receive/accepted`, `components/Receiving/pret/PretAcceptedList.tsx`.

**Changes:**

- Each delivery shows what needs the shop, for example "1 needs evidence by Thu", "1 investigating", "£14.20 rejected".
- Deliveries that need action sort first.
- Today the list shows three days. BFL has 10 working days to resolve a claim, so older deliveries with open claims stay on the list until every claim is closed.

### 7. Day plan cards

`components/Pret/dayplan/DayPlan.tsx`, `components/Pret/dayplan/planner.ts`.

New cards, each opening the claim drawer or the delivery:

- "BFL wants more evidence for the Rocket 500g claim. Due Thu 10 Dec."
- At 10:30, if today's BFL delivery isn't accepted: "Claims close at 11:00. 3 lines still need checking."
- Franchise only: "Upload CCTV for BFL by Tue 15 Dec."
- For information: "BFL rejected 1 claim: Too Late."
- When a 75B arrives: "Short life credits allowed for Rocket 500g until Fri."

### 8. Recall check

`/stock/recall/[id]`, `components/Pret/recall/RecallCheck.tsx`, store in `recallStore.ts`.

**Today:** the product recall (S21) is built end to end. The recall credit goes to BFL with no approval step.

**Changes:**

- **A recall is against the item, not a delivery.** Pret said so at the 2 December workshop: the Support Centre doesn't know which delivery brought it in. The notice names a batch code or a use-by date, and carries a recall reference. Every shop on the recall can claim, with or without a recent delivery. The credit carries the reference, which is what makes it pre-approved at BFL.
- **Product recall.** Label the credit with code V, marked "to confirm".
- **Ingredient recall (S22), new.**
  - The check lists the recalled ingredient on hand, plus every finished product on the shelf made with it (from recipes), each with a count.
  - If the shop can't tell which batch or use-by date went into a product, it counts it anyway. BFL still credits it.
  - BFL credits the finished products too, at their full recipe cost. Each line is its own recall credit: the ingredient on hand at the shop's price, then each finished product.
  - Units taken off the shelf are logged as recall, never as waste, so the two stay apart.
- **The shop throws recalled stock away** once it has sent the count. Natalia's example was "remove and destroy".
- In phase 1 the demo panel starts the ingredient recall. In phase 2 Leah raises it (screen 11).

### Demo panel

`components/Receiving/pret/DeliveryDemoPanel.tsx`. It's not part of the product.

- **Today's delivery.** Toggles for which exceptions the ASN carries (Not available, Cancelled, Part supplied, Substituted, Driver noted missing, Driver noted damaged), plus Delivered while closed. There is no switch for a whole commodity missing: the shop counts the bread lines at nought, as it would at the door. Sensible ones are on by default.
- **Clock.** Jump to 10:35 (inside the 10:30 warning), Jump to 11:01, or Real time.
- **BFL responds** to the claim open in the drawer, or to the newest claim:
  - Accept.
  - Reject, picking any StarKIS reason.
  - Ask for more evidence.
  - Investigate, with or without CCTV.
  - Escalate.
  - Run 3 working days on, to show a deadline passing.
- **BFL sends.** An invoice correction, a picking error credit, and a recharge for another shop's stock.
- **Support Centre stand-ins (phase 1 only).** Start an ingredient recall, and send a 75B credit.
- **Keep** Claim as manager or team member, and Clear claims. Keep Match today's invoice, but it no longer closes claims.

## Phase 2: the Support Centre

### 9. Credits tab (new)

`/support-centre/credits`. Add it to `components/Pret/supportCentreTabs.ts` after Orders.

**The list.** One row per claim across every shop: shop, delivery date, product, reason and code, value, status, and age in working days. Age turns amber at 7 working days and red past 10. Filters cover status, shop, reason and age.

**Saved views:**

- **Needs Pret:** BFL escalations and shops' "look again" requests.
- **5+ items:** BFL's report of claims over five items.
- **Investigating.**
- **Over 10 working days.**

Pressing a row opens the claim drawer with the Support Centre's actions.

RULES-CATALOGUE.md has claims notifying the supply chain team at 7 days and the manager at 14 (CRD-012, CRD-009). Pret's document sets BFL a 10 working day target. This plan uses the 10 working days, so the catalogue rule needs updating to match.

### 10. Override and Support Centre actions (new)

These are Leah's actions in the claim drawer:

- **Change the outcome.** She picks accepted or rejected and must give a reason. BFL's original response stays visible beside Pret's decision.
- **Arrange CCTV** (equity shops). Logged with a 7 day due date.
- **Flag exceptional circumstances.** The note goes on the claim, the way Pret Logistics flags it on BFL's daily credit file.
- **Chase BFL.**

**Bulk change after a warehouse recount (S24).** Leah selects several rows, or uses **Warehouse recount** to pick a product, dates and shops. She then sets them all to accepted with the note "Warehouse recount found surplus". Each claim keeps BFL's original response.

### 11. Send a task: recalls and 75B credits

`components/Pret/tasks/SendChecklistDialog.tsx` and `components/Pret/recall/RecallDesk.tsx`.

- **Recall** asks "What's recalled?", a product or an ingredient. For an ingredient, Edify lists the finished products that use it and the shops that have it. The recall desk tracks both kinds the same way.
- **75B credit (S23), new task type.** The fields are:
  - products;
  - reason: short life special credit, delisted goods, or ingredients wasted when a product wasn't delivered;
  - from and to dates;
  - shops;
  - the 75B reference.
  Shops get the day plan card, and the matching credit option unlocks for that window only.

### 12. Credit notes

`app/credit-notes/page.tsx`.

- **All sites** sees every shop's BFL credits, with a shop column. Today the page is filtered to the active persona, so Leah sees none.
- **Credit notes sits under Deliveries**, as a tab between Receive and Accepted, as in edify main. Its route stays `/credit-notes`.
- **Spoke shops (King's Cross)** have Invoices hidden but see Credit notes under Deliveries, as in edify main. They can also follow their claims from the delivery page.

## Walkthroughs to test

Reset the walkthrough before each one. These are the checks for "done".

1. **Tom receives a messy delivery.** As Pret Victoria Hub, receive today's BFL delivery. Check that each exception line is settled with its explanation, then:
   - refuse the substitute as Unwanted substitute;
   - claim a cracked tub with two photos and the comment "tub cracked";
   - accept.
   The confirmation shows the three groups, and the delivery page shows the claim as Sent to BFL.
2. **Too late.** Jump to 11:01 and open the next delivery. The claim reasons are off with the Too Late explanation. Accept, then raise a special credit for poor quality from the delivery page.
3. **BFL asks for more.** From the demo panel, ask for more evidence on Tom's claim. The day plan card appears. Resubmit from the drawer. Then run 3 working days on another republished claim and see it rejected, no appeal.
4. **Franchise rules.** As Pret Heathrow T5, try a damaged part case special credit and see it blocked. Have BFL investigate a claim with CCTV and see the upload request and its deadline.
5. **Bread is missing.** Count every bread line at nought (or say "no bread" in the walk). The banner appears once the last one is at nought. Record "Can't recover" and see the claim marked BFL will investigate.
6. **Ingredient recall.** From the demo panel, start an ingredient recall. The check lists the finished products that use it and claims the ingredient total as a recall credit, kept apart from waste.
7. **Leah takes over (phase 2).** As All sites, open Credits, then Needs Pret. Change an escalated claim to accepted with a reason. Tom's drawer shows both decisions.

## Open questions

These are new from this plan:

- **Normal credits after acceptance.** After the shop accepts but before 11:00, can it still raise a normal credit, or is everything after acceptance a special credit? This plan treats it as special, because Pret's document says special credits are raised "outside the acceptance step". Pret to confirm.
- **When claims reach BFL.** StarKIS sends claims to BFL at 11:00. RULES-CATALOGUE.md (CRD-006) says Edify sends them as soon as they're submitted. This plan sends on submit and keeps 11:00 as the deadline. Pret and BFL to confirm that BFL accepts claims through the morning.
- **Something else.** Is hiding it for BFL right, or does Pret want a free-text route that goes to the Support Centre instead?
- **Where the temperatures come from.** At Nina's shop visit (15 December), the team didn't probe anything themselves; they copied the temperatures from BFL's delivery note. The screen still says "Probe one item from each group", and a rejection asks for photos of where the box was found and the probe in the product (plus the product, for frozen). Nina to check with Natalia whether shops should probe, or record the delivery note readings, and what evidence a warm reading then needs.
- **Is the driver there while the shop checks?** If BFL has usually left before anyone checks the delivery, refusing at the door rarely happens and most refusals become claims. This decides whether the Receive screen's "Request credit" and "Refuse" merge into one "Raise credit" action (refusal reasons first, quantity only; claim reasons ask for evidence). Nina to ask Natalia, then decide.
- **The item limit for weighed products.** The 10-item limit counts units inside the case. For products counted by weight or volume, such as a case of cheese in kilos, there's no obvious "item". The prototype compares the kilos with 10. Pret and BFL to confirm what counts.

Still open from Pret's document, and on the FigJam board as yellow stickies:

- Code V for recalls, and which code covers price variances. Khyati to confirm with Matt at BFL.
- Equity shops and missing items the driver didn't note.
- Finished products in an ingredient recall. The 2 December recording says BFL credits "everything that was used to make" them, at the cost of the whole product, and that today the Support Centre claims them for the shops in one spreadsheet. Pret to confirm: per shop or one claim for the estate, and whether the recipe cost is the right value.
- The CCTV window for franchise shops: 7 days or 10 working days.
- Whether Yoobic evidence capture moves into Edify. This plan assumes it does.

## Out of scope

- Real connections to BFL, StarKIS or Yoobic.
- Storing CCTV footage. The prototype records that it was asked for and uploaded.
- The delivery check itself: names and signatures, the second person, and use-by dates recorded on the invoice.
- BFL's weekly summary email.
- Blocking orders of a recalled item, which is already built.
