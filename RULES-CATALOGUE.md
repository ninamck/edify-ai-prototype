# Rules catalogue

Rules in Edify are data built from a vocabulary every customer shares. Pret's rules are Pret's values in that vocabulary: another customer gets the same trigger points and effects with its own numbers, and never sees Pret's. People create and find rules by describing them in their own words. Edify turns the words into a structured rule, shows the sentence and what it would have done, and only runs the structure once someone confirms.

The prototype shows this at **Support Centre → Rules** (`/support-centre/rules`). The data behind it is `components/Pret/rules/catalogue.ts`.

## 1. Three building blocks

| Block | What it is | Pret example |
|---|---|---|
| Rule | When something happens, if a condition holds, Edify checks or acts | A cash count more than £20 out needs a reason |
| Value | A number or choice Edify works with | Till float £100 at station shops |
| Schedule | A recurring time that creates tasks or sets a deadline | Full count on the last Sunday of the month |

Three things look like settings but aren't, and stay out of the Rules page:

- **Reference data** describes a shop, product or supplier, so it lives on that record: product routes, ranges, Hub-to-Spoke links, count locations and routes, Spoke order templates, the product rota, restricted order days, channels, credit and waste reasons, comparable dates, events, transfer templates, supplier constraints and new-product analogues. These are 17 lists in the requirements.
- **Modules** are switched on or off per customer, such as petty cash, which Pret doesn't use (CAS-012).
- **Platform setup** happens once with Edify: roles and access (SEC-001, including who sees in-progress counts, CNT-013), notification channels, market settings such as currency, tax and calendar (NFR-003, FOR-018), retention (NFR-004), the Hub ordering view (HUB-004), the forecast interval (FOR-003), the top-N size (INV-011) and the accuracy measure (FOR-016).

## 2. The shape of a rule

Every rule has six parts.

| Part | Meaning |
|---|---|
| When | A trigger point in an existing workflow (section 3) |
| If | An optional condition (section 4) |
| Then | One or more effects (section 5) |
| Where | Every shop, a market, a type of shop, one shop, a supplier or a group of items |
| From | The day it starts, and optionally the day it ends |
| Who and why | Who set it and the reason, written to the Edify record |

Values and schedules use the same Where, From, and Who and why.

**The most specific Where wins when two rules do the same thing at the same moment.** A Heathrow T5 rule beats the airport rule, which beats the every-shop rule, so airport shops ask for a reason over £25 while everyone else asks over £20. That's how cash rules work today. Where two rules at the same level fire at the same moment, both apply. If their effects clash, the stricter one wins: block beats need approval, which beats ask for a reason, which beats warn.

## 3. Trigger points (When)

These are the moments in Edify's workflows a rule can attach to. Each one is an event the engineers wire into an existing workflow once, for every customer.

| Area | Trigger point |
|---|---|
| Forecast | A manager changes a forecast |
| Ordering | Someone changes an order line |
| Ordering | An order is due (a set time before cut-off) |
| Ordering | An order reaches cut-off |
| Ordering | An order fails to reach the supplier |
| Counting and stock | A count is saved |
| Counting and stock | A count is overdue |
| Counting and stock | Stock looks wrong (sold after zero, negative, short for production) |
| Counting and stock | A recall is issued |
| Counting and stock | The month closes |
| Counting and stock | Someone corrects a saved record |
| Deliveries and credits | A delivery is confirmed |
| Deliveries and credits | A delivery line arrives different |
| Deliveries and credits | A credit claim is submitted |
| Deliveries and credits | A credit claim reaches an age |
| Transfers | A transfer is sent |
| Cash | A cash count is saved |
| Cash | A shop starts closing the day |
| Cash | Till activity matches a pattern |
| Cash | The cash in a safe goes up |

## 4. Conditions (If)

- An amount, percentage or number of units
- Compared with Edify's suggestion, the forecast, the expected figure or the last count
- The reason chosen (damaged, quality, short life, and so on)
- The item group (dairy, chilled, frozen, fresh, ambient)
- An age or a time (open for 7 days, an hour before cut-off, after cut-off)
- How fresh the data is (till data more than 20 minutes old)
- A count of events in a window (five no-sale opens in an hour)
- The same person (created and approved by one person)

## 5. Effects (Then)

| Effect | What happens |
|---|---|
| Warn | The person sees a warning and can carry on |
| Ask for a reason, a photo or a reading | They can't save without it |
| Ask a second person | Someone else confirms, never the same person (SEC-002 is built in) |
| Need approval | A named role approves before it takes effect |
| Block | It can't happen |
| Create a task | A task lands on a shop's or the Support Centre's To do |
| Notify | A named role is told, with escalation after a set time |
| Let Edify do it | Edify acts, at one of three levels |

The three levels for "Let Edify do it" are the autonomy setting from the vision document:

- **Edify suggests, a person acts**, such as suggesting an extra collection when a safe is over its limit.
- **Edify acts unless someone steps in**, such as submitting orders at cut-off.
- **Edify acts and reports it**, such as sending claims to BFL as they're submitted.

## 6. Pret's rules

| Rule in Pret's words | When | If | Then | Where | Requirements |
|---|---|---|---|---|---|
| A manager's forecast change of more than 20% needs Ops approval by 12:00 the day before | A manager changes a forecast | Change over 20% | Need approval: Ops | Every shop | FOR-015 |
| Changing a suggested quantity by more than 30% needs a reason | Order line changed | Over 30% from the suggestion | Ask for a reason | Every shop | SUG-004 |
| Ordering more than 3 times the suggestion needs the shop manager's approval | Order line changed | Over 3 times the suggestion | Need approval: shop manager | Every shop | ORD-007 |
| Ordering more than 10 times the suggestion is blocked | Order line changed | Over 10 times the suggestion | Block | Every shop | ORD-007 |
| If milk, bread or bananas have no quantity an hour before cut-off, remind the shop | Order due | Essentials at zero | Create a task | Every shop | ORD-017 |
| If stock, the forecast or a delivery has changed by more than 10% since someone last looked, ask the shop to review | Order due | Inputs changed over 10% | Create a task | Every shop | SUG-013 |
| At cut-off, Edify submits every order: the manager's draft if there is one, otherwise the latest suggestion | Order reaches cut-off | | Let Edify do it: acts unless someone steps in | Every shop | SUG-005, SUG-016 |
| After cut-off, shops can still add frozen lines. Fresh lines are blocked | Order line changed | After cut-off, fresh line | Block | Every shop | ORD-006 |
| If an order fails to reach BFL, Edify retries and tells the supply chain team after 15 minutes | Order fails to send | Still failing at 15 minutes | Let Edify do it: acts and reports; Notify | Every shop | ORD-014, ORD-018, NTF-001 |
| A line counted more than £50 out needs a second person to recount it | Count saved | Line over £50 out | Ask a second person | Station and airport shops | INV-012, CNT-011 |
| When stock looks wrong, Edify asks the shop to count that line | Stock looks wrong | | Let Edify do it: acts and reports | Every shop | CNT-004 |
| Corrections to a saved count, cash count or delivery need the shop manager's approval, never from the person who made the change | Record corrected | | Need approval: shop manager | Every shop | CNT-012, CAS-015, REC-005, SEC-002 |
| When a recall is issued, send every affected shop a recall check, and block ordering at those shops if the recall asks | Recall issued | | Create a task; Block, if the recall asks | Every shop | INV-022, CNT-005 |
| After the month closes, stock changes are blocked until Ops reopens the period | Month closes | | Block; Need approval: Ops to reopen | Every shop | INV-023 |
| Shops more than £500 out at month end go on the close list | Month closes | Over £500 out | Notify: Support Centre | Every shop | INV-024 |
| Every delivery needs a second person to check it | Delivery confirmed | | Ask a second person | Every shop | REC-006, SEC-002 |
| A damaged, quality or short-life claim worth over £10 needs a photo | Delivery line different | Those reasons, over £10 | Ask for a photo | Every shop | CRD-017, CRD-004, CRD-003 |
| Edify sends claims to BFL as soon as they're submitted | Claim submitted | | Let Edify do it: acts and reports | Every shop | CRD-006 |
| Claims open for 7 days notify the supply chain team; at 14 days, the manager | Claim reaches an age | 7 days, then 14 | Notify | Every shop | CRD-012, CRD-009 |
| Transfers of chilled items need the temperature and the receiving shop's confirmation | Transfer sent | Item is chilled | Ask for a reading; Ask a second person | Every shop | TRF-010 |
| Every cash count needs a second person | Cash count saved | | Ask a second person | Every shop | CAS-004, SEC-002 |
| A cash count more than £5 out is flagged; more than £20 needs a reason | Cash count saved | Over £5, then £20 | Warn; Ask for a reason | Every shop | CAS-007, CAS-019 |
| Airport shops: a reason is needed over £25, from 17 November | Cash count saved | Over £25 | Ask for a reason | Airport shops | CAS-019 |
| Closing with cash tasks missing is blocked at airport and station shops; high street shops close with a reason | Close started | A cash task is open | Block; Ask for a reason | Every shop | CAS-013 |
| If till data is more than 20 minutes late, the count goes ahead and reconciles later | Cash count saved | Data over 20 minutes old | Warn | Every shop | CAS-016 |
| Five or more no-sale opens at one till within an hour alert the cash office | Till pattern | Five in an hour | Notify: cash office | Every shop | CAS-020 |
| If a safe holds more than its limit, Edify suggests an extra collection | Cash in a safe goes up | Over its limit | Let Edify do it: suggests | Every shop | CAS-018, CAS-011 |

## 7. Pret's values and schedules

| Type | In Pret's words | Where | Requirements |
|---|---|---|---|
| Value | Orders and production use the manager's forecast where there is one, otherwise Edify's | Every shop | FOR-014, FOR-021 |
| Value | Days with a closure or one-off event are left out of three-week averages | Every shop | FOR-023 |
| Value | Safety stock: one day's use on chilled lines, three days on ambient | Every shop | SUG-001, TRF-002 |
| Value | Shops can order up to 7 days ahead | Every shop | ORD-004 |
| Value | Shops can ask for stock from shops within 2 miles or in the same Hub group | Every shop | TRF-001 |
| Value | Till and safe floats | By shop type | CAS-007, CAS-019 |
| Value | Safe limit and most in one outer bag | By shop type | CAS-011, CAS-019 |
| Value | Tenders taken | By shop type | CAS-006 |
| Schedule | Hubs see the approved next-day forecast by 15:00 | Hubs | HUB-005 |
| Schedule | Order on day 1 for day 3, every day, by 14:00 (time to confirm with BFL); weekend-closed shops order Friday for Monday and Tuesday | Every shop | ORD-016 |
| Schedule | Christmas order schedule, 21 December to 2 January | Every shop | ORD-016 |
| Schedule | Full count on the last Sunday of the month, 36 hours to finish | Every shop | CNT-001 |
| Schedule | Key lines: six every day, three once a week | Every shop | CNT-001 |
| Schedule | Spot checks: three a day at airport shops, two elsewhere | By shop type | CAS-005, CAS-019 |
| Schedule | Handovers | Airport and station shops | CAS-001 |
| Schedule | Collection days | By shop type | CAS-011 |

Of the 37 settings and switches found in the requirements, 35 map to the catalogue. The other two aren't rules: who sees in-progress counts is a permission (CNT-013), and petty cash is a module (CAS-012).

## 8. Guardrails

These are what stop rules piling up into something nobody can manage.

1. **Specific beats general**, and the stricter effect wins at the same level (section 2).
2. **Similar and conflicting rules show before anyone confirms.** Any rule on the same trigger for any of the same shops appears with "Replace it" or keep both. If an existing rule already does exactly this, Edify says so and adds nothing.
3. **Every new rule shows its impact first.** Edify replays it against the last four weeks of the Edify record: how often it would have fired, how many times per shop per week, and where most. The prototype uses demo figures.
4. **Who can create which effect.** For example, only Ops can create a block or a need-approval rule. Shop managers can see rules but not change them.
5. **Every rule explains itself where it fires.** For example, the cash count screen says "Needs a second person: Pret rule for every shop, set by Ruth Adeyemi" and links to the rule.
6. **Rule health.** The Support Centre briefing lists rules that never fire, rules that fire so often people stop reading them, and rules people keep overriding. This waits for the morning briefing design.

## 9. Open questions

| Question | Who resolves it | By when |
|---|---|---|
| Will Pret's auditors accept asking as the main way to create controls, or do they need a form as well? The structured rule underneath allows both | Nina with Pret's working group | Before the walkthroughs |
| What does wiring each trigger point into main cost? | Gio and Dave | Before the estimate goes to Pret |
| Do the eight effects cover the next customer, or only Pret? | Nina, against one other customer's needs | Before the vocabulary is fixed |
| Where do reference data edits live? Product routes and Hub supply have no home since the Settings page went | Nina | Next design pass |
| Impact figures in the prototype are invented. The real replay needs the Edify record | Gio and Dave | With the record |

## 10. Build order for the trial

1. **The rule store and evaluator,** with Where, From, precedence and the Edify record entry each time a rule fires.
2. **The three trigger points the trial leans on most:** a cash count is saved, an order line changes, and a delivery line arrives different. Between them they carry 9 of Pret's rules.
3. **The Rules page,** read-only, with tabs by area, search and the shop filter.
4. **Asking to create or change a rule** through the Command Centre: the draft, similar rules and confirm.
5. **The rest of the trigger points,** area by area.
6. **Impact replay and rule health,** once the Edify record holds enough history.
