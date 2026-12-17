import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { PROGRAMS } from './training';
import { STARTER_STRENGTH } from './starter-program';
import { EMPTY_EXERCISE_FILTERS, exerciseDefaults, filterExercises, resolveExerciseVariant } from './exercises';

const dataDirectory = new URL('../../data/exercises/', import.meta.url);
const migrations = new URL('../../supabase/migrations/', import.meta.url);
const read = (file: URL) => readFileSync(file, 'utf8');
const words = z.string().trim().min(1).refine((value) => !value.includes('!'));
const list = z.array(words).refine((values) => new Set(values).size === values.length);
const slug = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
const schema = z.object({
  slug,
  name: words,
  category: z.enum(['strength', 'core', 'hiit', 'cardio', 'mobility']),
  muscle_group: words,
  primary_muscles: list.refine((value) => value.length > 0),
  secondary_muscles: list,
  equipment: list.refine((value) => value.length > 0 && (!value.includes('Ingen utrustning') || value.length === 1)),
  location: z.enum(['home', 'gym', 'both', 'outdoors']),
  level: z.enum(['beginner', 'intermediate', 'advanced']),
  met: z.number().positive().nullable(),
  met_code: z.string().regex(/^\d{5}$/).nullable(),
  description: words.refine((value) => /^[^.?!]+\.$/.test(value)),
  instructions: z.array(words).min(3).max(6),
  common_mistakes: z.array(words).min(2).max(3),
  easier_variant: words,
  harder_variant: words,
  source_exercise_id: z.string().regex(/^[a-z0-9_-]+$/i).nullable(),
  images: z.tuple([]),
  image_source: z.null(),
  image_license: z.null(),
}).strict().refine((exercise) => (exercise.met === null) === (exercise.met_code === null));

const files = readdirSync(dataDirectory).filter((file) => file.endsWith('.json'));
const entries = files.map((file) => ({
  file,
  data: JSON.parse(read(new URL(file, dataDirectory))) as z.infer<typeof schema>,
}));
const catalog = entries.map(({ data }) => ({ ...data, id: data.slug, equipment: data.equipment.join(' / ') }));
const known = new Set(catalog.map((exercise) => exercise.slug));

describe('Övningsdata', () => {
  it('validerar varje JSON-fil och behåller sluggar för historik och träningsprogram', () => {
    expect(files.length).toBeGreaterThanOrEqual(115);
    expect(files.length).toBeLessThanOrEqual(130);
    expect(known.size).toBe(files.length);
    for (const { file, data } of entries) {
      expect(schema.safeParse(data), file).toMatchObject({ success: true });
      expect(file).toBe(`${data.slug}.json`);
      expect(data.secondary_muscles.filter((muscle) => data.primary_muscles.includes(muscle)), file).toEqual([]);
      for (const value of [data.easier_variant, data.harder_variant]) {
        if (value.startsWith('slug:')) {
          const target = slug.parse(value.slice(5));
          expect(target, file).not.toBe(data.slug);
          expect(known.has(target), file).toBe(true);
        } else {
          expect(value, file).toMatch(/\.$/);
        }
      }
    }
    const migration = read(new URL('20261029140000_0008_training_lifestyle.sql', migrations));
    const legacy = Array.from(migration.matchAll(/^  \('([a-z0-9-]+)', /gm), (match) => match[1]);
    expect(legacy).toHaveLength(42);
    const programSlugs = PROGRAMS.flatMap((program) => program.days.flatMap((day) => day.exercises.map((exercise) => exercise.slug)));
    const required = [...legacy, ...programSlugs, ...STARTER_STRENGTH.map(({ slug }) => slug)];
    expect(required.filter((slug) => !known.has(slug))).toEqual([]);
  });

  it('håller den genererade SQL-filen i synk med katalogen', () => {
    const sql = execFileSync(process.execPath, ['scripts/exercises/generate-migration.mjs'], { encoding: 'utf8' });
    expect(sql).toBe(read(new URL('20261220200000_0018_ovningar.sql', migrations)));
  });
});

describe('Övningsbiblioteket', () => {
  it('söker med flera ord i namn, muskler och utrustning och kombinerar filtren', () => {
    const matches = filterExercises(catalog, {
      query: '  KNABOJ   sätE  ', muscle: 'Ben och säte', equipment: 'Skivstång', location: 'gym', level: 'intermediate',
    });
    expect(matches.map(({ slug }) => slug)).toEqual(['knaboj-skivstang']);
    expect(filterExercises(catalog, { ...EMPTY_EXERCISE_FILTERS, query: 'triceps hantlar', location: 'home' }))
      .toEqual(expect.arrayContaining([expect.objectContaining({ slug: 'hantelpress' })]));
    expect(filterExercises(catalog, { ...EMPTY_EXERCISE_FILTERS, query: 'promenad', location: 'gym' })).toEqual([]);
  });

  it('stödjer äldre databasrader och exakta utrustningsfilter', () => {
    const legacy = {
      id: 'legacy', slug: 'legacy', name: 'Äldre övning', category: 'strength', level: null, location: null,
      description: null, instructions: [], muscle_group: null, met: null, equipment: 'Inget',
    };
    expect(filterExercises([legacy], { ...EMPTY_EXERCISE_FILTERS, equipment: 'Ingen utrustning' })).toEqual([legacy]);
    expect(filterExercises(catalog, { ...EMPTY_EXERCISE_FILTERS, equipment: 'Hantlar', location: 'outdoors' })).toEqual([]);
  });

  it('löser variantlänkar och ger ett begripligt resultat om målet saknas', () => {
    expect(resolveExerciseVariant('slug:armhavningar-kna', catalog))
      .toMatchObject({ label: 'Armhävningar på knä', exercise: { slug: 'armhavningar-kna' } });
    expect(resolveExerciseVariant('slug:saknas', catalog))
      .toEqual({ label: 'Varianten är inte tillgänglig.', exercise: undefined });
    expect(resolveExerciseVariant('Gör rörelsen sittande.', catalog)).toEqual({ label: 'Gör rörelsen sittande.', exercise: undefined });
  });

  it('väljer sekunder för kondition och rörlighet och repetitioner för styrka', () => {
    expect(exerciseDefaults('cardio')).toEqual({ timed: true, sets: 1, reps: '60' });
    expect(exerciseDefaults('mobility')).toEqual({ timed: true, sets: 3, reps: '30' });
    expect(exerciseDefaults('strength')).toEqual({ timed: false, sets: 3, reps: '8–12' });
  });
});
