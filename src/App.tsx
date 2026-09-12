import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './auth/AuthContext';
import { ProtectedRoute } from './auth/ProtectedRoute';
import NavBar from './components/NavBar';
import RecordAlertHost from './components/RecordAlertHost';
import Login from './pages/Login';
import Home from './pages/Home';
import FinishSession from './pages/FinishSession';
import ManualEntry from './pages/ManualEntry';
import Exams from './pages/Exams';
import Activities from './pages/Activities';
import Sports from './pages/Sports';
import Records from './pages/Records';
import Manage from './pages/Manage';
import Calendar from './pages/Calendar';

export default function App() {
  const { user } = useAuth();
  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100 transition-colors">
      {user && <NavBar />}
      {user && <RecordAlertHost />}
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route
          path="/"
          element={
            <ProtectedRoute>
              <Home />
            </ProtectedRoute>
          }
        />
        <Route
          path="/session/finish"
          element={
            <ProtectedRoute>
              <FinishSession />
            </ProtectedRoute>
          }
        />
        <Route
          path="/manual"
          element={
            <ProtectedRoute>
              <ManualEntry />
            </ProtectedRoute>
          }
        />
        <Route
          path="/calendar"
          element={
            <ProtectedRoute>
              <Calendar />
            </ProtectedRoute>
          }
        />
        {/* Eski adresler: İstatistik artık YKS27 sayfasında, Geçmiş Yönet'in sekmesi. */}
        <Route path="/stats" element={<Navigate to="/" replace />} />
        <Route path="/history" element={<Navigate to="/manage?tab=history" replace />} />
        <Route
          path="/exams"
          element={
            <ProtectedRoute>
              <Exams />
            </ProtectedRoute>
          }
        />
        <Route
          path="/sports"
          element={
            <ProtectedRoute>
              <Sports />
            </ProtectedRoute>
          }
        />
        <Route
          path="/hobbies"
          element={
            <ProtectedRoute>
              <Activities category="hobby" />
            </ProtectedRoute>
          }
        />
        <Route
          path="/records"
          element={
            <ProtectedRoute>
              <Records />
            </ProtectedRoute>
          }
        />
        <Route
          path="/manage"
          element={
            <ProtectedRoute>
              <Manage />
            </ProtectedRoute>
          }
        />
      </Routes>
    </div>
  );
}
