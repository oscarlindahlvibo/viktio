import { shiftLocalDate, toLocalDate } from '@/lib/dates';
import type { PauseReason } from '@/lib/safety';
import { COACH_TEXT_BY_ID, type CoachMessage } from './texts';

export type SupportChoice = 'urge' | 'stress' | 'boredom' | 'hard_day' | 'movement' | 'write' | 'hungry' | 'unsure' | 'eating_concern';
export type CoachEvent =
  | { kind: 'start' | 'return' }
  | { kind: 'logged'; domain: 'food' | 'water' | 'routine'; routineKey?: string }
  | { kind: 'training'; completed: boolean; setsSaved: boolean }
  | { kind: 'help'; choice: SupportChoice };

export interface CoachImpression {
  local_day: string;
  event_kind: CoachEvent['kind'];
  message_id: string;
}

export interface CoachContext {
  event: CoachEvent;
  now: Date;
  viewedDay: string;
  pointsPaused: boolean;
  pauseReason?: PauseReason;
  proactiveEnabled?: boolean;
  safety?: {
    selfReportedBingeOrCompensation?: boolean;
    confirmedVeryLowDays?: number;
  };
  food?: { entries: number; baseBalance?: number | null; coachingEnabled?: boolean };
  water?: { ml: number; goalMl: number; restricted?: boolean };
  training?: { minutes: number };
  sleep?: { quality?: number | null; windowStart?: string; windowEnd?: string };
  routines?: { key: string; done: boolean }[];
  lastLoggedDay?: string | null;
  history: readonly CoachImpression[];
}

export const PRIVATE_SUPPORT_ID = 'C01';
export const MAX_DAILY_MESSAGES = 3;
export const REPEAT_DAYS = 14;

function inSleepWindow(now: Date, start: string, end: string) {
  const localTime = now.toTimeString().slice(0, 5);
  const a = start.slice(0, 5);
  const b = end.slice(0, 5);
  if (a === b) return false;
  return a < b ? localTime >= a && localTime < b : localTime >= a || localTime < b;
}

function candidates(context: CoachContext): string[] {
  const { event, now, food, water, routines, sleep, training, lastLoggedDay } = context;
  const hour = now.getHours();
  const routine = (key: string) => routines?.find((item) => item.key === key);

  switch (event.kind) {
    case 'help':
      switch (event.choice) {
        case 'hungry': return ['C06', 'C13'];
        case 'unsure': return ['C07'];
        case 'urge': return hour >= 18 ? ['S01', 'C10'] : ['C10'];
        case 'stress': return ['S09', 'C08'];
        case 'boredom': return ['S11', 'C09'];
        case 'hard_day': return ['R01', 'C14'];
        case 'write': return ['C02', 'C03'];
        case 'movement': return training?.minutes || (sleep?.quality != null && sleep.quality <= 2)
          ? ['C15'] : ['C11', 'C16'];
        case 'eating_concern': return [PRIVATE_SUPPORT_ID];
      }
    case 'logged':
      if (event.domain === 'food' && food?.entries && food.coachingEnabled && food.baseBalance != null && food.baseBalance <= 0) {
        return ['S17', 'C05'];
      }
      if (event.domain === 'routine' && event.routineKey === 'walk' && routine('walk')?.done) return ['C04'];
      return [];
    case 'training':
      if (!event.completed && event.setsSaved) return ['T10'];
      return event.completed ? ['T09'] : [];
    case 'return':
      return lastLoggedDay && lastLoggedDay <= shiftLocalDate(toLocalDate(now), -3) ? ['R04', 'C12'] : [];
    case 'start':
      if (routine('sleep')?.done === false && sleep?.windowStart && sleep.windowEnd &&
          inSleepWindow(now, sleep.windowStart, sleep.windowEnd)) return ['Å03'];
      if (routine('water')?.done === false && water && !water.restricted &&
          water.goalMl > 0 && water.ml >= 0 && water.ml < water.goalMl) {
        if (hour >= 8 && hour < 12) return ['V01'];
        if (hour >= 13 && hour < 17) return ['V04'];
      }
      return [];
  }
}

export function decide(context: CoachContext): CoachMessage | null {
  const { event, viewedDay, now, history, safety, pointsPaused, pauseReason } = context;
  const today = toLocalDate(now);
  if (viewedDay !== today) return null;

  // Access to private care guidance stays available independently of coach frequency.
  if ((event.kind === 'help' && event.choice === 'eating_concern') ||
      safety?.selfReportedBingeOrCompensation || (safety?.confirmedVeryLowDays ?? 0) >= 2) {
    return COACH_TEXT_BY_ID.get(PRIVATE_SUPPORT_ID) ?? null;
  }

  if (event.kind !== 'help' && context.proactiveEnabled === false) return null;
  const todayHistory = history.filter(({ local_day }) => local_day === today);
  if (todayHistory.length >= MAX_DAILY_MESSAGES) return null;
  if (event.kind !== 'help' && todayHistory.some(({ event_kind }) => event_kind === event.kind)) return null;

  const cutoff = shiftLocalDate(today, -(REPEAT_DAYS - 1));
  const recent = new Set(history.filter(({ local_day }) => local_day >= cutoff).map(({ message_id }) => message_id));
  const paused = pointsPaused || pauseReason === 'age';
  for (const id of candidates(context)) {
    const message = COACH_TEXT_BY_ID.get(id);
    if (message && (!paused || message.pausedAllowed) && !recent.has(id)) return message;
  }
  return null;
}
