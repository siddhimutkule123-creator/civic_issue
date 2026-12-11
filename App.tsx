import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { LoadingSkeleton } from './components/LoadingSkeleton';
import { ProtectedRoute } from './components/ProtectedRoute';
import { AuthProvider } from './contexts/AuthContext';
import { ToastProvider } from './contexts/ToastContext';
import { AuthorityLayout } from './layouts/AuthorityLayout';
import { CitizenLayout } from './layouts/CitizenLayout';

const LandingPage = lazy(() =>
  import('./pages/LandingPage').then((m) => ({ default: m.LandingPage }))
);
const LoginPage = lazy(() =>
  import('./pages/LoginPage').then((m) => ({ default: m.LoginPage }))
);
const RegisterPage = lazy(() =>
  import('./pages/RegisterPage').then((m) => ({ default: m.RegisterPage }))
);
const PublicTrackPage = lazy(() =>
  import('./pages/PublicTrackPage').then((m) => ({ default: m.PublicTrackPage }))
);
const CitizenDashboardPage = lazy(() =>
  import('./pages/CitizenDashboardPage').then((m) => ({ default: m.CitizenDashboardPage }))
);
const SubmitComplaintPage = lazy(() =>
  import('./pages/SubmitComplaintPage').then((m) => ({ default: m.SubmitComplaintPage }))
);
const ComplaintHistoryPage = lazy(() =>
  import('./pages/ComplaintHistoryPage').then((m) => ({ default: m.ComplaintHistoryPage }))
);
const ComplaintDetailPage = lazy(() =>
  import('./pages/ComplaintDetailPage').then((m) => ({ default: m.ComplaintDetailPage }))
);
const NotificationsPage = lazy(() =>
  import('./pages/NotificationsPage').then((m) => ({ default: m.NotificationsPage }))
);
const ProfilePage = lazy(() =>
  import('./pages/ProfilePage').then((m) => ({ default: m.ProfilePage }))
);
const AuthorityOverviewPage = lazy(() =>
  import('./pages/authority/AuthorityOverviewPage').then((m) => ({
    default: m.AuthorityOverviewPage,
  }))
);
const AuthorityComplaintsPage = lazy(() =>
  import('./pages/authority/AuthorityComplaintsPage').then((m) => ({
    default: m.AuthorityComplaintsPage,
  }))
);
const AuthorityComplaintDetailPage = lazy(() =>
  import('./pages/authority/AuthorityComplaintDetailPage').then((m) => ({
    default: m.AuthorityComplaintDetailPage,
  }))
);
const AdminManagementPage = lazy(() =>
  import('./pages/authority/AdminManagementPage').then((m) => ({
    default: m.AdminManagementPage,
  }))
);

function RouteFallback() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-10">
      <LoadingSkeleton rows={4} />
    </div>
  );
}

export function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <Suspense fallback={<RouteFallback />}>
            <Routes>
              {/* Citizen & Public Routes */}
              <Route element={<CitizenLayout />}>
                <Route path="/" element={<LandingPage />} />
                <Route path="/login" element={<LoginPage />} />
                <Route path="/register" element={<RegisterPage />} />
                <Route path="/track" element={<PublicTrackPage />} />
                <Route path="/track/:trackingCode" element={<PublicTrackPage />} />

                <Route
                  path="/dashboard"
                  element={
                    <ProtectedRoute>
                      <CitizenDashboardPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/report"
                  element={
                    <ProtectedRoute>
                      <SubmitComplaintPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/complaints"
                  element={
                    <ProtectedRoute>
                      <ComplaintHistoryPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/complaints/:complaintId"
                  element={
                    <ProtectedRoute>
                      <ComplaintDetailPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/notifications"
                  element={
                    <ProtectedRoute>
                      <NotificationsPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/profile"
                  element={
                    <ProtectedRoute>
                      <ProfilePage />
                    </ProtectedRoute>
                  }
                />
              </Route>

              {/* Authority & Admin Portal */}
              <Route
                path="/authority"
                element={
                  <ProtectedRoute allowedRoles={['officer', 'admin']}>
                    <AuthorityLayout />
                  </ProtectedRoute>
                }
              >
                <Route index element={<AuthorityOverviewPage />} />
                <Route path="complaints" element={<AuthorityComplaintsPage />} />
                <Route path="complaints/:complaintId" element={<AuthorityComplaintDetailPage />} />
                <Route
                  path="admin"
                  element={
                    <ProtectedRoute allowedRoles={['admin']}>
                      <AdminManagementPage />
                    </ProtectedRoute>
                  }
                />
              </Route>

              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}

export default App;
