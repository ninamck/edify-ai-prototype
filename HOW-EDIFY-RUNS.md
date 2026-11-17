# How Edify runs your business

Every company runs its shops its own way, and today Edify holds that way in a dozen places that were each built differently: 43 module switches only Edify staff can flip, around 40 tables of values, seven separate schedule models, six roles fixed in code and a long tail of numbers nobody outside engineering can see. This document sets out one frame for all of it.

Three ideas carry the frame. Anything added to Edify, whether a module, an agent or a site, arrives working and asks only what it can't run without. Every rule, value and routine sits in the same wrapper and can be found in one place. Edify works out whatever the data can answer, so a company only decides what only it can decide. Over time, a company's rules become what makes Edify theirs: the product is the same for everyone, and the rules are the customisation.

`RULES-CATALOGUE.md` stays the detailed design for controls, values and schedules, and `SHOP-DAY.md` for tasks and the day plan. This document sits above both.

**The target, to test with customers:** a 20-site café chain goes live with fewer than 15 decisions, and nobody opens a settings page month to month to keep Edify right.

## 1. What main has today

Main has plenty of configuration and no frame for it. Each module invented its own shape, so nothing can be found in one place, nothing explains itself and almost nothing remembers why it was set.

| Kind | What exists | Who can change it |
|---|---|---|
| Module switches | 43 per company. A new company gets every module except a fixed list, so any module added later is on by default unless someone remembers to exclude it | Edify staff only |
| Roles | Six fixed roles and 132 permissions, changed only through code (57 migrations so far), plus 16 extra rights a Manager can be given | Engineers for roles, customer admins for the extras |
| Rules | Four rule types written as a sentence, turned into structure and versioned: order approval, ordering rules, invoice variance, supplier invoice-reading guidance. Also checklist follow-ups, bench rules, POS discount to waste and storage area placement | Customers |
| Values | Par levels, minimum order, batch sizes, margin targets, shelf life, closing ranges, site toggles, price-update policy, across about 40 tables | Mostly customers, some API or database only |
| Schedules | Supplier cut-offs, recurring orders, checklists, report schedules, hub cut-offs, catering cut-offs and workflow hours. Seven models, none shared | Customers |
| Notifications | 11 in-app types with no preferences. Report schedules email their owner. An overdue checklist tells nobody at the customer | Nobody |
| AI | About 45 global settings, including invoice-matching tolerances, with one value for every customer. The AI never writes on its own, and its proposals expire after 30 days | Edify staff only |
| Connections | POS, Xero, rota, Shopify, supplier integrations, single sign-on. Some only exist in the database | Mixed |

Five problems run through all of it.

**No inheritance.** Site currency is copied from the company once. Site timezone defaults to London rather than to the company. The only real company-to-supplier override is price updates.

**Duplication that drifts.** Timezone lives in four places, and a code comment notes the company value contradicts its own sites on a third of companies. Lead time is set in five places, while predictive ordering already works it out from history. Week start is set in two places and hard-coded as Monday in a third. Price-change policy is stored twice. Central production is modelled twice.

**No history.** Only AI settings keep a change log. Nothing outside production routing and prices has a start date. Turning a module off deletes it, so there's no record it was ever on.

**Hard-coded behaviour customers would want to vary.** Pickl KSA's tax codes are tied to its company ID. A Swedish central production invoice export lives in the code. Waste has two different spike rules (five times the 90-day median, and twice the last four same weekdays). The stocktake anomaly check runs only in the browser. Predictive ordering assumes 5 days of cover and a 2-day lead time. The sales vs labour week always starts on Monday.

**Gaps between screen and server.** Customer admins can change the landing page and AI bench allocation through the backend, though only Edify staff see those settings.

Main also holds the starting points. The four versioned rule types already work the way this document wants everything to work. Report schedules have an owner, a timezone, pausing, a guard before each run and a failure streak, which is most of what a routine needs. Checklist follow-ups are a real condition and action.

The full list is in the appendix.

## 2. The nine kinds

Everything a company configures answers one of nine questions.

| Kind | The question | Examples | Detailed in |
|---|---|---|---|
| Controls | What must happen, or be checked, when something happens? | A cash count over £20 out needs a reason. Orders over £2,000 need approval | `RULES-CATALOGUE.md` |
| Values | What numbers does Edify work with? | Par, till float, minimum order, safety stock, margin target | `RULES-CATALOGUE.md` |
| Rhythms | When do things happen? | Order cut-offs, the monthly full count, the 07:00 report, a recurring order | `RULES-CATALOGUE.md`, `SHOP-DAY.md` |
| Attention | Who hears about what, and how loudly? | A recall interrupts. An overdue count goes in the briefing | `SHOP-DAY.md` section 12 |
| Autonomy | What may Edify do without asking? | Submit orders at cut-off. Move a count out of the lunch rush. Send claims to the supplier | `RULES-CATALOGUE.md` section 5 |
| Access | Who can do what, and where? | Area managers approve corrections for their sites | Not yet designed |
| Shape | Which parts of Edify are switched on? | Production, petty cash, the rota agent | Not yet designed |
| Facts and mappings | What exists, and how does it connect? | POS items to recipes, supplier products, Xero codes, hub links | Not yet designed |
| Connections | Which outside systems does Edify talk to? | POS, Xero, rota, supplier ordering | Not yet designed |

Controls, values, rhythms, attention and autonomy are behaviour: they change what Edify does. Access, shape, facts and connections are setup: they change what Edify knows and who can use it. Behaviour goes through the full wrapper in section 3. Setup uses the parts that apply (where, owner, who and why, history) and lives on its own records, because a POS mapping is data about a product, not a choice about how to run a shop.

Hard-coded behaviour isn't a tenth kind. Every hard-coded number that affects a customer becomes either an Edify default the customer can change or something Edify keeps fixed, shown so people know why.

## 3. One wrapper, four sources

Every piece of behaviour carries the same wrapper, whatever its kind. The contents differ (a control has a trigger and an effect, a value has a number, a rhythm has a time), but the wrapper doesn't.

| Part | Meaning |
|---|---|
| What | The sentence a person would say, and the structure Edify runs |
| Where | Every site, a brand, an area, a type of site, one site, a supplier or a group of items |
| From and until | The day it starts and, optionally, ends. Christmas schedules and trials end on their own |
| Lock | Whether levels below can change it (section 4) |
| Owner | The role responsible for it. Rule health goes to them |
| Who and why | Who last changed it and the reason, kept for every version |
| Source | Where the value came from (below) |
| Status | Draft, scheduled, on or paused |
| Health | How often it fires, how often people override it, and whether the data still agrees with it |

Each value or rule comes from one of four sources.

**Edify fixed.** Nobody can change it, because it's legal, safety-critical or protects the data. The 14 allergens, "the person who made a change can't approve it", and record retention are examples. These still show, labelled, so nobody wonders why Edify won't budge.

**Edify default.** What Edify does unless a company decides otherwise. Today these are hidden in code. In the frame they appear as entries labelled "Edify default", so a company can see everything that's running.

**Learned.** Edify works the value out from the company's own data and keeps it up to date, within limits a person sets. Lead time from deliveries, par from usage, and daily production quantities from till sales are examples.

**Set by a person.** Someone decided it, and the wrapper says who and why. Setting a value that Edify would otherwise learn pins it: Edify stops changing it, and flags it when the data drifts well away from it.

When more than one applies, Edify fixed always wins. Otherwise, a value set by a person beats a learned value, which beats an Edify default. Between two values set by people, the most specific Where wins, and at the same level the stricter effect wins, as `RULES-CATALOGUE.md` section 2 sets out.

## 4. Owners, the ladder and locks

**Every area has an owner, and the owner is a choice, not a fixed role.** One company gives everything to its ops director. Another gives cash to Finance, ordering to Ops and food safety to its technical team. A third lets area managers own their sites within central limits, and a fourth pays Edify's onboarding team to look after it all. The frame supports each of these. Anything without an owner falls to the company admin, so nothing is ownerless.

The owner gets the rule health for their area in their briefing, approves changes others propose, and is the name shown when someone asks why a rule exists.

**The ladder runs Edify, company, brand, area or type of site, site.** Attention and autonomy can go one step further, to a role or a person, because how loudly a GM wants to hear about late deliveries is closer to a preference than a control.

**Each rule carries a lock that says what the levels below can do with it.**

- **Locked.** Levels below can't change it. Food safety controls at a franchisor are the usual case.
- **Tighten only.** Levels below can make it stricter but not looser. Heathrow can ask for a reason over £15 when the company says £20, but can't move it to £30.
- **Free.** Levels below can set their own. Par levels are the usual case.

**Locks and permissions answer different questions.** The lock says what can be changed at a level. The permission says who can make that change. Neither works alone: permissions without locks let a site admin loosen a central control, and locks without permissions let anyone at the right level change anything. A permission in this frame reads like "can change cash rules for their own sites".

That needs access to be more flexible than main allows today. Main's six roles are fixed in code, so a customer can't grant "can change cash rules for their sites" without engineering. Section 11 lists this as an open question.

**Changing a control can itself need approval.** Some companies, and most auditors, will want a second person to confirm any change to a cash or food safety control. That is a control on controls, written in the same vocabulary: when a rule in this area changes, ask a second person.

## 5. Learning

**Edify learns values where the data can answer and the cost of a wrong guess is small, and suggests elsewhere.**

| Area | Edify learns | Edify suggests, a person sets |
|---|---|---|
| Ordering | Lead times, delivery days, safety stock, rounding, essentials | Approval limits, supplier choice |
| Stock | Par levels, which lines to count often, likely mistakes | Variance tolerances, month-end thresholds |
| Production | Daily quantities, batch sizes, closing ranges | Bench layout, production times |
| Cash | Nothing | Floats, safe limits, tolerances, spot-check frequency |
| Food safety | Nothing | Temperature limits, checks, corrective actions |
| Approvals and access | Nothing | Everything |

These are defaults. A company can move an area from learned to suggested, but not from suggested to learned for cash, food safety or access.

**Learned values have limits a person sets.** "Edify adjusts par between 5 and 12" is what makes it safe to let Edify change par every week. A learned value that hits its limit is flagged to the owner, because it usually means the limit or the item has changed.

**Edify reports back on what it learned.** The owner's briefing says what moved and why: "Edify set par for 140 items from four weeks of sales. Six moved by more than half, so take a look." Anything a person rejects stays as it was, and Edify doesn't suggest it again for eight weeks. Main's ordering rules already do this.

**Thin data falls back, it doesn't guess.** A new site uses its site type's pack and learns from a similar site until it has four weeks of its own data. The new-product analogue in Pret's requirements works the same way.

## 6. Adding something new

**Anything added to Edify declares three lists before it ships: what it needs, what it decides and what it learns.**

- **Needs** are what it can't run without. Setup asks only these.
- **Decisions** are the choices it makes, each with an Edify default. They're shown together as a pack: "This is how production will work unless you change it." Accept the pack, or change the few that matter.
- **Learns** are the values it works out, with when it will report back.

This turns setup from a page of settings into a short conversation, and gives every module the same shape so customers learn it once.

### Production

**Needs:** which sites make food and which sites they supply, and which recipes are made rather than bought. Edify can propose both from recipes and order history, so setup is mostly confirming.

**Decisions, as a pack:** bench allocation groups items by key ingredient and then by category; carry-over is on; production runs from opening time to two hours before close; the closing range is one of each item. Each is an Edify default the company can change.

**Learns:** daily quantities per recipe from till sales, batch sizes from what benches actually make, closing ranges from waste. It reports back after four weeks.

### A rota agent (illustrative)

An agent is a routine: a when, a who, a skill, the sources it reads, the tools it can use and what it's allowed to do. So it uses the same wrapper as everything else, and setup is four questions.

**Needs:** which rota system, and which rota locations match which sites.

**Decisions, as a pack:** it runs at 06:00 and 14:00; it suggests shift changes and never makes them; the GM hears in the day plan and the area manager in the morning briefing.

**Learns:** labour as a share of sales by day and daypart, from each site's history.

### A new site

**Needs:** its type, its opening hours, and its POS and rota locations.

**Decisions:** everything its type and area already say. The site inherits the pack and only records what's different.

**Learns:** from a similar site until it has four weeks of its own data.

## 7. Finding, explaining and changing

**There's one home, called How we work for now, with doors from everywhere.** It's organised by area (ordering, stock, production, cash, food safety, people, Edify's own actions). Each area shows its owner, what's running and where each value came from, with exceptions by site. Search and asking work across all of it: "what happens when a delivery is short?" returns the rules that fire, in order.

Every screen where a rule fires names it and links back: "Needs a second person: company rule for every shop, set by Ruth Adeyemi". Asking "why did Edify do that?" anywhere returns the rule, its source and who set it.

**Changing works the same way for every kind.** A person describes the change. Edify drafts it, shows similar or conflicting rules, replays it against recent weeks to show how often it would have fired and where, and only runs it once someone confirms. `RULES-CATALOGUE.md` section 8 has the guardrails.

**The best moment to change a rule is when it gets in the way.** If GMs override the same warning again and again, Edify asks the owner whether the rule is wrong, with the overrides as evidence. If someone asks the Command Centre for something a rule blocks, Edify shows the rule and offers to ask its owner. The How we work page becomes somewhere people visit to review, not somewhere they have to maintain.

**Rule health goes to each owner.** Their briefing lists rules that never fire, rules that fire so often people stop reading them, rules people keep overriding, and pinned values the data no longer supports.

**Every change is kept.** Each version records who, why and when, and can be exported for an auditor. Undoing a change restores the previous version.

**Edify's own team sees the same thing.** When every customer's Edify behaves a little differently, support gets harder. Beth, Zodia and support need the rules actually in force for any site, with sources, so they can answer "why did it do that?" without asking an engineer.

## 8. Pret mapped onto the frame

| Kind | At Pret |
|---|---|
| Controls | The 26 rules in `RULES-CATALOGUE.md` section 6 |
| Values | Safety stock, how far ahead shops order, transfer distance, floats, safe limits, tenders |
| Rhythms | Cut-offs, the Christmas schedule, the monthly full count, key lines, spot checks, handovers, collections |
| Attention | Brief once, nudge, interrupt: a recall or failed order interrupts, everything else goes in the day plan |
| Autonomy | Orders submitted at cut-off, claims sent to BFL, stock checks raised, the day plan re-planned with undo |
| Access | Roles and who sees in-progress counts (SEC-001, CNT-013) |
| Shape | Petty cash off (CAS-012) |
| Facts and mappings | Product routes, ranges, Hub-to-Spoke links, count locations and routes, and the other 17 lists |
| Connections | BFL ordering, the tills, rota |

**Owners:** Ops owns forecasting and ordering, the cash office owns cash, and the supply chain team owns deliveries, credits and transfers. Pret hasn't told us who owns food safety.

**Locks:** almost everything is locked centrally. Airport and station shops get stricter values, which is tighten only. Nothing at Pret is free for shops to set, which matches how Pret runs.

**Learning:** Pret sets its own safety stock, so for Pret it's a value set by a person, not learned. Lead times, par and production quantities are learned.

Pret is the strictest case: central control, few exceptions, auditors watching. A franchise or a multi-brand group will lean more on locks and the brand level. The frame should be tested against one of those before the vocabulary is fixed.

## 9. The other view and the risks

**One engine or one experience.** A single engine for every kind of configuration is expensive and gets abstract fast, and Gio and Dave would be right to resist it. The frame doesn't need one. It needs the wrapper and the experience (one home, asking, impact, health, history) to be shared. Underneath, ordering rules, checklist follow-ups and report schedules can keep their own engines.

**Asking creates sprawl.** Typing a sentence is the best way to create a rule, and the worst way to keep a tidy set of them. Three hundred slightly different rules from three hundred sentences are worse than thirty settings. Packs should be what people change ("tighten cash at airport shops"), and Edify must merge near-duplicates before anyone confirms.

**Too much customisation blurs the product.** If everything can change, Edify turns into a toolkit, demos get harder and every customer becomes a special case. Packs should be opinionated, and Edify defaults should be good enough that most companies change very little.

**Learning has to earn trust.** One bad par level in a busy week will make an ops director switch learning off everywhere. Limits, reporting back and easy pinning are what prevent that.

**Auditors may want forms.** Pret's auditors may not accept asking as the main way to create controls. The structure under every rule allows a form as well.

**"Rules" is the wrong word for some people.** It suits finance and audit, but a GM may read it as policing. Operators tend to say "standards" or "how we do things". The name of the page and the concept should be tested with two customers before it's built.

## 10. First steps

These are in order, and each one is useful even if the later ones never happen.

1. **A register of everything configurable in main,** with its kind, source, level and who can change it. The appendix is the first draft. Gio and Dave check it.
2. **Agree the wrapper, the four sources and the ladder with Gio and Dave,** including whether main's versioned rule framework can carry the wrapper for other kinds.
3. **Make hidden defaults visible.** Each hard-coded number in the appendix becomes an Edify default or Edify fixed entry, starting with the waste spike rules, the stocktake anomaly check, predictive ordering's cover days and the invoice-matching tolerances, which should be per company.
4. **Fix the duplicates that break the ladder:** timezone, week start and lead time. Inheritance can't work while the same thing lives in four places.
5. **Prototype How we work for Pret.** Extend the prototype's Rules page with owners, locks and sources, and one module setup flow showing needs, the pack and what Edify learns.
6. **Every new module or agent declares its needs, decisions and learns before it ships,** starting with whichever comes next on the roadmap.

## 11. Open questions

| Question | Who resolves it | By when |
|---|---|---|
| Can main's versioned rule framework carry the wrapper for values, rhythms, attention and autonomy, or does each need its own store? | Gio and Dave | Before the Pret estimate |
| How do we let customers grant "can change cash rules for their sites" when roles are fixed in code? | Gio and Dave, with Nina | Before access is designed |
| Which Edify behaviours are fixed and which are defaults a customer can change? | Nina, with Beth and a food safety view | Before the register is final |
| Do we offer looking after a customer's rules as a paid service? | Ed and Beth | Before the next sales pack |
| What do we call the page and the concept? | Nina, with two customers | Before How we work is built |
| Does the frame hold for a franchise or a multi-brand group, or only for Pret? | Nina, against one other customer | Before the vocabulary is fixed |
| Will Pret's auditors accept learned values and rules created by asking? | Nina, with Pret's working group | Before the walkthroughs |

## Appendix: what's configurable in main today

Paths are under `edify/backend/src` unless they start with `web/`. This is the first draft of the register in section 10, from a read of the code on 17 November 2026, and needs checking by Gio and Dave.

### Shape and access

| Thing | Where it lives | Level | Who can change it |
|---|---|---|---|
| Module switches (43) | `company_feature`, `core/types/company-features.enum.ts` | Company | Edify staff |
| Default modules for a new company | `database/subscribers/company.subscriber.ts` | Edify | Engineers |
| Roles (6) and their 132 permissions | `modules/access/types/` | Edify | Engineers, by migration |
| Extra rights for a Manager (16) | `modules/access/types/allowed-resources-by-role.ts`, duplicated in `web/src/lib/auth/resources.ts` | User | Customer admins |
| Roles allowed to edit delivery prices or reschedule | `modules/delivery/helpers/delivery.helper.ts` | Edify | Engineers |
| Home site and assigned sites | User record | User | Customer admins |
| Single sign-on connection | `auth0_connection` | Company | Database only |
| Password policy, lockout, session length | `modules/auth/`, environment | Edify | Engineers |

### Company and site values

| Thing | Where it lives | Level | Who can change it |
|---|---|---|---|
| Currency, timezone, contact and invoice emails, tax numbers | `company` | Company | Customer admins |
| Supplier price auto-update, and exceptions | `company`, `company-supplier-price-update-exception` | Company, supplier | Customer admins |
| Landing page, AI bench allocation | `company`, `bench_config_ai` | Company | Shown to Edify staff, but customer admins can change them through the backend |
| COGS dashboard settings | `company` | Company | Customer admins |
| Ask Edify context and week start | `talkshop_company_context` | Company | Customer admins |
| Site timezone, delivery windows, site type, profit centre | `site` | Site | Customer admins |
| Require a supplier reference on deliveries, blind or visible stocktakes, force traceability tags | `site` | Site | Customer admins |
| Report start time, last theoretical hour, mystery shopper time, production week start | `site`, some duplicated on `production_status` | Site | API or database only |

### Ordering, purchasing and finance

| Thing | Where it lives | Level | Who can change it |
|---|---|---|---|
| Order approval rules | `order-approval-rule(-version)`, `web/src/routes/orders/rules.tsx` | Company, site, supplier | Customers |
| Ordering rules: stop suggesting, supplier lock, fill method, par floor, adjust quantity, minimum-order top-up | `ordering-rule(-version)` | Company, site | Customers, users by asking, or learned |
| Invoice variance rules | `invoice-variance-rule-version`, `web/src/routes/invoices/rules.tsx` | Company, supplier, category, product | Customers |
| Supplier invoice-reading guidance | Supplier extraction rules | Supplier | Customers |
| Supplier cut-offs, with site overrides | `Supplier.orderCutOffTimes`, `supplier-site-order-cut-off-times` | Supplier, site | Customers |
| Minimum order value, ordering allowed, excluded from predictive ordering, delivery price changes allowed | `supplier` | Supplier | Customers |
| How orders are sent: email, webhook, WhatsApp | `supplier` | Supplier | Customers |
| Bidfood connection | `supplier` | Supplier | Customers. Brakes, Rekki and Agility are database or Edify staff only |
| Order in pack multiples, split packs, tax rate, site prices | `product`, `product-site-pricing` | Product, site | Customers |
| Recurring order schedules and pauses | `recurring-order` | Site | Customers |
| Hub cut-offs, catering cut-offs | `production-cutoff-schedule`, `site-production-config` | Hub, site | Customers |
| Demand adjustments by date range | `site-demand-adjustment` | Site | Customers, or proposed by AI |
| Xero contacts, account codes, tracking categories | `modules/xero-integration/` | Company, site, product | Customers |

### Stock, production and food safety

| Thing | Where it lives | Level | Who can change it |
|---|---|---|---|
| Par levels | `live_stock_level.parLevel` | Site, item | Customers with the permission |
| Batch sizes and multiples, with station overrides | `recipe`, `production_station` | Recipe, station | Customers |
| Closing range | `production_range_tier_recipe` | Tier, recipe | Customers |
| Margin targets, delivery commission | `recipe` | Recipe | Customers |
| Yield loss, shelf life | `recipe`, recipe lines | Recipe | Customers |
| Production times, forecast windows, tier days | `site_production_config`, `production_forecast_window` | Site | Customers |
| Default daily quantities | `daily_production_site_default` | Site, recipe | Customers |
| Bench rules: five types, weights, levels | `bench_rule` | Company, range, tier, site | Customers |
| Checklists: schedule, assignment, notify, follow-ups | `checklist*` | Company, site | Customers |
| Waste reasons (7 built in, up to 13 more) | `default-waste-reasons.ts`, `company_waste_reason` | Company | Customers |
| POS discount to waste reason | `pos_discount` | Company | Customers |
| Storage area templates | `storage_area_template_area.rules` | Company, site | Customers |
| Allergens (14), recipe tags, production types, product tags | Code | Edify | Engineers |

### POS, reporting and AI

| Thing | Where it lives | Level | Who can change it |
|---|---|---|---|
| POS item to recipe or product, with site overrides | `pos-item` | Company, site | Customers |
| Modifier is an extra or a replacement | `recipe-variable-ingredient` | Recipe | Customers |
| POS location to site | `modules/pos-system/` | Site | Customers link, Edify staff create |
| Which POS integrations run | `pos/serverless.yml` | Edify | Engineers |
| Report schedules: cadence, time, recipients, charts | `talkshop_report_schedule` and related tables | Company, owner | Customers with the permission |
| AI settings (about 45), including invoice-matching tolerances | `common/ai/ai-settings.ts`, `ai_setting` | Edify, for every customer | Edify staff |
| AI prompts (35, versioned) | `/admin/ai-tuning` | Edify | Edify staff |
| AI proposal expiry (30 days) | `common/ai/staged.ts` | Edify | Engineers |
| MCP connector access | `mcp-oauth-grant` | User | Users, if the module is on |

### Hard-coded behaviour a customer would want to vary

| Behaviour | Where |
|---|---|
| Pickl KSA's Xero tax codes, by company ID | `modules/xero-integration/constants.ts` |
| Swedish central production invoice export, account 3001 and site codes by profit centre | `modules/report/report.service.ts` |
| Ice2u's WhatsApp template used for every text order | `modules/order/integrations/whatsapp/` |
| Predictive ordering: 5 days' cover, 2-day lead time, 14-day maximum, runs at 02:00 | `modules/predictive-order/helpers/cover-window.helper.ts` |
| Recurring orders always skip minimum order and cut-off | `modules/recurring-order/recurring-order.service.ts` |
| Waste warnings: five times the 90-day median over £5, pound sites only; and twice the last four same weekdays | `preview-unreasonable.helper.ts`, `waste-watch.helper.ts` |
| Stocktake anomaly: five times the last count's value, in the browser only | `web/src/features/stocktake/anomaly.ts` |
| Quick count "looks too high" at four times on-hand | `book-comparison.ts` |
| Waste can be edited for 7 days | Waste module |
| Millilitres and grams treated as equal | `convert-uom.helper.ts` |
| Sales vs labour week starts on Monday | `modules/sales-labour/helpers/date-range.ts` |
| Report limits: 5 charts, 15 recipients, daily or weekly only | `modules/talkshop/reports/constants.ts` |

### For Gio and Dave, whatever we decide

- Customer admins can change the landing page and AI bench allocation through the backend, though only Edify staff see those settings.
- The bench rule "applied level" screen picks a different level from the one allocation actually uses, so customers may be shown the wrong rule.
- An overdue checklist tells nobody at the customer.
- New modules switch on for new companies unless someone adds them to the exclusion list.
- The POS mapping CSV upload only checks that the user can read the site.
- Recurring orders, checklist logs and the rota sync have trigger endpoints but nothing in the repository schedules them, so they're probably set up by hand in AWS.
