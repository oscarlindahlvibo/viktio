import styles from './missions.module.css';
import { Delete } from 'lucide-react';
import { useState } from 'react';
import { makeProblem, nextProblem, type Difficulty } from '@/lib/alarm/missions/math';
import { MissionButton } from './controls';

const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];

export function MathChallenge({ difficulty, target, onComplete }: {
  difficulty: Difficulty;
  target: number;
  onComplete: () => void;
}) {
  const [problem, setProblem] = useState(() => makeProblem(difficulty));
  const [solved, setSolved] = useState(0);
  const [answer, setAnswer] = useState('');
  const [feedback, setFeedback] = useState('');

  function append(digit: string) {
    setAnswer((current) => current.length < 3 ? current + digit : current);
  }

  function submit() {
    if (!answer || solved === target) return;
    if (Number(answer) === problem.answer) {
      setSolved(solved + 1);
      if (solved + 1 === target) {
        setFeedback('Klart');
        onComplete();
        return;
      }
      setFeedback('Rätt. Här är nästa tal.');
    } else {
      setFeedback('Fel svar. Prova det nya talet.');
    }
    setProblem(nextProblem(difficulty, problem));
    setAnswer('');
  }

  return <form className={styles.group} onSubmit={(event) => { event.preventDefault(); event.stopPropagation(); submit(); }}
    onKeyDown={(event) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (/^[0-9]$/.test(event.key)) append(event.key);
      if (event.key === 'Backspace') {
        event.preventDefault();
        setAnswer((current) => current.slice(0, -1));
      }
    }}>
    <div className={styles.problem}>
      <p className={styles.solved}>{solved} av {target} rätt</p>
      <p aria-live="polite" className={styles.expression}>{problem.expression} = ?</p>
      <output aria-label="Ditt svar" className={styles.answer}>
        {answer || '–'}
      </output>
    </div>
    <p role="status" className={styles.mathFeedback}>{feedback}</p>
    <div className={styles.keypad}>
      {keys.map((key) => <button key={key} type="button" className={styles.digit} onClick={() => append(key)}>{key}</button>)}
      <button type="button" className={styles.digit} onClick={() => setAnswer('')} aria-label="Rensa svar">C</button>
      <button type="button" className={styles.digit} onClick={() => append('0')}>0</button>
      <button type="button" className={`${styles.digit} ${styles.erase}`} aria-label="Radera sista siffran"
        onClick={() => setAnswer((current) => current.slice(0, -1))}><Delete size={24} aria-hidden="true" /></button>
    </div>
    <MissionButton type="submit" disabled={!answer || solved === target}>Svara</MissionButton>
  </form>;
}
