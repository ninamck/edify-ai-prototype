# Nina's Pret notes

## Pack changes and the Units page (12 Nov 2026)

**Decision: Pret doesn't need a separate Units page.** Leah edits pack, count unit and recipe unit on the product page. Both read the same product record, so there's no risk of two versions drifting apart. The page just isn't needed.

**The pack-change alert goes on the product page.** When BFL changes a pack under a new code, the product itself shows the change, what it affects and the button to use the new pack. It doesn't need a screen of its own.

**Gaps across the range are a Command Centre job, not a screen.** "Which products have no counting unit?" isn't something anyone wants to review in a table. You just want to know. The Command Centre tells you, and links to the product to fix it.

**The alert belongs in the morning briefing.** A pack change like "BFL's Coronation Mayo moves to 4 × 2.5kg tubs from Monday" should reach Leah in the morning briefing I'm designing, not wait for her to open the product. I'll build it into that concept later, so this is parked for now.

### Where things stand

- Nothing has changed in the prototype yet. The Units page, its banner and the "No counting unit · set it up" link on the count screen are still there.
- The two example pack changes are Coronation Mayo (case of 6 × 1kg tubs becomes 4 × 2.5kg tubs from Mon 16 Nov) and Cucumbers (a pack of 3 substituted with a pack of 2 on the Thu 12 Nov delivery). They're defined in `components/Pret/pretUnits.ts`. Each one carries the old and new pack, when it applies and what goes wrong if nobody acts, which is what a briefing line needs.

### Requirements this touches

- **ORD-012, packaging change visibility:** the product page alert, plus the shop seeing old and new pack, quantity and arrival.
- **ORD-022, controlled supplier substitution:** the Cucumbers case. It also needs price and allergen checks.
- **INV-018, item information, and CNT-008, multiple count units:** met by the product record, not by a Units page.
- **ADM-001, bulk administration:** if Pret needs to change many products at once, that's multi-select on the products list, not a separate table.

### To do when the morning briefing is designed

- Add pack changes to the briefing, linking to the product.
- Remove the Units tab from the Support Centre.
- Point the count screen's "No counting unit" link at the product page.
- Update workflow 3.4 in `PRET-SCOPE.md` and the INV-018 and CNT-008 row in `PRET-CONSOLIDATE.md` to match.
