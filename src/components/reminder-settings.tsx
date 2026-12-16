import { useState } from 'react';
import { Bell } from 'lucide-react';
import { toast } from 'sonner';
import { Card } from '@/components/ui/card';
import { Switch } from '@/components/ui/switch';
import { Button } from '@/components/ui/button';
import { loadReminders, remindersSupported, saveReminders, type Reminder } from '@/lib/reminders';

const pad = (n: number) => String(n).padStart(2, '0');

export function ReminderSettings({ userId, pointsPaused }: { userId: string; pointsPaused: boolean }) {
  const [reminders, setReminders] = useState<Reminder[]>(loadReminders);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);

  const update = (id: number, patch: Partial<Reminder>) => {
    setReminders((list) => list.map((r) => (r.id === id ? { ...r, ...patch } : r)));
    setDirty(true);
  };

  const handleSave = async () => {
    if (saving) return;
    setSaving(true);
    try {
      const scheduled = await saveReminders(reminders, userId, pointsPaused);
      setDirty(false);
      if (scheduled || !remindersSupported()) toast.success('Påminnelser sparade');
      else toast.error('Tillåt notiser för Viktio i telefonens inställningar');
    } catch {
      toast.error('Kunde inte uppdatera påminnelserna');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card className="p-5 rounded-2xl mb-4">
      <div className="flex items-center gap-2 mb-1">
        <Bell className="h-4 w-4 text-primary" />
        <h2 className="font-semibold">Påminnelser</h2>
      </div>
      {!remindersSupported() && (
        <p className="text-xs text-muted-foreground mb-3">Påminnelser fungerar i Viktio-appen för iPhone och Android.</p>
      )}
      {remindersSupported() && (
        <p className="text-xs text-muted-foreground">Måltidspåminnelser planeras för sju dagar i taget och förnyas när du använder appen.</p>
      )}
      <div className="divide-y divide-border">
        {reminders.filter((r) => !pointsPaused || !r.weekday).map((r) => (
          <div key={r.id} className="flex items-center gap-3 py-3">
            <div className="flex-1">
              <p className="text-sm font-medium">{r.label}</p>
              {r.weekday && <p className="text-xs text-muted-foreground">Varje måndag</p>}
            </div>
            <input
              type="time"
              disabled={saving}
              aria-label={`Tid för ${r.label.toLocaleLowerCase('sv-SE')}`}
              value={`${pad(r.hour)}:${pad(r.minute)}`}
              onChange={(e) => {
                if (!e.currentTarget.value) return;
                const [hour, minute] = e.currentTarget.value.split(':').map(Number);
                update(r.id, { hour, minute });
              }}
              className="rounded-lg border border-border bg-background px-2 py-1 text-sm"
            />
            <Switch disabled={saving} aria-label={r.label} checked={r.enabled} onCheckedChange={(v) => update(r.id, { enabled: v })} />
          </div>
        ))}
      </div>
      {dirty && (
        <Button disabled={saving} onClick={() => void handleSave()} className="w-full h-11 rounded-xl mt-3">
          Spara påminnelser
        </Button>
      )}
    </Card>
  );
}
