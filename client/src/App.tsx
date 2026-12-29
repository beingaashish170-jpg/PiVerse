import { Navigate, Route, Routes } from 'react-router-dom';
import { RequireAuth } from './features/auth';
import LandingPage from './pages/LandingPage';
import SignupPage from './pages/auth/SignupPage';
import LoginPage from './pages/auth/LoginPage';
import ForgotPasswordPage from './pages/auth/ForgotPasswordPage';
import PiVersePage from './pages/piverse/PiVersePage';
import MountainPage from './pages/piverse/MountainPage';
import LeaderboardPage from './pages/piverse/LeaderboardPage';
import { MedalsPage, OfficePage, TeaShopPage } from './pages/piverse/PlacePages';
import NotYetPage from './pages/NotYetPage';
import TrekPage from './pages/piverse/TrekPage';
import CentrePage from './pages/training/CentrePage';
import ChapterPage from './pages/training/ChapterPage';
import SessionPage from './pages/training/SessionPage';
import SubjectPage from './pages/training/SubjectPage';
import CampPage from './pages/learn/CampPage';
import LevelPage from './pages/learn/LevelPage';
import PreviewPage from './pages/learn/PreviewPage';

/** All routes. Pages that need an account are wrapped in <RequireAuth>. */
export default function App() {
  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/signup" element={<SignupPage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      {/* PiVerse: the square, and the places around it */}
      <Route path="/piverse" element={<RequireAuth><PiVersePage /></RequireAuth>} />
      <Route path="/piverse/tickets" element={<Navigate to="/piverse/trek" replace />} />{/* the old ticket counter: subjects are picked at the gateway now */}
      {/* the two places the driver goes: the mountains, which only test, and the Training Centre, which only teaches */}
      <Route path="/piverse/trek" element={<RequireAuth><TrekPage /></RequireAuth>} />
      <Route path="/piverse/training" element={<RequireAuth><CentrePage /></RequireAuth>} />
      <Route path="/piverse/training/subjects/:subjectId" element={<RequireAuth><SubjectPage /></RequireAuth>} />
      <Route path="/piverse/training/chapters/:chapterId" element={<RequireAuth><ChapterPage /></RequireAuth>} />
      <Route path="/piverse/training/chapters/:chapterId/:session" element={<RequireAuth><SessionPage /></RequireAuth>} />
      <Route path="/piverse/climb/:subject" element={<RequireAuth><MountainPage /></RequireAuth>} />
      <Route path="/piverse/climb/:subject/camp/:chapterId" element={<RequireAuth><CampPage /></RequireAuth>} />
      <Route path="/piverse/climb/:subject/level/:levelId" element={<RequireAuth><LevelPage /></RequireAuth>} />
      {/* the admin panel's live preview of levels and lessons; it gets its content from the admin page that frames it */}
      <Route path="/preview/level" element={<PreviewPage />} />
      <Route path="/piverse/leaderboard" element={<RequireAuth><LeaderboardPage /></RequireAuth>} />
      <Route path="/piverse/chiya-pasal" element={<RequireAuth><TeaShopPage /></RequireAuth>} />
      <Route path="/piverse/medals" element={<RequireAuth><MedalsPage /></RequireAuth>} />
      <Route path="/piverse/office" element={<RequireAuth><OfficePage /></RequireAuth>} />
      {/* older addresses lead to their place in PiVerse */}
      <Route path="/dashboard" element={<Navigate to="/piverse" replace />} />
      <Route path="/leaderboard" element={<Navigate to="/piverse/leaderboard" replace />} />
      {['/settings', '/profile'].map((p) => <Route key={p} path={p} element={<Navigate to="/piverse/office" replace />} />)}
      {/* student pages that come next; each shows an honest "not built yet" screen for now */}
      {['/subjects/:subject', '/chapters/:id', '/chapters/:id/boss', '/levels/:id', '/courses', '/activity', '/saved'].map((p) => (
        <Route key={p} path={p} element={<RequireAuth><NotYetPage /></RequireAuth>} />
      ))}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
