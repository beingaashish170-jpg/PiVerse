import type { Assessment } from '../../features/learning/content';
import { DIFFICULTY } from '../../features/learning/levelWords';

const STEEP = { easy: 1, medium: 2, hard: 3, advanced: 4 } as const;

/** What a level asks and gives: how steep it is, its questions and marks, the pass mark and the XP. */
export default function AssessmentFacts({ a }: { a: Assessment }) {
  return (
    <span className="af">
      <span className={`af-d is-${a.difficulty}`}>
        {/* one to four rising strokes: the steeper the harder, so the level never depends on colour alone */}
        <svg viewBox="0 0 22 14" width="22" height="14" aria-hidden="true">{[0, 1, 2, 3].map((i) => <rect key={i} x={i * 6} y={10 - i * 3} width="4" height={4 + i * 3} rx="1" className={i < STEEP[a.difficulty] ? 'on' : undefined} />)}</svg>
        {DIFFICULTY[a.difficulty]}
      </span>
      <span>{a.questions} {a.questions === 1 ? 'question' : 'questions'}</span>
      <span>{a.marks} {a.marks === 1 ? 'mark' : 'marks'}</span>
      {a.passPercent > 0 && <span>Pass at {a.passPercent}%</span>}
      {a.xp > 0 && <span className="af-xp">{a.xp} XP</span>}
    </span>
  );
}
