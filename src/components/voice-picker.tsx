import { useEffect, useState } from 'react';
import { Check, Play } from 'lucide-react';
import { listSwedishVoices, readVoiceSettings, speak, writeVoiceSettings, type VoiceOption } from '@/lib/voice';
import { cn } from '@/lib/utils';

const SAMPLE = 'Ett. Två. Tre. Bra tempo, fortsätt så.';

/** Lists the phone's Swedish voices; picking one plays a sample and saves it for every pass. */
export function VoicePicker({ onChange }: { onChange?: (voiceId: string | null) => void }) {
  const [voices, setVoices] = useState<VoiceOption[]>();
  const [chosen, setChosen] = useState(() => readVoiceSettings().voiceId ?? null);

  useEffect(() => {
    let active = true;
    void listSwedishVoices().then((list) => { if (active) setVoices(list); }).catch(() => { if (active) setVoices([]); });
    return () => { active = false; };
  }, []);

  function pick(id: string | null) {
    writeVoiceSettings({ voiceId: id });
    setChosen(id);
    onChange?.(id);
    void speak(SAMPLE, { interrupt: true });
  }

  const hasGood = voices?.some((voice) => voice.quality);
  const current = voices?.some((voice) => voice.id === chosen) ? chosen : null;
  return (
    <div className="space-y-2">
      <p id="voice-choice" className="font-medium">Röst</p>
      {!voices ? <p role="status" className="text-sm text-muted-foreground">Letar efter svenska röster …</p> : (
        <ul role="radiogroup" aria-labelledby="voice-choice" className="space-y-1.5">
          {[{ id: null, name: 'Telefonens standard', quality: null } as const, ...voices].map((voice) => {
            const selected = current === voice.id;
            return (
              <li key={voice.id ?? 'default'}>
                <button type="button" role="radio" aria-checked={selected} onClick={() => pick(voice.id)}
                  className={cn('flex min-h-12 w-full items-center gap-3 rounded-2xl border px-4 text-left text-sm transition-colors',
                    selected ? 'border-brand bg-brand-soft' : 'border-border')}>
                  <span className="flex-1 font-medium">{voice.name}</span>
                  {voice.quality && <span className="rounded-full bg-card px-2 py-0.5 text-xs text-muted-foreground">{voice.quality}</span>}
                  {selected ? <Check className="size-4 text-brand" aria-hidden /> : <Play className="size-4 text-muted-foreground" aria-hidden />}
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {voices && voices.length === 0 && <p className="text-sm text-muted-foreground">Telefonen har ingen svensk röst installerad. Standardrösten används.</p>}
      {voices && !hasGood && (
        <p className="text-sm text-muted-foreground">
          Mer naturliga röster finns gratis på iPhone: Inställningar, Hjälpmedel, Uppläst innehåll, Röster, Svenska. Ladda ner Alva, Klara eller Oskar i kvaliteten Förbättrad eller Premium. På Android finns de under Text-till-tal.
        </p>
      )}
    </div>
  );
}
