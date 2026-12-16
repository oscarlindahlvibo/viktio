import { renderToStaticMarkup } from 'react-dom/server';
import { StaticRouter } from 'react-router-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { PROGRAMS } from '@/lib/training';
import { NextSessionCard } from './program-tab';

vi.mock('@/lib/supabase/client', () => ({ supabase: {} }));

describe('NextSessionCard', () => {
  it('shows the corresponding session and links directly to the same program day', () => {
    const program = PROGRAMS[0];
    const nextDay = program.days.length + 1;
    const markup = renderToStaticMarkup(
      <StaticRouter location="/app/traning">
        <NextSessionCard program={program} nextDay={nextDay} />
      </StaticRouter>,
    );

    expect(markup).toContain('Nästa pass');
    expect(markup).toMatch(new RegExp(`<h2[^>]*>${program.days[1].name}</h2>`));
    expect(markup).toContain(`href="/app/traning/pass?program=${program.key}&amp;day=1"`);
    expect(markup).toContain('Starta pass');
    expect(markup).not.toContain('<button');
  });
});
