#!/usr/bin/env python3
"""Build components/Pret/pretCatalogue.ts from Pret's product export.

Pret's export (scripts/pret/pret-products-export.csv) carries real names
but every row is "pack of 1 at £0.00" with no alternative units and no
supplier. For the prep prototype each product gets plausible demo values:
category, storage area, pack, cost, count unit, recipe unit, who orders
it and whether a Spoke holds it. Allergens are deliberately NOT carried
over: the export marks nearly everything "N", which is not reliable.

Re-run after editing the rules:  python3 scripts/pret/build-pret-catalogue.py
"""
import csv
import hashlib
import json
import os
import re

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
SRC = os.path.join(HERE, 'pret-products-export.csv')
OUT = os.path.join(ROOT, 'components', 'Pret', 'pretCatalogue.ts')


def h(name, lo, hi, step=0.01):
    """Deterministic value in [lo, hi] from the product name."""
    n = int(hashlib.md5(name.encode()).hexdigest()[:8], 16) / 0xFFFFFFFF
    v = lo + (hi - lo) * n
    return round(round(v / step) * step, 2)


def slug(name):
    s = re.sub(r'[^a-z0-9]+', '-', name.lower()).strip('-')
    return 'pret-' + s


def has(name, *words):
    n = name.lower()
    return any(w.lower() in n for w in words)


def hasw(name, *words):
    """Whole-word match, so 'Bag' doesn't hit 'Baguette' and 'Ham' doesn't hit 'Bechamel'."""
    return any(re.search(r'\b' + re.escape(w.lower()) + r's?\b', name.lower()) for w in words)


def classify(row):
    """Return a dict of demo attributes for one export row."""
    name = row['Name'].strip()
    cls = row['Product Class']
    cat = row['Product Category']
    pack_type = row['Pack Type']
    uom = row['Unit of Measure']
    n = name.lower()

    d = dict(
        category='Other', area='Dry store', kind='ingredient', orderedBy='hub',
        heldAtSpoke=False, countUnit='pack', countUnitPlural='packs',
        packUnit='case', packQty=6, recipeUnit='g', recipePerCount=1000,
        contentLabel='1kg pack', costPerCount=h(name, 4, 12), dailyUse=h(name, 0.3, 1.5, 0.1),
    )

    def set_(**kw):
        d.update(kw)

    # ── Labels and stickers (the "L -" items are product labels) ──────────
    if re.search(r'(^|\s)l\s?-|\bl-|soup l\b|\blabel\b|sticker|roundel|band\b|milk dot|chefs at work', n) or has(name, 'Label'):
        if not has(name, 'Mac Cheese Base', 'Lid'):
            set_(category='Packaging', area='Dry store', kind='label', orderedBy='spoke', heldAtSpoke=True,
                 countUnit='roll', countUnitPlural='rolls', packUnit='box', packQty=4,
                 recipeUnit='label', recipePerCount=500, contentLabel='roll of 500 labels',
                 costPerCount=h(name, 6, 14), dailyUse=h(name, 0.1, 0.4, 0.05))
            return d

    # ── Packaging ──────────────────────────────────────────────────────────
    if cls in ('Packaging',) or cat == 'Packaging' or hasw(name, 'Cup', 'Lid', 'Box', 'Pouch', 'Bag', 'Tray', 'Sleeve',
                                                                  'Insert', 'Bowl', 'Pot', 'Board', 'Platter', 'Combi Pack', 'Plate', 'Packaging', 'BOX'):
        if not has(name, 'Alt Milk', 'Mac Cheese Base', 'Hot Chocolate', 'Egg Pot L -', 'Egg Pot L-', 'Pickled Salad'):
            qty = 1000 if has(name, 'Cup', 'Lid', 'Pot 1oz', 'Pot 2oz') else 500 if has(name, 'Bag', 'Pouch', 'Sleeve', 'Insert') else 250
            set_(category='Packaging', area='Dry store', kind='packaging', orderedBy='spoke', heldAtSpoke=True,
                 countUnit='sleeve', countUnitPlural='sleeves', packUnit='case', packQty=qty // 50,
                 recipeUnit='each', recipePerCount=50, contentLabel='sleeve of 50',
                 costPerCount=h(name, 2.5, 6), dailyUse=h(name, 1, 4, 0.5))
            if has(name, 'Cup', 'Lid') and not has(name, 'Salad', 'Egg Pot', 'Mac Cheese', 'Breakfast'):
                d['area'] = 'Front counter'
            return d

    # ── Milk, alt milk, syrups, coffee, tea: the coffee bar ───────────────
    if has(name, 'Milk Semi', 'Milk - Skimmed'):
        set_(category='Dairy', area='Bar fridge', kind='coffee-bar', orderedBy='spoke', heldAtSpoke=True,
             countUnit='bottle', countUnitPlural='bottles', packUnit='crate', packQty=6,
             recipeUnit='ml', recipePerCount=2000, contentLabel='2L bottle', costPerCount=h(name, 1.45, 1.65), dailyUse=h(name, 9, 12, 1))
        return d
    if has(name, 'Alt Milk', 'Milk Alternative'):
        set_(category='Dairy', area='Bar fridge', kind='coffee-bar', orderedBy='spoke', heldAtSpoke=True,
             countUnit='carton', countUnitPlural='cartons', packUnit='case', packQty=6,
             recipeUnit='ml', recipePerCount=1000, contentLabel='1L carton', costPerCount=h(name, 1.7, 2.1), dailyUse=h(name, 3, 6, 1))
        return d
    if has(name, 'Syrup', 'Monin'):
        set_(category='Beverage', area='Front counter', kind='coffee-bar', orderedBy='spoke', heldAtSpoke=True,
             countUnit='bottle', countUnitPlural='bottles', packUnit='case', packQty=6,
             recipeUnit='ml', recipePerCount=1000, contentLabel='1L bottle', costPerCount=h(name, 5.5, 7.5), dailyUse=0.3)
        return d
    if has(name, 'Espresso Beans'):
        set_(category='Beverage', area='Dry store', kind='coffee-bar', orderedBy='spoke', heldAtSpoke=True,
             countUnit='bag', countUnitPlural='bags', packUnit='case', packQty=6,
             recipeUnit='g', recipePerCount=1000, contentLabel='1kg bag', costPerCount=h(name, 15, 18), dailyUse=h(name, 1.5, 3, 0.5))
        return d
    if has(name, 'Hot Chocolate Powder'):
        set_(category='Beverage', area='Dry store', kind='coffee-bar', orderedBy='spoke', heldAtSpoke=True,
             countUnit='bag', countUnitPlural='bags', packUnit='case', packQty=10,
             recipeUnit='g', recipePerCount=1000, contentLabel='1kg bag', costPerCount=7.2, dailyUse=0.4)
        return d
    if n.startswith('tea -'):
        set_(category='Beverage', area='Front counter', kind='coffee-bar', orderedBy='spoke', heldAtSpoke=True,
             countUnit='box', countUnitPlural='boxes', packUnit='case', packQty=4,
             recipeUnit='tea bag', recipePerCount=250, contentLabel='box of 250', costPerCount=h(name, 9, 14), dailyUse=0.2)
        return d
    if has(name, 'Water (For BPD'):
        set_(category='Beverage', area='Dry store', kind='coffee-bar', orderedBy='spoke', heldAtSpoke=True,
             countUnit='bottle', countUnitPlural='bottles', packUnit='case', packQty=4,
             recipeUnit='ml', recipePerCount=5000, contentLabel='5L bottle', costPerCount=1.1, dailyUse=0.5)
        return d
    if has(name, 'Lemonade Base', 'Sunrise Base'):
        set_(category='Beverage', area='Bar fridge', kind='coffee-bar', orderedBy='spoke', heldAtSpoke=True,
             countUnit='bottle', countUnitPlural='bottles', packUnit='case', packQty=6,
             recipeUnit='ml', recipePerCount=1000, contentLabel='1L bottle', costPerCount=h(name, 4, 6), dailyUse=0.6)
        return d

    # ── Bottled and canned drinks: Spoke orders direct ────────────────────
    if cls == 'Beverage' or has(name, 'Juice - British Apple'):
        if has(name, '330ml'):
            q, lbl, cost = 24, '330ml can', h(name, 0.42, 0.55)
        elif has(name, '750ml'):
            q, lbl, cost = 6, '750ml bottle', h(name, 0.6, 0.8)
        elif has(name, '500ml'):
            q, lbl, cost = 12, '500ml bottle', h(name, 0.55, 0.95)
        elif has(name, '250ml'):
            q, lbl, cost = 12, '250ml bottle', h(name, 0.6, 0.9)
        else:
            q, lbl, cost = 6, 'bottle', h(name, 1.1, 1.8)
        unit = 'can' if 'can' in lbl else 'bottle'
        set_(category='Beverage', area='Bar fridge', kind='drink', orderedBy='spoke', heldAtSpoke=True,
             countUnit=unit, countUnitPlural=unit + 's', packUnit='case', packQty=q,
             recipeUnit='each', recipePerCount=1, contentLabel=lbl, costPerCount=cost, dailyUse=h(name, 4, 18, 1))
        return d

    # ── Bread: count loaves, recipes use slices ───────────────────────────
    if has(name, 'Bloomer', 'Granary Bread', 'Sourdough Bread'):
        slices = 14 if has(name, '16mm') else 16
        set_(category='Bakery', area='Dry store', kind='ingredient', orderedBy='spoke', heldAtSpoke=True,
             countUnit='loaf', countUnitPlural='loaves', packUnit='tray', packQty=8,
             recipeUnit='slice', recipePerCount=slices, contentLabel=f'800g loaf, {slices} slices',
             costPerCount=h(name, 1.6, 2.2), dailyUse=h(name, 4, 7, 1))
        return d
    if has(name, 'Baguette', 'Ciabatta', 'Roll', 'Flatbread', 'Tortilla') and not has(name, 'Sausage Roll', 'Hot Roll'):
        set_(category='Bakery', area='Freezer', kind='ingredient', orderedBy='hub', heldAtSpoke=False,
             countUnit='each', countUnitPlural='each', packUnit='case', packQty=30,
             recipeUnit='each', recipePerCount=1, contentLabel='par-baked, frozen', costPerCount=h(name, 0.28, 0.45), dailyUse=h(name, 20, 60, 5))
        if has(name, 'Tortilla', 'Flatbread'):
            d.update(area='Dry store', packQty=12, contentLabel='pack of 12', countUnit='pack', countUnitPlural='packs', recipePerCount=12, costPerCount=h(name, 2.2, 3.2), dailyUse=3)
        return d

    # ── Bake-off pastries: Spoke orders direct, baked in shop ─────────────
    if has(name, 'Croissant', 'Pain au', 'Danish', 'Cinnamon Crown', 'Pastel De Nata', 'Muffin', 'Sausage Roll', 'Mince Pie'):
        set_(category='Bakery', area='Freezer', kind='bought-to-sell', orderedBy='spoke', heldAtSpoke=True,
             countUnit='each', countUnitPlural='each', packUnit='case', packQty=36 if has(name, 'Croissant') else 24,
             recipeUnit='each', recipePerCount=1, contentLabel='frozen, bake in shop', costPerCount=h(name, 0.35, 0.85), dailyUse=h(name, 6, 24, 1))
        return d

    # ── Cakes, cookies, bars ──────────────────────────────────────────────
    if has(name, 'Cookie', 'Brownie', 'Bar 2024', 'Tiffin', 'Love Bar', 'Biscuity Bar', 'Cake', 'Cheesecake', 'Moose', 'Corn Cakes'):
        chilled = has(name, 'Fridge Cake', 'Cheesecake', 'Moose')
        set_(category='Bakery', area='Walk-in' if chilled else 'Front counter', kind='bought-to-sell', orderedBy='spoke', heldAtSpoke=True,
             countUnit='each', countUnitPlural='each', packUnit='case', packQty=12,
             recipeUnit='each', recipePerCount=1, contentLabel='individually wrapped', costPerCount=h(name, 0.45, 1.1), dailyUse=h(name, 3, 12, 1))
        return d

    # ── Snacks ─────────────────────────────────────────────────────────────
    if has(name, 'Crisps', 'Popcorn', 'Chocolate', 'Nuts Fruit', 'Dark Choc', 'Crunch Mix', 'Cranberries in Coats'):
        set_(category='Pantry', area='Front counter', kind='bought-to-sell', orderedBy='spoke', heldAtSpoke=True,
             countUnit='bag' if has(name, 'Crisps', 'Popcorn', 'Mix', 'Nuts', 'Almonds', 'Coats') else 'bar',
             packUnit='case', packQty=24 if has(name, 'Crisps', 'Popcorn') else 20,
             recipeUnit='each', recipePerCount=1, contentLabel='single serve', costPerCount=h(name, 0.35, 0.9), dailyUse=h(name, 3, 10, 1))
        d['countUnitPlural'] = d['countUnit'] + 's'
        return d

    # ── Fruit and fruit pots sold as they are ─────────────────────────────
    if has(name, 'Banana'):
        set_(category='Produce', area='Front counter', kind='bought-to-sell', orderedBy='spoke', heldAtSpoke=True,
             countUnit='each', countUnitPlural='each', packUnit='box', packQty=40,
             recipeUnit='each', recipePerCount=1, contentLabel='loose', costPerCount=0.18, dailyUse=14)
        return d
    if has(name, 'Fruit Salad', 'Superfruit', 'Watermelon', 'Pret A Mango', 'Egg Pot', 'Porridge L', 'Mac Cheese L', 'Mac & Cheese L'):
        set_(category='Prepared', area='Walk-in', kind='bought-to-sell', orderedBy='spoke', heldAtSpoke=True,
             countUnit='pot', countUnitPlural='pots', packUnit='case', packQty=6,
             recipeUnit='each', recipePerCount=1, contentLabel='single pot', costPerCount=h(name, 0.9, 1.6), dailyUse=h(name, 3, 9, 1))
        return d

    # ── Soups: chilled bags heated in shop ────────────────────────────────
    if has(name, 'Soup', 'Risotto', 'Dhal', 'Broth', 'Laksa', 'Moroccan Spiced Chickpea', 'Rich Garam Masala'):
        set_(category='Prepared', area='Walk-in', kind='ingredient', orderedBy='spoke', heldAtSpoke=True,
             countUnit='bag', countUnitPlural='bags', packUnit='case', packQty=4,
             recipeUnit='g', recipePerCount=2500, contentLabel='2.5kg chilled bag', costPerCount=h(name, 7.5, 10.5), dailyUse=h(name, 0.5, 1.5, 0.5))
        return d

    # ── Eggs ───────────────────────────────────────────────────────────────
    if has(name, 'Boiled Eggs', 'Poached Eggs'):
        set_(category='Dairy', area='Walk-in', kind='ingredient', orderedBy='hub', heldAtSpoke=False,
             countUnit='tub', countUnitPlural='tubs', packUnit='case', packQty=4,
             recipeUnit='each', recipePerCount=24, contentLabel='tub of 24', costPerCount=h(name, 4.8, 6.2), dailyUse=1)
        return d
    if has(name, 'Liquid Egg'):
        set_(category='Dairy', area='Walk-in', countUnit='carton', countUnitPlural='cartons', packQty=6,
             recipeUnit='ml', recipePerCount=1000, contentLabel='1L carton', costPerCount=3.4, dailyUse=0.8)
        return d

    # ── Cucumbers: packs of 3 (supplier sometimes sends packs of 2) ───────
    if n == 'cucumbers':
        set_(category='Produce', area='Walk-in', kind='ingredient', orderedBy='hub', heldAtSpoke=True,
             countUnit='each', countUnitPlural='each', packUnit='pack', packQty=3,
             recipeUnit='g', recipePerCount=350, contentLabel='pack of 3', costPerCount=0.42, dailyUse=9)
        return d
    if has(name, 'Avocado'):
        set_(category='Produce', area='Walk-in', kind='ingredient', orderedBy='hub', heldAtSpoke=False,
             countUnit='each', countUnitPlural='each', packUnit='box', packQty=20,
             recipeUnit='each', recipePerCount=1, contentLabel='ripe and ready', costPerCount=0.62, dailyUse=12)
        return d
    if has(name, 'Lemons', 'Limes'):
        set_(category='Produce', area='Walk-in', kind='ingredient', orderedBy='spoke', heldAtSpoke=True,
             countUnit='each', countUnitPlural='each', packUnit='box', packQty=50,
             recipeUnit='each', recipePerCount=1, contentLabel='loose', costPerCount=0.2, dailyUse=4)
        return d

    # ── Sliced cheese and portions ────────────────────────────────────────
    if has(name, 'Cheddar Slices', 'Brie Slices'):
        set_(category='Dairy', area='Walk-in', kind='ingredient', orderedBy='hub', heldAtSpoke=True,
             countUnit='pack', countUnitPlural='packs', packUnit='case', packQty=6,
             recipeUnit='slice', recipePerCount=50, contentLabel='pack of 50 slices', costPerCount=h(name, 6.5, 9.5), dailyUse=1.2)
        return d
    if has(name, 'Butter Portions'):
        set_(category='Dairy', area='Walk-in', kind='coffee-bar', orderedBy='spoke', heldAtSpoke=True,
             countUnit='box', countUnitPlural='boxes', packUnit='case', packQty=4,
             recipeUnit='each', recipePerCount=100, contentLabel='box of 100', costPerCount=7.9, dailyUse=0.3)
        return d

    # ── Meat ───────────────────────────────────────────────────────────────
    if hasw(name, 'Bacon', 'Ham', 'Chicken', 'Turkey', 'Sausage', 'Prosciutto', 'Mortadella', 'Porchetta',
            'Salt Beef', 'Duck', 'Pulled Beef', 'Kofta', 'Pigs in Blankets', 'Meatball'):
        weight = 750 if has(name, '750g') else 500 if has(name, 'Prosciutto', 'Mortadella') else 1000
        held = has(name, 'Wiltshire Ham', 'Bacon', 'Sausage', 'Pigs in Blankets')
        frozen = has(name, 'Sausage 2024', 'Kofta', 'Pigs in Blankets')
        set_(category='Meat', area='Freezer' if frozen else 'Walk-in', kind='ingredient', orderedBy='hub', heldAtSpoke=held,
             countUnit='pack', countUnitPlural='packs', packUnit='case', packQty=6,
             recipeUnit='g', recipePerCount=weight, contentLabel=f'{weight}g pack' if weight < 1000 else '1kg pack',
             costPerCount=round(h(name, 7.5, 14) * weight / 1000, 2), dailyUse=h(name, 0.4, 1.6, 0.1))
        return d

    # ── Fish ───────────────────────────────────────────────────────────────
    if has(name, 'Salmon', 'Tuna', 'Crayfish'):
        held = has(name, 'Tuna Mayo')
        set_(category='Seafood', area='Walk-in', kind='ingredient', orderedBy='hub', heldAtSpoke=held,
             countUnit='pack', countUnitPlural='packs', packUnit='case', packQty=6,
             recipeUnit='g', recipePerCount=1000, contentLabel='1kg pack', costPerCount=h(name, 11, 22), dailyUse=h(name, 0.4, 1.2, 0.1))
        return d

    # ── Dairy ──────────────────────────────────────────────────────────────
    if hasw(name, 'Cheese', 'Mozzarella', 'Halloumi', 'Feta', 'Yogurt', 'Butter', 'Greve', 'Bechamel'):
        if not has(name, 'Mac Cheese', 'Cheesecake', 'Yogurt Mayo'):
            held = has(name, 'Mozzarella', 'Bechamel', 'Butter Spreadable')
            set_(category='Dairy', area='Walk-in', kind='ingredient', orderedBy='hub', heldAtSpoke=held,
                 countUnit='tub' if has(name, 'Yogurt', 'Soft Cheese', 'Butter', 'Bechamel') else 'pack',
                 packUnit='case', packQty=6, recipeUnit='g', recipePerCount=1000, contentLabel='1kg',
                 costPerCount=h(name, 5, 11), dailyUse=h(name, 0.4, 1.4, 0.1))
            d['countUnitPlural'] = d['countUnit'] + 's'
            return d

    # ── Fresh produce and herbs ───────────────────────────────────────────
    if has(name, 'Aubergine', 'Tomato', 'Basil', 'Butternut', 'Cauliflower', 'Chives', 'Coriander', 'Dill', 'Easy Greens',
           'Edamame', 'Mint', 'Parsley', 'Pomegranate', 'Salad Mix', 'Red Onions', 'Red Peppers', 'Rocket', 'Cress', 'Kale',
           'Radish', 'Spinach', 'Spring Onions', 'Tenderstem', 'Shredded Apple', 'Blueberries', 'Mango & Lime', 'Jalapeno',
           'Mushrooms', 'Slaw', 'Pickled Salad', 'Kimchi', 'Chargr Red'):
        if not has(name, 'Soup', 'Ketchup', 'Tapenade', 'Paste'):
            herb = has(name, 'Basil', 'Chives', 'Coriander', 'Dill', 'Mint', 'Parsley', 'Cress')
            weight = 100 if herb else 1000
            set_(category='Produce', area='Walk-in', kind='ingredient', orderedBy='hub', heldAtSpoke=False,
                 countUnit='pack', countUnitPlural='packs', packUnit='case', packQty=10 if herb else 6,
                 recipeUnit='g', recipePerCount=weight, contentLabel='100g pack' if herb else '1kg bag',
                 costPerCount=h(name, 0.9, 1.6) if herb else h(name, 2.6, 6.5), dailyUse=h(name, 0.5, 2.5, 0.5))
            return d

    # ── Dry store goods ───────────────────────────────────────────────────
    if has(name, 'Panko', 'Macaroni', 'Sugar', 'Cinnamon', 'Chilli Salt', 'Seasoning', 'Togarashi', 'Granola', 'Porridge 2023',
           'Coconut Chips', 'Seeds Topping', 'Dried', 'Pine Nuts', 'Pistachios', 'Crispy Onions', 'Black Rice', 'Garam', 'Honey'):
        set_(category='Pantry', area='Dry store', kind='ingredient', orderedBy='hub', heldAtSpoke=False,
             countUnit='bag', countUnitPlural='bags', packUnit='case', packQty=6,
             recipeUnit='g', recipePerCount=1000, contentLabel='1kg bag', costPerCount=h(name, 3, 9), dailyUse=h(name, 0.2, 0.8, 0.1))
        if has(name, 'Brown Sugar 28g'):
            d.update(area='Front counter', kind='coffee-bar', orderedBy='spoke', heldAtSpoke=True, countUnit='box',
                     countUnitPlural='boxes', recipeUnit='sachet', recipePerCount=1000, contentLabel='box of 1000 sachets', costPerCount=11.5)
        return d
    if has(name, 'Crispy Potato Bites'):
        set_(category='Prepared', area='Freezer', countUnit='bag', countUnitPlural='bags', contentLabel='1kg frozen bag', costPerCount=3.8)
        return d

    # ── Sauces, dressings, fillings, chilled prepared ─────────────────────
    if uom == 'ml' or pack_type in ('ML', 'Bottle') or has(name, 'Ketchup', 'Mayo', 'Dressing', 'Lemon Juice'):
        set_(category='Prepared', area='Walk-in', kind='ingredient', orderedBy='hub', heldAtSpoke=has(name, 'Mustard Mayonnaise', 'Ketchup'),
             countUnit='bottle' if has(name, 'Ketchup', 'Dressing', 'Juice') else 'tub', packUnit='case', packQty=6,
             recipeUnit='ml' if uom == 'ml' or pack_type in ('ML', 'Bottle') else 'g', recipePerCount=1000,
             contentLabel='1L' if uom == 'ml' else '1kg tub', costPerCount=h(name, 3.2, 7.8), dailyUse=h(name, 0.3, 1.2, 0.1))
        d['countUnitPlural'] = d['countUnit'] + 's'
        return d

    # Anything left that's weighed is a chilled prepared ingredient.
    if uom == 'g' or pack_type in ('G', 'Pack', 'Tub'):
        set_(category='Prepared', area='Walk-in', kind='ingredient', orderedBy='hub', heldAtSpoke=False,
             countUnit='tub', countUnitPlural='tubs', packUnit='case', packQty=6,
             recipeUnit='g', recipePerCount=1000, contentLabel='1kg tub', costPerCount=h(name, 3, 8.5), dailyUse=h(name, 0.3, 1.2, 0.1))
        return d

    # Each-counted leftovers ("Chefs Special", "Mac Cheese Base", "New Ingredient").
    set_(category='Other', area='Walk-in', kind='ingredient', orderedBy='hub', heldAtSpoke=False,
         countUnit='each', countUnitPlural='each', packUnit='case', packQty=12,
         recipeUnit='each', recipePerCount=1, contentLabel='each', costPerCount=h(name, 0.6, 1.6), dailyUse=h(name, 2, 8, 1))
    return d


def main():
    rows = list(csv.DictReader(open(SRC, encoding='utf-8-sig')))
    items = []
    seen = set()
    for r in rows:
        d = classify(r)
        name = r['Name'].strip()
        iid = slug(name)
        while iid in seen:
            iid += '-2'
        seen.add(iid)
        items.append({
            'id': iid,
            'name': name,
            'pretCode': r['Supplier Product Code'].strip(),
            'exportClass': r['Product Class'],
            'exportCategory': r['Product Category'],
            'trial': bool(re.search(r'\btrial\b', name, re.I)),
            **d,
            'packCost': round(d['costPerCount'] * d['packQty'], 2),
        })

    by_area = {}
    for it in items:
        by_area[it['area']] = by_area.get(it['area'], 0) + 1

    keys = ['id', 'name', 'pretCode', 'exportClass', 'exportCategory', 'category', 'area', 'kind', 'orderedBy',
            'heldAtSpoke', 'countUnit', 'countUnitPlural', 'packUnit', 'packQty', 'packCost', 'costPerCount',
            'recipeUnit', 'recipePerCount', 'contentLabel', 'dailyUse', 'trial']

    lines = []
    lines.append('// Generated by scripts/pret/build-pret-catalogue.py from Pret\'s product export.')
    lines.append('// Do not edit by hand; change the rules in the script and re-run it.')
    lines.append('//')
    lines.append('// Names and Pret codes are exactly as exported. Category, storage area,')
    lines.append('// pack, cost, count unit and recipe unit are demo values: the export has')
    lines.append('// every row as pack of 1 at £0.00. Allergens are not carried over.')
    lines.append('')
    lines.append("import type { PretCatalogueItem } from './pretCatalogueTypes';")
    lines.append('')
    lines.append('export const PRET_CATALOGUE: PretCatalogueItem[] = [')
    for it in items:
        lines.append('  ' + json.dumps({k: it[k] for k in keys}, ensure_ascii=False) + ',')
    lines.append('];')
    lines.append('')
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    open(OUT, 'w').write('\n'.join(lines))
    print(f'wrote {len(items)} products to {OUT}')
    print('by area', by_area)
    cats = {}
    for it in items:
        cats[it['category']] = cats.get(it['category'], 0) + 1
    print('by category', cats)
    print('held at spoke', sum(1 for i in items if i['heldAtSpoke']))


if __name__ == '__main__':
    main()
