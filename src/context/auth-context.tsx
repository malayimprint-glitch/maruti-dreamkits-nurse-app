import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { apiRequest, setAuthToken } from '@/lib/api';
import { supabase } from '@/lib/supabase';

export type UserRole = 'nurse' | 'admin' | 'clinical_reviewer';

export interface SessionUser {
  id: string;
  role: UserRole;
  full_name: string;
  email: string;
  mobile: string;
  is_verified_otp: number;
  is_active?: number;
}

export interface PortalMeta {
  backendMode?: string;
  enableExtras?: boolean;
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
  communityCategories?: string[];
  screeningQuestions: {
    id: string;
    type: 'mcq' | 'short_answer';
    domain: string;
    prompt: string;
    options?: string[];
  }[];
  oralCompetencyScenarios?: {
    id: 'oral_suctioning' | 'oral_catheter' | 'oral_ryles_tube';
    title: string;
    titleHi: string;
    domain: string;
    prompt: string;
    promptHi: string;
    checklist: {
      infectionControl: string;
      patientPositioning: string;
      tubeOrCatheterVerification: string;
      redFlagStopSigns: string;
    };
  }[];
  assessmentCentres: string[];
  assessmentSlots: string[];
  workingDays?: string[];
  businessTimezone?: string;
  careModes?: string[];
  dutyFrequencies?: string[];
  dutyRiskClassifications?: string[];
  matchClassifications?: string[];
  formalOfferStatuses?: string[];
  familyAgreementStatuses?: string[];
  adminMessageCategories?: string[];
  assignmentStatuses?: string[];
  careTaskCatalog?: { key: string; label: string; defaultTime: string }[];
  careTaskStatuses?: string[];
  vitalTypes?: { key: string; label: string; unit: string; placeholder: string }[];
  careNoteTypes?: string[];
  communityReportReasons?: string[];
  matchingWeights?: {
    experience: number;
    skill_evidence: number;
    qualifications: number;
    location: number;
    availability: number;
    performance: number;
  };
  subscriptionPlans?: {
    code: 'free' | 'pro';
    name: string;
    monthly_price_inr: number;
    monthly_application_limit: number;
    expanded_opportunity_access: number;
    priority_alerts: number;
    sac_code?: string;
    gst_inclusive?: boolean;
    gst_rate_percent?: number;
    description: string;
    features: string[];
    is_active: number;
  }[];
  platformSettings?: {
    verified_badge_fee_inr: number;
    verified_badge_validity_days: number;
    gst_rate_percent?: number;
    gst_inclusive?: boolean;
    pro_plan_sac?: string;
    verified_badge_sac?: string;
  };
  adminClaimed: boolean;
  envAdminMode: boolean;
  previewTestLoginEnabled?: boolean;
  roles?: UserRole[];
  statuses?: {
    profile: string[];
    verification: string[];
    application: string[];
    formalOffer?: string[];
    familyAgreement?: string[];
    police: string[];
    badge?: string[];
    skillAssessment?: string[];
    screeningReview?: string[];
    clinicalRecommendation?: string[];
  };
}

interface AuthContextValue {
  user: SessionUser | null;
  session: Session | null;
  authReady: boolean;
  meta: PortalMeta | null;
  loadingMeta: boolean;
  refreshMeta: () => Promise<void>;
  refreshUser: () => Promise<SessionUser | null>;
  setSession: (token: string, user: SessionUser) => void;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function normalizeRole(raw: unknown): UserRole {
  const val = String(raw || '').trim().toLowerCase();
  if (val === 'admin' || val === 'super_admin' || val === 'ops_admin') return 'admin';
  if (val === 'clinical_reviewer' || val === 'reviewer') return 'clinical_reviewer';
  return 'nurse';
}

async function resolveSessionUser(authUser: User): Promise<SessionUser> {
  const metaName =
    String(authUser.user_metadata?.full_name || authUser.user_metadata?.name || '').trim() ||
    (authUser.email ? authUser.email.split('@')[0] : 'Nurse');
  const metaMobile = String(authUser.user_metadata?.mobile || authUser.user_metadata?.phone || '').trim();
  let resolvedRole: UserRole = normalizeRole(
    authUser.app_metadata?.role || authUser.user_metadata?.role || 'nurse'
  );
  let fullName = metaName;
  let mobile = metaMobile;

  try {
    const [profileRes, rolesRes] = await Promise.all([
      supabase.from('profiles').select('*').eq('id', authUser.id).maybeSingle(),
      supabase.from('user_roles').select('*').eq('user_id', authUser.id),
    ]);

    if (profileRes.data) {
      if (profileRes.data.full_name) fullName = String(profileRes.data.full_name);
      if (profileRes.data.phone || profileRes.data.mobile) {
        mobile = String(profileRes.data.phone || profileRes.data.mobile);
      }
      if (profileRes.data.role) {
        resolvedRole = normalizeRole(profileRes.data.role);
      }
    }

    if (Array.isArray(rolesRes.data) && rolesRes.data.length > 0) {
      const roleNames = rolesRes.data.map((r: any) => String(r.role || r.role_name || '').toLowerCase());
      if (roleNames.some((r) => r === 'admin' || r === 'super_admin' || r === 'ops_admin')) {
        resolvedRole = 'admin';
      } else if (roleNames.some((r) => r === 'clinical_reviewer' || r === 'reviewer')) {
        resolvedRole = 'clinical_reviewer';
      }
    }
  } catch {
    // Non-fatal if RLS restricts a lookup; continue with verified auth JWT metadata
  }

  return {
    id: authUser.id,
    role: resolvedRole,
    full_name: fullName,
    email: authUser.email || '',
    mobile,
    is_verified_otp: authUser.email_confirmed_at ? 1 : 0,
    is_active: 1,
  };
}

/**
 * Ensures newly signed-up nurses have their profile, nurse record, and itemized DPDP consents
 * persisted in Supabase PostgreSQL v2 on their first active session.
 */
async function syncInitialRegistrationRecords(authUser: User) {
  const pendingConsents = authUser.user_metadata?.dpdp_consents;
  if (!pendingConsents || typeof pendingConsents !== 'object') return;

  try {
    const { data: existingProfile } = await supabase
      .from('profiles')
      .select('id')
      .eq('id', authUser.id)
      .maybeSingle();

    if (!existingProfile) {
      await supabase.from('profiles').upsert(
        {
          id: authUser.id,
          full_name: String(authUser.user_metadata?.full_name || '').trim() || authUser.email || 'Nurse',
          email: authUser.email || '',
          phone: String(authUser.user_metadata?.mobile || '').trim() || null,
          role: 'nurse',
        },
        { onConflict: 'id' }
      );
    }

    const { data: existingNurse } = await supabase
      .from('nurses')
      .select('id')
      .eq('user_id', authUser.id)
      .maybeSingle();

    if (!existingNurse) {
      await supabase.from('nurses').insert({
        user_id: authUser.id,
      });
    }

    const { data: existingConsents } = await supabase
      .from('consent_records')
      .select('id')
      .eq('user_id', authUser.id)
      .limit(1);

    if (!existingConsents || existingConsents.length === 0) {
      const nowIso = new Date().toISOString();
      const rows = Object.entries(pendingConsents as Record<string, boolean>).map(([consentType, granted]) => ({
        user_id: authUser.id,
        consent_type: consentType,
        granted: Boolean(granted),
        policy_version: '2.0-dpdp',
        consented_at: nowIso,
      }));
      if (rows.length > 0) {
        await supabase.from('consent_records').insert(rows);
      }
    }
  } catch {
    // Best-effort sync; individual profile/privacy pages can re-sync if needed
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [session, setSupabaseSession] = useState<Session | null>(null);
  const [authReady, setAuthReady] = useState(false);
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

  const hydrateFromSession = useCallback(async (nextSession: Session | null) => {
    setSupabaseSession(nextSession);
    if (!nextSession?.user) {
      setAuthToken(null);
      setUser(null);
      setAuthReady(true);
      return null;
    }

    setAuthToken(nextSession.access_token);
    void syncInitialRegistrationRecords(nextSession.user);
    const resolved = await resolveSessionUser(nextSession.user);
    setUser(resolved);
    setAuthReady(true);
    return resolved;
  }, []);

  const refreshUser = useCallback(async () => {
    const { data } = await supabase.auth.getSession();
    return hydrateFromSession(data.session);
  }, [hydrateFromSession]);

  useEffect(() => {
    void refreshMeta();
  }, [refreshMeta]);

  useEffect(() => {
    let mounted = true;
    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (mounted) {
          void hydrateFromSession(data.session);
        }
      })
      .catch(() => {
        if (mounted) setAuthReady(true);
      });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (mounted) {
        void hydrateFromSession(nextSession);
      }
    });

    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, [hydrateFromSession]);

  const setSession = useCallback((token: string, nextUser: SessionUser) => {
    setAuthToken(token);
    setUser(nextUser);
    setAuthReady(true);
  }, []);

  const logout = useCallback(async () => {
    try {
      await supabase.auth.signOut();
    } catch {
      // ignore
    }
    setAuthToken(null);
    setSupabaseSession(null);
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        authReady,
        meta,
        loadingMeta,
        refreshMeta,
        refreshUser,
        setSession,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
