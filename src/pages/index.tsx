import { useEffect } from 'react';
import { Link, useRouter } from '@/lib/navigation';
import { useAuth } from '@/components/providers/auth-provider';
import { ArrowRight, Loader2 } from 'lucide-react';
import { BrandLogo } from '@/components/brand/brand-logo';
import { Button } from '@/components/ui/button';

export default function Home() {
  const router = useRouter();
  const { user, profile, loading } = useAuth();
  useEffect(() => {
    if (loading || !user) return;
    router.replace(profile && !profile.onboarding_completed ? '/onboarding' : '/app');
  }, [user, profile, loading, router]);

  if (loading || user) return <div className="grid min-h-dvh place-items-center bg-background"><Loader2 role="status" aria-label="Laddar Viktio" className="h-8 w-8 animate-spin text-brand" /></div>;

  return (
    <div className="mx-auto min-h-dvh max-w-5xl px-5 pb-8 pt-[max(1.5rem,env(safe-area-inset-top))] md:px-10">
      <header className="mb-7 flex items-center justify-between">
        <BrandLogo className="h-9 text-brand" />
        <Link href="/login" className="inline-flex min-h-11 items-center rounded-xl px-3 text-sm font-semibold text-brand hover:bg-brand-soft">Logga in</Link>
      </header>
      <main>
        <section className="brand-hero relative isolate overflow-hidden rounded-[2rem] px-7 pb-7 pt-9 md:grid md:grid-cols-2 md:items-center md:p-12">
          <div className="brand-orbit absolute -right-36 -top-32 -z-10 h-96 w-96" aria-hidden="true" />
          <div>
            <p className="mb-5 text-xs font-semibold uppercase tracking-[.2em] text-hero-accent">Din vardag. Din riktning.</p>
            <h1 className="text-[2.8rem] font-semibold leading-[1.08] tracking-[-.045em] md:text-6xl">Små steg.<br />Mer liv.</h1>
            <p className="mt-5 max-w-sm text-base leading-relaxed text-hero-foreground">Hitta din väg till en hållbar vikt med mat du tycker om och vanor som passar dig.</p>
          </div>
          <img src="/illustrations/lunch.webp" alt="En skål med grönsaker" width="256" height="256" className="mx-auto -mb-5 mt-3 w-56 md:w-72" />
          <p className="mt-3 text-sm text-hero-accent md:col-span-2">Matglädje, rörelse och utrymme för vardagen.</p>
        </section>
        <section className="py-7" aria-label="Med Viktio">
          <div className="flex items-center gap-4">
            <img src="/illustrations/goal.webp" alt="" width="72" height="72" className="h-[72px] w-[72px] rounded-2xl bg-category-nutrition-soft" />
            <div><h2 className="font-semibold">En helhet som håller</h2><p className="mt-1 text-sm text-muted-foreground">Mat, rörelse och utveckling på samma plats.</p></div>
          </div>
        </section>
        <Button asChild size="lg" className="h-14 w-full gap-3 text-base"><Link href="/register">Hitta din riktning <ArrowRight className="h-5 w-5" aria-hidden="true" /></Link></Button>
        <p className="mt-4 text-center text-xs text-muted-foreground">I din takt, med stöd längs vägen.</p>
      </main>
    </div>
  );
}
