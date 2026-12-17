import React, { useState } from 'react';
import { Lock, Mail, User } from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';

interface AuthPageProps {
  onNavigate: (path: string) => void;
}

export const AuthPage: React.FC<AuthPageProps> = ({ onNavigate }) => {
  const { loginWithEmail, registerWithEmail, loginWithGooglePopup, isAuthenticated, user } = useAuth();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (isAuthenticated && user) {
    return (
      <div className="mx-auto max-w-lg px-4 py-14">
        <div className="border border-[#232D3F] bg-[#121721] rounded p-7 space-y-5">
          <h1 className="font-display text-xl font-bold text-slate-100">Researcher Profile</h1>
          <div className="space-y-2.5 text-xs border-t border-b border-[#232D3F] py-4">
            <div className="flex justify-between">
              <span className="text-slate-400">Researcher Name</span>
              <span className="font-medium text-slate-100">{user.username}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Email</span>
              <span className="font-mono text-slate-200">{user.email}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Registered</span>
              <span className="font-mono tabular-nums text-slate-300">
                {new Date(user.createdAt).toLocaleDateString()}
              </span>
            </div>
          </div>
          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => onNavigate('/dashboard')}
              className="flex-1 rounded bg-teal-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-teal-400 transition-colors cursor-pointer"
            >
              Open Dashboard
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/analyze')}
              className="flex-1 rounded border border-[#2E3B52] bg-[#171E2B] px-4 py-2 text-xs font-medium text-slate-200 hover:border-slate-500 transition-colors cursor-pointer"
            >
              New Analysis
            </button>
          </div>
        </div>
      </div>
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      if (mode === 'login') {
        await loginWithEmail(email, password);
      } else {
        await registerWithEmail(username, email, password);
      }
      onNavigate('/dashboard');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setError(null);
    setSubmitting(true);
    try {
      await loginWithGooglePopup();
      onNavigate('/dashboard');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google Sign-In failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-14 sm:py-16">
      <div className="border border-[#232D3F] bg-[#121721] rounded p-6 sm:p-7 space-y-5">
        <div className="space-y-1">
          <h1 className="font-display text-xl font-bold text-slate-100">
            {mode === 'login' ? 'Researcher Sign In' : 'Create Researcher Account'}
          </h1>
          <p className="text-xs text-slate-400">
            Authenticate to access your private PostgreSQL variant history and PDF exports.
          </p>
        </div>

        <div className="grid grid-cols-2 border border-[#232D3F] bg-[#0B0E14] rounded overflow-hidden">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError(null);
            }}
            className={`py-2 text-xs font-semibold transition-colors cursor-pointer ${
              mode === 'login' ? 'bg-teal-500 text-slate-950' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setError(null);
            }}
            className={`py-2 text-xs font-semibold transition-colors cursor-pointer ${
              mode === 'register' ? 'bg-teal-500 text-slate-950' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Register
          </button>
        </div>

        {error && (
          <div role="alert" className="rounded border border-rose-500/40 bg-rose-950/50 px-3 py-2 text-xs text-rose-200">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'register' && (
            <div className="space-y-1">
              <label htmlFor="auth-username" className="block text-xs font-medium text-slate-300">
                Username
              </label>
              <div className="relative">
                <User className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
                <input
                  id="auth-username"
                  type="text"
                  required
                  minLength={2}
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Dr. Ada Lovelace"
                  className="w-full rounded border border-[#2E3B52] bg-[#0B0E14] pl-9 pr-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-teal-400 focus:outline-none"
                />
              </div>
            </div>
          )}

          <div className="space-y-1">
            <label htmlFor="auth-email" className="block text-xs font-medium text-slate-300">
              Email Address
            </label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
              <input
                id="auth-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="researcher@institute.edu"
                className="w-full rounded border border-[#2E3B52] bg-[#0B0E14] pl-9 pr-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-teal-400 focus:outline-none"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label htmlFor="auth-password" className="block text-xs font-medium text-slate-300">
              Password
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
              <input
                id="auth-password"
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 8 characters"
                className="w-full rounded border border-[#2E3B52] bg-[#0B0E14] pl-9 pr-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-teal-400 focus:outline-none"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded bg-teal-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-teal-400 disabled:opacity-50 transition-colors cursor-pointer"
          >
            {submitting ? 'Authenticating...' : mode === 'login' ? 'Sign In with Email' : 'Create Account'}
          </button>
        </form>

        <div className="relative flex items-center py-0.5">
          <div className="flex-grow border-t border-[#232D3F]" />
          <span className="mx-3 text-[11px] text-slate-500">or</span>
          <div className="flex-grow border-t border-[#232D3F]" />
        </div>

        <button
          type="button"
          disabled={submitting}
          onClick={handleGoogleSignIn}
          className="w-full rounded border border-[#2E3B52] bg-[#171E2B] px-4 py-2 text-xs font-medium text-slate-200 hover:border-slate-500 hover:text-white disabled:opacity-50 transition-colors cursor-pointer"
        >
          Continue with Google Sign-In
        </button>
      </div>
    </div>
  );
};
