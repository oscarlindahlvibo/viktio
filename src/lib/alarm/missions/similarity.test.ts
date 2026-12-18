import { describe, expect, it } from 'vitest';
import { cosineSimilarity, matchPhoto, PHOTO_MATCH_THRESHOLD } from './similarity';

describe('fotolikhet', () => {
  it('är oberoende av vektorernas skala', () => {
    expect(cosineSimilarity([3, 4], [6, 8])).toBe(1);
    expect(cosineSimilarity([1, 0], [0, 1])).toBe(0);
    expect(cosineSimilarity([1, 0], [-4, 0])).toBe(-1);
  });

  it('avvisar inkompatibla, tomma och ogiltiga inbäddningar', () => {
    for (const vector of [[5], [], [0, 0], [NaN, 1]]) {
      expect(matchPhoto([1, 1], [vector]).result).toBe('different');
    }
    expect(matchPhoto([1, 1], []).result).toBe('different');
  });

  it('väljer bästa av tre referenser', () => {
    expect(matchPhoto([1, 0], [[0, 1], [1, 0], [0, -1]])).toEqual({ result: 'match', score: 1 });
  });

  it('kräver en likhet strikt över tröskeln och särskiljer nära träffar', () => {
    const at = (score: number) => matchPhoto([1, 0], [[score, Math.sqrt(1 - score ** 2)]]);
    expect(at(PHOTO_MATCH_THRESHOLD + 0.001).result).toBe('match');
    expect(at(PHOTO_MATCH_THRESHOLD - 0.001).result).toBe('near');
    expect(at(PHOTO_MATCH_THRESHOLD - 0.13).result).toBe('different');
  });
});
