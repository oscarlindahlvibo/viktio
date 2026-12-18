import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet';
import { useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { speak, swedishVoice, voiceSupported, type VoiceSettings } from '@/lib/voice';
import { Button } from '@/components/ui/button';
import { VoicePicker } from '@/components/voice-picker';
import { REST_OPTIONS, type CounterSettings, type Tempo } from '@/lib/workout/coach';

export function SessionSettings({ voice, counter, onVoice, onCounter, onClose }: {
  voice: VoiceSettings;
  counter: CounterSettings;
  onVoice: (patch: Partial<VoiceSettings>) => void;
  onCounter: (patch: Partial<CounterSettings>) => void;
  onClose: () => void;
}) {
  const [tested, setTested] = useState(false);
  const web = !Capacitor.isNativePlatform();
  return (
    <Sheet open onOpenChange={(open) => { if (!open) onClose(); }}>
      <SheetContent side="bottom" className="max-h-[85dvh] space-y-4 overflow-y-auto pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        <SheetTitle>Röst, vila och tempo</SheetTitle>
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
        {voice.enabled && voiceSupported() && <VoicePicker />}
        <Button type="button" variant="outline" className="min-h-11 w-full rounded-full" disabled={!voice.enabled || !voiceSupported()}
          onClick={() => { setTested(true); void speak('Ett. Två. Tre. Så här låter räknaren.', { interrupt: true }); }}>
          Testa rösten
        </Button>
        {!voiceSupported() && <p className="text-sm text-muted-foreground">Den här webbläsaren kan inte läsa upp text.</p>}
        {tested && web && voiceSupported() && (
          <p className="text-sm text-muted-foreground">
            {swedishVoice() ? 'Hörs inget? Kontrollera att telefonen inte är på ljudlöst och att volymen är uppskruvad.'
              : 'Webbläsaren hittar ingen svensk röst. Lägg till svenska under Inställningar, Hjälpmedel, Uppläst innehåll, Röster.'}
          </p>
        )}
        <div className="space-y-2 border-t border-border pt-3">
          <p id="rest-choice" className="font-medium">Vila mellan set</p>
          <div role="radiogroup" aria-labelledby="rest-choice" className="flex flex-wrap gap-2">
            {[...REST_OPTIONS, null].map((value) => (
              <button key={String(value)} type="button" role="radio" aria-checked={counter.restSec === value} onClick={() => onCounter({ restSec: value })}
                className={`min-h-10 rounded-full px-3.5 text-sm font-medium transition-colors ${counter.restSec === value ? 'bg-brand text-primary-foreground' : 'bg-muted text-foreground'}`}>
                {value === null ? 'Programmets' : value < 60 ? `${value} s` : `${value / 60 === 1 ? '1' : (value / 60).toLocaleString('sv-SE')} min`}
              </button>
            ))}
          </div>
          <p className="text-sm text-muted-foreground">Gäller nästa vila. Under vilan kan du lägga till 15 sekunder eller hoppa över den.</p>
        </div>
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
