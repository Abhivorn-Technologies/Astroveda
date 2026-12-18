import { Suspense, useEffect, useState } from 'react';
import { DashboardSplash } from './components/common/DashboardSplash';
import { PageLoader } from './components/common/PageLoader';
import { AdminLayout } from './components/layout/AdminLayout';
import { ToastProvider } from './hooks/useToast';
import NotFoundPage from './pages/NotFoundPage';
import { matchPath, navigate, ParamsProvider, useLocation } from './routes/router';
import { appRoutes, authRoutes, type RouteDef } from './routes/routes';
import { authStore, restoreSession } from './services/auth';
import { ensureRouteData, hydrationStore, initSessionHydration, resetHydration } from './services/hydrate';
import { useStore } from './utils/store';

function findRoute(routes: RouteDef[], pathname: string) {
  for (const route of routes) {
    const params = matchPath(route.path, pathname);
    if (params) return { route, params };
  }
  return null;
}

export default function App() {
  const { pathname } = useLocation();
  const auth = useStore(authStore);
  const hydration = useStore(hydrationStore);
  const signedIn = auth.stage === 'signed-in';
  const [bootProgress, setBootProgress] = useState(12);
  const [bootDone, setBootDone] = useState(false);

  useEffect(() => {
    void restoreSession();
    const t1 = window.setTimeout(() => setBootProgress(62), 350);
    const t2 = window.setTimeout(() => setBootProgress(100), 1050);
    const t3 = window.setTimeout(() => setBootDone(true), 1400);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
    };
  }, []);

  useEffect(() => {
    if (!auth.initialized) return;
    if (signedIn) {
      if (hydrationStore.get().status === 'idle') {
        void initSessionHydration(pathname);
      } else {
        void ensureRouteData(pathname);
      }
    } else {
      resetHydration();
    }
  }, [auth.initialized, signedIn, pathname]);

  const authMatch = findRoute(authRoutes, pathname);
  const appMatch = authMatch ? null : findRoute(appRoutes, pathname);

  useEffect(() => {
    if (!auth.initialized) return;
    if (appMatch && !signedIn) navigate('/login', { replace: true });
    if (authMatch && signedIn && pathname === '/login') navigate('/', { replace: true });
  }, [appMatch, authMatch, signedIn, pathname, auth.initialized]);

  useEffect(() => {
    const title = (authMatch ?? appMatch)?.route.title;
    document.title = title ? `${title} · ASTROVEDAS Admin` : 'ASTROVEDAS Admin';
  }, [authMatch, appMatch]);

  if (!auth.initialized || !bootDone) {
    return <DashboardSplash progress={bootProgress} />;
  }

  if (authMatch) {
    const Page = authMatch.route.page;
    return (
      <ToastProvider>
        <Suspense fallback={<PageLoader />}>
          <Page />
        </Suspense>
      </ToastProvider>
    );
  }

  if (!signedIn) return null;

  if (hydration.status !== 'ready') {
    return <DashboardSplash progress={hydration.progress} />;
  }

  return (
    <ToastProvider>
      <AdminLayout>
        <Suspense fallback={<PageLoader />}>
          {appMatch ? (
            <ParamsProvider params={appMatch.params}>
              <appMatch.route.page key={pathname} />
            </ParamsProvider>
          ) : (
            <NotFoundPage />
          )}
        </Suspense>
      </AdminLayout>
    </ToastProvider>
  );
}
