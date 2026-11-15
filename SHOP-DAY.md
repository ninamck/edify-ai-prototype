# Shop day

A shop's day is one list of tasks. Schedules, rules, people and Edify put tasks on it, the shop works through it, and the briefing reads it out. Checklists stop being a separate module and become the form a task carries when Edify has no screen for the job. This document sets out that model, using Pret as the worked example, so it works for any customer.

It builds on `RULES-CATALOGUE.md`, which defines the rules, values and schedules this model draws on.

## 1. What we have today

Edify schedules work in four places, and none of them knows about the others.

| Where | How it schedules | What it produces |
|---|---|---|
| Checklists (`/checklists`) | Each template has its own frequency (daily, weekly, monthly or once), one time of day, its shops and the roles assigned | Checklist instances |
| Count plan (Support Centre) | Full count day and window, key lines daily or weekly, shops on the plan | Count tasks, plus one-off counts Leah sends |
| Cash day | Worked out from the cash rules: safe float 30 minutes after opening, spot checks spread evenly through the day, each handover due 30 minutes after its time | Cash tasks |
| Orders and deliveries | Cut-offs and delivery times live in the order schedule | Deadlines, not tasks |

The shop's To do list (`/checklists/complete`) shows three different kinds of card side by side: checklist instances, count tasks and cash tasks. The morning briefing in the Feed is written copy for each role and time of day, and nothing in it comes from any of the above.

The result for Priya at 06:30: her briefing can't tell her what's due because it doesn't know, her To do list has three kinds of card that behave differently, and the order cut-off isn't on it at all.

## 2. The task

Every piece of work on a shop's day is a task, with the same parts.

| Part | Meaning | Example |
|---|---|---|
| What | A short title in the shop's words | Count Brioche and Lettuce |
| Shop | The shop it belongs to | Pret Victoria Hub |
| Due | When it's due (section 5) | By 11:00 |
| How it's done | A screen Edify has, or a checklist (section 4) | The count screen |
| Done when | What shows it's done | The count is saved |
| If missed | What happens when it's overdue (section 7) | Notify the Support Centre after an hour |
| Source | What put it there (section 3) | Leah, Support Centre |
| Why | One line the shop can read | Sold after zero yesterday |
| Needs a manager | Optional. Only a manager can complete it | Closing the day |

A task moves through five states: **coming up**, **due**, **overdue**, **done**, or **skipped** with a reason. Skipping is allowed only where the task says so. A recall check can't be skipped; a weekly key-line count during a refit can.

## 3. Four sources

| Source | Pret example | What it sets |
|---|---|---|
| A schedule | Key lines every morning; three spot checks a day at airport shops | Everything, centrally, for every shop the schedule applies to |
| A rule | "If milk, bread or bananas have no quantity an hour before cut-off, remind the shop" | A task as the rule's effect, with the rule's reason as the why |
| A person | Leah sends a one-off count of Brioche to four shops | What, which shops, due, and the why in her words |
| Edify | Stock looks wrong on Lettuce, so Edify asks the shop to count it | A task, at the level the rule allows (acts and reports, in Pret's case) |

The source always shows on the task, so the shop knows who's asking. Tapping it explains: the schedule and who set it, the rule that fired, the person who sent it, or what Edify noticed.

**Duplicates merge.** If a rule and Leah both ask for a Brioche count before 11:00, the shop sees one task with both reasons. The earlier due time wins.

## 4. How a task is done

Most of Pret's day already has a screen: the count, the cash count, receiving the delivery, reviewing the order, closing the day. A task points at that screen, and saving the screen completes the task.

Everything else is done with a **checklist**: opening checks, fridge temperatures, a recall check, an area manager's visit, a refit handover. The checklist is the form the task carries, built in the existing checklist editor.

What carries over from Checklists today:

- Question types: temperature, number, text, yes or no, rating, and repeating groups.
- Follow-up questions that appear on an answer, and photos.
- Scored audits with sections, severity and a pass mark.
- Corrective actions. A failed check raises a corrective action, which becomes a task on the shop's day with its own due time.

What changes: a checklist template no longer has its own frequency, time or roles. Those move to the schedule that puts it on the day, so there's one place to say when work happens.

## 5. Time

A task's due time comes in one of three kinds.

| Kind | Example |
|---|---|
| A clock time | Hand over at 08:30 |
| Relative to something that happens | 30 minutes after the delivery is confirmed; an hour before cut-off; 30 minutes after opening |
| A window with a deadline | The full count, with 36 hours to finish |

The events a time can be relative to: **opening**, **the delivery being confirmed**, **order cut-off** and **close**. Relative times matter most for a chain, because a high street shop that opens at 06:30 and an airport shop that opens at 04:30 get the same schedule and each gets the right time. The cash day already works like this.

Every schedule also has:

- **How often:** every day, set weekdays, weekly, the last Sunday of the month, or once.
- **From and to:** the day it starts, and optionally ends. The Christmas order schedule runs 21 December to 2 January.
- **Exceptions:** a closure in Events and closures stops that shop's tasks for the day without anyone editing a schedule. A refit is a closure. A bank holiday follows the shop's own opening hours.

## 6. Ownership

Tasks belong to the shop, so whoever is on shift sees them and can do them. "Needs a manager" marks the few that only a manager can complete, such as closing the day or approving a correction.

The record names whoever did each task, so audits still get a person. Assigning a task to one named person is left out deliberately: shifts change, and a task assigned to someone who has gone home is a task nobody does.

## 7. Missed tasks

One trigger, **a task is overdue**, handles all chasing through rules. It replaces "a count is overdue" in the rules catalogue. Pret's chasing becomes rules like:

- "A recall check overdue by 30 minutes notifies the area manager."
- "Any cash task overdue by an hour shows on the Support Centre's cash view."

Notifications follow the PDF's rule: **brief once** in the morning, **nudge** on the landing page as deadlines approach, and **interrupt** only when something has broken, such as a recall or a failed order. Nothing reaches a phone unless it can't wait.

## 8. The briefing

The briefing is the day read out. It has four parts, in this order:

1. **What needs you today:** the tasks with deadlines, and anything Edify can't do without a person.
2. **What went wrong:** problems since the last briefing, such as rules that fired, sends that failed and lines short on the ASN.
3. **What starts today:** anything new from today, such as a pack change, a new rule or a different schedule.
4. **One forecast line,** with the detail one tap away.

Every line links to its task, product or record. The four times of day the briefing component already has (morning, midday, afternoon, evening) are the same read at different points: midday drops what's done and leads with what's left before cut-off.

Priya's briefing from the PDF, line by line:

| Line | Where it comes from |
|---|---|
| Yesterday beat forecast, driven by hot drinks. Today looks like last Tuesday, with the arena event lifting the evening | Forecast line, with the event from Events and closures |
| BFL delivery at 07:00: the ASN shows two lines short | Delivery task, with the shorts as what went wrong |
| Support Centre has asked you to count Brioche and Lettuce | A task from a person |
| Order cut-off is 14:00 | The order schedule |
| Two cash spot checks today | The spot-check schedule |

Leah's and Marcus's Support Centre briefing works the same way across the estate, built from the same tasks:

| Line | Where it comes from |
|---|---|
| Overnight, three orders failed to send and two were resent | The order-failed rule firing |
| Fourteen shops didn't close cash yesterday | Close-the-day tasks overdue |
| Victoria's safe is over its limit | The safe-limit rule firing |
| Mango pots are short from BFL tomorrow | Supplier shortfall, as what starts tomorrow |

Insights stay on the dashboard. One becomes a briefing line only when someone pins it, the PDF's "if he finds himself checking it every morning, it can become a line in his briefing".

## 9. Guardrails

Too many tasks is the same problem as too many toggles: every team adds one more until the tablet shows 40 tasks before 09:00.

1. **Every new schedule shows the shop's day before and after.** For example: "Heathrow has 14 tasks between 06:00 and 09:00. This makes 15, and three land at 06:30." It's the impact preview from the rules catalogue, applied to time.
2. **Duplicates merge** (section 3).
3. **Who can add tasks** follows the same "where it applies" ladder as rules. At Pret, the Support Centre sets schedules for every shop. At a small café group, the GM sets them for their own shop.
4. **Schedule health.** Tasks that are skipped or done late most days show in the Support Centre briefing, because a schedule nobody can meet is a bad schedule, not a bad shop.

## 10. What changes on the Rules page

The Schedules section on each tab becomes a view of the day plan for that area, with a link to the full day plan for each shop type. Asking Edify to add a schedule shows the before-and-after day in the same preview as a new rule.

## 11. Open questions

| Question | Who resolves it | By when |
|---|---|---|
| Can Pret's shop managers add their own local tasks, or does everything come from the Support Centre? | Nina with Pret's working group | Walkthroughs |
| Will Pret's auditors accept checklist forms on tasks in place of standalone checklists? | Nina with Pret's working group | Walkthroughs |
| How do customers with checklists today move to the new model, with frequency and roles moving to schedules? | Gio and Dave | Before any build estimate |
| Does the briefing need a fifth part for Edify's own actions overnight, or do they belong in what went wrong? | Nina | Next design pass |
| Which events, besides opening, delivery, cut-off and close, do relative times need? | Nina, against one other customer's day | Before the model is fixed |

## 12. Build order

1. **The task model and one To do list:** one card type covering checklist instances, counts and cash tasks, sorted by due time.
2. **Schedules generate tasks,** with clock, relative and window times, plus closures stopping them.
3. **Rules and people create tasks** through the same model, with merging.
4. **The briefing reads the day:** what needs you, what went wrong, what starts, one forecast line, with every line linked.
5. **Checklist templates lose their own frequency and roles,** moving them to schedules. This step needs the migration answer from section 11.
6. **The before-and-after day preview and schedule health.**
