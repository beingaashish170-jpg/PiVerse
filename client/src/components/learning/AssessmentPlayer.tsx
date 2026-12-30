import { useState, type ReactNode } from 'react';
import type { GuideId } from '../../features/auth/types';
import type { Answer, Assessment, Attempt, Checked, Completed, QuestionBlock } from '../../features/learning/content';
import { bridgeLine, greeting, type Facts } from '../../features/learning/guideTalk';
import { placeFor } from '../../features/learning/levelParts';
import Arrive from './Arrive';
import AssessmentFacts from './AssessmentFacts';
import Celebrate from './Celebrate';
import QuizRunner from './QuizRunner';
import { LevelScene } from './Trail';
import World from './World';

type Props = {
  /** the level's title and the line under it, shown on its banner */
  head: { code: string; title: string; sub: ReactNode };
  /** the student's guide and first name: the guide crosses with them */
  guide: GuideId;
  name: string;
  questions: QuestionBlock[];
  final: boolean;
  asks: Assessment;
  attempt?: Attempt;
  save?: (questionId: string, a: Answer) => Promise<void>;
  check: (questionId: string, a: Answer) => Promise<Checked>;
  finish: (answers: Record<string, Answer>) => Promise<Completed>;
  /** What to offer once the level is marked (next level, back to the camp…). */
  after: (done: Completed) => ReactNode;
  /** how far through the questions the student is, 0 to 1: the guide climbs with them in the 3D valley */
  onClimb?: (p: number) => void;
  /** In the student app (not the editor's preview): the arrival the first time, and the celebration on passing. */
  live?: { id: string; camp: string; next: { code: string; title: string } | null };
};

/** A level on the mountain: its questions on the bridge, the result, and the way on. Learning happens in the Training Centre. */
export default function AssessmentPlayer({ head, guide, name, questions, final, asks, attempt, save, check, finish, after, onClimb, live }: Props) {
  const [done, setDone] = useState<Completed | null>(null);
  const [party, setParty] = useState(false);
  const facts: Facts = { code: head.code, final, questions: asks.questions, marks: asks.marks, passMark: asks.passPercent, difficulty: asks.difficulty, xp: asks.xp };
  const place = placeFor(head.code, final);

  async function finishNow(answers: Record<string, Answer>) {
    const r = await finish(answers);
    setDone(r);
    if (r.passed && live) setParty(true);
    return r;
  }

  return (
    <div className="lx">
      <World place={place} />
      {live && <Arrive id={`level:${live.id}`} place={place} guide={guide} kicker={final ? `Final level · Camp ${live.camp}` : `Level ${head.code}`} title={head.title}
        line={final && asks.passPercent ? `Pass ${asks.passPercent}% to open the next camp.` : `${asks.questions} ${asks.questions === 1 ? 'question' : 'questions'}`} />}
      <LevelScene guide={guide} title={head.title} code={head.code} sub={head.sub} greeting={greeting(name || null, facts)} facts={facts} high={final}>
        <AssessmentFacts a={asks} />
      </LevelScene>
      <QuizRunner guide={guide} line={bridgeLine(facts)} questions={questions} mode={final ? 'exam' : 'practice'} passMark={asks.passPercent} attempt={attempt} save={save} check={check} finish={finishNow} after={after} onClimb={onClimb} />
      {party && done && live && <Celebrate guide={guide} done={done} final={final} camp={live.camp} next={live.next} actions={after(done)} onClose={() => {
        setParty(false);
        requestAnimationFrame(() => { if (document.activeElement === document.body) document.querySelector<HTMLElement>('.qz-res')?.focus(); });
      }} />}
    </div>
  );
}
