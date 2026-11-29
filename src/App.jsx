import { lazy, Suspense } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import Layout from '@/components/Layout';
import { AuthProvider, RequireAuth } from '@/lib/auth-context';

// Mỗi trang được tách thành file JS riêng, chỉ tải khi người dùng mở trang đó.
const Login = lazy(() => import('@/pages/Login'));
const Dashboard = lazy(() => import('@/pages/Dashboard'));
const Alerts = lazy(() => import('@/pages/Alerts'));
const AlertDetail = lazy(() => import('@/pages/AlertDetail'));
const Agents = lazy(() => import('@/pages/Agents'));
const History = lazy(() => import('@/pages/History'));
const Reports = lazy(() => import('@/pages/Reports'));
const Settings = lazy(() => import('@/pages/Settings'));

function PageLoading() {
  return <div className="p-10 text-center text-sm text-muted-foreground">Loading…</div>;
}

function NotFound() {
  return <section className="rounded-2xl border border-border/70 bg-card/60 p-10 text-center">Page not found.</section>;
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Suspense fallback={<PageLoading />}>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route element={<RequireAuth />}>
            <Route element={<Layout />}>
              <Route path="/" element={<Dashboard />} />
              <Route path="/alerts" element={<Alerts />} />
              <Route path="/alerts/:id" element={<AlertDetail />} />
              <Route path="/agents" element={<Agents />} />
              <Route path="/history" element={<History />} />
              <Route path="/reports" element={<Reports />} />
              <Route path="/settings" element={<Settings />} />
              <Route path="*" element={<NotFound />} />
            </Route>
          </Route>
        </Routes>
        </Suspense>
      </AuthProvider>
    </BrowserRouter>
  );
}
