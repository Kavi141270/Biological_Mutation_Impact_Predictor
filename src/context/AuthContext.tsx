import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { auth, logOutFirebase, signInWithGoogle } from '../lib/firebase.ts';
import {
  apiFetch,
  setAuthToken,
  setFirebaseTokenResolver,
  type UserProfile,
} from '../services/api.ts';

interface AuthContextValue {
  user: UserProfile | null;
  loading: boolean;
  isAuthenticated: boolean;
  loginWithEmail: (email: string, password: string) => Promise<void>;
  registerWithEmail: (username: string, email: string, password: string) => Promise<void>;
  loginWithGooglePopup: () => Promise<void>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshProfile = useCallback(async () => {
    const data = await apiFetch<{ user: UserProfile }>('/api/auth/profile');
    setUser(data.user);
  }, []);

  useEffect(() => {
    setFirebaseTokenResolver(async () => {
      const fbUser = auth.currentUser;
      if (!fbUser) return null;
      return fbUser.getIdToken();
    });

    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      if (fbUser) {
        try {
          const token = await fbUser.getIdToken();
          setAuthToken(token);
          const data = await apiFetch<{ user: UserProfile }>('/api/auth/profile');
          setUser(data.user);
        } catch {
          setUser(null);
          setAuthToken(null);
        }
      }
      setLoading(false);
    });

    return () => {
      unsub();
      setFirebaseTokenResolver(null);
    };
  }, []);

  const loginWithEmail = useCallback(async (email: string, password: string) => {
    const data = await apiFetch<{ token: string; user: UserProfile }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    setAuthToken(data.token);
    setUser(data.user);
  }, []);

  const registerWithEmail = useCallback(async (username: string, email: string, password: string) => {
    const data = await apiFetch<{ token: string; user: UserProfile }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ username, email, password }),
    });
    setAuthToken(data.token);
    setUser(data.user);
  }, []);

  const loginWithGooglePopup = useCallback(async () => {
    const cred = await signInWithGoogle();
    const token = await cred.user.getIdToken();
    setAuthToken(token);
    const data = await apiFetch<{ user: UserProfile }>('/api/auth/profile');
    setUser(data.user);
  }, []);

  const logout = useCallback(async () => {
    setAuthToken(null);
    setUser(null);
    try {
      if (auth.currentUser) {
        await logOutFirebase();
      }
    } catch {
      // Ignore sign-out cleanup error
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isAuthenticated: Boolean(user),
        loginWithEmail,
        registerWithEmail,
        loginWithGooglePopup,
        logout,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
