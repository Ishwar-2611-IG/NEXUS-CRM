import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { api, setAccessToken } from '../lib/api';

export interface SessionUser {
  id: string;
  orgId: string;
  name: string;
  email: string;
  role: 'ADMIN' | 'MANAGER' | 'SALES_REP';
}
interface AuthContextValue {
  user: SessionUser | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (input: {
    organizationName: string;
    name: string;
    email: string;
    password: string;
  }) => Promise<void>;
  logout: () => Promise<void>;
}
const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [loading, setLoading] = useState(true);

  const cache = useQueryClient();
  const revision = useRef(0);
  useEffect(() => {
    let active = true;
    const initialRevision = revision.current;
    function expire() {
      revision.current++;
      cache.clear();
      setUser(null);
    }
    window.addEventListener('nexus-session-ended', expire);
    api
      .post('/auth/refresh', {}, { headers: { 'X-Requested-With': 'XMLHttpRequest' } })
      .then((response) => {
        if (!active || revision.current !== initialRevision) return;
        setAccessToken(response.data.data.accessToken);
        setUser(response.data.data.user);
      })
      .catch(() => {
        if (active && revision.current === initialRevision) setAccessToken(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
      window.removeEventListener('nexus-session-ended', expire);
    };
  }, [cache]);

  async function login(email: string, password: string) {
    revision.current++;
    const response = await api.post(
      '/auth/login',
      { email, password },
      { headers: { 'X-Requested-With': 'XMLHttpRequest' } },
    );
    cache.clear();
    setAccessToken(response.data.data.accessToken);
    setUser(response.data.data.user);
  }
  async function register(input: {
    organizationName: string;
    name: string;
    email: string;
    password: string;
  }) {
    await api.post('/auth/register', input, { headers: { 'X-Requested-With': 'XMLHttpRequest' } });
  }
  async function logout() {
    revision.current++;
    await api.post('/auth/logout', {}, { headers: { 'X-Requested-With': 'XMLHttpRequest' } });
    cache.clear();
    setAccessToken(null);
    setUser(null);
  }

  const value = useMemo(() => ({ user, loading, login, register, logout }), [user, loading]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
}
