# The built-in food list

`src/data/food-catalog.json`: 192 foods, per 100 g, with a usual serving. It is
bundled with the app and never written to your data.

- **153 foods** are from USDA FoodData Central, SR Legacy (public domain), read
  from the `tempo-food-db` package 1.0.0. Food nutrition data from TempoLife
  (tempolife.app), CC-BY-4.0.
- **37 home-cooked dishes** marked `"estimate": true` are from
  `open-nutrition-engine` 1.1.0 (MIT, Surya Challa and TheBarbellCrew). They are
  averages, and the app says so.

- **Cappuccino and latte** are TempoLife's own averages (CC-BY-4.0), also marked as
  estimates.

Foods marked `"basic": true` are everyday foods. They come first, in file order,
before anything is typed, and rank above other matches. The owner eats plain
food: keep it that way.

Names, serving sizes, search words and groups were written by hand.

`group` is what people eat the food for, not always its largest number: egg and
curry are protein, nuts and oil are fat, rice, fruit and vegetables are carbs.

`id` is stored with every log, so never change one. `scripts/meals.test.mjs`
checks that calories agree with carbs, fat and protein.

## Meals and the routine

`src/lib/meals.ts` decides which meal a food or an activity belongs to. A meal in
the routine is done when food is logged for it (`planFor` in `src/lib/plan.ts`).
That is worked out, never stored, so removing the food opens the meal again. Only
a tick without food is stored, in `plan_changes`.
