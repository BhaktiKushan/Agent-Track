import { Navigate, Route, Routes } from 'react-router';
import { useAuth } from './context/AuthContext.jsx';
import AppShell from './components/AppShell.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import { LoadingState } from './components/FeedbackStates.jsx';
import LoginPage from './pages/LoginPage.jsx';
import RegisterPage from './pages/RegisterPage.jsx';
import AgentDashboard from './pages/agent/AgentDashboard.jsx';
import SubmitReportPage from './pages/agent/SubmitReportPage.jsx';
import AgentHistoryPage from './pages/agent/AgentHistoryPage.jsx';
import AgentMakeupsPage from './pages/agent/AgentMakeupsPage.jsx';
import AdminOverviewPage from './pages/admin/AdminOverviewPage.jsx';
import AdminAgentsPage from './pages/admin/AdminAgentsPage.jsx';
import AdminProductivityPage from './pages/admin/AdminProductivityPage.jsx';
import AdminApprovalsPage from './pages/admin/AdminApprovalsPage.jsx';
import AdminOutstandingPage from './pages/admin/AdminOutstandingPage.jsx';
import AdminPayrollPage from './pages/admin/AdminPayrollPage.jsx';
import AdminReportsPage from './pages/admin/AdminReportsPage.jsx';

const AGENT_NAV = [
  { to: '/agent', label: 'Dashboard', end: true },
  { to: '/agent/submit', label: 'Submit report' },
  { to: '/agent/history', label: 'History' },
  { to: '/agent/makeups', label: 'Make-up requests' },
];

const ADMIN_NAV = [
  { to: '/admin', label: 'Overview', end: true },
  { to: '/admin/agents', label: 'Agents' },
  { to: '/admin/productivity', label: 'Daily productivity' },
  { to: '/admin/approvals', label: 'Approvals', showBadge: true },
  { to: '/admin/outstanding', label: 'Outstanding hours' },
  { to: '/admin/payroll', label: 'Payroll' },
  { to: '/admin/reports', label: 'Reports' },
];

function HomeRedirect() {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-canvas">
        <LoadingState label="Loading AgentTrack..." />
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  return <Navigate to={user.role === 'admin' ? '/admin' : '/agent'} replace />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<HomeRedirect />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />

      <Route
        path="/agent"
        element={
          <ProtectedRoute allowedRoles={['agent']}>
            <AppShell navItems={AGENT_NAV} />
          </ProtectedRoute>
        }
      >
        <Route index element={<AgentDashboard />} />
        <Route path="submit" element={<SubmitReportPage />} />
        <Route path="history" element={<AgentHistoryPage />} />
        <Route path="makeups" element={<AgentMakeupsPage />} />
      </Route>

      <Route
        path="/admin"
        element={
          <ProtectedRoute allowedRoles={['admin']}>
            <AppShell navItems={ADMIN_NAV} />
          </ProtectedRoute>
        }
      >
        <Route index element={<AdminOverviewPage />} />
        <Route path="agents" element={<AdminAgentsPage />} />
        <Route path="productivity" element={<AdminProductivityPage />} />
        <Route path="approvals" element={<AdminApprovalsPage />} />
        <Route path="outstanding" element={<AdminOutstandingPage />} />
        <Route path="payroll" element={<AdminPayrollPage />} />
        <Route path="reports" element={<AdminReportsPage />} />
      </Route>

      <Route path="*" element={<HomeRedirect />} />
    </Routes>
  );
}
