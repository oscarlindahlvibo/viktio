// Shared contract for sleep tracking (v6-k1), wake-up missions (v6-k2) and alarm scheduling (v6-k3).
// Change only together with Claude: all three jobs build against these types.

/** What the user must do before the alarm stops. Photos and embeddings stay on the device. */
export type AlarmMission =
  | { kind: 'none' }
  | { kind: 'photo'; referenceId: string; label: string }
  | { kind: 'barcode'; code: string; label: string }
  | { kind: 'math'; difficulty: 1 | 2 | 3; count: number }
  | { kind: 'shake'; count: number };

export type Alarm = {
  id: string;
  label: string;
  /** Local wall-clock time, "HH:MM". */
  time: string;
  /** 0 = Sunday … 6 = Saturday. Empty = one-off. */
  days: number[];
  enabled: boolean;
  /** Smart wake: may ring up to this many minutes early when sleep tracking sees light sleep. 0 = off. */
  smartWindowMin: 0 | 10 | 20 | 30;
  mission: AlarmMission;
  sound: string;
  /** 0 = snooze disabled. */
  snoozeMin: 0 | 5 | 9 | 10;
  /** Gradually raise volume over this many seconds. */
  rampSec: 0 | 30 | 60;
  /** Sound, vibration or both. Missing means both (alarms saved before this option existed). */
  output?: AlarmOutput;
};

export type AlarmOutput = 'both' | 'sound' | 'vibration';

export const alarmOutput = (alarm: Pick<Alarm, 'output'>): AlarmOutput => alarm.output ?? 'both';

export type MissionRunnerProps = {
  mission: AlarmMission;
  /** Called once when the mission is solved; the alarm stops then. */
  onComplete: () => void;
};

export type MissionSetupProps = {
  value: AlarmMission;
  onChange: (mission: AlarmMission) => void;
};

/** Why the alarm rang: at the set time, or early inside the smart window. */
export type RingReason = 'scheduled' | 'smart' | 'snooze';
