export const PHOTO_MATCH_THRESHOLD = 0.80;
const NEAR_MATCH_THRESHOLD = PHOTO_MATCH_THRESHOLD - 0.12;

export function cosineSimilarity(left: readonly number[], right: readonly number[]): number {
  if (left.length !== right.length || left.length === 0) return -1;

  let dot = 0;
  let leftNorm = 0;
  let rightNorm = 0;
  for (let i = 0; i < left.length; i++) {
    dot += left[i] * right[i];
    leftNorm += left[i] * left[i];
    rightNorm += right[i] * right[i];
  }

  const similarity = dot / (Math.sqrt(leftNorm) * Math.sqrt(rightNorm));
  return Number.isFinite(similarity) ? Math.min(1, Math.max(-1, similarity)) : -1;
}

export function matchPhoto(photo: readonly number[], references: readonly (readonly number[])[]) {
  const score = references.reduce((best, reference) => Math.max(best, cosineSimilarity(photo, reference)), -1);
  const result = score > PHOTO_MATCH_THRESHOLD ? 'match' : score >= NEAR_MATCH_THRESHOLD ? 'near' : 'different';
  return { score, result };
}
