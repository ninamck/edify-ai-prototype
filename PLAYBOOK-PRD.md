# The Playbook: what Edify builds

Every control Pret runs on a shop, from the cash variance that needs a comment to the claim that needs a photo, becomes a rule in one place. Edify runs each rule the same way at every shop and explains it on the screen where it fires. Edify sets Pret's rules up for shop one. Every rule stays configurable, so Pret can change them later without waiting for a release. This document sets out what Edify will build to make that work. Edify's engineers build from it; Pret confirms the values in section 4.

**Sources.** Pret Edify Requirements 1.1, the joint workshop on 2 December, the rules call on 10 December, and the decisions in Appendix C. The model comes from `RULES-CATALOGUE.md` in the prototype repo. Where that catalogue and a later PRD disagree, the later PRD wins and section 4 says so. Requirement IDs (INV, CNT, ORD, SUG, CAS, CRD, REC, TRF, FOR, SEC, NTF) match Pret's documents.

**Related PRDs.** Cash, first build; Pret delivery credits; Recalls; Day plans, Day setup and Command Centre; Scheduled full counts. Section 7 says what each one owns and what the Playbook owns.

**Engineering.** Stefan builds the rule store, the engine and the Command Centre flow (the Rules agent project). The engineers on each feature wire in its trigger points and read its values from the store.

---

## Words used in this document

| Term | Meaning |
| --- | --- |
| Playbook | The Support Centre page that lists every rule, value and schedule Pret works to. It was called Rules in earlier drafts |
| Rule | When something happens, if a condition holds, Edify checks or acts. "A count line more than £50 out needs a second person to recount it" |
| Value | A number or choice Edify works with. "The safe limit is £7,000" |
| Schedule | A recurring time that creates work or sets a deadline. "Full count on the last Sunday of the month" |
| Trigger point | A moment in an existing workflow that a rule can attach to, such as "a cash count is saved" |
| Effect | What a rule does: warn, ask for something, ask a second person, need approval, block, create a task, notify, or let Edify do it |
| Where | Which shops a rule applies to: every shop, a type of shop, named shops, a supplier or a group of items |
| Fired | A rule's condition held and its effect happened |
| Activity log | The record of every time a rule fired, what it did and what the person did next |
| Settings page | A page inside a feature where part of the Playbook is changed, such as credit reason settings |

The people in the examples are the prototype's: Priya Shah manages Pret King's Cross, Tom Bailey runs the floor at Pret Victoria Hub, Leah Morgan works at the Support Centre, Ruth Adeyemi runs the cash office, and Nadia is an area manager.

---

## 1. What changes

**Today** Pret's controls live in three places: in people's heads, in Natalia's process maps, and hard-coded on the screens Edify has built so far. The same control can carry different numbers in each. Before the workshop the prototype asked for an order reason at 50% while the written rule said 30%, and the count screen asked for a recount at 25% while the rule said £50. Nobody at a shop can see why a screen is asking for something, and nobody at the Support Centre can see how often a control fires.

**With Edify:**

1. **One place for every control.** Each rule is a sentence anyone can read, with the structure Edify runs underneath. A number lives once, so the screen and the Playbook can't disagree.
2. **Rules explain themselves.** When a rule stops Priya or asks her for something, the screen says which rule, who set it, and links to it.
3. **Edify sets them up, Pret can change them later.** For shop one Edify loads Pret's rules from the requirements and this document. The build keeps every rule configurable, so handing changes to Pret later needs a permission, not a rebuild.
4. **Everything is on the record.** Every time a rule fires, and every time someone changes one, the activity log says who, what, when and why.

---

## 2. Who's involved

| Who | What they do with the Playbook |
| --- | --- |
| Edify's team for Pret | Sets up and changes Pret's rules for shop one, through the Command Centre or a settings page |
| Leah at the Support Centre | Reads the Playbook. Changes credit reasons and evidence in credit reason settings |
| Ruth in the cash office, and Pret Audit | Read the cash rules. Get the morning email of counts that broke a rule |
| Nadia, the area manager | Changes task schedules and day plan rules in Day setup |
| Priya, the shop manager | Sees a rule where it fires, and can open it read-only. Approves what a rule sends to her |
| Tom on the floor | Sees a rule where it fires. Gives the reason, photo or second person it asks for |
| Pret's rule owner, later | Changes rules once Pret takes them over. Not named yet (section 9) |

---

## 3. How rules work

### 3.1 Rules, values and schedules

The Playbook holds three kinds of entry. All three share Where, From and Who and why.

Three things look like settings but stay out of the Playbook:

- **Reference data** describes a shop, product or supplier, so it lives on that record. Product routes, ranges, count locations, credit and waste reasons, and supplier constraints are reference data.
- **Modules** are switched on or off per customer, such as petty cash, which Pret doesn't use (CAS-012).
- **Platform set-up** happens once: roles and access (SEC-001), notification channels, currency, tax and calendar, and retention.

### 3.2 The shape of a rule

| Part | Meaning |
| --- | --- |
| When | A trigger point (section 3.4) |
| If | An optional condition: an amount or percentage, compared with Edify's suggestion, the forecast, the expected figure or the last count; a reason; an item group; an age or time; how fresh the data is; a count of events in a window; the same person |
| Then | One or more effects (section 3.5) |
| Where | Every shop, a type of shop, named shops, a supplier or a group of items |
| From and To | The day it starts, and optionally the day it ends |
| Who and why | Who set it and the reason |

A rule also records whether it's on, whether it's **locked**, and which requirement it meets. A locked rule can't be switched off by any customer. Separation of duties (SEC-002) is locked: the person who made a change can never approve it. The day plan's locked rules, such as "the daily close needs every task done or explained", are locked in the same way.

### 3.3 When two rules meet

- **The most specific Where wins** when two rules do the same thing at the same moment. A Heathrow T5 rule beats the airport rule, which beats the every-shop rule.
- **At the same level, both apply.** If their effects clash, the stricter one wins: block beats need approval, which beats ask, which beats warn.
- **Changes apply to new work only.** A count, claim or order already started finishes under the rule it started with. This matches credit reason settings in the credits PRD.
- **Edify never blocks a shop because Edify failed.** If a rule can't be checked, because till data is late or a feed is down, the screen warns, the work goes ahead, and the activity log records that the rule couldn't be checked. Cash already works this way for late till data (CAS-016), and a day is never blocked from closing.

### 3.4 Trigger points

Each trigger point is an event the engineers wire into an existing workflow once, for every customer. **P1** trigger points carry shop one's rules on 1 March.

| Area | Trigger point | Priority |
| --- | --- | --- |
| Ordering | Someone changes an order line | P1 |
| Ordering | An order reaches cut-off | P1 |
| Ordering | An order fails to reach the supplier | P1 |
| Ordering | An order is due (a set time before cut-off) | P2 |
| Counting and stock | A count is saved | P1 |
| Counting and stock | Someone corrects a saved record | P1 |
| Counting and stock | A recall is issued | P1 |
| Counting and stock | Stock looks wrong (sold after zero, negative, short for production) | P2 |
| Counting and stock | A count is overdue | P2 |
| Counting and stock | The month closes | P2 |
| Deliveries and credits | A delivery is confirmed | P1 |
| Deliveries and credits | A delivery line arrives different | P1 |
| Deliveries and credits | A credit claim is submitted | P1 |
| Deliveries and credits | A credit claim reaches an age | Later |
| Cash | A cash count is saved | P1 |
| Cash | A shop starts closing the day | P1 |
| Cash | The cash in a safe goes up | P1 |
| Cash | Till activity matches a pattern | Later |
| Transfers | A transfer is sent | P2 |
| Forecast | A manager changes a forecast | Later |

### 3.5 Effects

| Effect | What happens |
| --- | --- |
| Warn | The person sees a warning and can carry on |
| Ask for a reason, a photo or a reading | They can't save without it |
| Ask a second person | Someone else confirms, never the same person |
| Need approval | A named role approves before it takes effect |
| Block | It can't happen |
| Create a task | A task lands on a shop's or the Support Centre's day. The day plan decides where it goes |
| Notify | A named role is told, in the app or by email |
| Let Edify do it | Edify acts, at one of three levels: Edify suggests and a person acts; Edify acts unless someone steps in; Edify acts and reports it |

### 3.6 One store, several places to change it

Every rule, value and schedule is stored once. The Playbook lists all of them. Some are changed in the feature they belong to, because that's where the person changing them works:

| What | Changed in | By |
| --- | --- | --- |
| Credit reasons, evidence and BFL's thresholds | Credit reason settings (credits PRD, 5.13) | Leah |
| Cash limits, floats and what each banking records | Set-up, an internal Edify page (cash PRD) | Edify, for this build |
| Task schedules and day plan rules | Day setup (day plans PRD, Part B) | Leah and Nadia |
| Count schedules | The count plan (scheduled full counts PRD) | The Support Centre |
| Everything, including all of the above | The Command Centre (section 5.4) | Edify's team, for shop one |

A change made anywhere shows in the Playbook straight away, with who made it, where and why. On the Playbook, an entry owned by a settings page says so and links to it: "Changed in Credit reason settings". Task schedules show read-only, with a link to Day setup.

### 3.7 Who can change what

- **Shop one:** only Edify's team changes rules, through the Command Centre or the settings pages, plus the Support Centre on the settings pages other PRDs give it.
- **Later:** Pret's rule owner gets the Command Centre flow. Some effects stay restricted: for example, only Ops can create a block or a need-approval rule. Shop managers see rules but can't change them.

---

## 4. Pret's rules for shop one

**P1** runs through the Playbook on 1 March. **P2** follows once shop one is live. **Later** is written down, not built. "To confirm" means the number or the rule itself still needs Pret's answer; the working value is what Edify loads if Pret doesn't answer in time.

### 4.1 Ordering

| Rule | Priority | Value | Requirements |
| --- | --- | --- | --- |
| Changing Edify's suggested quantity by more than 30% needs a reason | P1 | To confirm: the screens use 50% | SUG-004 |
| Ordering more than 3 times the suggestion needs the shop manager's approval | P1 | | ORD-007 |
| Ordering more than 10 times the suggestion is blocked | P1 | | ORD-007 |
| After cut-off, shops can still add frozen lines. Fresh lines are blocked | P1 | | ORD-006 |
| At cut-off, Edify submits every order: the manager's draft if there is one, otherwise the latest suggestion | P1 | | SUG-005, SUG-016 |
| If an order fails to reach BFL, Edify retries, and tells the supply chain team after 15 minutes | P1 | | ORD-014, ORD-018, NTF-001, INT-001 |
| When stock data is too old to order on, ordering warns and asks the shop to count the lines that matter | P1 | To confirm: how old is too old, and whether a warning is enough | SUG-003 |
| If milk, bread or bananas have no quantity an hour before cut-off, remind the shop | P2 | To confirm: a reminder, or a confirmation with a reason | ORD-017 |
| If stock, the forecast or a delivery has moved more than 10% since someone last looked, ask the shop to review | Later | | SUG-013 |

| Value or schedule | Priority | Value | Requirements |
| --- | --- | --- | --- |
| Safety stock: one day's use on chilled lines, three days on ambient | P1 | To confirm: the screens use half a day | SUG-001, TRF-002 |
| Shops can order up to 7 days ahead | P1 | | ORD-004 |
| Order on day 1 for day 3, by 14:00. Weekend-closed shops order Friday for Monday and Tuesday | P1 | To confirm: the time with BFL | ORD-016 |
| Christmas order schedule, 21 December to 2 January | Later | | ORD-016 |

### 4.2 Counting and stock

| Rule | Priority | Value | Requirements |
| --- | --- | --- | --- |
| A line counted more than £50 out needs a second person to recount it | P1 | To confirm: the count screen asks at 25% and 2 units | INV-012, CNT-011 |
| Corrections to a saved count, cash count or delivery need the shop manager's approval, never from the person who made the change | P1, locked | | CNT-012, CAS-015, REC-005, SEC-002 |
| When a recall is issued, every affected shop gets a recall check. Ordering the item is blocked only if Leah switches the block on for that recall | P1 | Block off by default (recalls PRD) | INV-022, CNT-005 |
| When stock looks wrong, Edify asks the shop to count that line | P2 | | CNT-004 |
| After the month closes, stock changes are blocked until Ops reopens the period | P2 | | INV-023 |
| Shops more than £500 out at month end go on the close list | P2 | | INV-024 |

| Schedule | Priority | Changed in | Requirements |
| --- | --- | --- | --- |
| Full count on the last Sunday of the month, 36 hours to finish | P1 | The count plan | CNT-001 |
| Key lines: six every day, three once a week | P2 | The count plan | CNT-001 |

### 4.3 Deliveries and credits

Changed in credit reason settings, except the second-person check.

| Rule | Priority | Value | Requirements |
| --- | --- | --- | --- |
| A damaged, quality or short-life claim worth over £10 needs a photo | P1 | To confirm: the screens ask every time. The credits PRD sets evidence by reason | CRD-017, CRD-004, CRD-003 |
| Edify sends claims to BFL as soon as they're submitted | P1 | | CRD-006 |
| Every delivery needs a second person to check it | P1 | To confirm: nothing on screen does this today | REC-006, SEC-002 |
| Claims open for 7 days notify the supply chain team; at 14 days, the manager | Later | Parked, 22 December | CRD-012, CRD-009 |

### 4.4 Cash

Changed in Set-up. The cash PRD's values replace the catalogue's.

| Rule | Priority | Value | Requirements |
| --- | --- | --- | --- |
| A till or safe count more than £15 out needs a comment, and goes in Audit's morning email | P1 | To confirm: Natalia's maps say £10. The catalogue's £5 flag and £20 reason are replaced | CAS-007, CAS-019 |
| Airport shops have their own variance limit | P1 | To confirm: whether airport shops still differ. The catalogue had £25 from 17 November | CAS-019 |
| Closing the day with a section missing needs a reason, and goes in Audit's morning email. A day is never blocked from closing | P1 | Replaces the catalogue's block at airport and station shops | CAS-013 |
| At a handover, both managers count the safe | P1 | To confirm: whether every other cash count needs a second person, as the catalogue says | CAS-001, CAS-004 |
| If till data is late, the count saves now and reconciles when the data arrives | P1 | | CAS-016 |
| If the safe holds more than its limit, Edify warns the shop to call for an extra collection | P1 | Edify suggesting the collection waits for Loomis | CAS-018, CAS-011 |
| Five or more no-sale opens at one till within an hour alert the cash office | Later | | CAS-020 |
| Each morning, Audit and the area Ops Manager get one email per shop listing what broke a cash rule. No email if nothing did | P1 | | NTF-001 |

| Value or schedule | Priority | Value | Requirements |
| --- | --- | --- | --- |
| Safe limit | P1 | £7,000 | CAS-011 |
| Till and safe floats | P1 | By shop. £150 till float stays in; £400 safe float at Victoria | CAS-007, CAS-019 |
| What each banking records | P1 | Bag seal number, paying-in slip number | Cash PRD |
| Tenders taken | P1 | By shop type | CAS-006 |
| Spot checks: at least two a week per shop | P2 | Tasks enforce it, not cash | CAS-005 |
| Collection days | P2 | By shop type | CAS-011 |

### 4.5 Transfers, forecast, and tasks

| Entry | Priority | Value | Requirements |
| --- | --- | --- | --- |
| Transfers of chilled items need the temperature and the receiving shop's confirmation | P2 | | TRF-010 |
| Shops can ask for stock from shops within 2 miles or in the same Hub group | P2 | | TRF-001 |
| A manager's forecast change of more than 20% needs Ops approval by 12:00 the day before | Later | Pret send the forecast, so this may not apply | FOR-015 |
| Orders and production use the manager's forecast where there is one, otherwise Edify's | Later | As above | FOR-014, FOR-021 |
| Days with a closure or one-off event are left out of three-week averages | Later | | FOR-023 |
| Task schedules | P1 | Read-only here. Changed in Day setup | Day plans PRD |

---

## 5. The screens

The prototype shows each one. Routes are in Appendix B.

### 5.1 The Playbook page

Support Centre, Playbook. "What every shop works to. Edify previews any change before it goes live."

- **Tabs by area:** Forecast, Ordering, Counting and stock, Deliveries and credits, Transfers, Cash, Tasks and checklists, each with a count.
- **Inside each tab,** three sections: Rules ("Edify checks or acts when something happens"), Values ("Numbers and choices Edify works with") and Schedules ("What happens when").
- **Each rule row** shows the sentence, a tag when it isn't every shop, "Starts 17 Nov" when it starts later, and how many times it fired last week. Opening a row shows the structure (When, If, Then, Where, From), Why, Set by, Pret's requirement reference, and its history of changes.
- **Rows owned by a settings page** say where they're changed and link there. Task schedules link to Day setup.
- **Search** finds a rule by what it says or by requirement ID: "photo", "safe" or "CAS-004". Nothing matching says "Nothing matches. Ask Edify, it can find rules by what they do."
- **The shop filter** shows only what applies at one shop. It starts on the signed-in shop.
- **A link to one rule** (from a screen, the activity log or an email) opens its tab with the row open and highlighted.
- **"Add or change a rule"** opens the Command Centre (5.4). For shop one only Edify's team sees it.

**Edify can tick:**

- [ ] Every P1 rule in section 4 is on the page, with the value the screens use.
- [ ] Changing a value in credit reason settings or Set-up changes the Playbook row straight away, with who and when.
- [ ] Filtering to Heathrow T5 shows the airport rules and hides the ones that don't apply there.

### 5.2 Rules explain themselves where they fire

Every screen a P1 rule stops or asks shows one line under the request: what it needs, whose rule it is, where it applies, who set it, and a link.

> Needs a second person: Pret rule for every shop, set by Ruth Adeyemi. See the rule

The prototype shows this on the cash count. Shop one needs it on the order basket, the count, the receiving screen, the claim sheet, the cash count and Close the day. "See the rule" opens the rule read-only, for anyone at the shop.

When a rule couldn't be checked (3.3), the line says so: "Couldn't check the variance rule: till data is late. It will be checked when the data arrives."

### 5.3 The activity log

One log for the Playbook, readable by the Support Centre and Edify's team. Shop managers see their own shop's entries.

Each entry shows the time, the shop, the rule's sentence as it stood then, what happened (warned, asked, blocked, task created, notified, Edify acted), the person, and what they did next: gave a reason, added a photo, got approval from someone named, or carried on past a warning. Entries where Edify acted say which level it acted at.

Filters: shop, area, rule, date, and "Edify acted". Each entry links to the record it fired on, such as the count or the claim.

The log is for the people who own the rules. It doesn't appear on the day plan or the shop's screens, which only show the line in 5.2.

### 5.4 Add or change a rule through the Command Centre

Edify's team uses this for shop one. Pret's rule owner gets it later.

1. **Describe it.** "Station shops need a second person on every delivery", or "Change the safe limit at airport shops to £8,000 from Monday". Or ask: "What applies at King's Cross when closing the day?"
2. **Edify reads it back.** For a question, Edify lists the matching rules, values and schedules, and how often the rules fired last week. For a change, Edify shows the sentence and, under "How Edify reads it", the structure it will run: When, If, Then, Where, From.
3. **Edify checks against what's there.** If a rule already does exactly this, Edify says "You already have this" and adds nothing. If other rules fire at the same moment for any of the same shops, Edify lists them, each with "Replace it".
4. **Why.** An optional reason, which goes in the log.
5. **Confirm.** Nothing changes until someone confirms. Then Edify says what it did, "Added to Deliveries and credits, starting Mon 4 Jan", with "Show me".

If Edify can't tell what's meant, it asks one question: which part of the day, or what should happen, offering the effects it can do. Requests Edify can't turn into a rule are logged, so the team can see what customers ask for that rules can't do yet.

**Edify only ever runs the structure, never the words.** The readback in step 2 is the safeguard against a wrong reading, so it must be complete and plain.

**This is the largest piece of the build.** Turning words into structure needs tests on real requests before it's trusted with a control. If it puts 1 March at risk, the fallback for Edify's team is to fill in the structure directly, with the same readback, checks and confirm. That's Stefan's call with Nina.

The prototype also shows "Tested against the last 4 weeks", replaying a new rule against history. That needs the Edify record to hold history first, so it's not in this round (section 8).

**Edify can tick:**

- [ ] "Station shops need a second person on every delivery" reads back as When a delivery is confirmed, Then ask a second person, Where station shops.
- [ ] Asking for a rule that already exists adds nothing.
- [ ] Confirming with "Replace it" ticked leaves one rule, not two, and both changes are in the history.

### 5.5 Settings pages

Credit reason settings, Set-up and Day setup are designed in their own PRDs. This PRD adds three things to each:

- they read and write the same store;
- every change records who, when, why and where it was made;
- each value on them links to its Playbook row.

---

## 6. What Edify records

For the engineers. How it's stored is their decision; the business needs these.

**Every rule, value and schedule carries:** a unique reference and a version; the area and kind; the sentence; the structure (When, If, Then, Where, From, To); whether it's on and whether it's locked; who set it, when, why, and where the change was made (Playbook, Command Centre or which settings page); Pret's requirement references; and every earlier version.

**Every time a rule fires:** the rule and the version that fired; the trigger point and the record it fired on; the numbers it checked; the effect; the person; what they did next and who approved it; and whether the rule couldn't be checked, and why.

Neither can be edited after the fact. Changes add to the record (CAS-015, CRD-015).

---

## 7. How the other PRDs connect

| PRD | It owns | The Playbook owns |
| --- | --- | --- |
| Cash, first build | The cash screens and Set-up. Its limits are fixed values for this build, read from one place | The store Set-up writes to. When the rules agent is ready, the cash screens read from the store without screen changes, as the cash PRD intends. The morning email is a notify rule |
| Delivery credits | The claim screens and credit reason settings (5.13), with its history | The store credit reason settings writes to, and the Playbook rows for its thresholds |
| Recalls | The recall, its form and the per-recall block switch | The "a recall is issued" trigger and the rule that sends the recall check |
| Day plans and Day setup | Where tasks land, and the day plan rules per workflow, including the locked ones | Listing those rules and schedules read-only. "Create a task" hands the task to the day plan |
| Scheduled full counts | The count plan and its schedule | Listing the schedule read-only |

The day plans PRD asks whose time wins when Nadia moves a task at one shop and Leah then moves it for every shop (its question 9). Section 3.3 answers it for rules: the most specific Where wins, so Nadia's King's Cross time stands. Day setup should follow the same answer.

---

## 8. Not in this round

- Pret changing rules themselves. The build allows it; the permission comes later (3.7).
- Replaying a new rule against the last four weeks. It needs history in the Edify record.
- Rule health: rules that never fire, fire so often people stop reading, or keep getting overridden. It waits for the morning briefing design.
- Trigger points marked P2 and Later in 3.4.
- New trigger points or effects for other customers. The vocabulary is fixed for shop one (question 7).

---

## 9. Open questions

None of these block the build of the store, the engine or the page. Each changes a value or a rule, so we need the answer before that rule goes live.

| Question | Our working position | Who answers | Needed by |
| --- | --- | --- | --- |
| The numbers marked "To confirm" in section 4: order reason (30% or 50%), safety stock, count recount (£50, or 25% and 2 units), claim photo (over £10 or always), cash variance (£15 or £10), the airport limit, stale stock | The screens' current behaviour | Natalia, with Khyati for BFL ones | Before shop one's rules are loaded |
| Does every delivery need a second person (REC-006), and every cash count (CAS-004)? | Only at a cash handover; no second person on deliveries | Natalia | Before shop one's rules are loaded |
| Which events tell whom, in the app or by email (NTF-001)? Only the failed order and Audit's morning email are agreed | Those two only for shop one | Nina with Pret's working group | Before shop one's rules are loaded |
| The chilled-box rule raised on 10 December: what it checks and what it does | Undecided | Nina | Next design pass |
| Who at Edify loads and changes Pret's rules for shop one | Undecided | Nina | Before rules are loaded |
| When Pret takes rules over: who owns them, and does a change need sign-off? | A named owner; Ops-only for block and approval rules | Pret's working group | Before Pret gets the Command Centre flow |
| Will Pret's auditors accept rules created by asking, or do they need a form as well? | The structure allows both | Nina with Pret's working group | Before Pret gets the Command Centre flow |
| Does the cut-off submit run through the engine for shop one, or inside the ordering build? | Through the engine, so it shows in the log | Stefan with Gio | Before the estimate |
| What does wiring each P1 trigger point into main cost? | Unknown | Stefan with Gio and Dave | Before the estimate |
| Do the eight effects cover the next customer, or only Pret? | Yes, to check against one other customer | Nina | Before the vocabulary is fixed |

---

## 10. Sign-off

Edify's product and engineering sign that sections 3 to 6 are the build. Pret confirms the values in section 4.

| | Product | Engineering | Pret |
| --- | --- | --- | --- |
| Name | | | |
| Date | | | |

---

## Appendix A: Build order

1. The rule store and engine, with Where, From, precedence, versions and the activity log.
2. Pret's P1 rules loaded, and the settings pages (credit reason settings, Set-up) writing to the store.
3. The P1 trigger points, starting with the three that carry most rules: a cash count is saved, an order line changes, a delivery line arrives different.
4. The Playbook page and the line on every screen where a rule fires.
5. The Command Centre flow for Edify's team.
6. P2 trigger points, area by area.

## Appendix B: The prototype

All sites, as Leah Morgan:

- The Playbook: `/support-centre/rules`. Open a tab, then a row. `?rule=<id>` opens one rule.
- The Command Centre flow: "Add or change a rule" on the Playbook. Try "Station shops need a second person on every delivery".
- A rule explaining itself: the cash count at `/cash/count`.
- The model: `components/Pret/rules/catalogue.ts`. The language reading is demo keyword matching in `ask.ts`; the impact figures are invented.

Screenshots to add before sharing: the Playbook on Counting and stock with a row open; the Command Centre readback with a similar rule; the cash count with its rule line.

## Appendix C: Decisions so far

| Date | Decision | Who |
| --- | --- | --- |
| 10 Dec 2026 | One rules engine for every area, not one per feature | Nina with engineering |
| 10 Dec 2026 | A new rule that clashes with another is shown before saving, and needs confirming | Nina with engineering |
| 10 Dec 2026 | An activity log records rules that fired and anything Edify changed | Nina with engineering |
| 10 Dec 2026 | Customers start with rules set up from their requirements, and can change them later | Nina with engineering |
| 10 Dec 2026 | Cash rules first; forecast rules lowest | Nina with engineering |
| 22 Dec 2026 | Edify sets up all of Pret's rules for shop one. Every rule stays configurable for later | Nina |
| 22 Dec 2026 | Edify's team changes rules through the Command Centre flow in this build | Nina |
| 22 Dec 2026 | One store, several places to change it: the Playbook lists everything, settings pages change their part | Nina |
| 22 Dec 2026 | Task schedules show read-only on the Playbook, linking to Day setup | Nina |
