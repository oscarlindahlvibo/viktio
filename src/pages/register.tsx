import { BrandLogo } from '@/components/brand/brand-logo';

import { useState } from 'react';
import { useRouter } from '@/lib/navigation';
import { supabase } from '@/lib/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { PRIVACY_POLICY_VERSION } from '@/lib/privacy';
import { Link } from '@/lib/navigation';

export default function RegisterPage() {
  const router = useRouter();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [consent, setConsent] = useState(false);

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    const { data, error } = await supabase.auth.signUp({ email, password });
    if (error) {
      toast.error(error.message);
      setLoading(false);
      return;
    }

    if (data.user) {
      await supabase.from('profiles').upsert({
        id: data.user.id,
        onboarding_completed: false,
        health_data_consent_at: new Date().toISOString(),
        privacy_policy_version: PRIVACY_POLICY_VERSION,
      });
      toast.success('Ditt konto har skapats.');
      router.replace('/onboarding');
    } else {
      toast.success('Kolla din e-post för att bekräfta kontot.');
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-dvh flex-col bg-background px-6 py-8 md:py-12">
      <div className="flex flex-1 flex-col justify-center mx-auto w-full max-w-[28rem]">
        <Link href="/" aria-label="Viktio startsida" className="mb-8 inline-flex min-h-11 self-start items-center text-brand"><BrandLogo className="h-10" /></Link>
        <div className="brand-hero relative mb-8 flex h-36 items-center justify-between overflow-hidden rounded-3xl px-6">
          <div className="brand-orbit absolute -right-8 -top-24 h-64 w-64" aria-hidden="true" />
          <p className="relative text-xl font-medium leading-snug tracking-tight">Din vardag.<br /><span className="text-hero-accent">Din riktning.</span></p>
          <img src="/illustrations/breakfast.webp" alt="" width="136" height="136" className="relative -mr-3 h-32 w-32" />
        </div>

        <h1 className="text-title font-semibold tracking-tight mb-2">Kom igång</h1>
        <p className="text-sm text-muted-foreground mb-6">Skapa ditt konto för att använda Viktio.</p>

        <form onSubmit={handleRegister} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="email">E-post</Label>
            <Input
              id="email"
              type="email"
              placeholder="namn@example.se"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoComplete="email"
              className="h-12 rounded-xl"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="password">Lösenord</Label>
            <Input
              id="password"
              type="password"
              placeholder="Minst 6 tecken"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={6}
              autoComplete="new-password"
              className="h-12 rounded-xl"
            />
          </div>
          <label className="flex items-start gap-3 text-sm text-muted-foreground">
            <input
              type="checkbox"
              checked={consent}
              onChange={(e) => setConsent(e.target.checked)}
              className="mt-1 h-4 w-4 accent-primary"
              required
            />
            <span>
              Jag samtycker till att Viktio behandlar mina hälsouppgifter (t.ex. vikt, mat och träning) enligt{' '}
              <Link href="/integritet" className="text-brand font-medium">integritetspolicyn</Link>.
            </span>
          </label>
          <Button
            type="submit"
            disabled={loading || !consent}
            className="h-12 rounded-xl text-base font-semibold w-full"
          >
            {loading ? <Loader2 className="h-5 w-5 animate-spin" /> : 'Skapa konto'}
          </Button>
        </form>

        <div className="mt-8 flex items-center justify-center">
          <Link href="/login" className="text-sm text-muted-foreground">
            Har du redan ett konto? <span className="text-brand font-semibold">Logga in</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
