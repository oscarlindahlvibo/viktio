// Independent frozen v1 reference: deliberately does not import application points.ts.
// This checks the saved expected values; it never silently rewrites the fixture.
import { readFile } from 'node:fs/promises';
const fixture = JSON.parse(await readFile(new URL('../src/lib/__fixtures__/golden-foods.json', import.meta.url), 'utf8'));
const weights = {
  kcal: 0.03, protein_g: -0.012, sugar_g: 0.04, saturated_fat_g: 0.035,
  fat_g: 0.018, fiber_g: -0.02, sodium_mg: 0.0008,
};
for (const c of fixture.cases) {
  const n = c.nutrition;
  const raw = Object.entries(weights).reduce((sum, [key, weight]) =>
    sum + (n[key] ?? 0) * (key === 'kcal' ? c.rules?.calorie_weight ?? weight : weight), 0);
  const expected = Math.round(Math.max(0, raw * 100 / n.per_amount) * 10) / 10;
  if (expected !== c.expected) throw new Error(`${c.name}: ${c.expected} != independent v1 ${expected}`);
  for (const key of Object.keys(weights)) {
    if (!c.ingredients) continue;
    const grams = c.ingredients.reduce((sum, i) => sum + i.grams, 0);
    const derived = c.ingredients.reduce((sum, i) => {
      const food = fixture.cases.find(f => f.kind === 'food' && f.name === i.food);
      if (!food) throw new Error(`Missing ingredient ${i.food}`);
      return sum + (food.nutrition[key] ?? 0) * i.grams;
    }, 0) / grams;
    if (Math.abs(n[key] - derived) > 1e-8) throw new Error(`${c.name}: inconsistent recipe nutrient ${key}`);
  }
}
console.log(`Checked ${fixture.cases.length} independent v1 references and recipe ingredient averages.`);
