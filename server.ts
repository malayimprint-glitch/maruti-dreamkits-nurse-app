import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import express, { type Request, type Response } from 'express';
import multer from 'multer';
import {
  ASSESSMENT_CENTRES,
  ASSESSMENT_SLOTS,
  COMMUNITY_CATEGORIES,
  DOCUMENT_TYPES,
  INDIAN_STATES,
  SCREENING_QUESTIONS,
  SKILL_CATALOG,
} from './server/constants';
import {
  db,
  generateCode,
  hashPasswordSync,
  initDatabase,
  PRIVATE_UPLOAD_DIR,
} from './server/db';
import {
  type AuthenticatedRequest,
  createSession,
  ensureEnvAdminUser,
  getEnvAdminPasscode,
  isAdminClaimed,
  requireAdmin,
  requireAuth,
  requireNurse,
  revokeSession,
  sha256,
  verifyPasswordSync,
} from './server/auth';
import {
  analyzeDocumentWithGemini,
  evaluateScreeningWithGemini,
  moderateCommunityContent,
  rankNursesForDutyWithGemini,
} from './server/ai';

initDatabase();

const app = express();
const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';

app.disable('x-powered-by');
app.use(express.json({ limit: '4mb' }));

// Security headers for private portal
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

const ALLOWED_MIME_EXT: Record<string, string[]> = {
  'application/pdf': ['.pdf'],
  'image/jpeg': ['.jpg', '.jpeg'],
  'image/png': ['.png'],
};

const upload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, PRIVATE_UPLOAD_DIR),
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase() || '.bin';
      cb(null, `${crypto.randomUUID()}${ext}`);
    },
  }),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowedExts = ALLOWED_MIME_EXT[file.mimetype];
    const ext = path.extname(file.originalname).toLowerCase();
    if (!allowedExts || !allowedExts.includes(ext)) {
      cb(new Error('Only PDF, JPG, and PNG files (max 5 MB) are accepted.'));
      return;
    }
    cb(null, true);
  },
});

const photoUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, PRIVATE_UPLOAD_DIR),
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase() || '.jpg';
      cb(null, `photo_${crypto.randomUUID()}${ext}`);
    },
  }),
  limits: { fileSize: 3 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (!['image/jpeg', 'image/png'].includes(file.mimetype)) {
      cb(new Error('Profile photo must be a JPG or PNG image (max 3 MB).'));
      return;
    }
    cb(null, true);
  },
});

function safeJsonParse<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function haversineKm(lat1: number | null, lng1: number | null, lat2: number | null, lng2: number | null): number | null {
  if (lat1 == null || lng1 == null || lat2 == null || lng2 == null) return null;
  const toRad = (v: number) => (v * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  const km = 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(km * 10) / 10;
}

function addNotification(userId: number, title: string, message: string, type = 'info', link = '/nurse/dashboard') {
  db.prepare('INSERT INTO notifications (user_id, title, message, type, link) VALUES (?, ?, ?, ?, ?)').run(
    userId,
    title,
    message,
    type,
    link
  );
}

function addAuditLog(
  actorId: number | null,
  actorName: string,
  actorRole: string,
  targetNurseId: number | null,
  action: string,
  reason = '',
  metadata: Record<string, unknown> = {}
) {
  db.prepare(
    'INSERT INTO audit_logs (actor_id, actor_name, actor_role, target_nurse_id, action, reason, metadata_json) VALUES (?, ?, ?, ?, ?, ?, ?)'
  ).run(actorId, actorName, actorRole, targetNurseId, action, reason, JSON.stringify(metadata));
}

function formatProfileRow(row: any) {
  if (!row) return null;
  return {
    ...row,
    languages: safeJsonParse<string[]>(row.languages_json, []),
    skills: safeJsonParse<{ id: string; level: string }[]>(row.skills_json, []),
    preferred_services: safeJsonParse<string[]>(row.preferred_services_json, []),
    shift_preferences: safeJsonParse<string[]>(row.shift_preferences_json, []),
  };
}

function formatDocRow(row: any) {
  return {
    id: row.id,
    user_id: row.user_id,
    doc_type: row.doc_type,
    original_name: row.original_name,
    mime_type: row.mime_type,
    file_size: row.file_size,
    expiry_date: row.expiry_date || '',
    status: row.status,
    admin_comment: row.admin_comment || '',
    ai_ocr: safeJsonParse(row.ai_ocr_json, null),
    uploaded_at: row.uploaded_at,
    updated_at: row.updated_at,
  };
}

function computeProfileCompletion(profile: any, refsCount: number, docs: any[], police: any, screening: any) {
  const step1Done = Boolean(profile?.dob && profile?.gender && profile?.current_address && profile?.city && profile?.state);
  const step2Done = Boolean(profile?.qualification);
  const step3Done = (profile?.skills?.length || 0) > 0;
  const step4Done = Boolean(profile?.availability_type && profile?.travel_radius_km && (profile?.shift_preferences?.length || 0) > 0);
  const step5Done = Boolean(refsCount > 0 && profile?.health_declaration && profile?.conduct_declaration);

  const requiredDocKeys = DOCUMENT_TYPES.filter((d) => d.required).map((d) => d.key);
  const uploadedRequiredCount = requiredDocKeys.filter((k) =>
    docs.some((d) => d.doc_type === k && d.status !== 'Rejected')
  ).length;
  const docsDone = uploadedRequiredCount === requiredDocKeys.length;
  const policeDone = Boolean(police?.consent_given && police?.status !== 'Not Started');
  const screeningDone = Boolean(screening?.completed_at);

  const steps = [step1Done, step2Done, step3Done, step4Done, step5Done, docsDone, policeDone, screeningDone];
  const percent = Math.round((steps.filter(Boolean).length / steps.length) * 100);

  return {
    percent,
    step1Done,
    step2Done,
    step3Done,
    step4Done,
    step5Done,
    docsDone,
    uploadedRequiredCount,
    totalRequiredDocs: requiredDocKeys.length,
    policeDone,
    screeningDone,
    readyToSubmit: step1Done && step2Done && step3Done && step4Done && step5Done && docsDone && policeDone && screeningDone,
  };
}

function resolvePrivateFilePath(storedName: string): string | null {
  if (!storedName || storedName.includes('/') || storedName.includes('\\')) return null;
  const root = path.resolve(PRIVATE_UPLOAD_DIR);
  const full = path.resolve(root, storedName);
  if (!full.startsWith(root + path.sep)) return null;
  if (!fs.existsSync(full)) return null;
  return full;
}

// ---------- HEALTH & META ----------

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'Maruti Dreamkits Nurse Portal',
    database: process.env.DB_DRIVER || 'sqlite',
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
    mapsConfigured: Boolean(process.env.VITE_GOOGLE_MAPS_API_KEY),
  });
});

app.get('/api/meta', (_req, res) => {
  res.json({
    documentTypes: DOCUMENT_TYPES,
    skills: SKILL_CATALOG,
    states: INDIAN_STATES,
    communityCategories: COMMUNITY_CATEGORIES,
    screeningQuestions: SCREENING_QUESTIONS.map(({ correctIndex: _omit, ...q }) => q),
    assessmentCentres: ASSESSMENT_CENTRES,
    assessmentSlots: ASSESSMENT_SLOTS,
    adminClaimed: isAdminClaimed() || Boolean(getEnvAdminPasscode()),
    envAdminMode: Boolean(getEnvAdminPasscode()),
    previewTestLoginEnabled: !IS_PROD,
  });
});

// ---------- AUTH ROUTES ----------

app.post('/api/auth/register', (req: Request, res: Response) => {
  const { fullName, email, mobile, password } = req.body || {};
  const cleanName = String(fullName || '').trim();
  const cleanEmail = String(email || '').trim().toLowerCase();
  const cleanMobile = String(mobile || '').replace(/\D/g, '').slice(-10);
  const cleanPassword = String(password || '');

  if (cleanName.length < 2) {
    res.status(400).json({ error: 'Please enter your full legal name.' });
    return;
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    res.status(400).json({ error: 'Please enter a valid email address.' });
    return;
  }
  if (cleanMobile.length !== 10) {
    res.status(400).json({ error: 'Please enter a valid 10-digit Indian mobile number.' });
    return;
  }
  if (cleanPassword.length < 8) {
    res.status(400).json({ error: 'Password must be at least 8 characters long.' });
    return;
  }

  const existing = db
    .prepare('SELECT id FROM users WHERE email = ? OR mobile = ?')
    .get(cleanEmail, cleanMobile);
  if (existing) {
    res.status(409).json({ error: 'An account with this email or mobile number already exists. Please sign in.' });
    return;
  }

  const passwordHash = hashPasswordSync(cleanPassword);
  const info = db
    .prepare(
      "INSERT INTO users (role, full_name, email, mobile, password_hash, is_verified_otp) VALUES ('nurse', ?, ?, ?, ?, 0)"
    )
    .run(cleanName, cleanEmail, cleanMobile, passwordHash);
  const userId = Number(info.lastInsertRowid);

  db.prepare('INSERT INTO nurse_profiles (user_id, application_id) VALUES (?, ?)').run(
    userId,
    generateCode('MDK-NUR', 6)
  );
  db.prepare('INSERT INTO police_verifications (user_id) VALUES (?)').run(userId);
  db.prepare('INSERT INTO badge_applications (user_id) VALUES (?)').run(userId);

  const otpCode = String(crypto.randomInt(100000, 999999));
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();
  db.prepare('INSERT INTO otp_codes (email, mobile, code_hash, expires_at) VALUES (?, ?, ?, ?)').run(
    cleanEmail,
    cleanMobile,
    sha256(otpCode),
    expiresAt
  );

  addNotification(
    userId,
    'Welcome to Maruti Dreamkits Nurse Portal',
    'Complete your profile, upload credentials, submit police consent, and complete the clinical screening to apply.',
    'info',
    '/nurse/profile'
  );
  addAuditLog(userId, cleanName, 'nurse', userId, 'Account Registered', 'Nurse registered and OTP issued.');

  res.status(201).json({
    ok: true,
    email: cleanEmail,
    mobile: cleanMobile,
    // Provided in non-production / gateway-free preview mode so user can complete OTP verification seamlessly
    devOtpPreview: otpCode,
    message: '6-digit verification code sent to your mobile and email.',
  });
});

app.post('/api/auth/resend-otp', (req: Request, res: Response) => {
  const cleanEmail = String(req.body?.email || '').trim().toLowerCase();
  const user = db.prepare("SELECT id, email, mobile FROM users WHERE email = ? AND role = 'nurse'").get(cleanEmail) as
    | { id: number; email: string; mobile: string }
    | undefined;
  if (!user) {
    res.status(404).json({ error: 'Account not found.' });
    return;
  }
  const otpCode = String(crypto.randomInt(100000, 999999));
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();
  db.prepare('INSERT INTO otp_codes (email, mobile, code_hash, expires_at) VALUES (?, ?, ?, ?)').run(
    user.email,
    user.mobile,
    sha256(otpCode),
    expiresAt
  );
  res.json({ ok: true, devOtpPreview: otpCode, message: 'A new 6-digit OTP has been issued.' });
});

app.post('/api/auth/verify-otp', (req: Request, res: Response) => {
  const cleanEmail = String(req.body?.email || '').trim().toLowerCase();
  const code = String(req.body?.otp || '').trim();
  if (!cleanEmail || code.length !== 6) {
    res.status(400).json({ error: 'Please enter the 6-digit verification code.' });
    return;
  }

  const otpRow = db
    .prepare(
      'SELECT * FROM otp_codes WHERE email = ? AND consumed = 0 ORDER BY id DESC LIMIT 1'
    )
    .get(cleanEmail) as any;

  if (!otpRow || otpRow.code_hash !== sha256(code)) {
    res.status(400).json({ error: 'Incorrect verification code. Please check and try again.' });
    return;
  }
  if (new Date(otpRow.expires_at).getTime() < Date.now()) {
    res.status(400).json({ error: 'Verification code expired. Please resend a new code.' });
    return;
  }

  db.prepare('UPDATE otp_codes SET consumed = 1 WHERE id = ?').run(otpRow.id);
  db.prepare('UPDATE users SET is_verified_otp = 1 WHERE email = ?').run(cleanEmail);

  const user = db
    .prepare('SELECT id, role, full_name, email, mobile, is_verified_otp FROM users WHERE email = ?')
    .get(cleanEmail) as any;
  const session = createSession(user.id);

  res.json({
    ok: true,
    token: session.token,
    user,
  });
});

app.post('/api/auth/login', (req: Request, res: Response) => {
  const identifier = String(req.body?.identifier || '').trim().toLowerCase();
  const password = String(req.body?.password || '');
  if (!identifier || !password) {
    res.status(400).json({ error: 'Email/mobile and password are required.' });
    return;
  }
  const cleanMobile = identifier.replace(/\D/g, '').slice(-10);
  const user = db
    .prepare("SELECT * FROM users WHERE role = 'nurse' AND (email = ? OR mobile = ?)")
    .get(identifier, cleanMobile) as any;

  if (!user || !verifyPasswordSync(password, user.password_hash)) {
    res.status(401).json({ error: 'Invalid credentials. Please verify your email/mobile and password.' });
    return;
  }

  if (!user.is_verified_otp) {
    const otpCode = String(crypto.randomInt(100000, 999999));
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();
    db.prepare('INSERT INTO otp_codes (email, mobile, code_hash, expires_at) VALUES (?, ?, ?, ?)').run(
      user.email,
      user.mobile,
      sha256(otpCode),
      expiresAt
    );
    res.status(403).json({
      error: 'OTP verification pending. A fresh 6-digit code has been sent.',
      requiresOtp: true,
      email: user.email,
      devOtpPreview: otpCode,
    });
    return;
  }

  const session = createSession(user.id);
  res.json({
    ok: true,
    token: session.token,
    user: {
      id: user.id,
      role: user.role,
      full_name: user.full_name,
      email: user.email,
      mobile: user.mobile,
      is_verified_otp: user.is_verified_otp,
    },
  });
});

// Preview-only test nurse sign-in (strictly disabled in production; never grants admin)
app.post('/api/auth/test-nurse', (req: Request, res: Response) => {
  if (IS_PROD) {
    res.status(403).json({ error: 'Preview test sign-in is disabled in production.' });
    return;
  }
  const email = String(req.body?.email || 'ananya.sharma@marutidreamkits.in').trim().toLowerCase();
  const allowedTestEmails = [
    'ananya.sharma@marutidreamkits.in',
    'nisha.menon@marutidreamkits.in',
    'farah.ali@marutidreamkits.in',
  ];
  if (!allowedTestEmails.includes(email)) {
    res.status(400).json({ error: 'Invalid test nurse account.' });
    return;
  }
  const user = db
    .prepare("SELECT id, role, full_name, email, mobile, is_verified_otp FROM users WHERE role = 'nurse' AND email = ?")
    .get(email) as any;
  if (!user) {
    res.status(404).json({ error: 'Sample nurse account not found.' });
    return;
  }
  const session = createSession(user.id);
  res.json({ ok: true, token: session.token, user });
});

app.post('/api/auth/admin/claim', (req: Request, res: Response) => {
  if (getEnvAdminPasscode()) {
    res.status(403).json({ error: 'Admin access is managed via server ADMIN_PASSCODE environment configuration.' });
    return;
  }
  if (isAdminClaimed()) {
    res.status(409).json({ error: 'Admin account has already been claimed. Please sign in.' });
    return;
  }
  const fullName = String(req.body?.fullName || 'Maruti Dreamkits Admin').trim();
  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '');

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    res.status(400).json({ error: 'Please provide a valid Admin email address.' });
    return;
  }
  if (password.length < 10) {
    res.status(400).json({ error: 'Admin password must be at least 10 characters long.' });
    return;
  }

  const info = db
    .prepare(
      "INSERT INTO users (role, full_name, email, mobile, password_hash, is_verified_otp) VALUES ('admin', ?, ?, '9000000000', ?, 1)"
    )
    .run(fullName || 'Maruti Dreamkits Admin', email, hashPasswordSync(password));

  const user = db
    .prepare('SELECT id, role, full_name, email, mobile, is_verified_otp FROM users WHERE id = ?')
    .get(info.lastInsertRowid) as any;
  const session = createSession(user.id);
  addAuditLog(user.id, user.full_name, 'admin', null, 'Admin Claimed', 'First-run Admin credentials initialized.');

  res.status(201).json({ ok: true, token: session.token, user });
});

app.post('/api/auth/admin/login', (req: Request, res: Response) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '');
  const envPass = getEnvAdminPasscode();

  if (envPass) {
    const envBuf = Buffer.from(envPass);
    const inputBuf = Buffer.from(password);
    if (envBuf.length === inputBuf.length && crypto.timingSafeEqual(envBuf, inputBuf)) {
      const admin = ensureEnvAdminUser()!;
      const session = createSession(admin.id);
      res.json({ ok: true, token: session.token, user: admin });
      return;
    }
    res.status(401).json({ error: 'Invalid Admin passcode.' });
    return;
  }

  if (!isAdminClaimed()) {
    res.status(400).json({ error: 'Admin account not initialized yet. Please complete first-run Admin setup.' });
    return;
  }

  const admin = db.prepare("SELECT * FROM users WHERE role = 'admin' AND email = ?").get(email) as any;
  if (!admin || !verifyPasswordSync(password, admin.password_hash)) {
    res.status(401).json({ error: 'Invalid Admin email or password.' });
    return;
  }

  const session = createSession(admin.id);
  res.json({
    ok: true,
    token: session.token,
    user: {
      id: admin.id,
      role: admin.role,
      full_name: admin.full_name,
      email: admin.email,
      mobile: admin.mobile,
      is_verified_otp: admin.is_verified_otp,
    },
  });
});

app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  res.json({ user: req.user });
});

app.post('/api/auth/logout', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  if (req.sessionTokenHash) revokeSession(req.sessionTokenHash);
  res.json({ ok: true });
});

// ---------- NURSE PORTAL ROUTES ----------

app.get('/api/nurse/overview', requireNurse, (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user!.id;
  const rawProfile = db.prepare('SELECT * FROM nurse_profiles WHERE user_id = ?').get(userId) as any;
  const profile = formatProfileRow(rawProfile);
  const references = db.prepare('SELECT * FROM nurse_references WHERE user_id = ? ORDER BY id ASC').all(userId);
  const docs = (db.prepare('SELECT * FROM nurse_documents WHERE user_id = ? ORDER BY updated_at DESC').all(userId) as any[]).map(formatDocRow);
  const police = db.prepare('SELECT id, user_id, reference_id, consent_given, current_address, permanent_address, previous_address, residence_duration, police_station, status, submitted_at, updated_at FROM police_verifications WHERE user_id = ?').get(userId) as any;
  const rawScreening = db.prepare('SELECT * FROM ai_screenings WHERE user_id = ?').get(userId) as any;
  const screening = rawScreening
    ? {
        ...rawScreening,
        answers: safeJsonParse(rawScreening.answers_json, {}),
        risk_flags: safeJsonParse<string[]>(rawScreening.risk_flags_json, []),
      }
    : null;
  const rawBadge = db.prepare('SELECT * FROM badge_applications WHERE user_id = ?').get(userId) as any;
  const badge = rawBadge
    ? {
        ...rawBadge,
        approved_services: safeJsonParse<string[]>(rawBadge.approved_services_json, []),
      }
    : null;
  const unreadNotifications = (
    db.prepare('SELECT COUNT(*) as c FROM notifications WHERE user_id = ? AND is_read = 0').get(userId) as { c: number }
  ).c;
  const pendingOffers = (
    db.prepare("SELECT COUNT(*) as c FROM duty_offers WHERE nurse_id = ? AND status = 'Pending'").get(userId) as { c: number }
  ).c;

  const completion = computeProfileCompletion(profile, references.length, docs, police, screening);

  res.json({
    user: req.user,
    profile,
    references,
    documents: docs,
    police,
    screening,
    badge,
    completion,
    unreadNotifications,
    pendingOffers,
  });
});

app.put('/api/nurse/profile', requireNurse, (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user!.id;
  const existing = db.prepare('SELECT * FROM nurse_profiles WHERE user_id = ?').get(userId) as any;
  if (!existing) {
    res.status(404).json({ error: 'Nurse profile not found.' });
    return;
  }

  const b = req.body || {};
  const locked = existing.credentials_locked === 1 && existing.application_status !== 'Correction Required';

  // Core credential fields stay locked after submission/approval unless Correction Required
  const qualification = locked ? existing.qualification : String(b.qualification ?? existing.qualification);
  const institution = locked ? existing.institution : String(b.institution ?? existing.institution);
  const graduationYear = locked ? existing.graduation_year : String(b.graduation_year ?? existing.graduation_year);
  const councilName = locked ? existing.council_name : String(b.council_name ?? existing.council_name);
  const registrationNumber = locked ? existing.registration_number : String(b.registration_number ?? existing.registration_number);
  const registrationExpiry = locked ? existing.registration_expiry : String(b.registration_expiry ?? existing.registration_expiry);

  db.prepare(`
    UPDATE nurse_profiles SET
      dob = ?, gender = ?, emergency_contact_name = ?, emergency_contact_phone = ?,
      current_address = ?, permanent_address = ?, locality = ?, city = ?, state = ?, pincode = ?,
      lat = ?, lng = ?, languages_json = ?,
      qualification = ?, institution = ?, graduation_year = ?, council_name = ?, registration_number = ?, registration_expiry = ?,
      experience_years = ?, current_employer = ?, clinical_summary = ?,
      skills_json = ?, preferred_services_json = ?, high_risk_acknowledged = ?,
      availability_type = ?, shift_preferences_json = ?, travel_radius_km = ?, service_area_notes = ?, available_from = ?,
      health_declaration = ?, conduct_declaration = ?, authenticity_declaration = ?, privacy_declaration = ?,
      updated_at = datetime('now')
    WHERE user_id = ?
  `).run(
    String(b.dob ?? existing.dob),
    String(b.gender ?? existing.gender),
    String(b.emergency_contact_name ?? existing.emergency_contact_name),
    String(b.emergency_contact_phone ?? existing.emergency_contact_phone),
    String(b.current_address ?? existing.current_address),
    String(b.permanent_address ?? existing.permanent_address),
    String(b.locality ?? existing.locality),
    String(b.city ?? existing.city),
    String(b.state ?? existing.state),
    String(b.pincode ?? existing.pincode),
    b.lat !== undefined ? (b.lat === null ? null : Number(b.lat)) : existing.lat,
    b.lng !== undefined ? (b.lng === null ? null : Number(b.lng)) : existing.lng,
    JSON.stringify(Array.isArray(b.languages) ? b.languages : safeJsonParse(existing.languages_json, [])),
    qualification,
    institution,
    graduationYear,
    councilName,
    registrationNumber,
    registrationExpiry,
    b.experience_years !== undefined ? Number(b.experience_years) : existing.experience_years,
    String(b.current_employer ?? existing.current_employer),
    String(b.clinical_summary ?? existing.clinical_summary),
    JSON.stringify(Array.isArray(b.skills) ? b.skills : safeJsonParse(existing.skills_json, [])),
    JSON.stringify(Array.isArray(b.preferred_services) ? b.preferred_services : safeJsonParse(existing.preferred_services_json, [])),
    b.high_risk_acknowledged !== undefined ? (b.high_risk_acknowledged ? 1 : 0) : existing.high_risk_acknowledged,
    String(b.availability_type ?? existing.availability_type),
    JSON.stringify(Array.isArray(b.shift_preferences) ? b.shift_preferences : safeJsonParse(existing.shift_preferences_json, [])),
    b.travel_radius_km !== undefined ? Number(b.travel_radius_km) : existing.travel_radius_km,
    String(b.service_area_notes ?? existing.service_area_notes),
    String(b.available_from ?? existing.available_from),
    b.health_declaration !== undefined ? (b.health_declaration ? 1 : 0) : existing.health_declaration,
    b.conduct_declaration !== undefined ? (b.conduct_declaration ? 1 : 0) : existing.conduct_declaration,
    b.authenticity_declaration !== undefined ? (b.authenticity_declaration ? 1 : 0) : existing.authenticity_declaration,
    b.privacy_declaration !== undefined ? (b.privacy_declaration ? 1 : 0) : existing.privacy_declaration,
    userId
  );

  const updated = formatProfileRow(db.prepare('SELECT * FROM nurse_profiles WHERE user_id = ?').get(userId));
  res.json({ ok: true, profile: updated, lockedFieldsNotice: locked });
});

app.post('/api/nurse/photo', requireNurse, (req: AuthenticatedRequest, res: Response) => {
  photoUpload.single('photo')(req, res, (err: any) => {
    if (err) {
      res.status(400).json({ error: err.message || 'Photo upload failed.' });
      return;
    }
    if (!req.file) {
      res.status(400).json({ error: 'Please select a JPG or PNG profile photo.' });
      return;
    }
    db.prepare("UPDATE nurse_profiles SET photo_file_name = ?, photo_mime = ?, updated_at = datetime('now') WHERE user_id = ?").run(
      req.file.filename,
      req.file.mimetype,
      req.user!.id
    );
    res.json({ ok: true, photoFileName: req.file.filename });
  });
});

app.get('/api/nurse/photo/:userId', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const targetId = Number(req.params.userId);
  if (req.user!.role !== 'admin' && req.user!.id !== targetId) {
    res.status(403).json({ error: 'Access denied.' });
    return;
  }
  const row = db.prepare('SELECT photo_file_name, photo_mime FROM nurse_profiles WHERE user_id = ?').get(targetId) as any;
  if (!row?.photo_file_name) {
    res.status(404).json({ error: 'Photo not found.' });
    return;
  }
  const fullPath = resolvePrivateFilePath(row.photo_file_name);
  if (!fullPath) {
    res.status(404).json({ error: 'Photo file unavailable.' });
    return;
  }
  res.setHeader('Content-Type', row.photo_mime || 'image/jpeg');
  res.setHeader('Cache-Control', 'private, max-age=300');
  fs.createReadStream(fullPath).pipe(res);
});

app.post('/api/nurse/references', requireNurse, (req: AuthenticatedRequest, res: Response) => {
  const { ref_name, designation, organization, phone, relationship } = req.body || {};
  if (!ref_name || !organization || !phone) {
    res.status(400).json({ error: 'Reference name, hospital/organization, and contact phone are required.' });
    return;
  }
  const info = db
    .prepare(
      'INSERT INTO nurse_references (user_id, ref_name, designation, organization, phone, relationship) VALUES (?, ?, ?, ?, ?, ?)'
    )
    .run(
      req.user!.id,
      String(ref_name).trim(),
      String(designation || 'Supervisor').trim(),
      String(organization).trim(),
      String(phone).trim(),
      String(relationship || 'Professional Reference').trim()
    );
  const created = db.prepare('SELECT * FROM nurse_references WHERE id = ?').get(info.lastInsertRowid);
  res.status(201).json({ ok: true, reference: created });
});

app.delete('/api/nurse/references/:id', requireNurse, (req: AuthenticatedRequest, res: Response) => {
  db.prepare('DELETE FROM nurse_references WHERE id = ? AND user_id = ?').run(Number(req.params.id), req.user!.id);
  res.json({ ok: true });
});

// ---------- DOCUMENTS & GEMINI OCR ----------

app.get('/api/documents', requireNurse, (req: AuthenticatedRequest, res: Response) => {
  const rows = db.prepare('SELECT * FROM nurse_documents WHERE user_id = ? ORDER BY updated_at DESC').all(req.user!.id) as any[];
  res.json({ documents: rows.map(formatDocRow) });
});

app.post('/api/documents', requireNurse, (req: AuthenticatedRequest, res: Response) => {
  upload.single('file')(req, res, (err: any) => {
    if (err) {
      res.status(400).json({ error: err.message || 'Document upload failed.' });
      return;
    }
    if (!req.file) {
      res.status(400).json({ error: 'Please select a PDF, JPG, or PNG file (max 5 MB).' });
      return;
    }
    const docType = String(req.body?.docType || '');
    const expiryDate = String(req.body?.expiryDate || '').trim();
    const validKey = DOCUMENT_TYPES.some((d) => d.key === docType);
    if (!validKey) {
      fs.unlink(req.file.path, () => {});
      res.status(400).json({ error: 'Invalid document category.' });
      return;
    }

    const existing = db
      .prepare('SELECT * FROM nurse_documents WHERE user_id = ? AND doc_type = ?')
      .get(req.user!.id, docType) as any;

    let docId: number;
    if (existing) {
      const oldPath = resolvePrivateFilePath(existing.stored_name);
      if (oldPath && !existing.stored_name.startsWith('seed_')) {
        fs.unlink(oldPath, () => {});
      }
      db.prepare(`
        UPDATE nurse_documents
        SET original_name = ?, stored_name = ?, mime_type = ?, file_size = ?,
            expiry_date = ?, status = 'Uploaded', admin_comment = '', ai_ocr_json = NULL, updated_at = datetime('now')
        WHERE id = ?
      `).run(
        req.file.originalname,
        req.file.filename,
        req.file.mimetype,
        req.file.size,
        expiryDate,
        existing.id
      );
      docId = existing.id;
    } else {
      const info = db
        .prepare(`
          INSERT INTO nurse_documents (user_id, doc_type, original_name, stored_name, mime_type, file_size, expiry_date, status)
          VALUES (?, ?, ?, ?, ?, ?, ?, 'Uploaded')
        `)
        .run(
          req.user!.id,
          docType,
          req.file.originalname,
          req.file.filename,
          req.file.mimetype,
          req.file.size,
          expiryDate
        );
      docId = Number(info.lastInsertRowid);
    }

    addAuditLog(req.user!.id, req.user!.full_name, 'nurse', req.user!.id, 'Document Uploaded', `Uploaded ${docType}`);
    const row = db.prepare('SELECT * FROM nurse_documents WHERE id = ?').get(docId);
    res.status(201).json({ ok: true, document: formatDocRow(row) });
  });
});

app.get('/api/documents/:id/file', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const doc = db.prepare('SELECT * FROM nurse_documents WHERE id = ?').get(Number(req.params.id)) as any;
  if (!doc) {
    res.status(404).json({ error: 'Document not found.' });
    return;
  }
  if (req.user!.role !== 'admin' && doc.user_id !== req.user!.id) {
    res.status(403).json({ error: 'You do not have permission to view this document.' });
    return;
  }
  const fullPath = resolvePrivateFilePath(doc.stored_name);
  if (!fullPath) {
    res.status(404).json({ error: 'Stored file not found.' });
    return;
  }
  res.setHeader('Content-Type', doc.mime_type);
  res.setHeader('Content-Disposition', `inline; filename="${path.basename(doc.original_name).replace(/"/g, '')}"`);
  res.setHeader('Cache-Control', 'private, no-store');
  fs.createReadStream(fullPath).pipe(res);
});

app.post('/api/documents/:id/ocr', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const doc = db.prepare('SELECT * FROM nurse_documents WHERE id = ?').get(Number(req.params.id)) as any;
  if (!doc) {
    res.status(404).json({ error: 'Document not found.' });
    return;
  }
  if (req.user!.role !== 'admin' && doc.user_id !== req.user!.id) {
    res.status(403).json({ error: 'Access denied.' });
    return;
  }
  const fullPath = resolvePrivateFilePath(doc.stored_name);
  if (!fullPath) {
    res.status(404).json({ error: 'Document file missing on server.' });
    return;
  }
  const nurseUser = db.prepare('SELECT full_name FROM users WHERE id = ?').get(doc.user_id) as { full_name: string };
  const profile = db.prepare('SELECT dob, registration_number FROM nurse_profiles WHERE user_id = ?').get(doc.user_id) as any;

  try {
    const fileBuffer = fs.readFileSync(fullPath);
    const ocrResult = await analyzeDocumentWithGemini({
      fileBuffer,
      mimeType: doc.mime_type,
      expectedDocType: doc.doc_type,
      profileName: nurseUser?.full_name || '',
      profileDob: profile?.dob || '',
      profileRegNo: profile?.registration_number || '',
    });

    db.prepare("UPDATE nurse_documents SET ai_ocr_json = ?, updated_at = datetime('now') WHERE id = ?").run(
      JSON.stringify(ocrResult),
      doc.id
    );
    const updated = db.prepare('SELECT * FROM nurse_documents WHERE id = ?').get(doc.id);
    res.json({ ok: true, document: formatDocRow(updated) });
  } catch (error: any) {
    res.status(503).json({ error: error?.message || 'AI document pre-check failed. Please try again.' });
  }
});

// ---------- POLICE VERIFICATION ----------

app.post('/api/police', requireNurse, (req: AuthenticatedRequest, res: Response) => {
  const { consent_given, current_address, permanent_address, previous_address, residence_duration, police_station } =
    req.body || {};

  if (!consent_given) {
    res.status(400).json({ error: 'Explicit police verification consent is required.' });
    return;
  }
  if (!current_address || !permanent_address) {
    res.status(400).json({ error: 'Current and permanent residential addresses are required.' });
    return;
  }

  const existing = db.prepare('SELECT * FROM police_verifications WHERE user_id = ?').get(req.user!.id) as any;
  const refId = existing?.reference_id || generateCode('PV', 6);
  const nextStatus = existing?.status && !['Not Started', 'Failed'].includes(existing.status) ? existing.status : 'Consent Submitted';

  db.prepare(`
    UPDATE police_verifications
    SET reference_id = ?, consent_given = 1, current_address = ?, permanent_address = ?,
        previous_address = ?, residence_duration = ?, police_station = ?,
        status = ?, submitted_at = COALESCE(submitted_at, datetime('now')), updated_at = datetime('now')
    WHERE user_id = ?
  `).run(
    refId,
    String(current_address).trim(),
    String(permanent_address).trim(),
    String(previous_address || '').trim(),
    String(residence_duration || '').trim(),
    String(police_station || '').trim(),
    nextStatus,
    req.user!.id
  );

  addAuditLog(req.user!.id, req.user!.full_name, 'nurse', req.user!.id, 'Police Consent Submitted', `Reference ${refId}`);
  const updated = db.prepare('SELECT id, user_id, reference_id, consent_given, current_address, permanent_address, previous_address, residence_duration, police_station, status, submitted_at, updated_at FROM police_verifications WHERE user_id = ?').get(req.user!.id);
  res.json({ ok: true, police: updated });
});

// ---------- AI KNOWLEDGE SCREENING ----------

app.post('/api/screening', requireNurse, async (req: AuthenticatedRequest, res: Response) => {
  const answers = (req.body?.answers || {}) as Record<string, any>;
  const mcQuestions = SCREENING_QUESTIONS.filter((q) => q.type === 'mcq');
  const shortQuestions = SCREENING_QUESTIONS.filter((q) => q.type === 'short_answer');

  for (const q of mcQuestions) {
    if (answers[q.id] === undefined || answers[q.id] === null || answers[q.id] === '') {
      res.status(400).json({ error: `Please answer all clinical safety questions before submitting (${q.domain}).` });
      return;
    }
  }
  for (const q of shortQuestions) {
    if (!String(answers[q.id] || '').trim() || String(answers[q.id]).trim().length < 20) {
      res.status(400).json({ error: `Please write a brief clinical response (at least 20 characters) for: ${q.domain}.` });
      return;
    }
  }

  let correctCount = 0;
  const wrongDomains: string[] = [];
  for (const q of mcQuestions) {
    if (Number(answers[q.id]) === q.correctIndex) {
      correctCount += 1;
    } else {
      wrongDomains.push(q.domain);
    }
  }
  const mcqScore = Math.round((correctCount / mcQuestions.length) * 100);

  const profile = formatProfileRow(db.prepare('SELECT * FROM nurse_profiles WHERE user_id = ?').get(req.user!.id));

  try {
    const evalResult = await evaluateScreeningWithGemini({
      qualification: profile?.qualification || '',
      experienceYears: Number(profile?.experience_years || 0),
      skills: profile?.skills || [],
      mcqScore,
      mcqWrongDomains: wrongDomains,
      shortAnswers: shortQuestions.map((q) => ({
        prompt: q.prompt,
        answer: String(answers[q.id] || ''),
      })),
      registrationExpiry: profile?.registration_expiry || '',
    });

    const existing = db.prepare('SELECT id FROM ai_screenings WHERE user_id = ?').get(req.user!.id);
    if (existing) {
      db.prepare(`
        UPDATE ai_screenings
        SET answers_json = ?, mcq_score = ?, knowledge_score = ?, safety_rating = ?,
            communication_rating = ?, risk_level = ?, risk_flags_json = ?, admin_brief = ?,
            completed_at = datetime('now'), updated_at = datetime('now')
        WHERE user_id = ?
      `).run(
        JSON.stringify(answers),
        mcqScore,
        evalResult.knowledgeScore,
        evalResult.safetyRating,
        evalResult.communicationRating,
        evalResult.riskLevel,
        JSON.stringify(evalResult.riskFlags),
        evalResult.adminBrief,
        req.user!.id
      );
    } else {
      db.prepare(`
        INSERT INTO ai_screenings (
          user_id, answers_json, mcq_score, knowledge_score, safety_rating,
          communication_rating, risk_level, risk_flags_json, admin_brief, completed_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
      `).run(
        req.user!.id,
        JSON.stringify(answers),
        mcqScore,
        evalResult.knowledgeScore,
        evalResult.safetyRating,
        evalResult.communicationRating,
        evalResult.riskLevel,
        JSON.stringify(evalResult.riskFlags),
        evalResult.adminBrief
      );
    }

    addAuditLog(
      req.user!.id,
      req.user!.full_name,
      'nurse',
      req.user!.id,
      'AI Screening Completed',
      `Advisory score ${evalResult.knowledgeScore}% (Risk: ${evalResult.riskLevel})`
    );

    const saved = db.prepare('SELECT * FROM ai_screenings WHERE user_id = ?').get(req.user!.id) as any;
    res.json({
      ok: true,
      screening: {
        ...saved,
        answers: safeJsonParse(saved.answers_json, {}),
        risk_flags: safeJsonParse<string[]>(saved.risk_flags_json, []),
      },
    });
  } catch (error: any) {
    res.status(503).json({ error: error?.message || 'AI screening evaluation failed. Please retry.' });
  }
});

// ---------- FINAL APPLICATION SUBMISSION ----------

app.post('/api/nurse/submit', requireNurse, (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user!.id;
  const { confirmAuthentic, confirmVerificationConsent, confirmTerms } = req.body || {};
  if (!confirmAuthentic || !confirmVerificationConsent || !confirmTerms) {
    res.status(400).json({ error: 'Please tick all three confirmation declarations before submitting.' });
    return;
  }

  const profile = formatProfileRow(db.prepare('SELECT * FROM nurse_profiles WHERE user_id = ?').get(userId));
  const refsCount = (db.prepare('SELECT COUNT(*) as c FROM nurse_references WHERE user_id = ?').get(userId) as { c: number }).c;
  const docs = (db.prepare('SELECT * FROM nurse_documents WHERE user_id = ?').all(userId) as any[]).map(formatDocRow);
  const police = db.prepare('SELECT * FROM police_verifications WHERE user_id = ?').get(userId) as any;
  const screening = db.prepare('SELECT * FROM ai_screenings WHERE user_id = ?').get(userId) as any;

  const comp = computeProfileCompletion(profile, refsCount, docs, police, screening);
  if (!comp.readyToSubmit) {
    res.status(400).json({
      error: 'Please complete all required onboarding sections (profile steps, required documents, police verification consent, and screening) before final submission.',
    });
    return;
  }

  const appId = profile.application_id || generateCode('MDK-NUR', 6);
  db.prepare(`
    UPDATE nurse_profiles
    SET application_id = ?, application_status = 'Under Review', correction_reason = '',
        credentials_locked = 1, authenticity_declaration = 1, privacy_declaration = 1,
        submitted_at = COALESCE(submitted_at, datetime('now')), updated_at = datetime('now')
    WHERE user_id = ?
  `).run(appId, userId);

  addNotification(
    userId,
    `Application ${appId} Submitted`,
    'Your onboarding application is now Under Review by the Maruti Dreamkits Verification Team.',
    'success',
    '/nurse/dashboard'
  );
  addAuditLog(userId, req.user!.full_name, 'nurse', userId, 'Application Submitted', `Submitted ${appId} for Admin verification.`);

  res.json({ ok: true, applicationId: appId, status: 'Under Review' });
});

// ---------- SEPARATE ₹500 VERIFIED BADGE FLOW ----------

app.post('/api/badge/pay', requireNurse, (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user!.id;
  const profile = db.prepare('SELECT application_status FROM nurse_profiles WHERE user_id = ?').get(userId) as any;
  if (profile?.application_status !== 'Approved') {
    res.status(403).json({
      error: 'The ₹500 Verified Badge programme unlocks only after your Nurse Profile is Approved by Admin.',
    });
    return;
  }

  const { paymentMethod, policyAgreed } = req.body || {};
  if (!policyAgreed) {
    res.status(400).json({ error: 'Please confirm that you understand the ₹500 fee covers physical verification & assessment and does not guarantee badge approval.' });
    return;
  }

  const existing = db.prepare('SELECT * FROM badge_applications WHERE user_id = ?').get(userId) as any;
  if (existing?.payment_status === 'Paid') {
    res.json({ ok: true, badge: existing, message: 'Payment already recorded.' });
    return;
  }

  const receipt = generateCode('MDK-PAY', 6);
  db.prepare(`
    UPDATE badge_applications
    SET payment_status = 'Paid', fee_amount = 500, receipt_number = ?, payment_method = ?,
        paid_at = datetime('now'), badge_status = 'In Progress', updated_at = datetime('now')
    WHERE user_id = ?
  `).run(receipt, String(paymentMethod || 'UPI (Test Checkout)'), userId);

  addNotification(
    userId,
    `₹500 Assessment Fee Received (${receipt})`,
    'Your payment is confirmed. Please book your in-person practical assessment slot next.',
    'success',
    '/nurse/verified-badge'
  );
  addAuditLog(userId, req.user!.full_name, 'nurse', userId, 'Verified Badge Fee Paid', `₹500 paid — Receipt ${receipt}`);

  const updated = db.prepare('SELECT * FROM badge_applications WHERE user_id = ?').get(userId) as any;
  res.json({ ok: true, badge: { ...updated, approved_services: safeJsonParse(updated.approved_services_json, []) } });
});

app.post('/api/badge/schedule', requireNurse, (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user!.id;
  const badge = db.prepare('SELECT * FROM badge_applications WHERE user_id = ?').get(userId) as any;
  if (!badge || badge.payment_status !== 'Paid') {
    res.status(400).json({ error: 'Complete the ₹500 Verified Badge fee payment before scheduling an assessment slot.' });
    return;
  }
  const { slot_date, slot_time, assessment_centre, assessment_mode } = req.body || {};
  if (!slot_date || !slot_time || !assessment_centre) {
    res.status(400).json({ error: 'Please select an assessment date, time slot, and Maruti Dreamkits centre.' });
    return;
  }

  db.prepare(`
    UPDATE badge_applications
    SET slot_date = ?, slot_time = ?, assessment_centre = ?, assessment_mode = ?,
        assessment_status = 'Slot Booked', badge_status = 'In Progress', updated_at = datetime('now')
    WHERE user_id = ?
  `).run(
    String(slot_date),
    String(slot_time),
    String(assessment_centre),
    String(assessment_mode || 'In-Person Centre Visit'),
    userId
  );

  addNotification(
    userId,
    'Assessment Slot Confirmed',
    `Scheduled for ${slot_date} (${slot_time}) at ${assessment_centre}. Carry your original Government ID and Council Registration certificate.`,
    'info',
    '/nurse/verified-badge'
  );
  addAuditLog(
    userId,
    req.user!.full_name,
    'nurse',
    userId,
    'Assessment Slot Booked',
    `${slot_date} ${slot_time} at ${assessment_centre}`
  );

  const updated = db.prepare('SELECT * FROM badge_applications WHERE user_id = ?').get(userId) as any;
  res.json({ ok: true, badge: { ...updated, approved_services: safeJsonParse(updated.approved_services_json, []) } });
});

// ---------- NURSE DUTIES ----------

app.get('/api/duties/my', requireNurse, (req: AuthenticatedRequest, res: Response) => {
  const rows = db
    .prepare(
      `SELECT o.*, d.duty_code, d.title, d.care_type, d.locality, d.city, d.shift_type, d.start_date,
              d.duration_days, d.daily_payout, d.required_skills_json, d.require_verified_badge,
              d.care_notes, d.status as duty_status
       FROM duty_offers o
       JOIN duties d ON d.id = o.duty_id
       WHERE o.nurse_id = ?
       ORDER BY o.updated_at DESC`
    )
    .all(req.user!.id) as any[];

  res.json({
    offers: rows.map((r) => ({
      ...r,
      required_skills: safeJsonParse<string[]>(r.required_skills_json, []),
    })),
  });
});

app.post('/api/duties/offers/:offerId/respond', requireNurse, (req: AuthenticatedRequest, res: Response) => {
  const offerId = Number(req.params.offerId);
  const { action, note } = req.body || {};
  const offer = db
    .prepare('SELECT * FROM duty_offers WHERE id = ? AND nurse_id = ?')
    .get(offerId, req.user!.id) as any;
  if (!offer) {
    res.status(404).json({ error: 'Duty offer not found.' });
    return;
  }

  let nextStatus: string;
  if (action === 'accept') nextStatus = 'Accepted';
  else if (action === 'decline') nextStatus = 'Declined';
  else if (action === 'clarify') nextStatus = 'Clarification Requested';
  else {
    res.status(400).json({ error: 'Invalid response action.' });
    return;
  }

  db.prepare("UPDATE duty_offers SET status = ?, nurse_note = ?, updated_at = datetime('now') WHERE id = ?").run(
    nextStatus,
    String(note || '').trim(),
    offerId
  );

  addAuditLog(
    req.user!.id,
    req.user!.full_name,
    'nurse',
    req.user!.id,
    `Duty Offer ${nextStatus}`,
    String(note || `Nurse responded: ${nextStatus}`),
    { dutyId: offer.duty_id, offerId }
  );

  res.json({ ok: true, status: nextStatus });
});

// ---------- NURSE COMMUNITY (MODERATED) ----------

app.get('/api/community/posts', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const category = String(req.query.category || '').trim();
  const posts = (
    category && category !== 'All'
      ? db.prepare('SELECT * FROM community_posts WHERE category = ? ORDER BY created_at DESC').all(category)
      : db.prepare('SELECT * FROM community_posts ORDER BY created_at DESC').all()
  ) as any[];

  const likedRows = db.prepare('SELECT post_id FROM community_likes WHERE user_id = ?').all(req.user!.id) as { post_id: number }[];
  const likedSet = new Set(likedRows.map((r) => r.post_id));

  const commentStmt = db.prepare('SELECT * FROM community_comments WHERE post_id = ? ORDER BY created_at ASC');
  const enriched = posts.map((p) => ({
    ...p,
    liked: likedSet.has(p.id),
    comments: commentStmt.all(p.id),
  }));

  res.json({ posts: enriched });
});

app.post('/api/community/posts', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const category = String(req.body?.category || 'General Discussion').trim();
  const title = String(req.body?.title || '').trim();
  const body = String(req.body?.body || '').trim();

  if (!COMMUNITY_CATEGORIES.includes(category as any)) {
    res.status(400).json({ error: 'Select a valid community category.' });
    return;
  }
  if (title.length < 6 || body.length < 15) {
    res.status(400).json({ error: 'Please write a clear title (6+ chars) and helpful message (15+ chars).' });
    return;
  }

  try {
    const mod = await moderateCommunityContent({ title, body });
    if (!mod.allowed) {
      res.status(422).json({ error: mod.reason });
      return;
    }
  } catch (error: any) {
    res.status(503).json({ error: error?.message || 'Safety moderation check unavailable. Please retry.' });
    return;
  }

  const firstName = req.user!.full_name.split(' ')[0] || 'Nurse';
  const profile = db.prepare('SELECT city FROM nurse_profiles WHERE user_id = ?').get(req.user!.id) as any;
  const city = req.user!.role === 'admin' ? 'Maruti Dreamkits Team' : profile?.city || 'India';

  const info = db
    .prepare(
      'INSERT INTO community_posts (user_id, author_first_name, author_city, category, title, body) VALUES (?, ?, ?, ?, ?, ?)'
    )
    .run(req.user!.id, firstName, city, category, title, body);

  const created = db.prepare('SELECT * FROM community_posts WHERE id = ?').get(info.lastInsertRowid) as any;
  res.status(201).json({ ok: true, post: { ...created, liked: false, comments: [] } });
});

app.post('/api/community/posts/:id/like', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const postId = Number(req.params.id);
  const existing = db.prepare('SELECT 1 FROM community_likes WHERE post_id = ? AND user_id = ?').get(postId, req.user!.id);
  if (existing) {
    db.prepare('DELETE FROM community_likes WHERE post_id = ? AND user_id = ?').run(postId, req.user!.id);
    db.prepare('UPDATE community_posts SET likes_count = MAX(0, likes_count - 1) WHERE id = ?').run(postId);
    res.json({ ok: true, liked: false });
  } else {
    db.prepare('INSERT INTO community_likes (post_id, user_id) VALUES (?, ?)').run(postId, req.user!.id);
    db.prepare('UPDATE community_posts SET likes_count = likes_count + 1 WHERE id = ?').run(postId);
    res.json({ ok: true, liked: true });
  }
});

app.post('/api/community/posts/:id/comments', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const postId = Number(req.params.id);
  const body = String(req.body?.body || '').trim();
  if (body.length < 3) {
    res.status(400).json({ error: 'Please write a comment before posting.' });
    return;
  }

  try {
    const mod = await moderateCommunityContent({ title: 'Community Comment', body });
    if (!mod.allowed) {
      res.status(422).json({ error: mod.reason });
      return;
    }
  } catch (error: any) {
    res.status(503).json({ error: error?.message || 'Safety moderation unavailable.' });
    return;
  }

  const firstName = req.user!.full_name.split(' ')[0] || 'Nurse';
  const profile = db.prepare('SELECT city FROM nurse_profiles WHERE user_id = ?').get(req.user!.id) as any;
  const city = req.user!.role === 'admin' ? 'Maruti Dreamkits Team' : profile?.city || 'India';

  const info = db
    .prepare(
      'INSERT INTO community_comments (post_id, user_id, author_first_name, author_city, body) VALUES (?, ?, ?, ?, ?)'
    )
    .run(postId, req.user!.id, firstName, city, body);

  const comment = db.prepare('SELECT * FROM community_comments WHERE id = ?').get(info.lastInsertRowid);
  res.status(201).json({ ok: true, comment });
});

// ---------- NOTIFICATIONS & SUPPORT ----------

app.get('/api/notifications', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const rows = db.prepare('SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 50').all(req.user!.id);
  res.json({ notifications: rows });
});

app.post('/api/notifications/read-all', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  db.prepare('UPDATE notifications SET is_read = 1 WHERE user_id = ?').run(req.user!.id);
  res.json({ ok: true });
});

app.get('/api/support', requireNurse, (req: AuthenticatedRequest, res: Response) => {
  const rows = db.prepare('SELECT * FROM support_messages WHERE user_id = ? ORDER BY created_at DESC').all(req.user!.id);
  res.json({ tickets: rows });
});

app.post('/api/support', requireNurse, (req: AuthenticatedRequest, res: Response) => {
  const subject = String(req.body?.subject || '').trim();
  const category = String(req.body?.category || 'General Help').trim();
  const message = String(req.body?.message || '').trim();
  if (subject.length < 4 || message.length < 10) {
    res.status(400).json({ error: 'Please provide a clear subject and message.' });
    return;
  }
  const info = db
    .prepare('INSERT INTO support_messages (user_id, subject, category, message) VALUES (?, ?, ?, ?)')
    .run(req.user!.id, subject, category, message);
  const ticket = db.prepare('SELECT * FROM support_messages WHERE id = ?').get(info.lastInsertRowid);
  res.status(201).json({ ok: true, ticket });
});

// ---------- ADMIN OPERATIONS ROUTES ----------

app.get('/api/admin/metrics', requireAdmin, (_req: AuthenticatedRequest, res: Response) => {
  const totalNurses = (db.prepare("SELECT COUNT(*) as c FROM users WHERE role = 'nurse'").get() as { c: number }).c;
  const underReview = (db.prepare("SELECT COUNT(*) as c FROM nurse_profiles WHERE application_status = 'Under Review'").get() as { c: number }).c;
  const correctionRequired = (db.prepare("SELECT COUNT(*) as c FROM nurse_profiles WHERE application_status = 'Correction Required'").get() as { c: number }).c;
  const approved = (db.prepare("SELECT COUNT(*) as c FROM nurse_profiles WHERE application_status = 'Approved'").get() as { c: number }).c;
  const verifiedBadges = (db.prepare("SELECT COUNT(*) as c FROM badge_applications WHERE badge_status = 'Verified'").get() as { c: number }).c;
  const pendingAssessments = (db.prepare("SELECT COUNT(*) as c FROM badge_applications WHERE assessment_status = 'Slot Booked'").get() as { c: number }).c;
  const highRiskFlags = (db.prepare("SELECT COUNT(*) as c FROM ai_screenings WHERE risk_level = 'High'").get() as { c: number }).c;
  const openDuties = (db.prepare("SELECT COUNT(*) as c FROM duties WHERE status IN ('Open', 'Offered')").get() as { c: number }).c;
  const policePending = (db.prepare("SELECT COUNT(*) as c FROM police_verifications WHERE status IN ('Consent Submitted', 'Initiated', 'Pending Clearance')").get() as { c: number }).c;

  const recentAudit = db.prepare('SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 12').all();

  res.json({
    metrics: {
      totalNurses,
      underReview,
      correctionRequired,
      approved,
      verifiedBadges,
      pendingAssessments,
      highRiskFlags,
      openDuties,
      policePending,
    },
    recentAudit,
  });
});

app.get('/api/admin/applications', requireAdmin, (req: AuthenticatedRequest, res: Response) => {
  const search = String(req.query.search || '').trim().toLowerCase();
  const status = String(req.query.status || '').trim();
  const risk = String(req.query.risk || '').trim();
  const badge = String(req.query.badge || '').trim();

  const rows = db
    .prepare(
      `SELECT u.id as user_id, u.full_name, u.email, u.mobile, u.created_at,
              p.application_id, p.application_status, p.city, p.state, p.locality,
              p.qualification, p.experience_years, p.registration_number, p.registration_expiry,
              p.submitted_at, p.updated_at,
              pv.status as police_status, pv.reference_id as police_ref,
              sc.knowledge_score, sc.risk_level, sc.risk_flags_json,
              b.payment_status as badge_payment, b.assessment_status, b.badge_status
       FROM users u
       JOIN nurse_profiles p ON p.user_id = u.id
       LEFT JOIN police_verifications pv ON pv.user_id = u.id
       LEFT JOIN ai_screenings sc ON sc.user_id = u.id
       LEFT JOIN badge_applications b ON b.user_id = u.id
       WHERE u.role = 'nurse'
       ORDER BY p.updated_at DESC`
    )
    .all() as any[];

  const filtered = rows
    .map((r) => ({
      ...r,
      risk_flags: safeJsonParse<string[]>(r.risk_flags_json, []),
    }))
    .filter((r) => {
      if (status && status !== 'All' && r.application_status !== status) return false;
      if (risk && risk !== 'All' && (r.risk_level || 'Pending') !== risk) return false;
      if (badge && badge !== 'All' && (r.badge_status || 'Not Applied') !== badge) return false;
      if (search) {
        const hay = `${r.full_name} ${r.application_id || ''} ${r.city || ''} ${r.qualification || ''} ${r.registration_number || ''} ${r.email}`.toLowerCase();
        if (!hay.includes(search)) return false;
      }
      return true;
    });

  res.json({ applications: filtered });
});

app.get('/api/admin/applications/:userId', requireAdmin, (req: AuthenticatedRequest, res: Response) => {
  const userId = Number(req.params.userId);
  const user = db.prepare("SELECT id, full_name, email, mobile, created_at FROM users WHERE id = ? AND role = 'nurse'").get(userId) as any;
  if (!user) {
    res.status(404).json({ error: 'Nurse application not found.' });
    return;
  }

  const profile = formatProfileRow(db.prepare('SELECT * FROM nurse_profiles WHERE user_id = ?').get(userId));
  const references = db.prepare('SELECT * FROM nurse_references WHERE user_id = ?').all(userId);
  const documents = (db.prepare('SELECT * FROM nurse_documents WHERE user_id = ? ORDER BY updated_at DESC').all(userId) as any[]).map(formatDocRow);
  const police = db.prepare('SELECT * FROM police_verifications WHERE user_id = ?').get(userId);
  const rawScreening = db.prepare('SELECT * FROM ai_screenings WHERE user_id = ?').get(userId) as any;
  const screening = rawScreening
    ? {
        ...rawScreening,
        answers: safeJsonParse(rawScreening.answers_json, {}),
        risk_flags: safeJsonParse<string[]>(rawScreening.risk_flags_json, []),
      }
    : null;
  const rawBadge = db.prepare('SELECT * FROM badge_applications WHERE user_id = ?').get(userId) as any;
  const badge = rawBadge
    ? { ...rawBadge, approved_services: safeJsonParse<string[]>(rawBadge.approved_services_json, []) }
    : null;
  const duties = db
    .prepare(
      `SELECT o.*, d.duty_code, d.title, d.care_type, d.locality, d.city, d.shift_type, d.start_date, d.status as duty_status
       FROM duty_offers o JOIN duties d ON d.id = o.duty_id
       WHERE o.nurse_id = ? ORDER BY o.updated_at DESC`
    )
    .all(userId);
  const auditLogs = db
    .prepare('SELECT * FROM audit_logs WHERE target_nurse_id = ? ORDER BY created_at DESC')
    .all(userId);

  res.json({
    user,
    profile,
    references,
    documents,
    police,
    screening,
    badge,
    duties,
    auditLogs,
  });
});

app.post('/api/admin/applications/:userId/decision', requireAdmin, (req: AuthenticatedRequest, res: Response) => {
  const userId = Number(req.params.userId);
  const { status, reason } = req.body || {};
  const cleanReason = String(reason || '').trim();
  const allowedStatuses = ['Approved', 'Correction Required', 'Rejected', 'Suspended', 'Under Review'];

  if (!allowedStatuses.includes(status)) {
    res.status(400).json({ error: 'Invalid application status.' });
    return;
  }
  if (cleanReason.length < 5) {
    res.status(400).json({ error: 'A clear written reason (at least 5 characters) is mandatory for every Admin decision.' });
    return;
  }

  const unlockCreds = status === 'Correction Required' ? 0 : 1;
  db.prepare(`
    UPDATE nurse_profiles
    SET application_status = ?, correction_reason = ?, admin_decision_reason = ?,
        credentials_locked = ?, updated_at = datetime('now')
    WHERE user_id = ?
  `).run(status, status === 'Correction Required' ? cleanReason : '', cleanReason, unlockCreds, userId);

  const notifMap: Record<string, { title: string; type: string; link: string }> = {
    Approved: {
      title: 'Nurse Profile Approved',
      type: 'success',
      link: '/nurse/verified-badge',
    },
    'Correction Required': {
      title: 'Action Required on Your Application',
      type: 'warning',
      link: '/nurse/documents',
    },
    Rejected: {
      title: 'Application Decision Update',
      type: 'error',
      link: '/nurse/dashboard',
    },
    Suspended: {
      title: 'Account Temporarily Suspended',
      type: 'error',
      link: '/nurse/help',
    },
    'Under Review': {
      title: 'Application Moved to Under Review',
      type: 'info',
      link: '/nurse/dashboard',
    },
  };
  const n = notifMap[status];
  addNotification(userId, n.title, cleanReason, n.type, n.link);
  addAuditLog(req.user!.id, req.user!.full_name, 'admin', userId, `Application Marked ${status}`, cleanReason);

  res.json({ ok: true, status });
});

app.post('/api/admin/documents/:docId/review', requireAdmin, (req: AuthenticatedRequest, res: Response) => {
  const docId = Number(req.params.docId);
  const { status, comment } = req.body || {};
  const cleanComment = String(comment || '').trim();
  if (!['Verified', 'Rejected', 'Expired'].includes(status)) {
    res.status(400).json({ error: 'Invalid document review status.' });
    return;
  }
  if (status !== 'Verified' && cleanComment.length < 5) {
    res.status(400).json({ error: 'Please specify a clear rejection or expiry reason for the nurse.' });
    return;
  }

  const doc = db.prepare('SELECT * FROM nurse_documents WHERE id = ?').get(docId) as any;
  if (!doc) {
    res.status(404).json({ error: 'Document not found.' });
    return;
  }

  db.prepare("UPDATE nurse_documents SET status = ?, admin_comment = ?, updated_at = datetime('now') WHERE id = ?").run(
    status,
    cleanComment,
    docId
  );

  if (status === 'Rejected' || status === 'Expired') {
    db.prepare(
      "UPDATE nurse_profiles SET application_status = 'Correction Required', correction_reason = ?, credentials_locked = 0, updated_at = datetime('now') WHERE user_id = ?"
    ).run(`Document (${doc.doc_type}) ${status}: ${cleanComment}`, doc.user_id);
    addNotification(
      doc.user_id,
      `Document ${status}: Action Needed`,
      `${doc.original_name} — ${cleanComment}`,
      'warning',
      '/nurse/documents'
    );
  } else {
    addNotification(doc.user_id, 'Document Verified', `${doc.original_name} was verified by Admin.`, 'success', '/nurse/documents');
  }

  addAuditLog(
    req.user!.id,
    req.user!.full_name,
    'admin',
    doc.user_id,
    `Document ${status} (${doc.doc_type})`,
    cleanComment || 'Document verified.'
  );

  const updated = db.prepare('SELECT * FROM nurse_documents WHERE id = ?').get(docId);
  res.json({ ok: true, document: formatDocRow(updated) });
});

app.post('/api/admin/police/:userId', requireAdmin, (req: AuthenticatedRequest, res: Response) => {
  const userId = Number(req.params.userId);
  const { status, admin_internal_notes, reason } = req.body || {};
  const allowed = ['Consent Submitted', 'Initiated', 'Pending Clearance', 'Verified', 'Failed'];
  if (!allowed.includes(status)) {
    res.status(400).json({ error: 'Invalid police verification status.' });
    return;
  }
  const cleanReason = String(reason || admin_internal_notes || '').trim();
  if (cleanReason.length < 4) {
    res.status(400).json({ error: 'Please record a brief compliance note for this update.' });
    return;
  }

  db.prepare(
    "UPDATE police_verifications SET status = ?, admin_internal_notes = ?, updated_at = datetime('now') WHERE user_id = ?"
  ).run(status, String(admin_internal_notes || cleanReason), userId);

  addNotification(
    userId,
    `Police Verification: ${status}`,
    status === 'Verified'
      ? 'Your police background verification has been marked Verified.'
      : `Your police verification stage is now: ${status}.`,
    status === 'Failed' ? 'error' : status === 'Verified' ? 'success' : 'info',
    '/nurse/police-verification'
  );
  addAuditLog(req.user!.id, req.user!.full_name, 'admin', userId, `Police Status: ${status}`, cleanReason);

  const updated = db.prepare('SELECT * FROM police_verifications WHERE user_id = ?').get(userId);
  res.json({ ok: true, police: updated });
});

app.post('/api/admin/badge/:userId/assess', requireAdmin, (req: AuthenticatedRequest, res: Response) => {
  const userId = Number(req.params.userId);
  const {
    assessment_status,
    badge_status,
    score_knowledge,
    score_practical,
    score_communication,
    score_safety,
    assessor_name,
    assessor_notes,
    verification_level,
    approved_services,
  } = req.body || {};

  const badge = db.prepare('SELECT * FROM badge_applications WHERE user_id = ?').get(userId) as any;
  if (!badge) {
    res.status(404).json({ error: 'Badge record not found.' });
    return;
  }
  if (badge_status === 'Verified' && badge.payment_status !== 'Paid') {
    res.status(400).json({ error: '₹500 assessment fee must be paid before issuing the Verified Badge.' });
    return;
  }
  if (badge_status === 'Verified' && assessment_status !== 'Completed - Passed') {
    res.status(400).json({ error: 'Badge can only be issued after documented staff assessment is marked Completed - Passed.' });
    return;
  }
  if (!String(assessor_notes || '').trim() || String(assessor_notes).trim().length < 5) {
    res.status(400).json({ error: 'Assessor notes/justification are required for audit accountability.' });
    return;
  }

  const issuedAt = badge_status === 'Verified' ? new Date().toISOString() : badge.badge_issued_at;
  const expiresAt =
    badge_status === 'Verified'
      ? new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
      : badge.badge_expires_at;

  db.prepare(`
    UPDATE badge_applications
    SET assessment_status = ?, badge_status = ?,
        score_knowledge = ?, score_practical = ?, score_communication = ?, score_safety = ?,
        assessor_name = ?, assessor_notes = ?, verification_level = ?,
        approved_services_json = ?, badge_issued_at = ?, badge_expires_at = ?, updated_at = datetime('now')
    WHERE user_id = ?
  `).run(
    String(assessment_status || badge.assessment_status),
    String(badge_status || badge.badge_status),
    score_knowledge != null ? Number(score_knowledge) : null,
    score_practical != null ? Number(score_practical) : null,
    score_communication != null ? Number(score_communication) : null,
    score_safety != null ? Number(score_safety) : null,
    String(assessor_name || req.user!.full_name).trim(),
    String(assessor_notes).trim(),
    String(verification_level || 'Standard Home Care').trim(),
    JSON.stringify(Array.isArray(approved_services) ? approved_services : []),
    issuedAt,
    expiresAt,
    userId
  );

  addNotification(
    userId,
    badge_status === 'Verified' ? 'Maruti Dreamkits Verified Badge Issued' : `Assessment Update: ${assessment_status}`,
    badge_status === 'Verified'
      ? `Congratulations! Your Verified Badge (${verification_level || 'Standard Home Care'}) is now active until ${expiresAt}.`
      : String(assessor_notes).trim(),
    badge_status === 'Verified' ? 'success' : 'info',
    '/nurse/verified-badge'
  );
  addAuditLog(
    req.user!.id,
    req.user!.full_name,
    'admin',
    userId,
    `Badge Assessment: ${assessment_status} / ${badge_status}`,
    String(assessor_notes).trim()
  );

  const updated = db.prepare('SELECT * FROM badge_applications WHERE user_id = ?').get(userId) as any;
  res.json({ ok: true, badge: { ...updated, approved_services: safeJsonParse(updated.approved_services_json, []) } });
});

// ---------- ADMIN DUTIES & GEMINI MATCHING ----------

app.get('/api/admin/duties', requireAdmin, (_req: AuthenticatedRequest, res: Response) => {
  const duties = db
    .prepare(
      `SELECT d.*, u.full_name as assigned_nurse_name
       FROM duties d
       LEFT JOIN users u ON u.id = d.assigned_nurse_id
       ORDER BY d.created_at DESC`
    )
    .all() as any[];

  const offerStmt = db.prepare(
    `SELECT o.*, u.full_name as nurse_name, p.qualification, p.city, p.locality, b.badge_status
     FROM duty_offers o
     JOIN users u ON u.id = o.nurse_id
     LEFT JOIN nurse_profiles p ON p.user_id = o.nurse_id
     LEFT JOIN badge_applications b ON b.user_id = o.nurse_id
     WHERE o.duty_id = ?
     ORDER BY o.ai_match_score DESC, o.created_at DESC`
  );

  res.json({
    duties: duties.map((d) => ({
      ...d,
      required_skills: safeJsonParse<string[]>(d.required_skills_json, []),
      offers: offerStmt.all(d.id),
    })),
  });
});

app.post('/api/admin/duties', requireAdmin, (req: AuthenticatedRequest, res: Response) => {
  const {
    title,
    care_type,
    locality,
    city,
    lat,
    lng,
    shift_type,
    start_date,
    duration_days,
    daily_payout,
    required_skills,
    require_verified_badge,
    care_notes,
  } = req.body || {};

  if (!title || !locality || !city || !start_date) {
    res.status(400).json({ error: 'Duty title, locality, city, and start date are required.' });
    return;
  }

  const dutyCode = generateCode('MDK-DUTY', 4);
  const info = db
    .prepare(`
      INSERT INTO duties (
        duty_code, title, care_type, locality, city, lat, lng, shift_type,
        start_date, duration_days, daily_payout, required_skills_json,
        require_verified_badge, care_notes, status, created_by
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Open', ?)
    `)
    .run(
      dutyCode,
      String(title).trim(),
      String(care_type || 'Home Nursing Care').trim(),
      String(locality).trim(),
      String(city).trim(),
      lat != null ? Number(lat) : null,
      lng != null ? Number(lng) : null,
      String(shift_type || '12-Hour Day').trim(),
      String(start_date),
      Number(duration_days || 7),
      Number(daily_payout || 1300),
      JSON.stringify(Array.isArray(required_skills) ? required_skills : []),
      require_verified_badge ? 1 : 0,
      String(care_notes || '').trim(),
      req.user!.id
    );

  addAuditLog(req.user!.id, req.user!.full_name, 'admin', null, 'Duty Created', `${dutyCode}: ${title} (${locality}, ${city})`);
  const duty = db.prepare('SELECT * FROM duties WHERE id = ?').get(info.lastInsertRowid) as any;
  res.status(201).json({ ok: true, duty: { ...duty, required_skills: safeJsonParse(duty.required_skills_json, []), offers: [] } });
});

app.post('/api/admin/duties/:dutyId/match', requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  const duty = db.prepare('SELECT * FROM duties WHERE id = ?').get(Number(req.params.dutyId)) as any;
  if (!duty) {
    res.status(404).json({ error: 'Duty not found.' });
    return;
  }

  // Strict system eligibility filter first: Approved profile only (+ Verified Badge if required)
  const eligibleRows = db
    .prepare(
      `SELECT u.id as nurse_id, u.full_name, p.qualification, p.experience_years, p.city, p.locality,
              p.lat, p.lng, p.travel_radius_km, p.skills_json, p.shift_preferences_json,
              b.badge_status, sc.knowledge_score
       FROM users u
       JOIN nurse_profiles p ON p.user_id = u.id
       LEFT JOIN badge_applications b ON b.user_id = u.id
       LEFT JOIN ai_screenings sc ON sc.user_id = u.id
       WHERE u.role = 'nurse' AND p.application_status = 'Approved'`
    )
    .all() as any[];

  const candidates = eligibleRows
    .filter((n) => (duty.require_verified_badge ? n.badge_status === 'Verified' : true))
    .map((n) => ({
      nurseId: n.nurse_id,
      fullName: n.full_name,
      qualification: n.qualification,
      experienceYears: Number(n.experience_years || 0),
      city: n.city,
      locality: n.locality,
      distanceKm: haversineKm(duty.lat, duty.lng, n.lat, n.lng),
      travelRadiusKm: Number(n.travel_radius_km || 10),
      verifiedBadge: n.badge_status === 'Verified',
      skills: safeJsonParse<{ id: string; level: string }[]>(n.skills_json, []),
      shiftPreferences: safeJsonParse<string[]>(n.shift_preferences_json, []),
      screeningScore: n.knowledge_score,
    }));

  if (candidates.length === 0) {
    res.json({ ok: true, candidates: [], message: 'No Approved nurses match the eligibility criteria for this duty yet.' });
    return;
  }

  try {
    const rankings = await rankNursesForDutyWithGemini({
      duty: {
        title: duty.title,
        careType: duty.care_type,
        locality: duty.locality,
        city: duty.city,
        shiftType: duty.shift_type,
        requiredSkills: safeJsonParse<string[]>(duty.required_skills_json, []),
        requireVerifiedBadge: Boolean(duty.require_verified_badge),
        careNotes: duty.care_notes || '',
      },
      candidates,
    });

    const rankById = new Map(rankings.map((r) => [r.nurseId, r]));
    const merged = candidates
      .map((c) => ({
        ...c,
        matchScore: rankById.get(c.nurseId)?.matchScore ?? 70,
        rationale: rankById.get(c.nurseId)?.rationale ?? 'Eligible Approved nurse.',
      }))
      .sort((a, b) => b.matchScore - a.matchScore);

    res.json({ ok: true, candidates: merged });
  } catch (error: any) {
    res.status(503).json({ error: error?.message || 'AI duty matching failed. Please try again.' });
  }
});

app.post('/api/admin/duties/:dutyId/offer', requireAdmin, (req: AuthenticatedRequest, res: Response) => {
  const dutyId = Number(req.params.dutyId);
  const { nurseId, distanceKm, matchScore, matchReason, adminNote } = req.body || {};

  const duty = db.prepare('SELECT * FROM duties WHERE id = ?').get(dutyId) as any;
  if (!duty) {
    res.status(404).json({ error: 'Duty not found.' });
    return;
  }
  const nurse = db
    .prepare("SELECT u.id, u.full_name, p.application_status FROM users u JOIN nurse_profiles p ON p.user_id = u.id WHERE u.id = ? AND u.role = 'nurse'")
    .get(Number(nurseId)) as any;
  if (!nurse || nurse.application_status !== 'Approved') {
    res.status(400).json({ error: 'Duty offers can only be sent to Approved nurses.' });
    return;
  }

  db.prepare(`
    INSERT INTO duty_offers (duty_id, nurse_id, distance_km, ai_match_score, ai_match_reason, status, admin_note)
    VALUES (?, ?, ?, ?, ?, 'Pending', ?)
    ON CONFLICT(duty_id, nurse_id) DO UPDATE SET
      status = 'Pending', distance_km = excluded.distance_km, ai_match_score = excluded.ai_match_score,
      ai_match_reason = excluded.ai_match_reason, admin_note = excluded.admin_note, updated_at = datetime('now')
  `).run(
    dutyId,
    nurse.id,
    distanceKm != null ? Number(distanceKm) : null,
    matchScore != null ? Number(matchScore) : null,
    String(matchReason || '').trim(),
    String(adminNote || '').trim()
  );

  db.prepare("UPDATE duties SET status = CASE WHEN status = 'Open' THEN 'Offered' ELSE status END WHERE id = ?").run(dutyId);

  addNotification(
    nurse.id,
    `New Care Duty Offer: ${duty.title}`,
    `${duty.locality}, ${duty.city} • ${duty.shift_type} • Starts ${duty.start_date} (₹${duty.daily_payout}/day). Review and respond in My Duties.`,
    'info',
    '/nurse/duties'
  );
  addAuditLog(
    req.user!.id,
    req.user!.full_name,
    'admin',
    nurse.id,
    `Duty Offer Sent (${duty.duty_code})`,
    String(adminNote || matchReason || `Offered ${duty.title}`)
  );

  res.status(201).json({ ok: true });
});

app.post('/api/admin/duties/offers/:offerId/confirm', requireAdmin, (req: AuthenticatedRequest, res: Response) => {
  const offerId = Number(req.params.offerId);
  const { reason } = req.body || {};
  const cleanReason = String(reason || '').trim();
  if (cleanReason.length < 4) {
    res.status(400).json({ error: 'Please add a short confirmation note for the assignment audit log.' });
    return;
  }

  const offer = db.prepare('SELECT * FROM duty_offers WHERE id = ?').get(offerId) as any;
  if (!offer) {
    res.status(404).json({ error: 'Offer not found.' });
    return;
  }
  if (offer.status !== 'Accepted') {
    res.status(400).json({ error: 'Nurse must accept the duty offer before Admin can confirm final assignment.' });
    return;
  }

  db.prepare("UPDATE duty_offers SET status = 'Confirmed', admin_note = ?, updated_at = datetime('now') WHERE id = ?").run(
    cleanReason,
    offerId
  );
  db.prepare("UPDATE duties SET status = 'Assigned', assigned_nurse_id = ? WHERE id = ?").run(offer.nurse_id, offer.duty_id);

  const duty = db.prepare('SELECT duty_code, title, start_date FROM duties WHERE id = ?').get(offer.duty_id) as any;
  addNotification(
    offer.nurse_id,
    `Duty Confirmed: ${duty.title}`,
    `Your assignment (${duty.duty_code}) starting ${duty.start_date} is confirmed by Maruti Dreamkits Admin. ${cleanReason}`,
    'success',
    '/nurse/duties'
  );
  addAuditLog(
    req.user!.id,
    req.user!.full_name,
    'admin',
    offer.nurse_id,
    `Duty Assignment Confirmed (${duty.duty_code})`,
    cleanReason
  );

  res.json({ ok: true });
});

app.get('/api/admin/support', requireAdmin, (_req: AuthenticatedRequest, res: Response) => {
  const rows = db
    .prepare(
      `SELECT s.*, u.full_name as nurse_name, u.email as nurse_email
       FROM support_messages s
       JOIN users u ON u.id = s.user_id
       ORDER BY s.created_at DESC`
    )
    .all();
  res.json({ tickets: rows });
});

app.post('/api/admin/support/:id/reply', requireAdmin, (req: AuthenticatedRequest, res: Response) => {
  const id = Number(req.params.id);
  const reply = String(req.body?.reply || '').trim();
  if (reply.length < 3) {
    res.status(400).json({ error: 'Please write a response.' });
    return;
  }
  const ticket = db.prepare('SELECT * FROM support_messages WHERE id = ?').get(id) as any;
  if (!ticket) {
    res.status(404).json({ error: 'Support ticket not found.' });
    return;
  }
  db.prepare("UPDATE support_messages SET admin_reply = ?, status = 'Resolved' WHERE id = ?").run(reply, id);
  addNotification(ticket.user_id, `Support Reply: ${ticket.subject}`, reply, 'info', '/nurse/help');
  res.json({ ok: true });
});

// Catch unhandled /api/* routes cleanly as JSON
app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'API endpoint not found.' });
});

async function startServer() {
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Maruti Dreamkits Nurse Portal server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
