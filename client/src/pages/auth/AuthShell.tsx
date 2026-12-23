import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Logo } from '../../components/landingpage/Logo';

/**
 * Layout for sign up, log in and password reset: the illustrated stop on one side,
 * the form on the other. On phones the scene becomes a short band above the form.
 */
export default function AuthShell({ scene, aside, switchTo, children }: {
  scene: ReactNode; aside?: ReactNode; switchTo: { text: string; label: string; to: string }; children: ReactNode;
}) {
  return (
    <div className="auth">
      <a className="skiplink" href="#auth-main">Skip to form</a>
      <div className="auth-art">
        <div className="auth-top"><Logo /></div>
        {scene}
        {aside && <div className="auth-aside">{aside}</div>}
      </div>
      <main className="auth-main" id="auth-main">
        <div className="auth-switch"><span>{switchTo.text}</span> <Link to={switchTo.to}>{switchTo.label}</Link></div>
        <div className="auth-form-wrap">{children}</div>
      </main>
    </div>
  );
}
