import { describe, expect, it } from 'vitest';
import { makeShakeDetector, SHAKE_THRESHOLD } from './shake';

const vector = (x: number, y = 0, z = 0) => ({ x, y, z });

describe('skakdetektering', () => {
  it('räknar bara början av en rörelse och avstudsar närliggande toppar', () => {
    const detect = makeShakeDetector();
    expect(detect(0, vector(SHAKE_THRESHOLD - 1))).toBe(false);
    expect(detect(10, vector(SHAKE_THRESHOLD))).toBe(true);
    expect(detect(300, vector(-SHAKE_THRESHOLD))).toBe(false);
    expect(detect(305, vector(0))).toBe(false);
    expect(detect(310, vector(-SHAKE_THRESHOLD))).toBe(true);
    expect(detect(320, vector(0))).toBe(false);
    expect(detect(350, vector(SHAKE_THRESHOLD))).toBe(false);
    expect(detect(580, vector(SHAKE_THRESHOLD))).toBe(false);
    expect(detect(590, vector(0))).toBe(false);
    expect(detect(600, vector(SHAKE_THRESHOLD))).toBe(true);
  });

  it('filtrerar bort gravitation i stillastående och långsam rotation', () => {
    const detect = makeShakeDetector();
    for (let n = 0; n <= 120; n++) {
      const t = n * Math.PI / 240;
      expect(detect(n * 16, null, vector(9.81 * Math.sin(t), 0, 9.81 * Math.cos(t)))).toBe(false);
    }
    expect(detect(1936, null, vector(22, 0, 0))).toBe(true);
  });

  it('ignorerar ogiltiga prover och startar om gravitationsfiltret efter ett uppehåll', () => {
    const detect = makeShakeDetector();
    expect(detect(0, { x: null, y: null, z: null }, vector(0, 0, 9.81))).toBe(false);
    expect(detect(10, vector(NaN))).toBe(false);
    expect(detect(700, null, vector(0, 0, -9.81))).toBe(false);
    expect(detect(690, vector(20))).toBe(false);
    expect(detect(720, vector(20))).toBe(true);
  });
});
