# Pret delivery credits: what Edify builds

Every credit a Pret shop claims from BFL moves into Edify: raised on the delivery, evidenced on the line, sent to BFL by Edify and tracked to an outcome that the shop and the Support Centre both see. This document sets out what Edify will build to make that work, scenario by scenario and screen by screen. Pret signs it off; Edify's engineers build from it.

**Sources.** Pret Delivery Credit Scenarios v0.2 (Natalia Pestkowska with Khyati Parekh, 1 December 2026), Pret Edify Requirements 1.1, the joint workshop on 2 December, Nina's shop visit on 15 December, and the decisions logged in Appendix D. Scenario IDs (S01 to S25), BFL codes (A to V) and requirement IDs (REC, CRD, INV) match Pret's documents. The user flows are on the FigJam board [Pret delivery credits: user flows](https://www.figma.com/board/ghIgYE4iIsSizMShUqJW3E).

**Sign-off.** If Pret signs section 10, Edify builds sections 3 to 6. Anything outside them is a change request that we scope together. The open questions in section 9 shape the build but don't block sign-off.

---

## Words used in this document

| Term | Meaning |
| --- | --- |
| BFL | Best Food Logistics, Pret's main distributor |
| Delivery notice | BFL's advance shipping notice (ASN): what BFL says it sent, line by line. Edify fills the receiving screen from it |
| Normal credit | A claim the shop raises while accepting the delivery, before 11:00 on the delivery day |
| Special credit | A claim raised after acceptance. Only for quality, a damaged part case at equity shops, recalls, and anything a 75B allows |
| Pre-approved | A line BFL has already settled: not charged, or credited when the driver gets back to depot. No claim needed |
| 75B | A Support Centre communication that authorises a credit BFL would normally refuse, for named products, shops and dates |
| Equity and franchise | Pret-owned shops and franchised shops. Some credit rules differ (section 3.7) |
| Support Centre | Pret's central team: Supply Chain, Pret Logistics and the Pret Quality Team |
| StarKIS and Yoobic | The systems shops use today: StarKIS for orders, invoices and credits, Yoobic for evidence |

The people in the examples are the prototype's: Tom Bailey runs the floor at Pret Victoria Hub, Marta Silva manages Pret Heathrow T5 (the demo's franchise shop), and Leah Morgan works credits at the Support Centre.

---

## 1. What changes

**Today** a shop checks the delivery against the BFL invoice, writes temperatures and use-by dates on it, then accepts the invoice in StarKIS. Normal credits go into StarKIS before 11:00. Evidence goes into Yoobic as a separate task for every product. Missing items mean a call to the helpdesk and BFL Customer Services. Outcomes appear days later in the StarKIS credits and rejections report, and the Support Centre works escalations and recounts from BFL's daily credit file.

**With Edify** the shop does all of it on the delivery:

1. **Receive and claim in one place.** The delivery arrives already filled from BFL's delivery notice. Lines BFL has settled say so and ask for nothing. The shop counts, probes and flags problems; each claim asks for exactly the evidence BFL needs for that reason, and won't send without it.
2. **Edify sends and tracks.** Claims go to BFL as they're raised. BFL's status comes back to the line: checking evidence, more evidence needed, investigating, accepted in full or in part, rejected with a reason the shop can understand.
3. **The Support Centre sees the estate.** Leah works from one queue of every claim, sees what's waiting on BFL and what's waiting on Pret, and can change an outcome while keeping BFL's original response.

**What we don't know yet:** how many claims Pret raises a week, how many BFL rejects and why, and what late or badly evidenced claims cost. Natalia to share a typical month of the StarKIS credits and rejections report before sign-off, so we can set targets.

---

## 2. Who's involved

| Who | What they do in credits |
| --- | --- |
| The shop team member at the door (Tom) | Receives the delivery, raises normal credits, refuses goods at the door, adds evidence |
| The shop manager | Approves special credits a team member raises after acceptance. Answers BFL's requests for more evidence |
| Supply Chain at the Support Centre (Leah) | Sends recalls and 75B credits, works escalations, changes outcomes, bulk-accepts after a warehouse recount |
| Pret Logistics | Gets CCTV for equity shops within 7 days, flags exceptional circumstances, receives BFL's escalations |
| Pret Quality Team | Receives a copy of every quality claim |
| BFL Credit Team and Customer Services | Reviews evidence, investigates, accepts or rejects, raises its own corrections, recovers missing commodities |

---

## 3. Rules every screen follows

### 3.1 Four routes to a credit

| Route | Who starts it | When | Scenarios |
| --- | --- | --- | --- |
| Pre-approved | BFL | At delivery. The shop only records what arrived | S01 to S07 |
| Normal credit | The shop | While accepting, before 11:00 on the delivery day | S09 to S18 |
| Special credit | The shop | Any time after acceptance | S19, S20, and S14 under a 75B |
| Central | The Support Centre or BFL | As the event requires | S08, S21 to S25 |

Once a delivery is accepted, every new claim is a special credit. Matching the invoice doesn't close a delivery for claims.

### 3.2 The 11:00 cut-off

Normal credits must reach BFL before 11:00 on the delivery day; BFL rejects later ones as Too Late. The receiving screen counts down ("Claims close at 11:00 · 2h 14m left") and turns amber at 10:30. After 11:00 the claim reasons switch off, short and missing lines can only be accepted short or left for another delivery, and the screen says why. Refusing goods at the door still works after 11:00, because a refusal isn't a claim. A delivery received after 11:00 is still received.

Door claims from any team member go straight to BFL. The cut-off can't wait for a manager who may not be in (decision, 13 December).

### 3.3 What BFL already credits

These lines need no claim. The shop sees why, and Edify doesn't offer a claim, because BFL would reject it.

| Scenario | The line shows | BFL's rejection if claimed |
| --- | --- | --- |
| S01 Not available | "BFL won't charge for it" | Item Not Available |
| S02 Cancelled | "BFL won't charge for it" | Item Cancelled |
| S03 Part supplied | "BFL charges for N" | Goods Missing, Stock Levels Correct |
| S04 Substituted | "X sent instead", with the substitute linked to it | Substituted Item |
| S05 Driver noted missing | "BFL credits it, code A" | Not stated by Pret |
| S06 Driver noted damaged | "BFL credits it, code L" | Not stated by Pret |
| S07 Refused at the door | "Refused, the driver took it back. BFL credits it" | Not stated by Pret |

S08 invoice corrections (code F) and S24 investigation outcomes arrive from BFL with nothing for the shop to do.

### 3.4 Evidence by reason

Edify fills in the product as it appears on the BFL invoice, the invoice or order number, and the quantity. Each reason then asks for:

| Reason | BFL code | The shop adds |
| --- | --- | --- |
| Missing (S09) | A, C, D or E, set by BFL's outcome | Nothing. The count is the evidence |
| Short (S10) | E | Nothing. The count is the evidence |
| Wrong product (S11) | C, or D for fresh and chilled; K if sent back | What came instead, a photo of its label, and whether it was kept or sent back |
| Damaged (S12) | L, or U for fresh and chilled | Photos of the damage and the label, use-by, batch code, and a specific comment |
| Too warm (S13) | O | Photos of where the box was found and the probe in the product, and the reading. Frozen also needs a photo of the product |
| Short shelf life (S14) | G | Use-by date and a photo of the label |
| Poor quality (S15, S19) | H | Photos, use-by, batch code and a label photo. Underweight also needs a photo on the scales |
| Damaged part case (S20, equity only) | L or H | As Damaged |
| Query a price (S16) | To confirm | The invoice price and the price expected. No photo |

Two rules are checks, not just fields:

- **Specific comment.** "Damaged", a single word or an INC number on its own is refused: "Say what's wrong, like 'tub cracked' or 'bag split'. BFL rejects 'damaged' on its own."
- **Short shelf life.** Standard lines qualify when the use-by is the day after delivery or earlier, credited at 100%. Ultra-fresh lines qualify only when dated the day of delivery. Sunday herbs, carrot juice and delisted goods never qualify. When a line doesn't qualify, the sheet says why and offers no claim.

There is no "Something else" reason for BFL, because BFL rejects it as Insufficient Information. Other suppliers keep it.

Missing and short items are recorded on the delivery by counting, and Edify logs them to the helpdesk. The shop doesn't call (decision, 22 December). A whole commodity missing (S17) is different: the shop still calls BFL Customer Services, because only a call gets a same-day recovery.

These are Pret's rules today. Section 5.13 lets the Support Centre change them without a release (CRD-002, CRD-017).

### 3.5 Temperatures

At delivery the shop checks the total against BFL's delivery note, records temperatures, and accepts (shop visit, 15 December). Edify asks for one reading per group, chilled and frozen, taken from each product's storage area.

Pret's own limit is stricter than what's safe to accept, so there are two numbers per group:

| Reading | What happens |
| --- | --- |
| At or under Pret's limit | OK |
| Over Pret's limit, at or under the safe limit | Kept. The shop says why it read high. No credit |
| Over the safe limit | The group is rejected and claimed (code O), with the photos in 3.4 |

The numbers are placeholders until Pret confirms them: chilled 5°C and 8°C, frozen −18°C and −15°C.

### 3.6 When BFL investigates

- Claims of more than 10 items, over £150, or for a whole commodity.
- A fridge or freezer door left open, or goods left in a switched-off unit.
- The 10-item limit counts what's inside the case, not cases: two crates of milk short is 12 bottles (decision, 10 December). The shop sees the conversion: "2 crates is 12 bottles, over the 10-item limit".
- Claims under £8 are accepted straight away.

### 3.7 Equity and franchise

| Topic | Equity | Franchise |
| --- | --- | --- |
| Special credits | Recalls, quality and damaged part cases | Recalls and quality only. Damaged part case shows greyed out with the reason |
| CCTV for an investigation | Pret Logistics gets it within 7 days. The shop does nothing | The shop uploads it by the due date, or the claim is rejected |
| Frozen stock sent back for lack of freezer space | Not stated | £50 charge, shown as a note on the line. It's a charge, not a claim |

### 3.8 Claim statuses

The shop and the Support Centre see the same statuses. Four are new in this document (marked ★) and not yet in the prototype.

| Status | Means | Who moves it on |
| --- | --- | --- |
| Draft ★ | Saved but not sent (section 5.2) | The person who started it |
| Waiting for the manager | A team member's special credit. Door claims skip this | The shop manager approves or declines |
| Not through yet ★ | Edify couldn't send it. Edify retries automatically | Edify, then the Support Centre if it keeps failing |
| Sent to BFL | BFL acknowledged it. BFL's 10 working day target starts | BFL |
| Waiting for BFL to acknowledge ★ | Sent, but BFL hasn't confirmed it within the agreed time | Edify chases, then the Support Centre |
| BFL checking evidence | Under review, within 3 working days | BFL |
| More evidence needed | BFL wants more, due within 3 working days | The shop resubmits, or it's rejected with no appeal |
| Investigating | One of the triggers in 3.6 | BFL, with CCTV if needed |
| Accepted | Credited in full | Done, unless the Support Centre changes it |
| Partly accepted ★ | Credited for some of the quantity. The rest is rejected with a reason | Done, unless the Support Centre changes it |
| Rejected | One of BFL's reasons in 3.9 | Done, unless the Support Centre changes it |
| Escalated to the Support Centre | BFL couldn't reach an outcome | The Support Centre |
| Changed by the Support Centre | Overridden. BFL's response stays visible | Done |
| BFL credits it | Pre-approved or refused at the door | Done |

### 3.9 Why BFL rejects a claim

The shop sees the reason and what it means, in Pret's words:

| BFL's reason | What it means |
| --- | --- |
| Too Late | Credit raised after 11:00 on the day of delivery |
| Goods Missing, Stock Levels Correct | No surplus in the BFL warehouse and no other shop reported extra stock |
| Not Invoiced | The product wasn't on that day's BFL invoice, so there was no charge to credit |
| Shelf Life Correct | Shelf life was within the tolerance agreed with Pret |
| No Invoice Raised | No invoice to credit against, or the addition was placed after the 08:00 cut-off |
| Substituted Item | BFL amended the invoice to show an alternative product was sent |
| Item Not Available | Invoiced as Not Available, so not charged |
| Item Cancelled | Cancelled by the shop, so not charged |
| Insufficient Information | No valid reason or INC number, or required photos missing |
| Delivered as per process | Goods were delivered, or recovered after the credit was raised |

---

## 4. Every scenario, and where it lives in Edify

Screen numbers refer to section 5.

| ID | Scenario | BFL code | Started by | Where in Edify | What the shop does |
| --- | --- | --- | --- | --- | --- |
| S01 | Item not available | None | BFL | 1 | Nothing. The line arrives settled |
| S02 | Item cancelled | None | BFL | 1 | Nothing. The line arrives settled |
| S03 | Part supplied | None | BFL | 1 | Counts what came. BFL charges only for that |
| S04 | Substituted | None, or M if refused | BFL | 1 | Keeps the linked substitute, or refuses it at the door |
| S05 | Missing, noted by driver | A | BFL | 1 | Nothing. BFL credits it |
| S06 | Damaged, noted by driver | L | BFL | 1 | Nothing. BFL credits it |
| S07 | Refused at the door | K, M, N, P, R | BFL | 1 | Refuses with a reason and quantity, no photo |
| S08 | BFL invoice correction | F | BFL | 4 | Nothing. It shows under From BFL |
| S09 | Missing, not noted by driver | A, C, D, E by outcome | Shop | 1 | Counts it at nought. Edify claims it and logs it to the helpdesk |
| S10 | Short, not noted by driver | E | Shop | 1 | Counts what came. Edify claims the difference |
| S11 | Wrong product | C, D, K | Shop | 2 | Says what came and whether it was kept (recharged) or sent back (K) |
| S12 | Damaged, not noted by driver | L, U | Shop | 2 | Photos, use-by, batch code, specific comment |
| S13 | Out of temperature | O | Shop | 1 | Enters readings. Over the safe limit, adds photos and the group is claimed |
| S14 | Short shelf life | G | Shop | 2 | Use-by and label photo. Edify checks eligibility |
| S15 | Quality at delivery | H | Shop | 2 | Photos, use-by, batch code, label. Scales photo if underweight |
| S16 | Price variance | To confirm | Shop | 1, 2 | Queries the price. BFL corrects the invoice |
| S17 | Whole commodity missing | J, or by outcome | Shop | 1 | Counts the commodity at nought, calls BFL, records what BFL said |
| S18 | Left in the wrong place or failed unit | By outcome | Shop | 1 | Says what went wrong, with a photo and reading, then calls BFL |
| S19 | Quality found after acceptance | H | Shop | 4, 2 | Raises a special credit from the accepted delivery |
| S20 | Damaged part case found later | L, H | Shop, equity only | 4, 2 | Raises a special credit. Franchise shops see why they can't |
| S21 | Product recall | V, to confirm | Support Centre | 11, 8 | Counts what's on hand. Edify claims it with the recall reference |
| S22 | Ingredient recall | V, to confirm | Support Centre | 11, 8 | Counts the ingredient and the finished products made with it |
| S23 | Credit authorised by a 75B | By reason | Support Centre | 11, 4, 2, 7 | Sees the 75B on the delivery and its day plan. The matching reason is offered for that window |
| S24 | Investigation outcome or recount | C, D, E, J, K | BFL | 4, 10 | Nothing. Credits and recharges show under From BFL |
| S25 | Pret Logistics escalation or override | By outcome | Support Centre | 5, 9, 10 | Asks the Support Centre to look again from a rejected claim |

---

## 5. The screens

Screens 1 to 8 are built in the prototype (phase 1). Screens 9 to 13 are designed here but not built (phase 2). Where this document adds something the prototype doesn't do yet, it's marked **New**.

### Phase 1: the shop

### 5.1 Receive a BFL delivery

`/receive/entry?pos=`. Covers S01 to S07, S09, S10, S13, S16, S17, S18. Requirements REC-001, REC-002, REC-003, REC-004, REC-007, REC-009, CRD-001.

Every BFL delivery that has arrived and hasn't been received stays on Deliveries until someone receives it, however late in the day.

From top to bottom the shop sees:

- **The figures they check against the delivery note**, at equal size: items ordered, ordered total, items BFL sent, BFL's total. Shops don't have BFL's total today, so both totals sit side by side. A small difference from a substitute is normal.
- **Temperatures**, one reading per group, with the rules in 3.5.
- **The 11:00 countdown.**
- **The whole commodity banner**, only once the shop has counted every line in a group at nought: "All bread is missing. Call BFL Customer Services before you accept." The shop records what BFL said: recovering today, adding to tomorrow, or can't recover (claimed and marked BFL will investigate).
- **New: it came while we were closed (S18).** Before the lines, the shop can say the delivery arrived while it was shut and something went wrong: left in the wrong place, a fridge or freezer door left open, or a unit switched off. Edify asks for a photo and, for chilled or frozen, a reading, then asks the shop to call BFL Customer Services and record what BFL said.
- **The lines**, with Ordered, Sent and Received columns. Settled lines carry a one-line explanation in place of a claim action. The other lines offer Request credit and Refuse.

The accept button reads "Accept and claim £x" and stays blocked until every claim has its evidence, every warm reading has its reason or photos, and any call to BFL is recorded.

**Pret can tick:**

- [ ] Every exception type from BFL's delivery notice shows settled, with its explanation and no claim action.
- [ ] Refusing a substitute records code M with no photo, and still works after 11:00.
- [ ] A reading over Pret's limit asks for a reason and raises no claim. A reading over the safe limit asks for the photos and claims the group.
- [ ] At 11:01 the claim reasons switch off and the screen says why.
- [ ] Counting all bread at nought brings up the banner, and accept waits for BFL's answer.
- [ ] "It came while we were closed" asks for a photo, a reading for chilled or frozen, and the call to BFL.
- [ ] Query a price is offered on any line, with no photo.

> **[SCREENSHOT 01: receive-bfl.png]** Victoria Hub, today's delivery, with settled lines, the figures and temperatures.

### 5.2 The claim sheet

Opens from a line on screens 1 and 4. Covers S11, S12, S14, S15, S16, S19, S20, S23. Requirements CRD-001, CRD-003, CRD-005, CRD-017.

The shop picks a reason and quantity, then fills a labelled photo slot for each picture the reason needs ("The damage", "The label"), plus use-by, batch code and comment where 3.4 asks for them. The sheet won't send until everything is in, and says exactly what's missing.

After acceptance the sheet opens as **Special credit**: Poor quality, and Damaged part case at equity shops. Short shelf life appears only while a 75B covers that product. Poor quality sends a copy to the Pret Quality Team, shown on the claim.

**New: drafts (CRD-005).** "Save for later" keeps a half-finished claim, with its photos, on the line. Drafts show as Draft on the delivery and in the day plan until sent or discarded. Edify allows one open claim per line and reason: starting a second opens the first. At the door, the receiving screen keeps claims as the shop goes, so a door claim is never lost, but it only reaches BFL when the delivery is accepted, and the 10:30 warning counts unsent claims.

**Pret can tick:**

- [ ] Each reason refuses to send until its evidence is complete, and names what's missing.
- [ ] "Damaged" on its own is refused with the example.
- [ ] A wrong product asks what came and whether it was kept.
- [ ] A Rocket line dated two days out is refused as short shelf life, with the reason.
- [ ] Marta at Heathrow T5 sees Damaged part case greyed out, with why.
- [ ] A draft keeps its photos after the shop closes the app and comes back.

> **[SCREENSHOT 03: claim-sheet-damaged.png]** Damaged, with both photo slots and the comment check.

### 5.3 Confirmation

Shown after accepting. Requirement CRD-005.

Three groups: **Sent to BFL** (with values), **BFL credits these itself** (settled and refused lines) and **BFL will investigate**. The link goes to the accepted delivery.

> **[SCREENSHOT 04: confirmation.png]**

### 5.4 The accepted delivery

`/receive/delivery/[id]`. Covers S08, S19, S20, S23, S24. Requirements CRD-008, REC-008.

- **Facts:** lines, accepted value, waiting on BFL, credited, rejected.
- **From BFL:** what BFL raised itself, in plain words: "BFL corrected the invoice: amending error, £12.40 credited", "BFL found a picking error: £18.00 credited", "BFL recharged 2 cases meant for Pret King's Cross."
- **75B banner** when a live 75B covers a product on the delivery.
- **Claims on this delivery**, each with its status. A team member's special credit waits here for the manager's Approve and send.
- **The lines**, with Ordered, Sent and Received, a status chip on claimed lines, and **Raise credit** on every line at any time.

**New: partial approval (CRD-007, CRD-008).** A partly accepted claim reads "BFL credited 4 of 6 · £8.40 of £12.60", with the reason for the rest. Credited and Rejected in the facts use BFL's approved figures, not the claimed ones.

**Pret can tick:**

- [ ] A claim raised at the door shows here as Sent to BFL straight away.
- [ ] A special credit can be raised days after delivery, whether or not the invoice is matched.
- [ ] A partly accepted claim shows both figures and the reason for the gap.

> **[SCREENSHOT 05: accepted-delivery.png]**

### 5.5 The claim drawer

Opens from the delivery, the accepted list, day plan cards, Credit notes and the Support Centre queue. Covers S25. Requirements CRD-007, CRD-009, CRD-015.

Every claim, wherever it starts, opens in the same drawer: product, reason and code, quantity and value, evidence, who raised and who approved it, and a timeline of every status with dates. BFL's responses are kept as sent and never edited.

What the shop can do depends on the status:

- **More evidence needed:** BFL's request, a countdown to the due date, room for photos and a comment, and Resubmit. Past the due date: "Rejected, the evidence wasn't resubmitted in time. No appeal."
- **Investigating:** what BFL checks. Franchise: "BFL needs your CCTV for 06:30 to 07:15 on Tue 8 Dec. Upload it by Tue 15 Dec or the claim is rejected." Equity: "Pret Logistics is getting the CCTV for BFL."
- **Rejected or partly accepted:** BFL's reason and what it means, and "Ask the Support Centre to look again".
- **Changed by the Support Centre:** both decisions, for example "BFL: rejected, Too Late. Leah Morgan: accepted, the delivery arrived after 10:30."
- **New: Not through yet.** "Edify couldn't reach BFL. It's retrying, and the claim counts as raised at 09:42." The shop has nothing to do.

> **[SCREENSHOT 06: drawer-more-evidence.png]** A republished claim with its countdown.

### 5.6 The accepted list

`/receive/accepted`. Each delivery shows what needs the shop ("1 needs evidence by Thu", "1 investigating", "£14.20 rejected"), and those sort first. Deliveries with open claims stay on the list until every claim closes.

> **[SCREENSHOT 07: accepted-list.png]**

### 5.7 Day plan cards

Covers S23. Requirements UX-001, NTF-001. Not finished in the prototype.

Cards on the shop's day plan, each opening the drawer or the delivery:

- "BFL wants more evidence for the Rocket 500g claim. Due Thu 10 Dec."
- At 10:30, if today's BFL delivery isn't accepted: "Claims close at 11:00. 3 lines still need checking."
- Franchise only: "Upload CCTV for BFL by Tue 15 Dec."
- "BFL rejected 1 claim: Too Late."
- When a 75B arrives: "Short life credits allowed for Rocket 500g until Fri."
- **New:** "2 draft claims not sent."

### 5.8 The recall check

`/stock/recall/[id]`. Covers S21, S22. Requirements CRD-013, INV-022.

A recall is against the item, not a delivery: the Support Centre doesn't know which delivery brought it in (workshop, 2 December). The notice names a batch code or use-by date and carries a recall reference, which makes the credit pre-approved at BFL. Every shop on the recall can claim, with or without a recent delivery.

- **Product recall:** the shop counts what's on hand, Edify raises the credit with the reference (code V, to confirm), and the shop throws the stock away.
- **Ingredient recall:** the check lists the ingredient on hand and every finished product on the shelf made with it, from recipes. If the shop can't tell which batch went into a product, it counts it anyway. Each line is its own recall credit.
- Units taken off the shelf are logged as recall, never waste.
- Ordering the recalled item is blocked (already built).

**Pret can tick:**

- [ ] An ingredient recall lists the finished products that use it, with counts.
- [ ] Recalled units never show in waste.

> **[SCREENSHOT 08: recall-ingredient.png]**

### Phase 2: the Support Centre

### 5.9 The credits queue

`/support-centre/credits`. Covers S25. Requirements CRD-010, CRD-016, SC-001.

One row per claim across every shop: shop, delivery date, product, reason and code, value, status, age in working days and owner. Filters cover status, shop, supplier, reason and age.

Saved views:

- **Needs Pret:** BFL escalations and shops' "look again" requests.
- **New: Not through to BFL** (CRD-016): claims that failed to send or have no acknowledgement, each with an owner and Retry now.
- **5+ items:** BFL's report of claims over five items.
- **Investigating.**
- **Waiting on BFL** and **waiting on Pret**, kept apart.

Pressing a row opens the claim drawer with Leah's actions.

### 5.10 Support Centre actions

Covers S24, S25. Requirements CRD-011, SEC-002.

- **Change the outcome:** accepted, partly accepted or rejected, with a reason. BFL's response stays beside Pret's decision.
- **Arrange CCTV** for equity shops, due in 7 days.
- **Flag exceptional circumstances**, as Pret Logistics does on BFL's daily credit file.
- **Chase BFL.**
- **Warehouse recount (S24):** pick a product, dates and shops, or select rows, and accept them all with one note. Each claim keeps BFL's original response.

### 5.11 Send and track a recall or a 75B credit

Support Centre Tasks. Covers S21, S22, S23. Requirements INV-022, CRD-013.

Recalls and 75Bs are things Leah sends to shops, so they live in Tasks with everything else she sends, not on the credits queue. **New task** offers Task, Recall and 75B special credit.

**Sending:**

- **Recall** asks what's recalled, a product or an ingredient. For an ingredient, Edify lists the finished products that use it and the shops that have them.
- **75B credit:** reason (short life special credit, delisted goods, or ingredients wasted when a product wasn't delivered), from and to dates and the 75B reference, then the products and shops, both picked by search, with shortcuts for all, equity and franchise shops. Shops get the day plan card, and the matching reason is offered for that window only.

**Tracking, at the top of Tasks:**

- **Live recalls** show each shop's count, who's late, and Remind.
- **Live 75Bs** show the products, reference, reason and dates, and how many shops have claimed and for how much. Opening one lists every shop on it: shops that claimed come first, each claim with its BFL status, which opens the claim drawer. A 75B that hasn't started yet says when it starts.
- A 75B has no reminders. It gives shops permission to claim, it isn't a job they owe, so the count is shops that claimed, not shops that are done.
- Edify matches a claim to a 75B by shop, product, reason and date. Each claim also records the 75B reference (section 6).
- Ended 75Bs and lifted recalls move to the bottom of Tasks, with what was claimed or credited.

**Pret can tick:**

- [ ] Recalls and 75Bs are sent from Tasks, not from the credits queue.
- [ ] A live 75B shows which shops claimed under it and the value.
- [ ] A 75B sends no reminders.

> **[SCREENSHOT 09: send-75b.png]** Built in the prototype.

> **[SCREENSHOT 10: 75b-tracking.png]** Built in the prototype.

### 5.12 Credit notes across shops

`/credit-notes`. Requirements REC-008, HUB-003.

All sites sees every shop's BFL credits, with a shop column. Credit notes sits under Deliveries, between Receive and Accepted. Spoke shops see their own credit notes and follow their claims from the delivery.

### 5.13 New: credit reason settings

Support Centre settings. Requirements CRD-002, CRD-004, CRD-017.

Pret's rules change: BFL agrees a new code, a threshold moves, a reason needs another photo. Leah changes them here, without waiting for a release.

For each reason she sets:

- its name, BFL code and whether it's on;
- when it's offered: at the door, as a special credit, or only under a 75B;
- which shops: all, equity or franchise;
- the evidence: each photo with its label, use-by, batch code, a specific comment, a reading;
- when evidence applies: always, or only above a value or quantity;
- where it goes: BFL, with a copy to the Pret Quality Team or the helpdesk.

BFL's thresholds sit on the same page: the 11:00 cut-off, the 10-item and £150 investigation limits, the £8 auto-accept, and the 3 working days to resubmit.

Changes apply to new claims only, and the page keeps a history of who changed what. Pret's document sets the starting values.

**Pret can tick:**

- [ ] Turning on a reason makes it appear on the claim sheet for the shops chosen.
- [ ] Adding a required photo stops new claims sending without it, and doesn't touch claims already sent.

---

## 6. What every claim records

For the engineers. How it's stored is their decision; the business needs each claim to carry:

- a unique reference, the shop, and the BFL invoice or order number;
- the product as it appears on the BFL invoice, the reason and BFL code, and the route (door, special, recall, 75B, raised by BFL);
- the quantity in order units and in items inside the case, for the 10-item rule;
- the value claimed and the value BFL approved;
- the evidence: photos with who uploaded them, when, when taken where available, file name, type, size, upload status and the line they belong to, with no location data (CRD-018); use-by, batch code, comment and reading;
- the recall or 75B reference where there is one;
- who raised it, who approved it, and every status change with its time;
- every attempt to send, BFL's acknowledgement, and BFL's responses exactly as received;
- Support Centre decisions with their reasons, alongside BFL's;
- the credit note line that settled it.

The record can't be edited after the fact. Changes add to it (CRD-015).

Claims reach BFL through an interface Edify agrees with BFL (CRD-006). This document sets what travels, not how.

---

## 7. Required, with no screen yet

Pret requires these. They're in scope, but not designed in this round. Each gets its own design before build.

| Requirement | What Pret needs |
| --- | --- |
| CRD-014 Credit reporting | Shops see their current and past claims. The Support Centre sees trends, approval rate, value and ageing, with drill-down by supplier, shop, item and reason, and export |
| REC-005 Amend an accepted receipt | Change a received quantity after acceptance, with the linked claim updated and the original kept visible |
| REC-004 Hold stock | Rejected or doubtful stock held out of usable stock until someone decides |
| CRD-004 BFL access | BFL users see the evidence for the claims they need |
| REC-001 Delivery notice version | Which version of BFL's delivery notice the shop is looking at |
| CRD-009 Ageing while waiting on the shop | Whether a claim's age pauses while BFL waits for evidence |
| CRD-012 Ageing and escalation | Pret's 7 and 14 day flags against BFL's 10 working days. Parked by Nina, 22 December |
| NTF-001 Email notifications | Which credit events notify which roles, by email as well as in the app |

---

## 8. Not in this round

- Connecting to StarKIS or Yoobic. Edify replaces both for credits.
- Storing CCTV footage. Edify records that it was asked for and uploaded.
- BFL's weekly summary email.

---

## 9. Open questions

None of these block sign-off. Each changes a screen, so we need the answer before that screen is built.

| Question | Our working position | Who answers | Needed by |
| --- | --- | --- | --- |
| Do shops probe, or copy temperatures from BFL's delivery note? At the shop visit they copied. Pret's document asks for a photo of the probe | Probe, as Pret's document says | Natalia | Before phase 1 build |
| Pret's two temperature limits per group | Chilled 5°C and 8°C, frozen −18°C and −15°C | Natalia | Before phase 1 build |
| Is the driver still there when the shop checks? If not, Request credit and Refuse merge into one action | Two actions | Natalia | Before phase 1 build |
| Do driver-noted problems arrive on BFL's delivery notice, or does the shop record them? (REC-007) | On the delivery notice | Natalia with Khyati | Before phase 1 build |
| After accepting but before 11:00, is a new claim normal or special? | Special | Natalia | Before phase 1 build |
| Does BFL take claims through the morning, or only at 11:00? If sending fails before 11:00, does Edify's time count? | Sent as raised. Edify's time counts | Khyati with BFL | Before phase 1 build |
| Where do missing and short claims go? Pret's document says BFL, the requirements say supply chain | BFL, logged to the helpdesk | Natalia | Before phase 1 build |
| What counts as an item for products sold by weight? | Undecided | Khyati with BFL | Before phase 1 build |
| How long before a claim counts as "no acknowledgement"? | One hour | Khyati with BFL | Before phase 2 |
| Code V for recalls, and the code for price queries | V, to confirm. Price queries have none | Khyati with Matt at BFL | Before phase 1 build |
| Can equity shops claim missing items the driver didn't note? The April 2021 guide says no | Yes | Natalia | Before phase 1 build |
| In an ingredient recall, can finished products be credited, at what value, per shop or for the estate? | Yes, at recipe cost, per shop | Natalia | Before phase 2 |
| CCTV window for franchise shops: 7 days or 10 working days | 7 days | Pret Logistics | Before phase 2 |
| At which step are claims under £8 accepted? | Straight away | Khyati with BFL | Before phase 1 build |
| Which shops are franchise? | Heathrow T5 only, for the demo | Natalia | Before phase 1 build |
| Hide "Something else" for BFL, or route it to the Support Centre? | Hide it | Natalia | Before phase 1 build |
| Should a manager's own special credit need a second person? (SEC-002) | No | Natalia | Before phase 1 build |
| How does a shop claim under a 75B for delisted goods, or for ingredients wasted when a product wasn't delivered? Only short life has a claim reason today | A matching reason on the special credit sheet, offered only while that 75B covers the product | Natalia | Before phase 2 |

---

## 10. Sign-off

By signing, Pret confirms that sections 3 to 6 are what Edify will build for delivery credits. Section 7 is agreed scope to be designed next. Anything else is a change request, scoped together.

| | |
| --- | --- |
| Name | |
| Role | |
| Date | |
| Signature | |

---

## Appendix A: Pret's requirements, and where each is met

| ID | Requirement | Where | State |
| --- | --- | --- | --- |
| REC-001 | ASN receipt | 5.1 | Built. Version shown: no screen yet (7) |
| REC-002 | Simple receiving workflow | 5.1 | Built |
| REC-003 | Actual receipt posting | 5.1 | Built |
| REC-004 | Partial or full rejection | 5.1 | Built. Hold stock: no screen yet (7) |
| REC-005 | Amend accepted receipt | | No screen yet (7) |
| REC-007 | Driver acknowledgement | 5.1 | Built, on an assumption (9) |
| REC-008 | GRN and invoice reconciliation | 5.4, 5.12 | Partly built |
| REC-009 | Received, accepted and rejected quantities | 5.1 | Built |
| CRD-001 | Credit raised inside the receipt | 5.1, 5.2 | Built |
| CRD-002 | Credit reasons | 5.2, 5.13 | Reasons built. Settings designed here |
| CRD-003 | Photo evidence | 5.2 | Built |
| CRD-004 | Photo rules and security | 5.13 | Designed here. BFL access: no screen yet (7) |
| CRD-005 | Draft and submit | 5.2, 5.3 | Submit built. Drafts designed here |
| CRD-006 | Automatic sending to BFL | 3.8, 5.5, 6 | Designed here |
| CRD-007 | Status per line | 3.8, 5.4, 5.5 | Built. Partial approval designed here |
| CRD-008 | Credit value | 5.4, 6 | Designed here |
| CRD-009 | Requests for more information | 5.5, 5.7 | Built. Ageing pause open (7) |
| CRD-010 | Support Centre queue | 5.9 | Designed, not built |
| CRD-011 | Support Centre intervention | 5.10 | Designed, not built |
| CRD-012 | Ageing and escalation | | Parked (7) |
| CRD-013 | Recall credit | 5.8, 5.11 | Built |
| CRD-014 | Credit reporting | | No screen yet (7) |
| CRD-015 | Credit audit | 5.5, 6 | Built |
| CRD-016 | Credit observability | 5.9 | Designed here |
| CRD-017 | Evidence rules | 5.2, 5.13 | Rules built. Settings designed here |
| CRD-018 | Photo metadata | 6 | Specified |
| INV-022 | Recall workflow | 5.8, 5.11 | Built. Product and ingredient recalls are sent and tracked in Tasks |
| UX-001 | Shop landing page | 5.7 | Partly built |
| NTF-001 | Notifications | 5.7 | In the app. Email: no screen yet (7) |
| SC-001 | Control tower | 5.9 | Credits part designed |
| SEC-002 | Segregation of duties | 5.4, 5.10 | Manager approval built. Open question (9) |
| HUB-003 | Direct delivery to Spoke | 5.12 | Built |

## Appendix B: Screenshots to add before sharing

| # | File | Section | What it shows |
| --- | --- | --- | --- |
| 01 | receive-bfl.png | 5.1 | Victoria Hub's delivery: figures, temperatures, settled lines |
| 03 | claim-sheet-damaged.png | 5.2 | Damaged, with photo slots and the comment check |
| 04 | confirmation.png | 5.3 | The three groups |
| 05 | accepted-delivery.png | 5.4 | Facts, From BFL, claims and lines |
| 06 | drawer-more-evidence.png | 5.5 | A republished claim with its countdown |
| 07 | accepted-list.png | 5.6 | Deliveries needing action first |
| 08 | recall-ingredient.png | 5.8 | Ingredient and finished products |
| 09 | send-75b.png | 5.11 | The 75B form with products and shops picked |
| 10 | 75b-tracking.png | 5.11 | A live 75B in Tasks, with the shop that claimed under it |

## Appendix C: Walkthroughs Pret can run in the prototype

1. **A messy delivery.** As Victoria Hub, receive today's BFL delivery. Each exception line is settled with its explanation. Refuse the substitute, claim a cracked tub with two photos and "tub cracked", accept. The confirmation shows three groups, and the delivery shows the claim as Sent to BFL.
2. **Too late.** Jump to 11:01. The claim reasons are off with the Too Late explanation. Accept, then raise a special credit for poor quality from the delivery.
3. **BFL asks for more.** From the demo panel, ask for more evidence. The day plan card appears. Resubmit from the drawer. Run 3 working days on another and see it rejected with no appeal.
4. **Franchise rules.** As Heathrow T5, try a damaged part case and see it blocked. Have BFL investigate with CCTV and see the upload request and deadline.
5. **Bread is missing.** Count every bread line at nought. Record "Can't recover" and see the claim marked BFL will investigate.
6. **Ingredient recall.** As the Support Centre, open Tasks, New task, Recall, and pick Ingredient. At the shop, the check lists the finished products that use it, kept apart from waste.
7. **A 75B.** As the Support Centre, send a short life 75B from Tasks. As Victoria Hub, raise a short life special credit on that product from the accepted delivery. Back in Tasks, the 75B shows Victoria Hub's claim and its status.

## Appendix D: Decisions so far

| Date | Decision | By |
| --- | --- | --- |
| 2 December | A recall is against the item, not a delivery | Pret, at the workshop |
| 10 December | The 10-item limit counts items inside the case | Nina |
| 13 December | Door claims from a team member go straight to BFL. Manager approval is for special credits only | Nina |
| 15 December | Temperatures go first, with two limits per group. A reading over Pret's limit needs a reason, not a credit | Nina, from the shop visit |
| 15 December | A whole commodity missing is found by counting, not flagged in advance | Nina, from the shop visit |
| 15 December | Delivered while closed lives in the walk only. Replaced 22 December: it moves to the receiving screen | Nina |
| 15 December | Both totals show at equal size, with item counts, because shops don't have BFL's total today | Nina, from the shop visit |
| 22 December | Missing and short items are reported through Ask Edify and logged to the helpdesk. No phone call | Nina |
| 22 December | Driver-noted problems come from BFL's delivery notice, to confirm with Natalia | Nina |
| 22 December | Delivery check rules stay out of this document | Nina |
| 22 December | No delivery walk in this build. Shops receive on the receiving screen, and price queries (S16) and delivered while closed (S18) move there | Nina |
| 22 December | Recalls and 75Bs are sent and tracked in Tasks, not on the credits queue. A 75B sends no reminders | Nina |
