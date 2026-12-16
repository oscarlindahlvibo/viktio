import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { coachReviewExport } from '@/lib/coach/texts';
import { supabase } from '@/lib/supabase/client';

export function CoachReviewExport() {
  const [admin, setAdmin] = useState(false);
  useEffect(() => {
    let active = true;
    supabase.rpc('is_admin').then(({ data }) => { if (active) setAdmin(data === true); });
    return () => { active = false; };
  }, []);

  if (!admin) return null;
  return (
    <Button variant="outline" className="min-h-11" onClick={() => {
      const url = URL.createObjectURL(new Blob([JSON.stringify(coachReviewExport(), null, 2)], { type: 'application/json' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = 'viktio-coachtexter-for-granskning.json';
      link.click();
      URL.revokeObjectURL(url);
    }}>Exportera ogranskade coachtexter</Button>
  );
}
