import { useState } from 'react';
import { Download, FileText, Loader2, LogOut, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useAuth } from '@/components/providers/auth-provider';
import { Link, useRouter } from '@/lib/navigation';
import { deleteMyAccount, exportMyData } from '@/lib/privacy';

export function AccountSettings() {
  const { user, signOut } = useAuth();
  const router = useRouter();
  const [exporting, setExporting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [confirmText, setConfirmText] = useState('');
  const [deleting, setDeleting] = useState(false);

  if (!user) return null;

  const handleExport = async () => {
    setExporting(true);
    try {
      await exportMyData(user.id, user.email);
    } catch {
      toast.error('Kunde inte exportera din data');
    } finally {
      setExporting(false);
    }
  };

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await deleteMyAccount();
      toast.success('Ditt konto är raderat');
      router.replace('/login');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Kunde inte radera kontot');
      setDeleting(false);
    }
  };

  return (
    <Card className="rounded-3xl border-0 shadow-card p-4 sm:p-6 mb-6">
      <h2 className="mb-1 text-lg font-semibold">Konto och integritet</h2>
      <p className="mb-4 break-words text-sm text-muted-foreground">Inloggad som {user.email}</p>

      <div className="divide-y divide-border">
        <Link href="/integritet" className="flex min-h-11 items-center gap-3 py-2 text-sm hover:bg-muted">
          <FileText className="h-4 w-4 text-muted-foreground" />
          Integritetspolicy
        </Link>
        <button onClick={handleExport} disabled={exporting} className="flex min-h-11 w-full items-center gap-3 py-2 text-left text-sm hover:bg-muted">
          {exporting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4 text-muted-foreground" />}
          Exportera min data
        </button>
        <button
          onClick={async () => {
            await signOut();
            router.replace('/login');
          }}
          className="flex min-h-11 w-full items-center gap-3 py-2 text-left text-sm hover:bg-muted"
        >
          <LogOut className="h-4 w-4 text-muted-foreground" />
          Logga ut
        </button>
        <button onClick={() => setConfirmDelete(true)} aria-expanded={confirmDelete} className="flex min-h-11 w-full items-center gap-3 py-2 text-left text-sm text-destructive hover:bg-muted">
          <Trash2 className="h-4 w-4" />
          Radera konto
        </button>
      </div>

      {confirmDelete && (
        <div className="mt-4 rounded-xl bg-muted p-4 space-y-3">
          <p className="text-sm">
            All din data – vikt, matdagbok, träning och mål – raderas permanent och kan inte återställas.
            Skriv <strong>RADERA</strong> för att bekräfta.
          </p>
          <Input aria-label="Bekräfta med ordet RADERA" value={confirmText} onChange={(e) => setConfirmText(e.target.value)} className="h-11 rounded-xl" />
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" className="flex-1 rounded-xl" onClick={() => { setConfirmDelete(false); setConfirmText(''); }}>
              Avbryt
            </Button>
            <Button variant="outline" className="flex-1 rounded-xl text-destructive hover:text-destructive" disabled={confirmText !== 'RADERA' || deleting} onClick={handleDelete}>
              {deleting ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Radera för alltid'}
            </Button>
          </div>
        </div>
      )}
    </Card>
  );
}
