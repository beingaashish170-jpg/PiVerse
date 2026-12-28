import type { ReactNode } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { Shell } from './components/Shell';
import AcceptInvitePage from './pages/AcceptInvitePage';
import ChapterPage from './pages/ChapterPage';
import ConverterPage from './pages/ConverterPage';
import CurriculumPage from './pages/CurriculumPage';
import HomePage from './pages/HomePage';
import LevelEditorPage from './pages/LevelEditorPage';
import LoginPage from './pages/LoginPage';
import ReadingEditorPage from './pages/ReadingEditorPage';
import SubjectPage from './pages/SubjectPage';
import TeamPage from './pages/TeamPage';
import { useSession } from './useSession';

/** Pages for signed-in staff; Team only for admins. Anyone else goes to the login page, and back here after. */
function Private({ children, adminOnly = false }: { children: ReactNode; adminOnly?: boolean }) {
  const session = useSession();
  const location = useLocation();
  if (session.status === 'loading') return <div className="loading" role="status">Loading…</div>;
  if (session.status === 'out') return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (adminOnly && session.staff.role !== 'admin') return <Navigate to="/" replace />;
  return <Shell>{children}</Shell>;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/invite" element={<AcceptInvitePage />} />
      <Route path="/" element={<Private><HomePage /></Private>} />
      <Route path="/curriculum" element={<Private><CurriculumPage /></Private>} />
      <Route path="/curriculum/subjects/:id" element={<Private><SubjectPage /></Private>} />
      <Route path="/curriculum/levels/:nodeId" element={<Private><LevelEditorPage /></Private>} />
      <Route path="/curriculum/chapters/:id" element={<Private><ChapterPage /></Private>} />
      <Route path="/curriculum/chapters/:id/:session" element={<Private><ReadingEditorPage /></Private>} />
      <Route path="/converter" element={<Private><ConverterPage /></Private>} />
      <Route path="/team" element={<Private adminOnly><TeamPage /></Private>} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
