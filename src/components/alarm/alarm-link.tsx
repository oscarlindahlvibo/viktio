import { AlarmClock, ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';

export default function AlarmLink() {
  return (
    <div className="mx-auto max-w-xl px-4 pb-8">
      <Link to="/app/larm" className="flex min-h-16 items-center gap-3 rounded-2xl bg-brand-soft px-4 text-brand">
        <AlarmClock className="size-5" aria-hidden />
        <span className="flex-1 font-semibold">Väckarklocka</span>
        <ChevronRight className="size-4" aria-hidden />
      </Link>
    </div>
  );
}
