import React, { useState } from 'react';
import { Dna, Menu, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';

interface NavbarProps {
  currentPath: string;
  onNavigate: (path: string) => void;
}

export const Navbar: React.FC<NavbarProps> = ({ currentPath, onNavigate }) => {
  const { isAuthenticated, user, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navLinks = isAuthenticated
    ? [
        { label: 'Dashboard', path: '/dashboard' },
        { label: 'Single Analysis', path: '/analyze' },
        { label: 'Multi-Mutation', path: '/multi-mutation' },
        { label: 'History', path: '/history' },
        { label: 'Methodology', path: '/about' },
      ]
    : [
        { label: 'Overview', path: '/' },
        { label: 'Analyzer', path: '/analyze' },
        { label: 'Multi-Mutation', path: '/multi-mutation' },
        { label: 'Methodology', path: '/about' },
      ];

  const handleNav = (path: string) => {
    setMobileOpen(false);
    onNavigate(path);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-[#232D3F] bg-[#0B0E14]/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-8 px-4 py-3 sm:px-6 lg:px-8">
        <button
          type="button"
          onClick={() => handleNav('/')}
          className="flex items-center gap-2 text-left font-display text-[15px] font-semibold tracking-tight text-slate-100 whitespace-nowrap shrink-0 hover:text-teal-400 transition-colors cursor-pointer"
        >
          <Dna className="h-4 w-4 text-teal-400 shrink-0" aria-hidden="true" />
          <span>MutationPredictor</span>
        </button>

        <nav className="hidden md:flex items-center gap-7" aria-label="Primary Navigation">
          {navLinks.map((link) => {
            const active =
              currentPath === link.path || (link.path !== '/' && currentPath.startsWith(link.path));
            return (
              <button
                key={link.path}
                type="button"
                onClick={() => handleNav(link.path)}
                className={`text-[13px] font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer py-1 border-b-2 ${
                  active
                    ? 'text-teal-400 border-teal-400'
                    : 'text-slate-400 hover:text-slate-100 border-transparent'
                }`}
              >
                {link.label}
              </button>
            );
          })}
        </nav>

        <div className="hidden md:flex items-center shrink-0">
          {isAuthenticated ? (
            <button
              type="button"
              onClick={async () => {
                await logout();
                handleNav('/');
              }}
              title={user ? `Signed in as ${user.email}` : 'Sign out'}
              className="rounded border border-[#2E3B52] bg-[#121721] px-3.5 py-1.5 text-xs font-medium text-slate-200 hover:border-slate-500 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Sign Out ({user?.username})
            </button>
          ) : (
            <button
              type="button"
              onClick={() => handleNav('/auth')}
              className="rounded bg-teal-500 px-3.5 py-1.5 text-xs font-semibold text-slate-950 hover:bg-teal-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Researcher Sign In
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-label="Toggle navigation menu"
          className="md:hidden rounded border border-[#2E3B52] p-1.5 text-slate-300 hover:text-white"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {mobileOpen && (
        <div className="md:hidden border-t border-[#232D3F] bg-[#121721] px-4 py-3 space-y-1.5">
          {navLinks.map((link) => (
            <button
              key={link.path}
              type="button"
              onClick={() => handleNav(link.path)}
              className={`block w-full text-left rounded px-3 py-2 text-sm font-medium ${
                currentPath === link.path
                  ? 'bg-teal-950/60 text-teal-300'
                  : 'text-slate-300 hover:bg-[#171E2B]'
              }`}
            >
              {link.label}
            </button>
          ))}
          <div className="pt-2 border-t border-[#232D3F]">
            {isAuthenticated ? (
              <button
                type="button"
                onClick={async () => {
                  await logout();
                  handleNav('/');
                }}
                className="w-full rounded border border-[#2E3B52] bg-[#171E2B] px-3 py-2 text-xs font-medium text-slate-200"
              >
                Sign Out ({user?.username})
              </button>
            ) : (
              <button
                type="button"
                onClick={() => handleNav('/auth')}
                className="w-full rounded bg-teal-500 px-3 py-2 text-xs font-semibold text-slate-950"
              >
                Researcher Sign In
              </button>
            )}
          </div>
        </div>
      )}
    </header>
  );
};
