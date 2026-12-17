import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet';
import type { VoiceSettings } from '@/lib/voice';
import type { CounterSettings, Tempo } from '@/lib/workout/coach';

export function SessionSettings({ voice, counter, onVoice, onCounter, onClose }: {
  voice: VoiceSettings;
  counter: CounterSettings;
  onVoice: (patch: Partial<VoiceSettings>) => void;
  onCounter: (patch: Partial<CounterSettings>) => void;
  onClose: () => void;
}) {
  return (
    <Sheet open onOpenChange={(open) => { if (!open) onClose(); }}>
      <SheetContent side="bottom" className="max-h-[85dvh] space-y-4 overflow-y-auto pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        <SheetTitle>Röst och tempo</SheetTitle>
        <SheetDescription className="pr-8">
          Appen använder telefonens ljudhantering för att sänka musik under rösten. Det kan variera mellan telefoner. Webbläsaren kan inte sänka musiken.
        </SheetDescription>
        <label className="flex min-h-12 items-center justify-between gap-4 font-medium">
          Röstcoach
          <input type="checkbox" className="size-6 accent-primary" checked={voice.enabled}
            onChange={(event) => onVoice({ enabled: event.target.checked })} />
        </label>
        <label className="grid gap-1">
          <span>Volym · {Math.round(voice.volume * 100)} %</span>
          <input type="range" className="h-10 w-full accent-primary" min="0" max="1" step="0.05"
            value={voice.volume} disabled={!voice.enabled} onChange={(event) => onVoice({ volume: Number(event.target.value) })} />
        </label>
        <label className="grid gap-1">
          <span>Rösthastighet · {voice.rate.toLocaleString('sv-SE')}×</span>
          <input type="range" className="h-10 w-full accent-primary" min="0.5" max="2" step="0.1"
            value={voice.rate} disabled={!voice.enabled} onChange={(event) => onVoice({ rate: Number(event.target.value) })} />
        </label>
        <div className="border-t border-border pt-3">
          <label className="flex min-h-12 items-center justify-between gap-4 font-medium">
            Repräkning med tempo
            <input type="checkbox" className="size-6 accent-primary" checked={counter.enabled}
              onChange={(event) => onCounter({ enabled: event.target.checked })} />
          </label>
          <p className="text-sm text-muted-foreground">Räknaren följer tempot du väljer. Du kan rätta antalet om du gör färre reps.</p>
        </div>
        <label className="grid gap-1">
          Tempo
          <select className="h-12 rounded-xl border border-input bg-card px-3" value={counter.tempo} disabled={!counter.enabled}
            onChange={(event) => onCounter({ tempo: event.target.value as Tempo })}>
            <option value="slow">Långsamt</option>
            <option value="normal">Normalt</option>
            <option value="fast">Snabbt</option>
          </select>
        </label>
        <label className="flex min-h-12 items-center justify-between gap-4">
          Läs upp bara sista tre repsen
          <input type="checkbox" className="size-6 accent-primary" checked={counter.lastThree} disabled={!counter.enabled || !voice.enabled}
            onChange={(event) => onCounter({ lastThree: event.target.checked })} />
        </label>
      </SheetContent>
    </Sheet>
  );
}
