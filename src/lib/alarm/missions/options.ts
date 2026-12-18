import type { AlarmMission } from '@/lib/alarm/contract';

export const MISSIONS = {
  photo: { title: 'Foto', description: 'Fota en plats eller sak' },
  barcode: { title: 'Streckkod', description: 'Skanna en vald vara' },
  math: { title: 'Matte', description: 'Lös några mattetal' },
  shake: { title: 'Skaka', description: 'Skaka din telefon' },
  none: { title: 'Inget uppdrag', description: 'Stäng av larmet direkt' },
} satisfies Record<AlarmMission['kind'], { title: string; description: string }>;

export const DIFFICULTIES = { 1: 'Lätt', 2: 'Mellan', 3: 'Svår' };
export const MATH_COUNTS = [1, 2, 3, 4, 5];
export const SHAKE_COUNTS = [5, 10, 15, 20, 25, 30];
export const FALLBACK_MISSION = { kind: 'math', difficulty: 3, count: 2 } as const;

export function missionTarget(count: number, fallback: number, maximum: number) {
  return Number.isInteger(count) && count > 0 ? Math.min(count, maximum) : fallback;
}
