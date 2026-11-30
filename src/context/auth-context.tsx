import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { apiRequest, setAuthToken } from '@/lib/api';

export interface SessionUser {
  id: number;
  role: 'nurse' | 'admin';
  full_name: string;
  email: string;
  mobile: string;
  is_verified_otp: number;
}

export interface PortalMeta {
  documentTypes: {
    key: string;
    label: string;
    subtitle: string;
    required: boolean;
    hasExpiry: boolean;
  }[];
  skills: {
    id: string;
    label: string;
    category: string;
    highRisk: boolean;
  }[];
  states: string[];
  communityCategories: string[];
  screeningQuestions: {
    id: string;
    type: 'mcq' | 'short_answer';
    domain: string;
    prompt: string;
    options?: string[];
  }[];
  assessmentCentres: string[];
  assessmentSlots: string[];
  adminClaimed: boolean;
  envAdminMode: boolean;
  previewTestLoginEnabled?: boolean;
}

interface AuthContextValue {
  user: SessionUser | null;
  meta: PortalMeta | null;
  loadingMeta: boolean;
  refreshMeta: () => Promise<void>;
  setSession: (token: string, user: SessionUser) => void;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [meta, setMeta] = useState<PortalMeta | null>(null);
  const [loadingMeta, setLoadingMeta] = useState(true);

  const refreshMeta = useCallback(async () => {
    try {
      const data = await apiRequest<PortalMeta>('/api/meta');
      setMeta(data);
    } catch {
      // ignore transient error
    } finally {
      setLoadingMeta(false);
    }
  }, []);

  useEffect(() => {
    void refreshMeta();
  }, [refreshMeta]);

  const setSession = useCallback((token: string, nextUser: SessionUser) => {
    setAuthToken(token);
    setUser(nextUser);
  }, []);

  const logout = useCallback(async () => {
    try {
      await apiRequest('/api/auth/logout', { method: 'POST' });
    } catch {
      // ignore
    }
    setAuthToken(null);
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider value={{ user, meta, loadingMeta, refreshMeta, setSession, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
