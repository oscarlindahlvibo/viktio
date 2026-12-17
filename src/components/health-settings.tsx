import { useEffect, useId, useState } from 'react';
import { HeartPulse } from 'lucide-react';
import { toast } from 'sonner';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { useAuth } from '@/components/providers/auth-provider';
import { healthPlatformName, isHealthAvailable, syncHealth } from '@/lib/health-sync';
import {
  healthPreferences, lastHealthSync, requestHealthPreference, saveHealthPreferences,
  type HealthPreference,
} from '@/lib/health/preferences';

const settings: { key?: HealthPreference; label: string; description: string; unavailable?: boolean }[] = [
  { key: 'steps', label: 'Importera steg', description: 'Visar dina steg. Steg under ett sparat utepass räknas inte som extra aktivitet.' },
  { key: 'weight', label: 'Importera vikt', description: 'Lägger till mätningar från andra appar i din vikthistorik.' },
  { label: 'Importera sömn', description: 'Sömnen kan registreras i Viktio. Automatisk import stöds inte i den här versionen.' },
  {
    key: 'activity', label: 'Importera aktiv energi och träningspass',
    description: 'Hämtar aktiv energi från andra appar. Import av själva träningspassen stöds inte i den här versionen.',
  },
  { label: 'Exportera Viktios pass och utepass', description: 'Export av träningspass stöds inte i den här versionen.' },
  {
    key: 'exportWeight', label: 'Exportera vikt', unavailable: true,
    description: 'Vikt som du registrerar i Viktio kan delas med din hälsotjänst när exportfunktionen har aktiverats i appen.',
  },
];

export function HealthSettings() {
  const { user, profile } = useAuth();
  return user ? <AccountHealthSettings key={user.id} userId={user.id}
    weightKg={(profile?.id === user.id ? profile.current_weight_kg : null) ?? 75} /> : null;
}

function AccountHealthSettings({ userId, weightKg }: { userId: string; weightKg: number }) {
  const [available, setAvailable] = useState<boolean | null>(null);
  const [prefs, setPrefs] = useState(() => healthPreferences(userId));
  const [lastSync, setLastSync] = useState(() => lastHealthSync(userId));
  const [busy, setBusy] = useState(false);
  const id = useId();
  const name = healthPlatformName();

  useEffect(() => { void isHealthAvailable().then(setAvailable); }, []);

  const change = async (key: HealthPreference, enabled: boolean) => {
    setBusy(true);
    try {
      if (enabled && !await requestHealthPreference(key)) {
        toast.error(`Behörigheten kunde inte aktiveras. Kontrollera inställningarna i ${name}.`);
        return;
      }
      const updated = { ...prefs, [key]: enabled };
      saveHealthPreferences(userId, updated);
      setPrefs(updated);
    } catch {
      toast.error('Kunde inte ändra hälsoinställningen.');
    } finally {
      setBusy(false);
    }
  };

  const sync = async () => {
    setBusy(true);
    try {
      const result = await syncHealth(userId, weightKg);
      setLastSync(lastHealthSync(userId));
      if (result.missingPermission) toast.info(`Kontrollera läsbehörigheterna i ${name}.`);
      else if (!result.days && !result.weights) toast.info('Inga hälsomätningar att importera.');
      else toast.success('Hälsodata har synkroniserats.');
    } catch {
      toast.error('Kunde inte synkronisera hälsodata. Försök igen.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card className="mb-6 rounded-3xl border-0 p-4 shadow-card sm:p-6">
      <h2 className="flex items-center gap-2 font-semibold">
        <HeartPulse className="h-4 w-4 text-muted-foreground" aria-hidden />
        Apple Hälsa / Health Connect
      </h2>
      <p className="mt-1 text-xs text-muted-foreground">
        {available === false ? 'Kräver en kompatibel iPhone eller Android-enhet med hälsotjänsten tillgänglig.'
          : 'Välj vad du vill dela. Importen hämtar upp till sju dagar när appen startar.'}
      </p>
      <div className="my-3 divide-y">
        {settings.map(({ key, label, description, unavailable }, index) => {
          const field = `${id}-${index}`;
          return (
            <div className="flex items-center gap-3 py-3" key={label}>
              <div className="flex-1">
                <label htmlFor={field} className="text-sm font-medium">{label}</label>
                <p id={`${field}-description`} className="text-xs text-muted-foreground">{description}</p>
              </div>
              <Switch id={field} aria-describedby={`${field}-description`}
                checked={!!key && !unavailable && prefs[key]} disabled={!key || unavailable || available !== true || busy}
                onCheckedChange={(enabled) => { if (key) void change(key, enabled); }} />
            </div>
          );
        })}
      </div>
      <Button variant="outline" size="sm" className="rounded-xl"
        disabled={available !== true || busy || !(prefs.steps || prefs.weight || prefs.activity)} onClick={() => void sync()}>
        Synkronisera nu
      </Button>
      {lastSync && <p className="mt-2 text-xs text-muted-foreground">Senaste import {new Date(lastSync).toLocaleString('sv-SE')}</p>}
      <p className="mt-2 text-xs text-muted-foreground">
        När du stänger av ett reglage upphör delningen. Tidigare importerade uppgifter finns kvar.
        Du kan återkalla behörigheter i hälsotjänstens inställningar.
      </p>
    </Card>
  );
}
