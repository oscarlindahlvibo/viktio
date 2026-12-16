
import { useState } from 'react';
import { useRouter } from '@/lib/navigation';
import { supabase } from '@/lib/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Leaf, Loader2, ChevronRight } from 'lucide-react';
import { toast } from 'sonner';
import { Link } from '@/lib/navigation';

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      toast.error(error.message);
      setLoading(false);
    } else {
      router.replace('/');
    }
  };

  return (
    <div className="flex min-h-dvh flex-col bg-background px-6 py-8 md:py-12">
      <div className="flex flex-1 flex-col justify-center mx-auto w-full max-w-[28rem]">
        <div className="flex items-center gap-3 mb-8">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-soft">
            <Leaf className="h-5 w-5 stroke-[1.75] text-brand" />
          </div>
          <span className="text-section font-semibold tracking-tight">Viktio</span>
        </div>

        <h1 className="text-title font-semibold tracking-tight mb-2">Välkommen tillbaka</h1>
        <p className="text-sm text-muted-foreground mb-6">Logga in på ditt Viktio-konto.</p>

        <form onSubmit={handleLogin} className="space-y-4">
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
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              autoComplete="current-password"
              className="h-12 rounded-xl"
            />
          </div>
          <Button
            type="submit"
            disabled={loading}
            className="h-12 rounded-xl text-base font-semibold w-full"
          >
            {loading ? <Loader2 className="h-5 w-5 animate-spin" /> : 'Logga in'}
          </Button>
        </form>

        <div className="mt-8 flex items-center justify-center">
          <Link href="/register" className="text-sm text-muted-foreground">
            Inget konto? <span className="text-brand font-semibold">Skapa ett</span>
          </Link>
        </div>
      </div>

      <div className="mt-auto pt-8 text-center">
        <Link href="/register?demo=1" className="text-sm text-muted-foreground inline-flex items-center gap-1">
          Prova med demo-konto <ChevronRight className="h-4 w-4" />
        </Link>
      </div>
    </div>
  );
}
