import { Navigate, Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout';
import { ErrorBox, Spinner } from './components/ui';
import { useAuth } from './lib/auth';
import { Ask } from './pages/Ask';
import { AuthPage } from './pages/AuthPage';
import { DashboardPage } from './pages/Dashboard';
import { Documents } from './pages/Documents';
import { History } from './pages/History';

export default function App() {
  const { user, loading, error } = useAuth();
  if (loading) return <Spinner label="Restoring your session…" />;
  if (error && !user) {
    return (
      <div className="mx-auto max-w-md p-6">
        <ErrorBox message={error} onRetry={() => location.reload()} />
      </div>
    );
  }

  if (!user) {
    return (
      <Routes>
        <Route path="/login" element={<AuthPage mode="login" />} />
        <Route path="/signup" element={<AuthPage mode="signup" />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    );
  }

  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<DashboardPage />} />
        <Route path="documents" element={<Documents />} />
        <Route path="ask" element={<Ask />} />
        <Route path="history" element={<History />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
