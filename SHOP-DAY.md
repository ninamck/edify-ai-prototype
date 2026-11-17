# Tasks and checklists

Everything a site has to do is a task, and every task is a checklist, even if it only has one step. A task can come from a template or from a sentence typed on the home screen, and it lands on a site's, a role's or a person's day with a due time. Schedules, rules, people and Edify all create tasks the same way, and the day plan lays them out in time order and re-plans them as the day changes. Templates and plain-language tasks aren't two systems: a task typed in a sentence can be saved as a template, and one step from a template can be sent on its own.

This document sets out that model for any multi-site food and beverage operator. Pret is the worked example in section 16. It builds on `RULES-CATALOGUE.md`, which defines the rules, values and schedules this model uses.

## 1. Who it's for

| Operator | What their day needs |
|---|---|
| A café group with 30 sites | Opening and closing checks, fridge temperatures, a weekly deep clean, the area manager's visit |
| A quick-service chain with franchisees | Food safety logs every few hours, menu launches sent to every site on the same day, allergen changes every franchisee must confirm they've read |
| A restaurant group with a central kitchen | Production runs at the central kitchen, deliveries checked at each restaurant, the head chef's prep lists, monthly audits |
| Any of them | Stock counts, cash, maintenance, training sign-offs, incidents and recalls |

The people sending tasks: the ops team at head office, an area manager covering 12 sites, a GM running one site, a head chef. The people doing them: whoever is on shift, the GM on the floor at 7am, a named team member, a kitchen porter closing down.

## 2. What we have today

Edify schedules work in four places, and none of them knows about the others.

| Where | How it schedules | What it produces |
|---|---|---|
| Checklists (`/checklists`) | Each template has its own frequency (daily, weekly, monthly or once), one time of day, its sites and the roles assigned | Checklist instances |
| Count plan (Pret prototype) | Full count day and window, key lines daily or weekly | Count tasks, plus one-off counts head office sends |
| Cash day (Pret prototype) | Worked out from the cash rules: safe float 30 minutes after opening, spot checks spread through the day, handovers | Cash tasks |
| Orders and deliveries | Cut-offs and delivery times live in the order schedule | Deadlines, not tasks |

The To do list (`/checklists/complete`) shows three different kinds of card side by side. The morning briefing in the Feed is written copy for each role and time of day, and nothing in it comes from any of the above. Sending a one-off task means building a checklist template first.

## 3. One model: template, task, steps

| Thing | What it is |
|---|---|
| **Template** | A saved checklist: a title, its steps, and optional sections. Built in the checklist editor, saved from a task someone typed, copied from another site, or from Edify's starter packs |
| **Task** | A template, or a typed request, landing on someone's day: who, due when, where it came from, and its steps |
| **Step** | One thing to do or check, with its type (section 4), whether it's required, whether it needs a photo, and its follow-ups (section 5) |

A single task is a checklist with one step. A checklist is a task with many. Both behave identically everywhere: on the day plan, in the briefing, in reporting and in the record.

**Send all of it, or part of it.** From any template you can send:

- the **whole checklist**, such as Opening checks, 18 steps
- **one section**, such as the Fridges section of the monthly audit
- **one step**, such as "Calibrate the probe" from Opening checks

A step keeps its follow-ups, photo rules and corrective action wherever it goes. A repeating group, such as one row per fridge, goes as a whole.

**Templates are versioned.** Changing a template changes future tasks. A task already sent keeps the version it was sent with, so the record shows exactly what the site was asked to do.

## 4. Step types

Today's checklist types carry over, and two are new.

| Type | Example |
|---|---|
| Yes or no | Are all fridge door seals intact? |
| Number, with an expected range | How many portions of soup are left? |
| Temperature, with limits | Walk-in fridge temperature, 0 to 5°C |
| Text | Anything to hand over to the next shift? |
| Photo | Photo of the display at opening |
| Rating | Overall cleanliness: great, average, urgent |
| Choose from a list | Which supplier delivered? |
| Repeating group | One row per fridge: name, temperature, door seal |
| **Read and confirm** (new) | Read the new allergen card for the chicken wrap and confirm |
| **Do it in Edify** (new) | Do the stock count. Receive the delivery. Count the till. Log waste. Run the production batch |

**"Do it in Edify" is what lets checklists run across the whole product.** The step opens a screen Edify already has, and saving that screen completes the step. An opening checklist can include "Receive the delivery" and "Count the safe" alongside the fridge checks, and a site's day becomes one list rather than a checklist module beside a stock module beside a cash module.

## 5. Follow-ups are rules inside a checklist

A follow-up uses the same when, if and then as the rules catalogue, scoped to one step.

| Part | Inside a checklist |
|---|---|
| When | A step is answered |
| If | The answer equals, is more than, is less than, contains, is ticked or isn't ticked |
| Then | Show another step; ask for a photo or a note; raise a corrective task; notify someone; fail the audit if the step is critical |

**A corrective action is a task.** "Door seal split" raises a task to the GM, due in 48 hours, linked to the step that failed, with a photo required to close it. It appears on the GM's day plan like any other task, and the original checklist shows it as open until it's done.

## 6. Who does it

A task goes to one of three kinds of recipient.

| Recipient | Who sees it | Typical source |
|---|---|---|
| A site | Whoever is on shift at that site | Schedules and rules, by default |
| A role at one or more sites | Anyone in that role at those sites, such as every GM in the North area | Head office, area managers |
| Named people | Those people only | Anyone sending a one-off |

"Needs a manager" is optional on any task: anyone can do the steps, but only a manager can sign it off.

**A named person's task falls back to the site** if they aren't on shift when it's due, or haven't started it by the due time. Where the customer doesn't run rotas in Edify, the task is visible to the whole site from the start. The sender is told: "Sam isn't on shift today, so the fridge seal check went to Shoreditch." Shifts change, and a task waiting for someone who has gone home is a task nobody does. The record always names whoever did it.

## 7. How a task arrives

| Source | Example | What sets it |
|---|---|---|
| A schedule | Weekly deep clean, every site, every Monday by 10:00 | Head office or the GM, once |
| A rule | Fridge over 8°C at two checks in a row raises a task to the GM | The rule's effect, with the rule's reason as the why |
| Asking, in plain language | "Send a task to Sam, Jo and the Islington team" | Anyone, from the home screen (section 8) |
| From a template | The area manager opens Store visit and taps Assign | Anyone, from the checklist screen (section 9) |
| Edify | Stock looks wrong on lettuce, so Edify asks the site to count it | Edify, at the level the rules allow |

The source always shows on the task, so the site knows who's asking and why. **Duplicates merge:** if a rule and the area manager both ask the same site to count lettuce by 11:00, the site sees one task with both reasons, and the earlier due time wins.

## 8. Creating a task by asking

Anyone can create a task from the home screen by saying what they want. Edify drafts it, asks only for what's missing, and nothing is sent until the sender confirms.

The confirm card always shows:

- **Who:** the people, roles and sites Edify resolved. If a name matches two people, it asks which.
- **What:** the title and the steps Edify drafted. The sender can add, remove or reword steps, and switch photos, follow-ups and "needs a manager" on or off.
- **When:** the due day and time, or the repeat if it's a schedule.
- **A template match:** if a template already covers it, Edify offers to use it instead.
- **Similar open tasks:** if the same recipients already have something like this due, Edify offers to merge.
- **Their day:** what this adds to each recipient's day, such as "Sam has 3 tasks before 12:00; this makes 4".

After sending, Edify offers to save it as a template.

### A one-off task to named people

> **Sender:** Send a task to Sam, Jo and the Islington team
>
> **Edify:** What do you want them to do?
>
> **Sender:** Check the walk-in fridge door seals and photo any that are split
>
> **Edify:** When by? *Today 17:00 · Tomorrow 12:00 · Pick a time*
>
> **Sender:** Tomorrow before lunch

Edify's draft:

| | |
|---|---|
| Who | Sam Patel (Shoreditch), Jo King (Shoreditch), Islington (whoever is on shift) |
| Task | Check the walk-in fridge door seals |
| Step | Are all door seals intact? Yes or no. If no: photo required, and raise a maintenance task to the GM due in 48 hours |
| Due | Tue 17 Nov, 11:30 |
| Template | "Walk-in fridge check" has this step and four more. *Use the template · Just this step* |
| Their day | Sam: 3 tasks before 12:00, this makes 4. Islington: 6, this makes 7 |

The sender confirms. Sam and Jo see it on Islington's day plan, marked for them, and the sender sees it under Sent.

### A whole checklist on a schedule

> **Sender:** Every Monday, every site does the weekly deep clean by 10am

Edify finds the Weekly deep clean template (14 steps, needs a manager), and drafts a schedule: every site (32), every Monday from 23 November, due 10:00, sent to the site. It shows the busiest site's Monday morning going from 8 tasks to 9 before 10:00. The sender confirms, and the schedule appears under Schedules on the Rules page.

### One step from a template

> **Sender:** Ask King's Cross to do the probe calibration from the opening checks today

Edify sends one step from Opening checks: "Calibrate the probe in boiling water. Does it read 99 to 101°C?" The step keeps its follow-up: if it reads outside that range, a photo is required and a task goes to the GM to replace the probe. Due today at 14:00 unless the sender changes it.

## 9. Creating from the checklist screen

The checklist screen stays the place to build and edit templates: steps, sections, types, follow-ups, scoring and corrective actions. Its Assign button opens the same confirm card as asking, and the sender can fill it in by typing ("the Islington and Angel teams, every Friday at close") or by picking. A template no longer has its own frequency, time or roles: those belong to the task or schedule that sends it, so there's one place to say when work happens.

## 10. Time

A task's due time comes in one of three kinds.

| Kind | Example |
|---|---|
| A clock time | Hand over at 08:30 |
| Relative to something that happens | 30 minutes after opening; an hour before order cut-off; 30 minutes after the delivery is confirmed; at close |
| A window with a deadline | The monthly stock count, with 36 hours to finish |

Relative times matter most for a chain. A high street site opening at 06:30 and an airport site opening at 04:30 get the same schedule, and each gets the right time.

Every schedule also has:

- **How often:** every day, set weekdays, weekly, a day of the month (the last Sunday, the 1st), or once.
- **From and to:** the day it starts, and optionally ends, such as a Christmas schedule from 21 December to 2 January.
- **Exceptions:** a closure entered in Events and closures stops that site's tasks for the day without anyone editing a schedule. A refit is a closure. Bank holidays follow the site's own opening hours.

## 11. Doing it

**One day plan.** Everything a shop has to do today sits on one plan in time order: tasks, checklists, counts, cash, deliveries and the order. Each row shows the title, who asked, when and progress ("2 of 6 steps"). Late work leads. Section 13 covers how the plan changes during the day.

**The checklist screen.** Opening a task shows its steps. Follow-ups appear as answers trigger them, photos are taken in place, and "Do it in Edify" steps open their screen and tick themselves when saved. A one-step task is the same screen with one step.

**Progress goes back to the sender.** The Sent view shows each task by recipient: done, in progress or overdue, with the answers, photos and corrective actions raised. The sender can nudge, change the due time or cancel, and recipients see the change.

## 12. Missed tasks and notifications

One trigger, **a task is overdue**, handles all chasing through rules. For example:

- "A food safety task overdue by 30 minutes notifies the area manager."
- "Any task overdue at close shows in tomorrow's briefing for head office."

Notifications follow one rule: **brief once** at the start of the shift, **nudge** on the day plan as deadlines approach, and **interrupt** only when something can't wait, such as a recall, a failed temperature check or a failed order. Nothing reaches a phone otherwise.

## 13. The day plan

A shop doesn't get a briefing and a list. It gets one day plan, and the top of the plan is the briefing: a headline about now, a short paragraph, and sales so far, the next rush and the order cut-off.

**Edify plans the day before the shop opens.** It lays out every task against the clock, the rota and the busiest times, and moves anything that can be done earlier out of the rushes. A task for no one in particular goes to whoever runs the shop at that time.

**It re-plans when something happens.** Each event changes the plan in ways a good manager would:

- **Sales running ahead:** add a bake for someone on shift, ask the hub for more on the next run, move a count Edify set out of the busy hour (but never past the order), raise tomorrow's suggested order.
- **Sales running behind:** ask the hub for less, pull work forward while the shop is quiet, lower the order.
- **A recall:** put it at the top, give the manager's next task to someone else on shift, take the product off the next hub run.

**Every change is listed under what caused it, with undo.** Undoing puts the plan back. A late delivery, a missed task or a rule that fires is the same kind of event.

The plan is grouped as Now, Next, Later on your shift, After you and Later this week. The email at the start of the shift is a snapshot of the plan, with a link back to the live one. An area manager and head office get a briefing, not a plan, because they don't work through a list: the estate, where almost everything is green and only the exceptions show.

Insights stay on the dashboard. One becomes a line on the plan or a briefing only when someone pins it.

## 14. Guardrails

Too many tasks is the same problem as too many toggles: every team adds one more until the tablet shows 40 tasks before 09:00.

1. **Every new task or schedule shows the recipient's day before and after.** It's the impact preview from the rules catalogue, applied to time.
2. **Duplicates merge** (section 7).
3. **Who can send to whom** follows the same "where it applies" ladder as rules. A GM sends to their own team. An area manager sends to their sites. Head office sends to every site, including franchise sites.
4. **Schedule health.** Tasks skipped or done late at most sites show in head office's briefing, because a schedule nobody can meet is a bad schedule, not a bad site.

## 15. What changes on the Rules page

The Schedules section on each tab becomes a view of the schedules for that area, with a link to the full day for each type of site. A schedule created by asking (section 8) appears there straight away.

## 16. Pret worked example

| Pret need | In this model |
|---|---|
| Key lines counted every morning (CNT-001) | A schedule sending a one-step task, "Do it in Edify: count the key lines", to every shop on the plan |
| Monthly full count, 36 hours to finish (CNT-001) | A schedule with a window |
| Spot checks, handovers and collections (CAS-001, CAS-005, CAS-011) | Schedules with clock or relative times by shop type, each a "Do it in Edify" step |
| Remind the shop if essentials have no quantity an hour before cut-off (ORD-017) | A rule creating a task, relative to cut-off |
| Recall check at every affected shop (CNT-005, INV-022) | A rule creating a checklist task that can't be skipped, sent to the shop and interrupting |
| Leah sends a one-off count of Brioche and Lettuce | Asking: "Count Brioche and Lettuce at Victoria and King's Cross by 11:00" |
| Edify asks a shop to count a line when stock looks wrong (CNT-004) | Edify as the source |
| Tasks belong to the shop, whoever is on shift (UX-001) | The default recipient for schedules and rules |

Priya's briefing from the PDF, line by line:

| Line | Where it comes from |
|---|---|
| Yesterday beat forecast, driven by hot drinks. Today looks like last Tuesday, with the arena event lifting the evening | The forecast line, with the event from Events and closures |
| BFL delivery at 07:00: the ASN shows two lines short | The delivery task, with the shorts as what went wrong |
| Support Centre has asked you to count Brioche and Lettuce | A task from a person |
| Order cut-off is 14:00 | The order schedule |
| Two cash spot checks today | The spot-check schedule |

## 17. Decided

- **Franchisors can send operational tasks to franchise sites,** not only "read and confirm". The same "where it applies" ladder sets which sites each person can reach.
- **Without a rota in Edify, a named person's task is visible to the whole site** and anyone there can do it. The named person still sees it first on their own list.
- **Site tasks work offline.** Steps, photos and answers save on the device and send when the connection returns. The record keeps the time each step was done, not the time it synced.

## 18. Open questions

| Question | Who resolves it | By when |
|---|---|---|
| Does a named person's task fall back at the due time, or when they haven't started a set time before it? | Nina | Next design pass |
| How do today's checklist customers move across without anything changing for their staff on day one? | Gio and Dave | Before any build estimate |
| Will Pret's auditors accept checklist tasks in place of standalone checklists? | Nina with Pret's working group | Walkthroughs |
| Which day plan changes can Edify make on its own (move, give to someone else, change a hub run, change the order), and which need a manager to accept? | Nina with Pret's working group | Day plan walk |
| Which events, besides opening, delivery, cut-off and close, do relative times need? | Nina, against two customers' days | Before the model is fixed |

## 19. Build order

1. **The task model with steps, and one day plan** covering today's checklist instances, count tasks, cash tasks, deliveries and the order, in time order.
2. **Templates as saved tasks,** with sending the whole checklist, a section or one step, and versioning. Today's templates move across here: each template's frequency, time, sites and roles become a schedule automatically, so nothing changes for staff.
3. **"Do it in Edify" and "read and confirm" steps.**
4. **Creating a task by asking,** with the confirm card, template matching, "save as a template", and the Sent view.
5. **Schedules generate tasks,** with clock, relative and window times, and closures stopping them.
6. **Recipients:** roles, named people and the fallback to the site.
7. **Rules create tasks,** with merging.
8. **The day plan re-plans itself,** starting with keeping the rushes clear, then sales pace and recalls, each change listed with undo.
9. **The day-load preview and schedule health.**
