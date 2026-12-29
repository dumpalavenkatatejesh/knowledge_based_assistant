import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { api, setSessionEndHandler, token } from './api';
import type { User } from './types';

interface AuthState {
  user: User | null;
  loading: boolean;
  error: string;
  notice: string;
  authenticate: (path: '/login' | '/signup', body: Record<string, string>) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(() => Boolean(token.get()));
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const logout = useCallback(() => {
    token.clear();
    setUser(null);
    setNotice('');
    setError('');
  }, []);

  useEffect(() => {
    setSessionEndHandler((message) => {
      token.clear();
      setUser(null);
      setNotice(message);
    });
    if (!token.get()) return;
    api<{ user: User }>('/me')
      .then((data) => setUser(data.user))
      // A 401 is handled above; anything else is the server being unreachable.
      .catch((err) => setError(err.status === 401 ? '' : err.message))
      .finally(() => setLoading(false));
  }, []);

  const authenticate: AuthState['authenticate'] = async (path, body) => {
    const data = await api<{ token: string; user: User }>(path, { method: 'POST', body });
    token.set(data.token);
    setNotice('');
    setError('');
    setUser(data.user);
  };

  return (
    <AuthContext.Provider value={{ user, loading, error, notice, authenticate, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext)!;
