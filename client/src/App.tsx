import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { RequireAuth } from './features/auth';
import Journey from './components/app/Journey';
import KeepSettings from './features/settings/KeepSettings';
import Soundscape from './features/sound/Soundscape';
import WorldStage from './world/WorldStage';
import LandingPage from './pages/LandingPage';

// every page but the landing is fetched when it is first opened
const SignupPage = lazy(() => import('./pages/auth/SignupPage'));
const LoginPage = lazy(() => import('./pages/auth/LoginPage'));
const ForgotPasswordPage = lazy(() => import('./pages/auth/ForgotPasswordPage'));
const HomePage = lazy(() => import('./pages/piverse/HomePage'));
const MountainPage = lazy(() => import('./pages/piverse/MountainPage'));
const LeaderboardPage = lazy(() => import('./pages/piverse/LeaderboardPage'));
const MedalsPage = lazy(() => import('./pages/piverse/PlacePages').then((m) => ({ default: m.MedalsPage })));
const OfficePage = lazy(() => import('./pages/piverse/OfficePage'));
const TeaShopPage = lazy(() => import('./pages/piverse/PlacePages').then((m) => ({ default: m.TeaShopPage })));
const NotYetPage = lazy(() => import('./pages/NotYetPage'));
const TrekPage = lazy(() => import('./pages/piverse/TrekPage'));
const CentrePage = lazy(() => import('./pages/training/CentrePage'));
const ChapterPage = lazy(() => import('./pages/training/ChapterPage'));
const SessionPage = lazy(() => import('./pages/training/SessionPage'));
const SubjectPage = lazy(() => import('./pages/training/SubjectPage'));
const CampPage = lazy(() => import('./pages/learn/CampPage'));
const LevelPage = lazy(() => import('./pages/learn/LevelPage'));
const PreviewPage = lazy(() => import('./pages/learn/PreviewPage'));

/** All routes. Pages that need an account are wrapped in <RequireAuth>. */
export default function App() {
  return (
    <>
    <WorldStage />
    <Journey />
    <Soundscape />
    <KeepSettings />
    <Suspense fallback={null}>
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/signup" element={<SignupPage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      {/* PiVerse: the square, and the places around it */}
      <Route path="/piverse" element={<RequireAuth><HomePage /></RequireAuth>} />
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
    </Suspense>
    </>
  );
}
