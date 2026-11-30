import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import Database from 'better-sqlite3';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_PATH = process.env.SQLITE_DB_PATH
  ? path.resolve(process.cwd(), process.env.SQLITE_DB_PATH)
  : path.join(DATA_DIR, 'maruti_dreamkits.sqlite');

export const PRIVATE_UPLOAD_DIR = process.env.PRIVATE_UPLOAD_DIR
  ? path.resolve(process.cwd(), process.env.PRIVATE_UPLOAD_DIR)
  : path.resolve(process.cwd(), 'private_uploads');

if (!fs.existsSync(path.dirname(DB_PATH))) {
  fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
}
if (!fs.existsSync(PRIVATE_UPLOAD_DIR)) {
  fs.mkdirSync(PRIVATE_UPLOAD_DIR, { recursive: true });
}

export const db = new Database(DB_PATH);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

export function hashPasswordSync(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function generateCode(prefix: string, length = 6): string {
  const num = crypto.randomInt(10 ** (length - 1), 10 ** length);
  return `${prefix}-${num}`;
}

export function initDatabase() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      role TEXT NOT NULL CHECK(role IN ('nurse', 'admin')),
      full_name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      mobile TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      is_verified_otp INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS sessions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      token_hash TEXT NOT NULL UNIQUE,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS otp_codes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT NOT NULL,
      mobile TEXT NOT NULL,
      code_hash TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      consumed INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS nurse_profiles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL UNIQUE,
      application_id TEXT UNIQUE,
      application_status TEXT NOT NULL DEFAULT 'Draft'
        CHECK(application_status IN ('Draft', 'Under Review', 'Correction Required', 'Approved', 'Rejected', 'Suspended')),
      correction_reason TEXT DEFAULT '',
      admin_decision_reason TEXT DEFAULT '',
      credentials_locked INTEGER NOT NULL DEFAULT 0,

      -- Step 1: Personal
      photo_file_name TEXT DEFAULT '',
      photo_mime TEXT DEFAULT '',
      dob TEXT DEFAULT '',
      gender TEXT DEFAULT '',
      emergency_contact_name TEXT DEFAULT '',
      emergency_contact_phone TEXT DEFAULT '',
      current_address TEXT DEFAULT '',
      permanent_address TEXT DEFAULT '',
      locality TEXT DEFAULT '',
      city TEXT DEFAULT '',
      state TEXT DEFAULT '',
      pincode TEXT DEFAULT '',
      lat REAL DEFAULT NULL,
      lng REAL DEFAULT NULL,
      languages_json TEXT NOT NULL DEFAULT '[]',

      -- Step 2: Professional
      qualification TEXT DEFAULT '',
      institution TEXT DEFAULT '',
      graduation_year TEXT DEFAULT '',
      council_name TEXT DEFAULT '',
      registration_number TEXT DEFAULT '',
      registration_expiry TEXT DEFAULT '',
      experience_years REAL DEFAULT 0,
      current_employer TEXT DEFAULT '',
      clinical_summary TEXT DEFAULT '',

      -- Step 3: Skills & Services
      skills_json TEXT NOT NULL DEFAULT '[]',
      preferred_services_json TEXT NOT NULL DEFAULT '[]',
      high_risk_acknowledged INTEGER NOT NULL DEFAULT 0,

      -- Step 4: Availability & Service Area
      availability_type TEXT DEFAULT 'Full-time',
      shift_preferences_json TEXT NOT NULL DEFAULT '[]',
      travel_radius_km INTEGER NOT NULL DEFAULT 10,
      service_area_notes TEXT DEFAULT '',
      available_from TEXT DEFAULT '',

      -- Step 5: Declarations
      health_declaration INTEGER NOT NULL DEFAULT 0,
      conduct_declaration INTEGER NOT NULL DEFAULT 0,
      authenticity_declaration INTEGER NOT NULL DEFAULT 0,
      privacy_declaration INTEGER NOT NULL DEFAULT 0,

      submitted_at TEXT DEFAULT NULL,
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS nurse_references (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      ref_name TEXT NOT NULL,
      designation TEXT NOT NULL,
      organization TEXT NOT NULL,
      phone TEXT NOT NULL,
      relationship TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS nurse_documents (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      doc_type TEXT NOT NULL,
      original_name TEXT NOT NULL,
      stored_name TEXT NOT NULL,
      mime_type TEXT NOT NULL,
      file_size INTEGER NOT NULL,
      expiry_date TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'Uploaded'
        CHECK(status IN ('Uploaded', 'Verified', 'Rejected', 'Expired')),
      admin_comment TEXT DEFAULT '',
      ai_ocr_json TEXT DEFAULT NULL,
      uploaded_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS police_verifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL UNIQUE,
      reference_id TEXT UNIQUE,
      consent_given INTEGER NOT NULL DEFAULT 0,
      current_address TEXT DEFAULT '',
      permanent_address TEXT DEFAULT '',
      previous_address TEXT DEFAULT '',
      residence_duration TEXT DEFAULT '',
      police_station TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'Not Started'
        CHECK(status IN ('Not Started', 'Consent Submitted', 'Initiated', 'Pending Clearance', 'Verified', 'Failed')),
      admin_internal_notes TEXT DEFAULT '',
      submitted_at TEXT DEFAULT NULL,
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS ai_screenings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL UNIQUE,
      answers_json TEXT NOT NULL DEFAULT '{}',
      mcq_score INTEGER DEFAULT NULL,
      knowledge_score INTEGER DEFAULT NULL,
      safety_rating TEXT DEFAULT '',
      communication_rating TEXT DEFAULT '',
      risk_level TEXT DEFAULT 'Pending',
      risk_flags_json TEXT NOT NULL DEFAULT '[]',
      admin_brief TEXT DEFAULT '',
      completed_at TEXT DEFAULT NULL,
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS badge_applications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL UNIQUE,
      payment_status TEXT NOT NULL DEFAULT 'Not Paid'
        CHECK(payment_status IN ('Not Paid', 'Paid')),
      fee_amount INTEGER NOT NULL DEFAULT 500,
      receipt_number TEXT DEFAULT '',
      payment_method TEXT DEFAULT '',
      paid_at TEXT DEFAULT NULL,
      slot_date TEXT DEFAULT '',
      slot_time TEXT DEFAULT '',
      assessment_centre TEXT DEFAULT '',
      assessment_mode TEXT DEFAULT 'In-Person Centre Visit',
      assessment_status TEXT NOT NULL DEFAULT 'Not Started'
        CHECK(assessment_status IN ('Not Started', 'Slot Booked', 'Completed - Passed', 'Completed - Retest Needed', 'Failed')),
      score_knowledge INTEGER DEFAULT NULL,
      score_practical INTEGER DEFAULT NULL,
      score_communication INTEGER DEFAULT NULL,
      score_safety INTEGER DEFAULT NULL,
      assessor_name TEXT DEFAULT '',
      assessor_notes TEXT DEFAULT '',
      badge_status TEXT NOT NULL DEFAULT 'Not Applied'
        CHECK(badge_status IN ('Not Applied', 'In Progress', 'Verified', 'Revoked', 'Expired')),
      verification_level TEXT DEFAULT 'Standard Home Care',
      approved_services_json TEXT NOT NULL DEFAULT '[]',
      badge_issued_at TEXT DEFAULT NULL,
      badge_expires_at TEXT DEFAULT NULL,
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS duties (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      duty_code TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL,
      care_type TEXT NOT NULL,
      locality TEXT NOT NULL,
      city TEXT NOT NULL,
      lat REAL DEFAULT NULL,
      lng REAL DEFAULT NULL,
      shift_type TEXT NOT NULL,
      start_date TEXT NOT NULL,
      duration_days INTEGER NOT NULL DEFAULT 7,
      daily_payout INTEGER NOT NULL DEFAULT 1200,
      required_skills_json TEXT NOT NULL DEFAULT '[]',
      require_verified_badge INTEGER NOT NULL DEFAULT 0,
      care_notes TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'Open'
        CHECK(status IN ('Open', 'Offered', 'Assigned', 'Completed', 'Cancelled')),
      assigned_nurse_id INTEGER DEFAULT NULL,
      created_by INTEGER NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (assigned_nurse_id) REFERENCES users(id) ON DELETE SET NULL,
      FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS duty_offers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      duty_id INTEGER NOT NULL,
      nurse_id INTEGER NOT NULL,
      distance_km REAL DEFAULT NULL,
      ai_match_score INTEGER DEFAULT NULL,
      ai_match_reason TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'Pending'
        CHECK(status IN ('Pending', 'Accepted', 'Declined', 'Clarification Requested', 'Confirmed', 'Withdrawn')),
      nurse_note TEXT DEFAULT '',
      admin_note TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(duty_id, nurse_id),
      FOREIGN KEY (duty_id) REFERENCES duties(id) ON DELETE CASCADE,
      FOREIGN KEY (nurse_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS community_posts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      author_first_name TEXT NOT NULL,
      author_city TEXT NOT NULL,
      category TEXT NOT NULL,
      title TEXT NOT NULL,
      body TEXT NOT NULL,
      likes_count INTEGER NOT NULL DEFAULT 0,
      moderation_status TEXT NOT NULL DEFAULT 'Approved',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS community_likes (
      post_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      PRIMARY KEY (post_id, user_id),
      FOREIGN KEY (post_id) REFERENCES community_posts(id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS community_comments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      post_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      author_first_name TEXT NOT NULL,
      author_city TEXT NOT NULL,
      body TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (post_id) REFERENCES community_posts(id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      type TEXT NOT NULL DEFAULT 'info',
      link TEXT DEFAULT '/nurse/dashboard',
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS support_messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      subject TEXT NOT NULL,
      category TEXT NOT NULL,
      message TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'Open',
      admin_reply TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      actor_id INTEGER DEFAULT NULL,
      actor_name TEXT NOT NULL,
      actor_role TEXT NOT NULL,
      target_nurse_id INTEGER DEFAULT NULL,
      action TEXT NOT NULL,
      reason TEXT DEFAULT '',
      metadata_json TEXT DEFAULT '{}',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  seedInitialDataIfEmpty();
}

function createSampleUploadFile(storedName: string, title: string, detailLines: string[]) {
  const fullPath = path.join(PRIVATE_UPLOAD_DIR, storedName);
  if (fs.existsSync(fullPath)) return Buffer.byteLength(fs.readFileSync(fullPath));
  // Create a crisp, readable SVG-wrapped PNG-like or clean SVG? We allow PDF/JPG/PNG for user uploads,
  // so for seeded sample documents we write a valid minimal single-page PDF so real PDF preview works!
  const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
  const lines = [title, '--------------------------------------------------', ...detailLines];
  const textOps = lines
    .map((line, idx) => `BT /F1 ${idx === 0 ? 15 : 11} Tf 50 ${760 - idx * 22} Td (${esc(line)}) Tj ET`)
    .join('\n');
  const stream = textOps;
  const objs = [
    '1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj',
    '2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj',
    '3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >> endobj',
    `4 0 obj << /Length ${Buffer.byteLength(stream)} >> stream\n${stream}\nendstream endobj`,
    '5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj',
  ];
  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (const obj of objs) {
    offsets.push(Buffer.byteLength(pdf));
    pdf += obj + '\n';
  }
  const xrefPos = Buffer.byteLength(pdf);
  pdf += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objs.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer << /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF`;
  fs.writeFileSync(fullPath, pdf, 'utf8');
  return Buffer.byteLength(pdf);
}

function seedInitialDataIfEmpty() {
  const existingCount = (db.prepare('SELECT COUNT(*) as c FROM users WHERE role = ?').get('nurse') as { c: number }).c;
  if (existingCount > 0) return;

  // Random unreachable password hash for seeded directory records (nurses register their own accounts cleanly; Admin claims password on first run)
  const makeUnusableHash = () => hashPasswordSync(crypto.randomBytes(24).toString('hex'));

  const insertUser = db.prepare(`
    INSERT INTO users (role, full_name, email, mobile, password_hash, is_verified_otp)
    VALUES ('nurse', ?, ?, ?, ?, 1)
  `);

  const insertProfile = db.prepare(`
    INSERT INTO nurse_profiles (
      user_id, application_id, application_status, correction_reason, admin_decision_reason, credentials_locked,
      dob, gender, emergency_contact_name, emergency_contact_phone,
      current_address, permanent_address, locality, city, state, pincode, lat, lng, languages_json,
      qualification, institution, graduation_year, council_name, registration_number, registration_expiry,
      experience_years, current_employer, clinical_summary,
      skills_json, preferred_services_json, high_risk_acknowledged,
      availability_type, shift_preferences_json, travel_radius_km, service_area_notes, available_from,
      health_declaration, conduct_declaration, authenticity_declaration, privacy_declaration, submitted_at
    ) VALUES (
      ?, ?, ?, ?, ?, ?,
      ?, ?, ?, ?,
      ?, ?, ?, ?, ?, ?, ?, ?, ?,
      ?, ?, ?, ?, ?, ?,
      ?, ?, ?,
      ?, ?, ?,
      ?, ?, ?, ?, ?,
      1, 1, 1, 1, ?
    )
  `);

  const insertRef = db.prepare(`
    INSERT INTO nurse_references (user_id, ref_name, designation, organization, phone, relationship)
    VALUES (?, ?, ?, ?, ?, ?)
  `);

  const insertDoc = db.prepare(`
    INSERT INTO nurse_documents (user_id, doc_type, original_name, stored_name, mime_type, file_size, expiry_date, status, admin_comment, ai_ocr_json)
    VALUES (?, ?, ?, ?, 'application/pdf', ?, ?, ?, ?, ?)
  `);

  const insertPolice = db.prepare(`
    INSERT INTO police_verifications (user_id, reference_id, consent_given, current_address, permanent_address, previous_address, residence_duration, police_station, status, admin_internal_notes, submitted_at)
    VALUES (?, ?, 1, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const insertScreening = db.prepare(`
    INSERT INTO ai_screenings (user_id, answers_json, mcq_score, knowledge_score, safety_rating, communication_rating, risk_level, risk_flags_json, admin_brief, completed_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const insertBadge = db.prepare(`
    INSERT INTO badge_applications (
      user_id, payment_status, fee_amount, receipt_number, payment_method, paid_at,
      slot_date, slot_time, assessment_centre, assessment_mode, assessment_status,
      score_knowledge, score_practical, score_communication, score_safety,
      assessor_name, assessor_notes, badge_status, verification_level, approved_services_json,
      badge_issued_at, badge_expires_at
    ) VALUES (?, ?, 500, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const insertAudit = db.prepare(`
    INSERT INTO audit_logs (actor_name, actor_role, target_nurse_id, action, reason)
    VALUES (?, ?, ?, ?, ?)
  `);

  // 1. Ananya Sharma — Approved + Maruti Dreamkits Verified Badge Active
  const u1 = Number(insertUser.run('Ananya Sharma', 'ananya.sharma@marutidreamkits.in', '9822011401', makeUnusableHash()).lastInsertRowid);
  insertProfile.run(
    u1, 'MDK-NUR-202601', 'Approved', '', 'All credentials, Maharashtra Nursing Council registration, and police clearance verified.', 1,
    '1994-06-14', 'Female', 'Rajesh Sharma', '9822011499',
    'Flat 402, Shivaji Nagar, FC Road, Pune', 'Flat 402, Shivaji Nagar, FC Road, Pune', 'Shivajinagar', 'Pune', 'Maharashtra', '411005', 18.5308, 73.8475,
    JSON.stringify(['English', 'Hindi', 'Marathi']),
    'B.Sc. Nursing', 'B.J. Government Medical College & Nursing School, Pune', '2017', 'Maharashtra Nursing Council', 'MNC-RN-2018-48219', '2028-03-31',
    7, 'Sahyadri Super Speciality Hospital', 'Registered B.Sc. Nurse with 7 years in post-surgical wards, geriatric care, and home wound management.',
    JSON.stringify([
      { id: 'vital_signs', level: 'Advanced' },
      { id: 'medication_mgmt', level: 'Advanced' },
      { id: 'post_surgical', level: 'Advanced' },
      { id: 'elderly_care', level: 'Advanced' },
      { id: 'iv_cannulation', level: 'Intermediate' },
    ]),
    JSON.stringify(['Post-Surgical Recovery', 'Elderly Home Care', 'Wound Dressing']), 1,
    'Full-time', JSON.stringify(['Day Shift (8h)', '12-Hour Day']), 15, 'Covers Shivajinagar, Kothrud, Deccan, Aundh, Baner.', '2026-04-01',
    '2026-03-10 09:30:00'
  );
  insertRef.run(u1, 'Sr. Meenakshi Kulkarni', 'Nursing Superintendent', 'Sahyadri Super Speciality Hospital', '9822044510', 'Former Supervisor');
  insertRef.run(u1, 'Dr. Vikram Deshmukh', 'Consultant Surgeon', 'Deenanath Mangeshkar Hospital', '9822044511', 'Clinical Reference');
  const s1Doc1 = createSampleUploadFile('seed_ananya_council.pdf', 'MAHARASHTRA NURSING COUNCIL REGISTRATION', ['Name: Ananya Sharma', 'Reg No: MNC-RN-2018-48219', 'Qualification: B.Sc. Nursing', 'Valid Until: 31 Mar 2028']);
  const s1Doc2 = createSampleUploadFile('seed_ananya_id.pdf', 'GOVERNMENT PHOTO ID RECORD', ['Name: Ananya Sharma', 'DOB: 14 Jun 1994', 'City: Pune, Maharashtra', 'Status: Verified Sample Copy']);
  insertDoc.run(u1, 'government_id', 'Ananya_Sharma_GovtID.pdf', 'seed_ananya_id.pdf', s1Doc2, '', 'Verified', 'Clear photo ID matched with profile.', JSON.stringify({ readable: true, documentType: 'Government Photo ID', extractedName: 'Ananya Sharma', extractedDob: '1994-06-14', extractedRegNo: '', extractedExpiry: '', mismatches: [], summary: 'Legible ID matching applicant name and DOB.' }));
  insertDoc.run(u1, 'council_registration', 'Ananya_MNC_Registration.pdf', 'seed_ananya_council.pdf', s1Doc1, '2028-03-31', 'Verified', 'Active Maharashtra Nursing Council registration verified.', JSON.stringify({ readable: true, documentType: 'Nursing Council Registration', extractedName: 'Ananya Sharma', extractedDob: '', extractedRegNo: 'MNC-RN-2018-48219', extractedExpiry: '2028-03-31', mismatches: [], summary: 'Active council registration number and validity match profile.' }));
  insertPolice.run(u1, 'PV-849201', 'Flat 402, Shivaji Nagar, Pune', 'Flat 402, Shivaji Nagar, Pune', 'Kothrud, Pune (2018-2021)', '5 years', 'Shivajinagar Police Station', 'Verified', 'Pune Police PCC received and verified with zero adverse records.', '2026-03-10 10:00:00');
  insertScreening.run(u1, JSON.stringify({ q1: 0, q2: 1, q3: 1, q4: 2, q5: 1, q6: 1, q7: 1, q8: 1 }), 100, 94, 'Strong', 'Clear & Empathetic', 'Low', JSON.stringify([]), 'Strong clinical escalation instincts, zero credential mismatch flags. Recommended for standard & post-surgical home care.', '2026-03-10 10:15:00');
  insertBadge.run(
    u1, 'Paid', 'MDK-PAY-501842', 'UPI (Verified Receipt)', '2026-03-15 11:20:00',
    '2026-03-18', '09:30 AM – 11:00 AM', 'Pune — Shivajinagar Clinical Assessment Hub', 'In-Person Centre Visit', 'Completed - Passed',
    94, 92, 95, 96, 'Sr. Madhuri Joshi (RN Assessor)', 'Demonstrated sterile dressing protocol, vitals escalation, and calm family communication cleanly.',
    'Verified', 'Post-Surgical & Senior Home Care', JSON.stringify(['Vital Signs Monitoring', 'Post-Surgical Recovery', 'Elderly Home Care', 'Oral Medication Support']),
    '2026-03-19 14:00:00', '2027-03-19'
  );
  insertAudit.run('Compliance Desk', 'admin', u1, 'Application Approved', 'Verified MNC registration, ID, references, and police clearance.');
  insertAudit.run('Sr. Madhuri Joshi', 'admin', u1, 'Verified Badge Issued', 'Passed ₹500 in-person clinical assessment with 94% composite score.');

  // 2. Kavita Patil — Under Review (Ready for Admin review)
  const u2 = Number(insertUser.run('Kavita Patil', 'kavita.patil@marutidreamkits.in', '9822011402', makeUnusableHash()).lastInsertRowid);
  insertProfile.run(
    u2, 'MDK-NUR-202602', 'Under Review', '', '', 1,
    '1996-11-02', 'Female', 'Suresh Patil', '9822011502',
    'Sector 18, Vashi, Navi Mumbai', 'Satara, Maharashtra', 'Vashi', 'Navi Mumbai', 'Maharashtra', '400703', 19.0771, 72.9986,
    JSON.stringify(['English', 'Hindi', 'Marathi']),
    'GNM (General Nursing & Midwifery)', 'MGM Institute of Nursing, Navi Mumbai', '2019', 'Maharashtra Nursing Council', 'MNC-GNM-2020-19402', '2027-06-30',
    5, 'Apollo Hospitals Navi Mumbai', 'GNM nurse experienced in mother-newborn care, elderly recovery, and catheter management.',
    JSON.stringify([
      { id: 'vital_signs', level: 'Advanced' },
      { id: 'elderly_care', level: 'Advanced' },
      { id: 'mother_newborn', level: 'Advanced' },
      { id: 'catheter_care', level: 'Intermediate' },
      { id: 'tracheostomy_care', level: 'Basic' },
    ]),
    JSON.stringify(['Mother & Newborn Care', 'Elderly Home Care', 'Catheter Care']), 1,
    'Full-time', JSON.stringify(['12-Hour Day', '12-Hour Night']), 20, 'Covers Vashi, Nerul, Kharghar, Belapur, Chembur.', '2026-04-05',
    '2026-03-26 16:10:00'
  );
  insertRef.run(u2, 'Sr. Pratibha Sawant', 'Ward In-Charge', 'Apollo Hospitals Navi Mumbai', '9820112233', 'Direct Supervisor');
  const s2Doc1 = createSampleUploadFile('seed_kavita_council.pdf', 'MAHARASHTRA NURSING COUNCIL GNM CERT', ['Name: Kavita Patil', 'Reg No: MNC-GNM-2020-19402', 'Valid Until: 30 Jun 2027']);
  insertDoc.run(u2, 'council_registration', 'Kavita_GNM_Council.pdf', 'seed_kavita_council.pdf', s2Doc1, '2027-06-30', 'Uploaded', '', JSON.stringify({ readable: true, documentType: 'Nursing Council Registration', extractedName: 'Kavita Patil', extractedDob: '', extractedRegNo: 'MNC-GNM-2020-19402', extractedExpiry: '2027-06-30', mismatches: [], summary: 'Clear GNM registration certificate; ready for Admin verification.' }));
  insertPolice.run(u2, 'PV-849202', 'Sector 18, Vashi, Navi Mumbai', 'Satara, Maharashtra', 'Nerul, Navi Mumbai', '3 years', 'Vashi Police Station', 'Pending Clearance', 'Awaiting local station confirmation from Navi Mumbai commissioner portal.', '2026-03-26 16:20:00');
  insertScreening.run(u2, JSON.stringify({ q1: 0, q2: 1, q3: 1, q4: 2, q5: 1, q6: 1, q7: 1, q8: 0 }), 88, 86, 'Good', 'Clear', 'Medium', JSON.stringify(['Selected higher-risk skill Tracheostomy Care at Basic level — confirm supervised experience before enabling ICU/trach duties.']), 'Solid core nursing safety knowledge. Admin should verify tracheostomy competency before assigning advanced airway duties.', '2026-03-26 16:40:00');
  insertAudit.run('Kavita Patil', 'nurse', u2, 'Application Submitted', 'Submitted complete onboarding profile for review.');

  // 3. Farah Ali — Correction Required (Expired/blurry registration proof)
  const u3 = Number(insertUser.run('Farah Ali', 'farah.ali@marutidreamkits.in', '9822011403', makeUnusableHash()).lastInsertRowid);
  insertProfile.run(
    u3, 'MDK-NUR-202603', 'Correction Required',
    'Nursing Council Registration certificate uploaded is cropped near the validity date. Please upload a full clear scan showing the renewed expiry date.',
    '', 0,
    '1993-02-19', 'Female', 'Imran Ali', '9822011503',
    'Indiranagar 2nd Stage, Bengaluru', 'Indiranagar 2nd Stage, Bengaluru', 'Indiranagar', 'Bengaluru', 'Karnataka', '560038', 12.9784, 77.6408,
    JSON.stringify(['English', 'Hindi', 'Kannada', 'Urdu']),
    'B.Sc. Nursing', 'St. John’s College of Nursing, Bengaluru', '2016', 'Karnataka State Nursing Council', 'KSNC-2016-88341', '2026-05-15',
    8, 'Manipal Hospital Old Airport Road', 'Senior ICU and home ventilator care specialist with 8 years critical care experience.',
    JSON.stringify([
      { id: 'vital_signs', level: 'Advanced' },
      { id: 'icu_ventilator', level: 'Advanced' },
      { id: 'tracheostomy_care', level: 'Advanced' },
      { id: 'iv_cannulation', level: 'Advanced' },
      { id: 'ryles_tube', level: 'Advanced' },
    ]),
    JSON.stringify(['ICU / Ventilator Home Care', 'Post-Surgical Recovery']), 1,
    'Full-time', JSON.stringify(['12-Hour Day', '12-Hour Night']), 15, 'Indiranagar, Koramangala, HSR Layout, Whitefield.', '2026-04-01',
    '2026-03-20 11:00:00'
  );
  insertRef.run(u3, 'Dr. Arvind Rao', 'Critical Care Consultant', 'Manipal Hospital Bengaluru', '9845011223', 'ICU Consultant');
  const s3Doc1 = createSampleUploadFile('seed_farah_council.pdf', 'KARNATAKA STATE NURSING COUNCIL', ['Name: Farah Ali', 'Reg No: KSNC-2016-88341', 'Note: Expiry approaching 15 May 2026']);
  insertDoc.run(u3, 'council_registration', 'Farah_KSNC_Scan.pdf', 'seed_farah_council.pdf', s3Doc1, '2026-05-15', 'Rejected', 'Bottom validity stamp is cropped. Please re-upload full renewed certificate.', JSON.stringify({ readable: false, documentType: 'Nursing Council Registration', extractedName: 'Farah Ali', extractedDob: '', extractedRegNo: 'KSNC-2016-88341', extractedExpiry: '2026-05-15', mismatches: ['Validity date approaching expiry within 60 days'], summary: 'Partially cropped validity section; re-upload recommended.' }));
  insertPolice.run(u3, 'PV-849203', 'Indiranagar 2nd Stage, Bengaluru', 'Indiranagar 2nd Stage, Bengaluru', 'Koramangala, Bengaluru', '6 years', 'Indiranagar Police Station', 'Initiated', 'Seva Sindhu police verification initiated.', '2026-03-20 11:15:00');
  insertScreening.run(u3, JSON.stringify({ q1: 0, q2: 1, q3: 1, q4: 2, q5: 1, q6: 1, q7: 1, q8: 1 }), 100, 96, 'Strong', 'Clear & Structured', 'Medium', JSON.stringify(['Council registration expires soon (2026-05-15) — renewal proof required before high-acuity ICU assignments.']), 'Excellent clinical reasoning in critical care scenarios; pending clean council registration renewal scan.', '2026-03-20 11:30:00');
  insertAudit.run('Verification Officer', 'admin', u3, 'Correction Requested', 'Requested uncropped KSNC registration scan showing renewal date.');

  // 4. Nisha Menon — Approved & Paid ₹500 (Assessment Slot Booked, awaiting Admin grading!)
  const u4 = Number(insertUser.run('Nisha Menon', 'nisha.menon@marutidreamkits.in', '9822011404', makeUnusableHash()).lastInsertRowid);
  insertProfile.run(
    u4, 'MDK-NUR-202604', 'Approved', '', 'Approved for standard elderly and postnatal care duties.', 1,
    '1995-08-22', 'Female', 'Ramesh Menon', '9822011504',
    'Aundh, Pune', 'Thrissur, Kerala', 'Aundh', 'Pune', 'Maharashtra', '411007', 18.558, 73.8075,
    JSON.stringify(['English', 'Hindi', 'Malayalam', 'Marathi']),
    'B.Sc. Nursing', 'Amrita College of Nursing, Kochi', '2018', 'Kerala Nurses and Midwives Council', 'KNMC-RN-2018-77412', '2028-08-31',
    6, 'Jupiter Hospital Baner', 'Compassionate registered nurse specializing in geriatric care, diabetes monitoring, and palliative comfort care.',
    JSON.stringify([
      { id: 'vital_signs', level: 'Advanced' },
      { id: 'medication_mgmt', level: 'Advanced' },
      { id: 'elderly_care', level: 'Advanced' },
      { id: 'palliative_care', level: 'Advanced' },
      { id: 'ryles_tube', level: 'Intermediate' },
    ]),
    JSON.stringify(['Elderly Home Care', 'Palliative Care', 'Post-Surgical Recovery']), 1,
    'Full-time', JSON.stringify(['Day Shift (8h)', '24-Hour Live-in']), 20, 'Aundh, Baner, Wakad, Pashan, Shivajinagar.', '2026-04-01',
    '2026-03-14 14:20:00'
  );
  insertRef.run(u4, 'Sr. Latha Nair', 'Deputy Nursing Superintendent', 'Jupiter Hospital Baner', '9823099881', 'Former Manager');
  const s4Doc1 = createSampleUploadFile('seed_nisha_council.pdf', 'KERALA NURSES & MIDWIVES COUNCIL', ['Name: Nisha Menon', 'Reg No: KNMC-RN-2018-77412', 'Valid Until: 31 Aug 2028']);
  insertDoc.run(u4, 'council_registration', 'Nisha_KNMC_Reg.pdf', 'seed_nisha_council.pdf', s4Doc1, '2028-08-31', 'Verified', 'Verified active registration.', JSON.stringify({ readable: true, documentType: 'Nursing Council Registration', extractedName: 'Nisha Menon', extractedDob: '', extractedRegNo: 'KNMC-RN-2018-77412', extractedExpiry: '2028-08-31', mismatches: [], summary: 'Valid active registration.' }));
  insertPolice.run(u4, 'PV-849204', 'Aundh, Pune', 'Thrissur, Kerala', 'Baner, Pune', '4 years', 'Chatushrungi Police Station', 'Verified', 'Verified PCC on file.', '2026-03-14 14:30:00');
  insertScreening.run(u4, JSON.stringify({ q1: 0, q2: 1, q3: 1, q4: 2, q5: 1, q6: 1, q7: 1, q8: 1 }), 100, 91, 'Strong', 'Warm & Clear', 'Low', JSON.stringify([]), 'High empathy and clear escalation workflow. Ready for Verified Badge practical assessment.', '2026-03-14 14:50:00');
  insertBadge.run(
    u4, 'Paid', 'MDK-PAY-502190', 'UPI (Verified Receipt)', '2026-03-27 09:40:00',
    '2026-04-04', '11:30 AM – 01:00 PM', 'Pune — Shivajinagar Clinical Assessment Hub', 'In-Person Centre Visit', 'Slot Booked',
    null, null, null, null, '', '',
    'In Progress', 'Standard Home Care', JSON.stringify([]),
    null, null
  );
  insertAudit.run('Compliance Desk', 'admin', u4, 'Application Approved', 'Approved profile; nurse scheduled ₹500 Verified Badge assessment.');

  // 5. Meera Joshi — Under Review (High Risk Flag example — ANM selecting ICU Ventilator)
  const u5 = Number(insertUser.run('Meera Joshi', 'meera.joshi@marutidreamkits.in', '9822011405', makeUnusableHash()).lastInsertRowid);
  insertProfile.run(
    u5, 'MDK-NUR-202605', 'Under Review', '', '', 1,
    '1999-04-10', 'Female', 'Dinesh Joshi', '9822011505',
    'Kothrud, Pune', 'Nashik, Maharashtra', 'Kothrud', 'Pune', 'Maharashtra', '411038', 18.5074, 73.8077,
    JSON.stringify(['Hindi', 'Marathi', 'English']),
    'ANM (Auxiliary Nurse Midwife)', 'Nashik School of Nursing', '2023', 'Maharashtra Nursing Council', 'MNC-ANM-2023-61209', '2027-12-31',
    2, 'City Care Clinic, Pune', 'ANM nurse supporting elder companionship, vital checks, and medication reminders.',
    JSON.stringify([
      { id: 'vital_signs', level: 'Intermediate' },
      { id: 'elderly_care', level: 'Intermediate' },
      { id: 'icu_ventilator', level: 'Advanced' },
    ]),
    JSON.stringify(['Elderly Home Care', 'ICU / Ventilator Home Care']), 1,
    'Part-time', JSON.stringify(['Day Shift (8h)']), 10, 'Kothrud, Karve Nagar, Warje.', '2026-04-10',
    '2026-03-28 10:05:00'
  );
  const s5Doc1 = createSampleUploadFile('seed_meera_council.pdf', 'MAHARASHTRA NURSING COUNCIL ANM', ['Name: Meera Joshi', 'Reg No: MNC-ANM-2023-61209', 'Valid Until: 31 Dec 2027']);
  insertDoc.run(u5, 'council_registration', 'Meera_ANM_Council.pdf', 'seed_meera_council.pdf', s5Doc1, '2027-12-31', 'Uploaded', '', JSON.stringify({ readable: true, documentType: 'Nursing Council Registration', extractedName: 'Meera Joshi', extractedDob: '', extractedRegNo: 'MNC-ANM-2023-61209', extractedExpiry: '2027-12-31', mismatches: [], summary: 'Valid ANM council registration.' }));
  insertPolice.run(u5, 'PV-849205', 'Kothrud, Pune', 'Nashik, Maharashtra', 'Nashik (2019-2024)', '1.5 years', 'Kothrud Police Station', 'Consent Submitted', 'Consent received; pending initiation.', '2026-03-28 10:15:00');
  insertScreening.run(u5, JSON.stringify({ q1: 0, q2: 1, q3: 1, q4: 2, q5: 1, q6: 0, q7: 1, q8: 1 }), 75, 72, 'Needs Review', 'Adequate', 'High', JSON.stringify(['Qualification vs Skill Mismatch: ANM qualification with 2 yrs experience selected Advanced ICU/Ventilator Management.', 'Scope-of-practice screening question answered incorrectly — requires Admin scope counselling before approval.']), 'High-priority Admin review needed: restrict approved services to basic elderly/vitals care and request skill correction.', '2026-03-28 10:25:00');
  insertAudit.run('Meera Joshi', 'nurse', u5, 'Application Submitted', 'Submitted application; AI advisory flagged scope mismatch for Admin review.');

  // Seed sample care duties (created by system/first admin placeholder — use u1 as creator until admin exists, or allow nullable created_by? Actually u1 works or let's seed duties referencing u1 and update cleanly)
  const insertDuty = db.prepare(`
    INSERT INTO duties (duty_code, title, care_type, locality, city, lat, lng, shift_type, start_date, duration_days, daily_payout, required_skills_json, require_verified_badge, care_notes, status, assigned_nurse_id, created_by)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const d1 = Number(insertDuty.run(
    'MDK-DUTY-401', 'Post-Knee Replacement Recovery Care', 'Post-Surgical Recovery',
    'Kothrud', 'Pune', 18.5074, 73.8077, '12-Hour Day (8 AM – 8 PM)', '2026-04-06', 14, 1600,
    JSON.stringify(['vital_signs', 'post_surgical', 'medication_mgmt']), 1,
    'Elderly patient recovering from unilateral knee replacement. Requires sterile dressing monitoring, vitals log, and safe ambulation support.',
    'Assigned', u1, u1
  ).lastInsertRowid);
  insertDuty.run(
    'MDK-DUTY-402', 'Senior Cardiac & Diabetes Home Monitoring', 'Elderly Home Care',
    'Baner', 'Pune', 18.559, 73.7868, 'Day Shift (8h)', '2026-04-08', 30, 1350,
    JSON.stringify(['vital_signs', 'elderly_care', 'medication_mgmt']), 0,
    'Retired senior living with family. Requires twice-daily BP/blood glucose checks, medication schedule adherence, and gentle walk assistance.',
    'Open', null, u1
  );
  insertDuty.run(
    'MDK-DUTY-403', 'Palliative & Bedridden Comfort Care', 'Palliative Care',
    'Aundh', 'Pune', 18.558, 73.8075, '12-Hour Day', '2026-04-10', 21, 1500,
    JSON.stringify(['vital_signs', 'palliative_care', 'ryles_tube']), 0,
    'Bedridden patient requiring 2-hourly positioning, pressure ulcer prevention, Ryles tube feeding hygiene, and family guidance.',
    'Open', null, u1
  );

  db.prepare(`
    INSERT INTO duty_offers (duty_id, nurse_id, distance_km, ai_match_score, ai_match_reason, status, nurse_note, admin_note)
    VALUES (?, ?, 4.8, 96, 'Verified B.Sc. Nurse within 4.8 km of Kothrud with Advanced post-surgical & vitals competency.', 'Confirmed', 'Available for full 14-day schedule.', 'Confirmed with family and nurse.')
  `).run(d1, u1);

  // Seed Nurse Community Posts (First name + City only, zero PII)
  const insertPost = db.prepare(`
    INSERT INTO community_posts (user_id, author_first_name, author_city, category, title, body, likes_count)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  const p1 = Number(insertPost.run(
    u1, 'Ananya', 'Pune', 'Nursing Tips',
    'Checklist I follow during the first 15 minutes of a post-surgical home visit',
    'Always start with thorough hand hygiene, review the discharge summary & doctor prescription side by side, log baseline vitals (BP, pulse, SpO2, temperature), and confirm emergency escalation contacts with the family before touching any dressing.',
    14
  ).lastInsertRowid);
  const p2 = Number(insertPost.run(
    u4, 'Nisha', 'Pune', 'Safety',
    'How to explain medication adherence calmly to worried elderly family members',
    'Families often feel anxious when a parent feels tired after starting a new prescription. Using a simple written morning/afternoon/night chart and reminding them that dose adjustments must always come from the treating doctor builds huge trust.',
    9
  ).lastInsertRowid);
  insertPost.run(
    u2, 'Kavita', 'Navi Mumbai', 'Training',
    'Preparing for the Maruti Dreamkits ₹500 Verified Badge practical assessment',
    'If you are booking your in-person assessment slot, carry your original nursing council registration, government ID, and revise handwashing steps, sterile tray setup, and red-flag vital sign escalation thresholds. Very structured and respectful process!',
    11
  );

  const insertComment = db.prepare(`
    INSERT INTO community_comments (post_id, user_id, author_first_name, author_city, body)
    VALUES (?, ?, ?, ?, ?)
  `);
  insertComment.run(p1, u4, 'Nisha', 'Pune', 'Reviewing the discharge summary before starting is such a helpful habit. It prevents confusion about night-time doses.');
  insertComment.run(p2, u1, 'Ananya', 'Pune', 'A printed colour-coded medication chart on the fridge has worked wonderfully for my elderly care families too.');
}
