import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { PointsRing } from '../points-ring';

describe('PointsRing', () => {
  it('shows the remaining points and renders the used share', () => {
    const markup = renderToStaticMarkup(<PointsRing used={12} budget={30} remaining={18} />);

    expect(markup).toContain('Poäng kvar');
    expect(markup).toContain('>18<');
    expect(markup).toContain('av 30');
    expect(markup).toContain('stroke-dashoffset="60"');
  });

  it.each([
    { used: 0, budget: 30 },
    { used: -1, budget: 30 },
    { used: 1, budget: 0 },
  ])('renders only the track for $used used with a budget of $budget', ({ used, budget }) => {
    const markup = renderToStaticMarkup(<PointsRing used={used} budget={budget} remaining={0} />);
    expect(markup).not.toContain('stroke-dashoffset');
  });

  it('fills only one turn when usage exceeds the budget', () => {
    const markup = renderToStaticMarkup(<PointsRing used={32} budget={30} remaining={0} />);
    expect(markup).toContain('stroke-dashoffset="0"');
  });
});

describe('PointsRing hero', () => {
  it('keeps the numeric budget available and uses the dedicated hero palette', () => {
    const markup = renderToStaticMarkup(<PointsRing hero used={8} budget={49} remaining={41} />);
    expect(markup).toContain('>41<');
    expect(markup).toContain('av 49');
    expect(markup).toContain('stroke-hero-accent');
    expect(markup).toContain('stroke-hero-track');
    expect(markup).toContain('text-hero-foreground');
    expect(markup).not.toContain('text-muted-foreground');
  });
});
