import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider } from './context/AuthContext';
import { ProtectedRoute } from './components/ProtectedRoute';
import { AppShell } from './components/AppShell';
import { AuthPage } from './pages/AuthPage';
import { lazy, Suspense } from 'react';
const DashboardPage = lazy(() =>
  import('./pages/DashboardPage').then((module) => ({ default: module.DashboardPage })),
);
import { ResourcePage } from './pages/ResourcePage';
import { AccountLifecyclePage } from './pages/AccountLifecyclePage';

const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 15_000, retry: 1, refetchOnWindowFocus: false } },
});

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<AuthPage key="login" mode="login" />} />
            <Route path="/register" element={<AuthPage key="register" mode="register" />} />
            <Route
              path="/verify-email"
              element={<AccountLifecyclePage key="verify" mode="verify" />}
            />
            <Route
              path="/forgot-password"
              element={<AccountLifecyclePage key="forgot" mode="forgot" />}
            />
            <Route
              path="/reset-password"
              element={<AccountLifecyclePage key="reset" mode="reset" />}
            />
            <Route element={<ProtectedRoute />}>
              <Route element={<AppShell />}>
                <Route
                  index
                  element={
                    <Suspense fallback={<p role="status">Loading dashboard…</p>}>
                      <DashboardPage />
                    </Suspense>
                  }
                />
                <Route path="/leads" element={<ResourcePage key="leads" resource="leads" />} />
                <Route
                  path="/contacts"
                  element={<ResourcePage key="contacts" resource="contacts" />}
                />
                <Route
                  path="/companies"
                  element={<ResourcePage key="companies" resource="companies" />}
                />
                <Route path="/deals" element={<ResourcePage key="deals" resource="deals" />} />
                <Route path="/tasks" element={<ResourcePage key="tasks" resource="tasks" />} />
              </Route>
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </QueryClientProvider>
  );
}
