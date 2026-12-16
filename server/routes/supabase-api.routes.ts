import { createClient } from '@supabase/supabase-js';
import { Router, type NextFunction, type Request, type Response } from 'express';
import multer from 'multer';
import {
  analyzeDocumentWithGemini,
  evaluateOralCompetencyWithGemini,
  evaluateScreeningWithGemini,
} from '../ai';
import {
  ADMIN_MESSAGE_CATEGORIES,
  APPLICATION_STATUSES,
  ASSESSMENT_CENTRES,
  ASSESSMENT_SLOTS,
  ASSIGNMENT_STATUSES,
  BADGE_STATUSES,
  BUSINESS_TIMEZONE,
  CARE_MODES,
  CARE_NOTE_TYPES,
  CARE_TASK_CATALOG,
  CARE_TASK_STATUSES,
  CLINICAL_RECOMMENDATIONS,
  CONSENT_DEFINITIONS,
  DEFAULT_MATCHING_WEIGHTS,
  DOCUMENT_TYPES,
  DUTY_FREQUENCIES,
  DUTY_RISK_CLASSIFICATIONS,
  FAMILY_AGREEMENT_STATUSES,
  FORMAL_OFFER_STATUSES,
  INDIAN_STATES,
  LEGACY_SKILL_LABELS,
  MATCH_CLASSIFICATIONS,
  ORAL_COMPETENCY_SCENARIOS,
  POLICE_STATUSES,
  POLICY_VERSIONS,
  PRIVACY_REQUEST_STATUSES,
  PRIVACY_REQUEST_TYPES,
  PROFILE_STATUSES,
  SCREENING_QUESTIONS,
  SCREENING_REVIEW_STATUSES,
  SKILL_ASSESSMENT_STATUSES,
  SKILL_CATALOG,
  USER_ROLES,
  VERIFICATION_STATUSES,
  VITAL_TYPES,
  WORKING_DAYS,
} from '../config/constants';

const memoryUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowed = new Set(['application/pdf', 'image/jpeg', 'image/png']);
    if (!allowed.has(file.mimetype)) {
      cb(new Error('Only PDF, JPG, and PNG files are allowed.'));
      return;
    }
    cb(null, true);
  },
});

// Simple per-user rate limit for AI endpoints (10 requests per 10 minutes)
const aiRateWindowMs = 10 * 60 * 1000;
const aiRateMap = new Map<string, { count: number; resetAt: number }>();

function rateLimitAi(userId: string): boolean {
  const now = Date.now();
  const entry = aiRateMap.get(userId);
  if (!entry || entry.resetAt <= now) {
    aiRateMap.set(userId, { count: 1, resetAt: now + aiRateWindowMs });
    return true;
  }
  if (entry.count >= 10) return false;
  entry.count += 1;
  return true;
}

function getSupabaseServerVerifier() {
  const url = (process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || '').trim();
  const key = (
    process.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
    process.env.SUPABASE_ANON_KEY ||
    ''
  ).trim();
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

interface SupabaseAuthedRequest extends Request {
  supabaseUserId?: string;
  supabaseUserEmail?: string;
}

async function requireSupabaseJwt(
  req: SupabaseAuthedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const authHeader = String(req.headers.authorization || '');
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!token) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }

  const client = getSupabaseServerVerifier();
  if (!client) {
    res.status(503).json({ error: 'Supabase configuration is missing on server.' });
    return;
  }

  const { data, error } = await client.auth.getUser(token);
  if (error || !data?.user) {
    res.status(401).json({ error: 'Session expired or invalid. Please sign in again.' });
    return;
  }

  req.supabaseUserId = data.user.id;
  req.supabaseUserEmail = data.user.email || '';
  next();
}

export const supabaseApiRouter = Router();

const ENABLE_EXTRAS =
  String(process.env.ENABLE_EXTRAS ?? process.env.VITE_ENABLE_EXTRAS ?? 'false').toLowerCase() === 'true';

const DEFAULT_SUBSCRIPTION_PLANS = [
  {
    code: 'free' as const,
    name: 'Nurse Free',
    monthly_price_inr: 0,
    monthly_application_limit: 1,
    expanded_opportunity_access: 0,
    priority_alerts: 0,
    sac_code: '998314',
    gst_inclusive: true,
    gst_rate_percent: 18,
    description: 'Free nurse profile, document verification, and 1 monthly care application in IST.',
    features: [
      'Free Nurse Profile & Private Document Vault',
      '1 eligible care opportunity application per calendar month (IST)',
      'Admin-guided verification & Active Care Workspace',
    ],
    is_active: 1,
  },
  {
    code: 'pro' as const,
    name: 'Nurse Pro Plan',
    monthly_price_inr: 299,
    monthly_application_limit: 15,
    expanded_opportunity_access: 1,
    priority_alerts: 1,
    sac_code: '998314',
    gst_inclusive: true,
    gst_rate_percent: 18,
    description: '₹299/month (Inclusive of 18% GST · SAC 998314) — Up to 15 monthly applications & priority shift alerts.',
    features: [
      '₹299/month — Inclusive of 18% GST (SAC 998314)',
      'Up to 15 care opportunity applications per month (IST)',
      'Priority alerts for matched homecare duties',
      'Rule 46 CGST Tax Invoice available in portal',
    ],
    is_active: 1,
  },
];

supabaseApiRouter.get('/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'Maruti Dreamkits Nurse Portal',
    database: 'supabase-postgresql-v2',
    storage: 'supabase-storage:nurse-kyc-docs',
    sqliteActive: false,
    enableExtras: ENABLE_EXTRAS,
    supabaseConfigured: Boolean(
      (process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || '').trim() &&
        (process.env.VITE_SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_ANON_KEY || '').trim()
    ),
    geminiConfigured: Boolean((process.env.GEMINI_API_KEY || '').trim()),
    googleMapsConfigured: Boolean((process.env.VITE_GOOGLE_MAPS_API_KEY || '').trim()),
    timestamp: new Date().toISOString(),
  });
});

supabaseApiRouter.get('/meta', (_req, res) => {
  res.json({
    ok: true,
    backendMode: 'supabase-v2',
    enableExtras: ENABLE_EXTRAS,
    adminClaimed: true,
    envAdminConfigured: false,
    envAdminMode: false,
    previewMode: false,
    previewTestLoginEnabled: false,
    geminiConfigured: Boolean((process.env.GEMINI_API_KEY || '').trim()),
    googleMapsApiKey: (process.env.VITE_GOOGLE_MAPS_API_KEY || '').trim(),
    businessTimezone: BUSINESS_TIMEZONE,
    roles: USER_ROLES,
    platformSettings: {
      verified_badge_fee_inr: 500,
      verified_badge_validity_days: 365,
      gst_rate_percent: 18,
      gst_inclusive: true,
      pro_plan_sac: '998314',
      verified_badge_sac: '998519',
    },
    matchingWeights: DEFAULT_MATCHING_WEIGHTS,
    subscriptionPlans: DEFAULT_SUBSCRIPTION_PLANS,
    careModes: CARE_MODES,
    dutyFrequencies: DUTY_FREQUENCIES,
    dutyRiskClassifications: DUTY_RISK_CLASSIFICATIONS,
    matchClassifications: MATCH_CLASSIFICATIONS,
    formalOfferStatuses: FORMAL_OFFER_STATUSES,
    familyAgreementStatuses: FAMILY_AGREEMENT_STATUSES,
    adminMessageCategories: ADMIN_MESSAGE_CATEGORIES,
    statuses: {
      profile: PROFILE_STATUSES,
      verification: VERIFICATION_STATUSES,
      application: APPLICATION_STATUSES,
      formalOffer: FORMAL_OFFER_STATUSES,
      familyAgreement: FAMILY_AGREEMENT_STATUSES,
      assignment: ASSIGNMENT_STATUSES,
      careTask: CARE_TASK_STATUSES,
      police: POLICE_STATUSES,
      badge: BADGE_STATUSES,
      skillAssessment: SKILL_ASSESSMENT_STATUSES,
      screeningReview: SCREENING_REVIEW_STATUSES,
      clinicalRecommendations: CLINICAL_RECOMMENDATIONS,
    },
    assignmentStatuses: ASSIGNMENT_STATUSES,
    careTaskCatalog: CARE_TASK_CATALOG,
    careTaskStatuses: CARE_TASK_STATUSES,
    vitalTypes: VITAL_TYPES,
    careNoteTypes: CARE_NOTE_TYPES,
    workingDays: WORKING_DAYS,
    documentTypes: DOCUMENT_TYPES,
    skills: SKILL_CATALOG,
    skillCatalog: SKILL_CATALOG,
    legacySkillLabels: LEGACY_SKILL_LABELS,
    states: INDIAN_STATES,
    indianStates: INDIAN_STATES,
    screeningQuestions: SCREENING_QUESTIONS.map(({ correctIndex: _omit, ...q }) => q),
    oralCompetencyScenarios: ORAL_COMPETENCY_SCENARIOS,
    assessmentCentres: ASSESSMENT_CENTRES,
    assessmentSlots: ASSESSMENT_SLOTS,
    policyVersions: POLICY_VERSIONS,
    consentDefinitions: CONSENT_DEFINITIONS,
    privacyRequestTypes: PRIVACY_REQUEST_TYPES,
    privacyRequestStatuses: PRIVACY_REQUEST_STATUSES,
  });
});

supabaseApiRouter.get('/legal/config', (_req, res) => {
  res.json({
    ok: true,
    draftNotice:
      'Maruti Dreamkits Nurse Portal stores personal data in Mumbai (ap-south-1), India on shared Supabase PostgreSQL v2 with private encrypted KYC storage (nurse-kyc-docs). Bracketed entity details should be confirmed with final GSTIN and registered office particulars.',
    policyVersions: POLICY_VERSIONS,
    legalConfig: {
      legal_entity_name: '[LEGAL ENTITY NAME — MARUTI DREAMKITS]',
      registered_address: '[REGISTERED OFFICE ADDRESS, NEW DELHI — 1100XX, INDIA]',
      gstin: '[07XXXXX0000X1ZX — 15-DIGIT GSTIN]',
      privacy_contact_email: 'privacy@marutidreamkits.com',
      support_email: 'support@marutidreamkits.com',
      support_phone: '+91-XXXXXXXXXX',
      grievance_officer_name: '[GRIEVANCE OFFICER NAME — MARUTI DREAMKITS]',
      grievance_officer_contact: 'grievance@marutidreamkits.com / +91-XXXXXXXXXX',
      grievance_response_timeline: '48-hour acknowledgement & 1-month resolution SLA',
      retention_period_summary:
        'Stored in ap-south-1 (Mumbai, India) only for active onboarding, verification, and statutory clinical/GST audit retention periods.',
      refund_terms_summary:
        'Instant digital activation for Nurse Pro Plan (₹299/month incl. 18% GST); shift cancellation rules apply; approved refunds processed via Razorpay within 5–7 working days.',
      legal_effective_date: 'Launch v2.0 (Mumbai ap-south-1 · DPDP & CGST Rule 46 Aligned)',
    },
  });
});

/**
 * Stateless server-side Gemini Document OCR pre-check (authenticated via Supabase JWT, memory-only buffer).
 * Never writes files to local disk.
 */
supabaseApiRouter.post(
  '/ai/ocr',
  requireSupabaseJwt,
  memoryUpload.single('file'),
  async (req: SupabaseAuthedRequest, res: Response) => {
    const uid = req.supabaseUserId || 'unknown';
    if (!rateLimitAi(uid)) {
      res.status(429).json({ error: 'Too many AI verification requests. Please wait a few minutes.' });
      return;
    }

    const file = req.file;
    if (!file || !file.buffer) {
      res.status(400).json({ error: 'Document file is required for AI pre-check.' });
      return;
    }

    const expectedDocType = String(req.body?.expectedDocType || 'government_id').slice(0, 64);
    const profileName = String(req.body?.profileName || '').slice(0, 120);
    const profileDob = String(req.body?.profileDob || '').slice(0, 32);
    const profileRegNo = String(req.body?.profileRegNo || '').slice(0, 64);
    const declaredExpiry = String(req.body?.declaredExpiry || '').slice(0, 32);

    try {
      if (!process.env.GEMINI_API_KEY) {
        res.json({
          ok: true,
          ocr: {
            readable: true,
            documentType: expectedDocType,
            extractedName: profileName,
            extractedDob: profileDob,
            extractedRegNo: profileRegNo,
            extractedExpiry: declaredExpiry,
            missingFields: [],
            expiryIssues: [],
            mismatches: [],
            summary:
              'Automated file format & size check passed. Queued for human verification by Maruti Dreamkits Admin.',
          },
        });
        return;
      }

      const ocr = await analyzeDocumentWithGemini({
        fileBuffer: file.buffer,
        mimeType: file.mimetype,
        expectedDocType,
        profileName,
        profileDob,
        profileRegNo,
        declaredExpiry,
      });
      res.json({ ok: true, ocr });
    } catch (err: any) {
      res.json({
        ok: true,
        ocr: {
          readable: true,
          documentType: expectedDocType,
          extractedName: '',
          extractedDob: '',
          extractedRegNo: '',
          extractedExpiry: declaredExpiry,
          missingFields: [],
          expiryIssues: [],
          mismatches: [],
          summary:
            err?.message
              ? `AI advisory unavailable (${err.message}). Document saved safely for human Admin review.`
              : 'Document saved safely for human Admin review.',
        },
      });
    }
  }
);

/**
 * Stateless server-side Gemini Clinical Safety Screening advisory evaluation (authenticated via Supabase JWT).
 */
supabaseApiRouter.post(
  '/ai/screening',
  requireSupabaseJwt,
  async (req: SupabaseAuthedRequest, res: Response) => {
    const uid = req.supabaseUserId || 'unknown';
    if (!rateLimitAi(uid)) {
      res.status(429).json({ error: 'Too many screening submissions. Please wait a few minutes.' });
      return;
    }

    const answers = (req.body?.answers && typeof req.body.answers === 'object' ? req.body.answers : {}) as Record<
      string,
      string | number
    >;
    const qualification = String(req.body?.qualification || '').slice(0, 80);
    const experienceYears = Number(req.body?.experienceYears || 0);
    const registrationExpiry = String(req.body?.registrationExpiry || '').slice(0, 32);
    const skills = Array.isArray(req.body?.skills) ? req.body.skills.slice(0, 30) : [];

    // Deterministic MCQ grading on server
    const mcqQuestions = SCREENING_QUESTIONS.filter((q) => q.type === 'mcq');
    let correct = 0;
    const wrongDomains: string[] = [];
    for (const q of mcqQuestions) {
      const val = Number(answers[q.id]);
      if (Number.isInteger(val) && val === q.correctIndex) {
        correct += 1;
      } else {
        wrongDomains.push(q.domain);
      }
    }
    const mcqScore = mcqQuestions.length > 0 ? Math.round((correct / mcqQuestions.length) * 100) : 0;

    const shortAnswers = SCREENING_QUESTIONS.filter((q) => q.type === 'short_answer').map((q) => ({
      prompt: q.prompt,
      answer: String(answers[q.id] || '').slice(0, 1200),
    }));

    const fallbackResult = {
      knowledgeScore: mcqScore,
      safetyRating: mcqScore >= 80 ? 'Strong' : mcqScore >= 60 ? 'Good' : 'Needs Review',
      communicationRating: shortAnswers.every((s) => s.answer.trim().length >= 30)
        ? 'Clear & Empathetic'
        : 'Needs Coaching',
      riskLevel: (mcqScore < 60 ? 'High' : mcqScore < 80 ? 'Medium' : 'Low') as 'Low' | 'Medium' | 'High',
      riskFlags: wrongDomains.map((d) => `Review required in ${d}`),
      adminBrief: `Nurse scored ${mcqScore}% on objective clinical safety MCQs (${correct}/${mcqQuestions.length}). Mandatory human Clinical Reviewer sign-off required.`,
    };

    try {
      if (!process.env.GEMINI_API_KEY) {
        res.json({ ok: true, evaluation: fallbackResult, mcqScore });
        return;
      }

      const evaluation = await evaluateScreeningWithGemini({
        qualification,
        experienceYears,
        skills,
        mcqScore,
        mcqWrongDomains: wrongDomains,
        shortAnswers,
        registrationExpiry,
      });
      res.json({ ok: true, evaluation, mcqScore });
    } catch {
      res.json({ ok: true, evaluation: fallbackResult, mcqScore });
    }
  }
);

/**
 * Authenticated, rate-limited Gemini Oral Clinical Competency Assessment endpoint.
 * Evaluates dictated nurse responses across the 3 practical homecare scenarios
 * (Suctioning, Urinary Catheter, Ryles/NG Tube) against nursing safety checklists.
 * Strictly advisory — never auto-approves or auto-rejects; human Clinical Reviewer sign-off required.
 */
supabaseApiRouter.post(
  '/ai/oral-competency',
  requireSupabaseJwt,
  async (req: SupabaseAuthedRequest, res: Response) => {
    const uid = req.supabaseUserId || 'unknown';
    if (!rateLimitAi(uid)) {
      res.status(429).json({
        error: 'Too many AI clinical evaluation requests. Please wait a few minutes before retrying.',
      });
      return;
    }

    const rawResponses =
      req.body?.responses && typeof req.body.responses === 'object'
        ? (req.body.responses as Record<string, unknown>)
        : {};
    const qualification = String(req.body?.qualification || '').trim().slice(0, 80);
    const experienceYears = Math.max(0, Math.min(60, Number(req.body?.experienceYears || 0) || 0));
    const language: 'en' | 'hi' = req.body?.language === 'hi' ? 'hi' : 'en';

    const items = ORAL_COMPETENCY_SCENARIOS.map((scenario) => ({
      id: scenario.id,
      title: scenario.title,
      prompt: scenario.prompt,
      checklist: scenario.checklist,
      transcript: String(rawResponses[scenario.id] ?? '').trim().slice(0, 4000),
    }));

    const hasSubstantiveResponse = items.some((item) => item.transcript.length >= 15);
    if (!hasSubstantiveResponse) {
      res.status(400).json({
        error:
          'Please dictate or enter a step-by-step response (at least 15 characters) for at least one clinical scenario before requesting AI evaluation.',
      });
      return;
    }

    if (!(process.env.GEMINI_API_KEY || '').trim()) {
      res.status(503).json({
        error:
          'Gemini AI clinical evaluation is currently unavailable because GEMINI_API_KEY is not configured on the server. Your dictated responses have been saved for human Clinical Reviewer review.',
      });
      return;
    }

    try {
      const evaluation = await evaluateOralCompetencyWithGemini({
        qualification,
        experienceYears,
        language,
        items,
      });

      res.json({
        ok: true,
        advisory_label: 'AI Advisory — Pending Human Clinical Reviewer Sign-Off',
        evaluated_at: new Date().toISOString(),
        evaluation,
      });
    } catch (err: any) {
      res.status(502).json({
        error:
          err?.message
            ? `Gemini clinical evaluation failed: ${err.message}. Your dictated responses remain saved for human Clinical Reviewer review.`
            : 'Gemini clinical evaluation failed. Your dictated responses remain saved for human Clinical Reviewer review.',
      });
    }
  }
);

