import type { ReactNode } from 'react';
import { Brand } from './Brand';

/** The sign-in pages: the night panel (brand, one line, the lattice strip) beside the form. */
export function AuthFrame({ children }: { children: ReactNode }) {
  return (
    <div className="auth">
      <aside className="auth-side">
        <Brand to="/login" />
        <div>
          <h1>Where PiVerse’s lessons are made</h1>
          <p>Set up grades and subjects, write chapters, upload videos and questions, and check everything before students see it.</p>
        </div>
        <span className="who">For the PiVerse team. Students sign in on the PiVerse app.</span>
      </aside>
      <main className="auth-main">{children}</main>
    </div>
  );
}
