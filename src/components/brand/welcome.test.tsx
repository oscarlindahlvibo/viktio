import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AnchorHTMLAttributes } from 'react';

const auth = vi.hoisted(() => ({ loading: false, user: null as null | { id: string }, profile: null }));
vi.mock('@/components/providers/auth-provider', () => ({ useAuth: () => auth }));
vi.mock('@/lib/navigation', () => ({
  useRouter: () => ({ replace: vi.fn() }),
  Link: ({ href, ...props }: AnchorHTMLAttributes<HTMLAnchorElement>) => <a href={href} {...props} />,
}));
import Home from '@/pages/index';

describe('public welcome page', () => {
  beforeEach(() => { auth.loading = false; auth.user = null; });
  it('lets signed-out visitors choose registration or login', () => {
    const html = renderToStaticMarkup(<Home />);
    expect(html).toContain('href="/register"');
    expect(html).toContain('href="/login"');
    expect(html).toContain('Små steg.');
    expect(html).not.toContain('demo=1');
  });
  it('waits for authentication before offering registration', () => {
    auth.loading = true;
    const html = renderToStaticMarkup(<Home />);
    expect(html).toContain('Laddar Viktio');
    expect(html).not.toContain('href="/register"');
  });
  it('keeps the loading state for a signed-in visitor while redirecting', () => {
    auth.user = { id: 'test-user' };
    const html = renderToStaticMarkup(<Home />);
    expect(html).toContain('Laddar Viktio');
    expect(html).not.toContain('href="/register"');
  });
});
