export type Difficulty = 1 | 2 | 3;
export type MathProblem = { expression: string; answer: number };

const integer = (random: () => number, min: number, max: number) =>
  min + Math.floor(random() * (max - min + 1));

export function makeProblem(difficulty: Difficulty, random = Math.random): MathProblem {
  if (difficulty === 3) {
    const a = integer(random, 5, 12);
    const b = integer(random, 4, 12);
    const c = integer(random, 7, 29);
    return { expression: `${a} × ${b} + ${c}`, answer: a * b + c };
  }

  if (difficulty === 2) {
    const a = integer(random, 20, 79);
    const b = integer(random, 11, 39);
    if (b < a && random() < 0.5) return { expression: `${a} − ${b}`, answer: a - b };
    return { expression: `${a} + ${b}`, answer: a + b };
  }

  const a = integer(random, 2, 9);
  const b = integer(random, 1, 9);
  return { expression: `${a} + ${b}`, answer: a + b };
}

export function nextProblem(difficulty: Difficulty, previous: MathProblem, random = Math.random): MathProblem {
  const problem = makeProblem(difficulty, random);
  if (problem.expression !== previous.expression) return problem;
  // Changing the last operand guarantees a new problem even with a deterministic random source.
  const last = Number(problem.expression.match(/\d+$/)?.[0]);
  const step = last % 2 === 0 ? -1 : 1;
  const subtract = problem.expression.includes('−');
  return {
    expression: problem.expression.replace(/\d+$/, String(last + step)),
    answer: problem.answer + (subtract ? -step : step),
  };
}
