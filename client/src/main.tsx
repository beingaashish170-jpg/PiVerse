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
import './styles/leaderboard.css';
import App from './App';
import { AuthProvider } from './features/auth';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <App />
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>
);
