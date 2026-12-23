import type { CSSProperties } from 'react';
import { MicrobusShape } from '../../components/landingpage/ui';
import { STEPS } from './flow';

/** The flow's progress, drawn as a short route with a microbus at the current stop. Earlier stops are clickable. */
export default function RouteProgress({ step, canGo, onGo }: { step: number; canGo: (i: number) => boolean; onGo: (i: number) => void }) {
  return (
    <nav className="rprog" aria-label="Sign-up steps" style={{ '--pos': step / (STEPS.length - 1) } as CSSProperties}>
      <span className="rp-line" aria-hidden="true"><i /></span>
      <svg className="rp-bus" viewBox="0 0 32 34" aria-hidden="true"><MicrobusShape /></svg>
      <ol>
        {STEPS.map((s, i) => (
          <li key={s.id}>
            <button type="button" disabled={!canGo(i)} aria-current={i === step ? 'step' : undefined} onClick={() => onGo(i)} className={i < step ? 'past' : i === step ? 'cur' : ''}>
              <span className="rp-dot" aria-hidden="true" />
              <span className="rp-label">{s.en}</span>
            </button>
          </li>
        ))}
      </ol>
      <p className="sr-only" aria-live="polite">Step {step + 1} of {STEPS.length}: {STEPS[step].en}</p>
    </nav>
  );
}
