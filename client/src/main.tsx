import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import '@fontsource-variable/space-grotesk';
import '@fontsource-variable/plus-jakarta-sans';
import '@fontsource/mukta/500.css';
import '@fontsource/mukta/700.css';
import './styles/tokens.css';
import './styles/base.css';
import './styles/intro.css';
import './styles/header.css';
import './styles/hero.css';
import './styles/route.css';
import './styles/sections.css';
import './styles/auth.css';
import './styles/home.css';
import './styles/piverse.css';
import './styles/deck.css';
import './styles/level.css';
import './styles/quiz.css';
import './styles/trail.css';
import './styles/world.css';
import './styles/training.css';
import './styles/rooms.css';
import './styles/leaderboard.css';
import './styles/valley.css';
import App from './App';
import { AuthProvider } from './features/auth';

// a tab left open across a release asks for page files that are gone: load the new release (once a minute at most, so no loop when offline)
window.addEventListener('vite:preloadError', (e) => {
  const last = Number(sessionStorage.getItem('piverse:reloaded') ?? 0);
  if (Date.now() - last < 60_000) return;
  sessionStorage.setItem('piverse:reloaded', String(Date.now()));
  e.preventDefault();
  location.reload();
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <App />
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>
);
