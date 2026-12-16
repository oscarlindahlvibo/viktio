import simulationReport from '../../docs/simulering-v2.md?raw';

import { useState, useEffect } from 'react';
import { useRouter } from '@/lib/navigation';
import { supabase } from '@/lib/supabase/client';
import { useAuth } from '@/components/providers/auth-provider';
import { Loader2, Shield, Database, Settings, Package } from 'lucide-react';
import { toast } from 'sonner';
import type { FoodStatus } from '@/lib/types';
import { cn } from '@/lib/utils';

const FOOD_STATUS_LABELS: Record<FoodStatus, string> = {
  imported: 'Importerad',
  verified: 'Verifierad',
  user_created: 'Eget',
  estimated: 'Uppskattad',
  needs_review: 'Behöver granskas',
};

export default function AdminPage() {
  const router = useRouter();
  const { user, loading } = useAuth();
  const [tab, setTab] = useState<'foods' | 'engine' | 'providers' | 'settings'>('foods');
  const [isAdmin, setIsAdmin] = useState<boolean | null>(null);

  useEffect(() => {
    if (!user) return;
    supabase.rpc('is_admin').then(({ data }) => setIsAdmin(data === true));
  }, [user]);

  if (loading || (user && isAdmin === null)) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!user) {
    router.replace('/login');
    return null;
  }

  if (!isAdmin) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-background px-4 text-center">
        <Shield className="h-8 w-8 text-muted-foreground" />
        <p className="font-medium">Du har inte behörighet till adminsidan.</p>
        <button onClick={() => router.replace('/app')} className="min-h-11 text-sm text-primary">
          Tillbaka till appen
        </button>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Admin header */}
      <div className="border-b border-border bg-card">
        <div className="max-w-4xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Shield className="h-5 w-5 text-primary" />
            <h1 className="text-xl font-bold">Admin</h1>
          </div>
          <button
            onClick={() => router.push('/app')}
            className="min-h-11 text-sm text-muted-foreground hover:text-foreground"
          >
            Tillbaka till appen
          </button>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-4 py-6">
        {/* Tabs */}
        <div className="flex gap-2 mb-6 overflow-x-auto no-scrollbar">
          {[
            { key: 'foods', label: 'Matdatabas', icon: Database },
            { key: 'engine', label: 'Poängmotor', icon: Settings },
            { key: 'providers', label: 'Leverantörer', icon: Package },
            { key: 'settings', label: 'Inställningar', icon: Settings },
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.key}
                onClick={() => setTab(t.key as typeof tab)}
                className={cn(
                  'flex min-h-11 items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium whitespace-nowrap border-2 transition-all',
                  tab === t.key
                    ? 'border-primary bg-primary text-white'
                    : 'border-border bg-card',
                )}
              >
                <Icon className="h-4 w-4" />
                {t.label}
              </button>
            );
          })}
        </div>

        {tab === 'foods' && <FoodsAdmin />}
        {tab === 'engine' && <EngineAdmin />}
        {tab === 'providers' && <ProvidersAdmin />}
        {tab === 'settings' && <SettingsAdmin />}
      </div>
    </div>
  );
}

function FoodsAdmin() {
  const [foods, setFoods] = useState<
    { id: string; name: string; brand: string | null; status: FoodStatus; zero_point: boolean; barcode: string | null }[]
  >([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  const loadFoods = async () => {
    setLoading(true);
    const { data } = await supabase
      .from('foods')
      .select('id, name, brand, status, zero_point, barcode')
      .ilike('name', `%${search}%`)
      .order('created_at', { ascending: false })
      .limit(50);
    setFoods(data || []);
    setLoading(false);
  };

  useEffect(() => {
    const t = setTimeout(loadFoods, 300);
    return () => clearTimeout(t);
  }, [search]);

  return (
    <div>
      <input
        type="text"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Sök i matdatabasen..."
        className="w-full h-12 rounded-xl border border-border bg-card px-4 mb-4"
      />
      <p className="text-sm text-muted-foreground mb-3">{foods.length} livsmedel</p>
      <div className="space-y-2">
        {foods.map((f) => (
          <div key={f.id} className="flex items-center justify-between p-3 rounded-xl bg-card border border-border">
            <div>
              <p className="text-sm font-medium">{f.name}</p>
              <p className="text-xs text-muted-foreground">
                {f.brand && `${f.brand} • `}
                <span className={
                  f.status === 'verified' ? 'text-success' :
                  f.status === 'needs_review' ? 'text-warning' :
                  'text-muted-foreground'
                }>{FOOD_STATUS_LABELS[f.status] ?? 'Okänd status'}</span>
                {f.barcode && ` • ${f.barcode}`}
              </p>
            </div>
            {f.zero_point && (
              <span className="px-2 py-1 rounded-full bg-primary-lighter text-primary text-xs font-bold">Nollpoäng</span>
            )}
          </div>
        ))}
      </div>
      {loading && <p className="text-center text-muted-foreground py-4">Laddar...</p>}
    </div>
  );
}

function EngineAdmin() {
  const ruleLabels: Record<string, string> = {
    calorie_weight: 'Energi', protein_weight: 'Protein', sugar_weight: 'Totalt socker',
    added_sugar_weight: 'Tillsatt socker', saturated_fat_weight: 'Mättat fett', fat_weight: 'Fett',
    fiber_weight: 'Fiber', sodium_weight: 'Natrium', min_points: 'Lägsta poäng per 100 g',
    round_precision: 'Antal decimaler', vegetables_only_zero: 'Nollpoäng enbart för grönsaker och svamp',
    points_per_100g_divisor: 'Poängdivisor per 100 g', daily_budget_base: 'Grundbudget',
    daily_budget_protein_adj: 'Budgetjustering för protein', daily_budget_activity_adj: 'Budgetjustering för aktivitet',
  };
  const [versions, setVersions] = useState<{ id: string; version: string; label: string; is_active: boolean }[]>([]);
  const [rules, setRules] = useState<{ id: string; engine_version_id: string; rule_key: string; rule_value: number }[]>([]);
  const [selected, setSelected] = useState('');
  const [busy, setBusy] = useState(false);
  const load = async () => {
    const [v, r] = await Promise.all([
      supabase.from('point_engine_versions').select('*').order('created_at', { ascending: false }),
      supabase.from('point_engine_rules').select('*'),
    ]);
    if (v.error || r.error) { toast.error('Kunde inte läsa poängmotorerna'); return; }
    setVersions(v.data ?? []);
    setRules(r.data ?? []);
    setSelected(current => current || v.data?.find(v => v.is_active)?.id || '');
  };
  useEffect(() => { void load(); }, []);
  const handleActivate = async (version: string) => {
    if (!window.confirm(`Aktivera ${version} för nya beräkningar? Beslut om nollpoäng, budget och granskning av simuleringen ska vara klart. Historiska dagboksrader behåller sina poäng.`)) return;
    setBusy(true);
    try {
      const { error } = await supabase.rpc('activate_engine_version', { p_version: version });
      if (error) throw error;
      toast.success('Motor aktiverad. Läs in appen igen för nya beräkningar.');
      await load();
    } catch { toast.error('Kunde inte aktivera motorn'); }
    finally { setBusy(false); }
  };
  return <div className="space-y-6">
    <h2 className="text-lg font-bold">Versioner av poängmotorn</h2>
    <p className="text-sm text-muted-foreground">V2 är ett inaktivt förslag. Aktivering kräver Oscars beslut och granskning av budget, nollpoäng och klientintegration.</p>
    {versions.map(v => <div key={v.id} className="flex items-center justify-between rounded-xl border p-3">
      <button onClick={() => setSelected(v.id)} className="text-left"><span className="font-medium">{v.label.replace(/points engine/gi, 'Poängmotor').replace(/points?/gi, 'poäng')}</span><br />{v.version}</button>
      {v.is_active ? <span>Aktiv</span> : <button disabled={busy} onClick={() => handleActivate(v.version)} className="min-h-11 rounded-xl bg-muted px-3">Aktivera</button>}
    </div>)}
    <label className="block">Visa regler för<select className="ml-2 rounded border p-2" value={selected} onChange={e => setSelected(e.target.value)}>
      {versions.map(v => <option key={v.id} value={v.id}>{v.version}</option>)}
    </select></label>
    <dl className="space-y-2 rounded-xl border p-4">{rules.filter(r => r.engine_version_id === selected).map(r => <div key={r.id} className="flex justify-between gap-3 text-sm">
      <dt>{ruleLabels[r.rule_key] ?? r.rule_key.replace(/points/gi, 'poäng').replace(/_/g, ' ')}</dt><dd>{r.rule_value}</dd>
    </div>)}</dl>
    <details className="rounded-xl border p-4"><summary className="cursor-pointer font-semibold">Simuleringsresultat v1 mot v2</summary>
      <p className="my-2 text-sm text-muted-foreground">Versionsbundet lokalt seed- och golden-underlag. Ingen produktionsdata. Rapporten uppdateras med simuleringsskriptet före nytt bygge.</p>
      <pre className="max-h-[70vh] overflow-auto whitespace-pre-wrap text-xs">{simulationReport}</pre>
    </details>
  </div>;
}

function ProvidersAdmin() {
  const providers = [
    { name: 'ICA', status: 'Ej ansluten', color: 'text-muted-foreground' },
    { name: 'Coop', status: 'Ej ansluten', color: 'text-muted-foreground' },
    { name: 'City Gross', status: 'Ej ansluten', color: 'text-muted-foreground' },
    { name: 'Mathem', status: 'Ej ansluten', color: 'text-muted-foreground' },
    { name: 'Willys/Axfood', status: 'Ej ansluten', color: 'text-muted-foreground' },
    { name: 'Open Food Facts', status: 'Aktiv (skrivskydd)', color: 'text-success' },
  ];

  return (
    <div>
      <h2 className="text-lg font-bold mb-3">Leverantörer</h2>
      <p className="text-sm text-muted-foreground mb-4">
        Externa matdatabaser och återförsäljare. Leverantörer utan API-anslutning visas som inaktiva utan att påverka appen.
      </p>
      <div className="space-y-2">
        {providers.map((p) => (
          <div key={p.name} className="flex items-center justify-between p-3 rounded-xl bg-card border border-border">
            <span className="font-medium">{p.name}</span>
            <span className={`text-sm ${p.color}`}>{p.status}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

const SETTING_LABELS: Record<string, string> = {
  points_label: 'Namn på poäng',
  points_label_plural: 'Namn på poäng i plural',
  weekly_points_default: 'Standardvärde för veckopool',
  exercise_bonus_enabled: 'Aktivitetspoäng aktiverade',
  exercise_bonus_rate: 'Faktor för aktivitetspoäng',
  app_name: 'Appnamn',
  language: 'Språk',
};

function SettingsAdmin() {
  const [settings, setSettings] = useState<
    { key: string; value: string }[]
  >([]);

  useEffect(() => {
    supabase
      .from('app_settings')
      .select('key, value')
      .then(({ data }) => {
        if (data) {
          setSettings(data.map((s: { key: string; value: string }) => ({
            key: s.key,
            value: s.value === 'points' || s.value === 'Points' ? 'poäng' :
                  typeof s.value === 'boolean' ? (s.value ? 'Ja' : 'Nej') :
                  typeof s.value === 'string' ? s.value : JSON.stringify(s.value),
          })));
        }
      });
  }, []);

  return (
    <div>
      <h2 className="text-lg font-bold mb-3">Appinställningar</h2>
      <div className="rounded-2xl bg-card border border-border p-4 space-y-2">
        {settings.map((s) => (
          <div key={s.key} className="flex items-center justify-between text-sm">
            <span className="text-muted-foreground">{SETTING_LABELS[s.key] ?? s.key}</span>
            <span className="font-mono">{s.value}</span>
          </div>
        ))}
      </div>
      <p className="text-xs text-muted-foreground mt-2">
        Här kan du byta namn på poäng till något annat, ändra veckopoolens storlek och mer.
      </p>
    </div>
  );
}
