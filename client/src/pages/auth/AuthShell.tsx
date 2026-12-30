import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import StopScene from '../../components/illustrations/StopScene';
import { Logo } from '../../components/landingpage/Logo';
import type { GuideId } from '../../features/auth';
import { useScene, useWorld } from '../../world/stage';

/**
 * Layout for sign up, log in and password reset: the bus stop at the edge of the valley on one side (`progress`: how far
 * the bus has pulled in, `rider`: who is waiting),
 * the form on the other. On phones the scene becomes a short band above the form.
 */
export default function AuthShell({ progress, rider, aside, switchTo, children }: {
  progress: number; rider: GuideId; aside?: ReactNode; switchTo: { text: string; label: string; to: string }; children: ReactNode;
}) {
  const world = useWorld();
  useScene({ shot: 'stop', at: progress, guide: rider });
  return (
    <div className={`auth${world ? ' in-world' : ''}`}>
      <a className="skiplink" href="#auth-main">Skip to form</a>
      <div className="auth-art">
        <div className="auth-top"><Logo /></div>
        {!world && <StopScene progress={progress} rider={rider} />}
        {aside && <div className="auth-aside">{aside}</div>}
      </div>
      <main className="auth-main" id="auth-main">
        <div className="auth-switch"><span>{switchTo.text}</span> <Link to={switchTo.to}>{switchTo.label}</Link></div>
        <div className="auth-form-wrap">{children}</div>
      </main>
    </div>
  );
}
