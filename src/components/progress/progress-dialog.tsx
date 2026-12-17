import { useState, type FormEvent, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';

export function ProgressDialog({ trigger, title, description, children, onSave }: {
  trigger: ReactNode;
  title: string;
  description: string;
  children: ReactNode;
  onSave: (form: FormData) => Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    const form = new FormData(event.currentTarget);
    setError('');
    setSaving(true);
    try {
      await onSave(form);
      setOpen(false);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Kunde inte spara. Försök igen.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => {
      if (saving) return;
      setError('');
      setOpen(next);
    }}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="max-h-[90dvh] w-[calc(100%-2rem)] overflow-y-auto rounded-3xl bg-card">
        <DialogTitle className="pr-10">{title}</DialogTitle>
        <DialogDescription>{description}</DialogDescription>
        <form className="space-y-3" onSubmit={(event) => void submit(event)}>
          {children}
          {error && <p role="alert" className="text-sm text-foreground">{error}</p>}
          <Button type="submit" className="min-h-11 w-full rounded-xl" disabled={saving}>{saving ? 'Sparar…' : 'Spara'}</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function DecimalField({ name, label, required, placeholder }: {
  name: string; label: string; required?: boolean; placeholder?: string;
}) {
  return (
    <label className="block space-y-1 text-sm font-medium">
      <span>{label}</span>
      <Input name={name} inputMode="decimal" required={required} placeholder={placeholder} className="h-11" />
    </label>
  );
}
