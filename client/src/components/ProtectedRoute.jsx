import { Navigate } from 'react-router';
import { useAuth } from '../context/AuthContext.jsx';
import { LoadingState } from './FeedbackStates.jsx';

export default function ProtectedRoute({ allowedRoles, children }) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-canvas">
        <LoadingState label="Checking your session..." />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    const fallback = user.role === 'admin' ? '/admin' : '/agent';
    return <Navigate to={fallback} replace />;
  }

  return children;
}
