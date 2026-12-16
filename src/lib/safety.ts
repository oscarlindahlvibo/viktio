import { toLocalDate } from './dates';
import type { ActivityLevel, Sex } from './types';

export type GoalBlockReason = 'birth_date' | 'underage' | 'measurements' | 'underweight' | 'target_weight';
export type PauseReason = 'age' | 'user' | null;

interface GoalPolicyInput {
  dateOfBirth?: string | null;
  today: Date;
  heightCm?: number | null;
  weightKg?: number | null;
  targetWeightKg?: number | null;
  sex?: Sex | null;
  activity?: ActivityLevel | null;
}

function isCalendarDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith('0000')) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

export function ageOnLocalDate(dateOfBirth: string | null | undefined, today: Date): number | null {
  const localDate = toLocalDate(today);
  if (!dateOfBirth || !isCalendarDate(dateOfBirth) || !isCalendarDate(localDate) || dateOfBirth > localDate) return null;
  const years = Number(localDate.slice(0, 4)) - Number(dateOfBirth.slice(0, 4));
  // A leap-day birthday is reached on 1 March in a non-leap year.
  return years - Number(localDate.slice(5) < dateOfBirth.slice(5));
}

export function ageBlockReason(dateOfBirth: string | null | undefined, today: Date): GoalBlockReason | null {
  const age = ageOnLocalDate(dateOfBirth, today);
  return age === null ? 'birth_date' : age < 18 ? 'underage' : null;
}

function bmiBelowMinimum(weightKg: number, heightCm: number) {
  return (weightKg * 10_000) / (heightCm * heightCm) < 18.5;
}

export function positiveNumber(value: number | null | undefined): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0;
}

export function goalPolicy({ dateOfBirth, today, heightCm, weightKg, targetWeightKg, sex, activity }: GoalPolicyInput) {
  let reason = ageBlockReason(dateOfBirth, today);
  if (!reason) {
    if (!positiveNumber(heightCm) || !positiveNumber(weightKg) || !sex || !activity) reason = 'measurements';
    else if (bmiBelowMinimum(weightKg, heightCm)) reason = 'underweight';
    else if (targetWeightKg != null && (!positiveNumber(targetWeightKg) || bmiBelowMinimum(targetWeightKg, heightCm))) reason = 'target_weight';
  }
  return { allowed: reason === null, reason };
}

export const GOAL_BLOCK_TEXT: Record<GoalBlockReason, string> = {
  birth_date: 'Ange ett giltigt födelsedatum. Automatiska viktmål är tillgängliga från 18 år.',
  underage: 'Automatiska viktmål och poäng är pausade tills ditt födelsedatum visar att du har fyllt 18 år.',
  measurements: 'Ange längd, vikt och aktivitetsnivå för att kunna använda automatiska mål.',
  underweight: 'Automatiska viktminskningsmål är pausade vid BMI under 18,5. Du kan fokusera på att bibehålla vikten i poängfritt läge.',
  target_weight: 'Målvikten behöver motsvara ett BMI på minst 18,5.',
};
