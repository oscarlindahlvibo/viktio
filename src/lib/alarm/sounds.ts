export const ALARM_SOUNDS = [
  { id: 'morgonglimt', label: 'Morgonglimt' },
  { id: 'daggry', label: 'Daggry' },
  { id: 'klang', label: 'Klang' },
] as const;

export function alarmSound(id: string) {
  return ALARM_SOUNDS.find((sound) => sound.id === id) ?? ALARM_SOUNDS[0];
}

export function soundUrl(id: string) {
  return `${import.meta.env.BASE_URL}sounds/${alarmSound(id).id}.wav`;
}
