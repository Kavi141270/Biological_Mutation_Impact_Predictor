import { useCallback, useEffect, useState } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext.tsx';
import { Navbar } from './components/Navbar.tsx';
import { Footer } from './components/Footer.tsx';
import { LandingPage } from './pages/LandingPage.tsx';
import { AuthPage } from './pages/AuthPage.tsx';
import { DashboardPage } from './pages/DashboardPage.tsx';
import { AnalyzePage } from './pages/AnalyzePage.tsx';
import { MultiMutationPage } from './pages/MultiMutationPage.tsx';
import { ResultsPage } from './pages/ResultsPage.tsx';
import { HistoryPage } from './pages/HistoryPage.tsx';
import { AboutPage } from './pages/AboutPage.tsx';

function AppRouter() {
  const { isAuthenticated, loading } = useAuth();
  const [currentPath, setCurrentPath] = useState<string>(() => window.location.pathname || '/');

  useEffect(() => {
    const onPopState = () => {
      setCurrentPath(window.location.pathname || '/');
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = useCallback((path: string) => {
    if (path !== window.location.pathname) {
      window.history.pushState({}, '', path);
    }
    setCurrentPath(path);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const renderRoute = () => {
    if (loading && (currentPath === '/dashboard' || currentPath === '/history' || currentPath.startsWith('/results/'))) {
      return (
        <div className="mx-auto max-w-5xl px-4 py-16 text-center text-sm text-slate-400">
          Verifying researcher session...
        </div>
      );
    }

    if (currentPath === '/' || currentPath === '') {
      return <LandingPage onNavigate={navigate} isAuthenticated={isAuthenticated} />;
    }
    if (currentPath === '/auth') {
      return <AuthPage onNavigate={navigate} />;
    }
    if (currentPath === '/about') {
      return <AboutPage />;
    }
    if (currentPath === '/analyze') {
      return <AnalyzePage onNavigate={navigate} isAuthenticated={isAuthenticated} />;
    }
    if (currentPath === '/multi-mutation') {
      return <MultiMutationPage onNavigate={navigate} isAuthenticated={isAuthenticated} />;
    }

    // Protected routes
    if (!isAuthenticated) {
      return <AuthPage onNavigate={navigate} />;
    }
    if (currentPath === '/dashboard') {
      return <DashboardPage onNavigate={navigate} />;
    }
    if (currentPath === '/history') {
      return <HistoryPage onNavigate={navigate} />;
    }
    if (currentPath.startsWith('/results/')) {
      const id = Number.parseInt(currentPath.slice('/results/'.length), 10);
      if (Number.isInteger(id) && id > 0) {
        return <ResultsPage predictionId={id} onNavigate={navigate} />;
      }
      return <HistoryPage onNavigate={navigate} />;
    }

    return <LandingPage onNavigate={navigate} isAuthenticated={isAuthenticated} />;
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#0B0E14] text-slate-200">
      <Navbar currentPath={currentPath} onNavigate={navigate} />
      <main className="flex-1">{renderRoute()}</main>
      <Footer onNavigate={navigate} />
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AppRouter />
    </AuthProvider>
  );
}
