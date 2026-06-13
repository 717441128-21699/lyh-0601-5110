import { Routes, Route, Navigate } from 'react-router-dom';
import { useAppStore } from './store/appStore';
import { useWebSocket } from './hooks/useWebSocket';
import Layout from './components/Layout';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import DashboardPage from './pages/DashboardPage';
import CityEditorPage from './pages/CityEditorPage';
import CompetitionPage from './pages/CompetitionPage';
import TradePage from './pages/TradePage';
import GuildPage from './pages/GuildPage';
import LeaderboardPage from './pages/LeaderboardPage';
import ReportPage from './pages/ReportPage';

function App() {
  const { user, token } = useAppStore();
  useWebSocket();

  return (
    <Routes>
      <Route path="/login" element={user ? <Navigate to="/" replace /> : <LoginPage />} />
      <Route path="/register" element={user ? <Navigate to="/" replace /> : <RegisterPage />} />
      <Route
        path="/"
        element={token ? <Layout /> : <Navigate to="/login" replace />}
      >
        <Route index element={<DashboardPage />} />
        <Route path="city/:id" element={<CityEditorPage />} />
        <Route path="competitions" element={<CompetitionPage />} />
        <Route path="trade" element={<TradePage />} />
        <Route path="guild" element={<GuildPage />} />
        <Route path="leaderboard" element={<LeaderboardPage />} />
        <Route path="report" element={<ReportPage />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default App;
