import { type PointerEvent, type ReactNode, useRef } from 'react';
import { Link } from 'react-router-dom';
import StopScene from '../../components/illustrations/StopScene';
import { Logo } from '../../components/landingpage/Logo';
import type { GuideId } from '../../features/auth';
import { stage, useScene, useWorld, type Pass } from '../../world/stage';

/**
 * Layout for sign up, log in and password reset: the bus ticket counter on the road into the valley on one side, the form
 * on the other. `rider`: who stands at the window; `choose`: the characters stand in line to be picked; `ticket`: the
 * clerk hands this over. Without 3D a drawn bus stop (`progress`: how far the bus has pulled in). On phones the scene becomes a short band above the form.
 */
export default function AuthShell({ progress, rider, choose, ticket, over, aside, switchTo, children }: {
  progress: number; rider?: GuideId; choose?: GuideId | ''; ticket?: Pass; /** controls that lie over the scene */ over?: ReactNode; aside?: ReactNode; switchTo: { text: string; label: string; to: string }; children: ReactNode;
}) {
  const world = useWorld();
  useScene({ shot: 'stop', guide: rider, choose, ticket });
  const held = useRef<number | null>(null); // dragging across the scene turns the chosen character
  const drag = world && choose ? {
    onPointerDown: (e: PointerEvent) => { held.current = e.clientX; },
    onPointerMove: (e: PointerEvent) => { if (held.current === null || !e.buttons) return; stage.get().world?.spin((e.clientX - held.current) * 0.012); held.current = e.clientX; },
    onPointerUp: () => { held.current = null; },
  } : {};
  return (
    <div className={`auth${world ? ' in-world' : ''}`}>
      <a className="skiplink" href="#auth-main">Skip to form</a>
      <div className={`auth-art${choose !== undefined ? ' is-choosing' : ''}`} {...drag}>
        <div className="auth-top"><Logo /></div>
        {!world && <StopScene progress={progress} rider={rider ?? 'newar'} />}
        {over}
        {aside && <div className="auth-aside">{aside}</div>}
      </div>
      <main className="auth-main" id="auth-main">
        <div className="auth-switch"><span>{switchTo.text}</span> <Link to={switchTo.to}>{switchTo.label}</Link></div>
        <div className="auth-form-wrap">{children}</div>
      </main>
    </div>
  );
}
