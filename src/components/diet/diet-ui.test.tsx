import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { DEFAULT_DIET, type DietProfile } from '@/lib/diet';
import { DietPicker } from './diet-picker';
import { PointsRing } from '@/components/points-ring';

const adult: DietProfile = {
  date_of_birth: '1990-01-01', points_paused: false,
  nutrition_safety: { pregnant: false, breastfeeding: false, type1_diabetes: false, eating_disorder: false },
};
const renderPicker = (profile: DietProfile | null) => renderToStaticMarkup(
  <DietPicker value={DEFAULT_DIET} onChange={() => {}} profile={profile} onSafetyChange={() => {}} />,
);
describe('diet UI safety and tracking units', () => {
  it('disables strict carbs and all fasting choices until safety is reviewed', () => {
    expect(renderPicker(null).match(/ disabled=""/g)).toHaveLength(4);
    expect(renderPicker(adult)).not.toContain(' disabled=""');
    expect(renderPicker({ ...adult, nutrition_safety: { ...adult.nutrition_safety!, pregnant: true } }).match(/ disabled=""/g)).toHaveLength(4);
  });
  it.each(['g kolhydrater', 'kcal'])('shows %s in the ring without a points heading', (unit) => {
    const markup = renderToStaticMarkup(<PointsRing unit={unit} used={10} budget={50} remaining={40} />);
    expect(markup).toContain(`${unit} kvar`);
    expect(markup).not.toContain('Poäng kvar');
    expect(markup).toContain('>40<');
  });
  it('keeps unknown targets distinct from a zero target', () => {
    const markup = renderToStaticMarkup(<PointsRing unit="kcal" used={10} budget={null} remaining={null} />);
    expect(markup).toContain('av –');
    expect(markup).not.toContain('>0<');
    expect(markup).not.toContain('stroke-dashoffset');
  });
});
