import crypto from 'crypto';
import { db } from './connection';
import { hashPasswordSync } from '../utils/helpers';

export interface MigrationRecord {
  id: string;
  description: string;
  run: () => void;
}

function getTableColumns(tableName: string): Set<string> {
  const rows = db.prepare(`PRAGMA table_info(${tableName})`).all() as { name: string }[];
  return new Set(rows.map((r) => r.name));
}

function tableExists(tableName: string): boolean {
  const row = db
    .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = ?")
    .get(tableName) as { name: string } | undefined;
  return Boolean(row);
}

function addColumnIfMissing(tableName: string, columnName: string, definition: string): void {
  const cols = getTableColumns(tableName);
  if (!cols.has(columnName)) {
    db.exec(`ALTER TABLE ${tableName} ADD COLUMN ${columnName} ${definition}`);
  }
}

const MIGRATIONS: MigrationRecord[] = [
  {
    id: '001_initial_schema',
    description: 'Create core Maruti Dreamkits Nurse Portal tables if not present',
    run: () => {
      db.exec(`
        CREATE TABLE IF NOT EXISTS users (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          role TEXT NOT NULL CHECK(role IN ('nurse', 'admin', 'clinical_reviewer')),
          full_name TEXT NOT NULL,
          email TEXT NOT NULL UNIQUE,
          mobile TEXT NOT NULL UNIQUE,
          password_hash TEXT NOT NULL,
          is_verified_otp INTEGER NOT NULL DEFAULT 0,
          is_active INTEGER NOT NULL DEFAULT 1,
          last_login_at TEXT DEFAULT NULL,
          created_at TEXT NOT NULL DEFAULT (datetime('now'))
        );

        CREATE TABLE IF NOT EXISTS sessions (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          user_id INTEGER NOT NULL,
          token_hash TEXT NOT NULL UNIQUE,
          expires_at TEXT NOT NULL,
          last_seen_at TEXT DEFAULT NULL,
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
          attempts INTEGER NOT NULL DEFAULT 0,
          created_at TEXT NOT NULL DEFAULT (datetime('now'))
        );

        CREATE TABLE IF NOT EXISTS nurse_profiles (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          user_id INTEGER NOT NULL UNIQUE,
          application_id TEXT UNIQUE,
          application_status TEXT NOT NULL DEFAULT 'Draft'
            CHECK(application_status IN ('Draft', 'Incomplete', 'Submitted', 'Under Review', 'Correction Required', 'Approved', 'Rejected', 'Suspended')),
          verification_status TEXT NOT NULL DEFAULT 'Not Started'
            CHECK(verification_status IN ('Not Started', 'Pending', 'In Progress', 'Verified', 'Issue Found', 'Expired')),
          correction_reason TEXT DEFAULT '',
          admin_decision_reason TEXT DEFAULT '',
          credentials_locked INTEGER NOT NULL DEFAULT 0,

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

          qualification TEXT DEFAULT '',
          institution TEXT DEFAULT '',
          graduation_year TEXT DEFAULT '',
          council_name TEXT DEFAULT '',
          registration_number TEXT DEFAULT '',
          registration_expiry TEXT DEFAULT '',
          experience_years REAL DEFAULT 0,
          current_employer TEXT DEFAULT '',
          clinical_summary TEXT DEFAULT '',

          skills_json TEXT NOT NULL DEFAULT '[]',
          preferred_services_json TEXT NOT NULL DEFAULT '[]',
          high_risk_acknowledged INTEGER NOT NULL DEFAULT 0,

          availability_type TEXT DEFAULT 'Full-time',
          shift_preferences_json TEXT NOT NULL DEFAULT '[]',
          travel_radius_km INTEGER NOT NULL DEFAULT 10,
          service_area_notes TEXT DEFAULT '',
          available_from TEXT DEFAULT '',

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
          status TEXT NOT NULL DEFAULT 'Pending'
            CHECK(status IN ('Uploaded', 'Pending', 'In Progress', 'Verified', 'Rejected', 'Issue Found', 'Expired')),
          verification_status TEXT NOT NULL DEFAULT 'Pending'
            CHECK(verification_status IN ('Not Started', 'Pending', 'In Progress', 'Verified', 'Issue Found', 'Expired')),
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
          verification_status TEXT NOT NULL DEFAULT 'Not Started'
            CHECK(verification_status IN ('Not Started', 'Pending', 'In Progress', 'Verified', 'Issue Found', 'Expired')),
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
          status TEXT NOT NULL DEFAULT 'Offer Received'
            CHECK(status IN (
              'Submitted', 'Under Review', 'Shortlisted', 'Not Selected', 'Withdrawn',
              'Offer Received', 'Accepted', 'Declined', 'Assignment Confirmed',
              'Pending', 'Clarification Requested', 'Confirmed'
            )),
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
          created_at TEXT NOT NULL DEFAULT (datetime('now')),
          FOREIGN KEY (actor_id) REFERENCES users(id) ON DELETE SET NULL,
          FOREIGN KEY (target_nurse_id) REFERENCES users(id) ON DELETE SET NULL
        );
      `);
    },
  },
  {
    id: '002_roles_standardized_statuses_and_fks',
    description:
      'Safely upgrade existing tables to support clinical_reviewer role, standardized Profile/Verification/Application statuses, session/OTP hardening, and audit_logs FKs while preserving all records',
    run: () => {
      db.pragma('foreign_keys = OFF');
      try {
        const tx = db.transaction(() => {
          // 1. Upgrade users table if clinical_reviewer CHECK or is_active/last_login_at missing
          const usersCols = getTableColumns('users');
          const usersSqlRow = db
            .prepare("SELECT sql FROM sqlite_master WHERE type='table' AND name='users'")
            .get() as { sql: string } | undefined;
          const needsUsersRebuild =
            !usersCols.has('is_active') ||
            !usersCols.has('last_login_at') ||
            !(usersSqlRow?.sql || '').includes('clinical_reviewer');

          if (needsUsersRebuild) {
            db.exec(`
              CREATE TABLE users_new (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                role TEXT NOT NULL CHECK(role IN ('nurse', 'admin', 'clinical_reviewer')),
                full_name TEXT NOT NULL,
                email TEXT NOT NULL UNIQUE,
                mobile TEXT NOT NULL UNIQUE,
                password_hash TEXT NOT NULL,
                is_verified_otp INTEGER NOT NULL DEFAULT 0,
                is_active INTEGER NOT NULL DEFAULT 1,
                last_login_at TEXT DEFAULT NULL,
                created_at TEXT NOT NULL DEFAULT (datetime('now'))
              );
            `);
            const isActiveExpr = usersCols.has('is_active') ? 'is_active' : '1';
            const lastLoginExpr = usersCols.has('last_login_at') ? 'last_login_at' : 'NULL';
            db.exec(`
              INSERT INTO users_new (id, role, full_name, email, mobile, password_hash, is_verified_otp, is_active, last_login_at, created_at)
              SELECT id, role, full_name, email, mobile, password_hash, is_verified_otp, ${isActiveExpr}, ${lastLoginExpr}, created_at
              FROM users;
              DROP TABLE users;
              ALTER TABLE users_new RENAME TO users;
            `);
          }

          // 2. Upgrade sessions & otp_codes
          const sessionCols = getTableColumns('sessions');
          if (!sessionCols.has('last_seen_at')) {
            db.exec('ALTER TABLE sessions ADD COLUMN last_seen_at TEXT DEFAULT NULL;');
          }
          const otpCols = getTableColumns('otp_codes');
          if (!otpCols.has('attempts')) {
            db.exec('ALTER TABLE otp_codes ADD COLUMN attempts INTEGER NOT NULL DEFAULT 0;');
          }

          // 3. Upgrade nurse_profiles for all 8 Profile statuses + verification_status
          const profileCols = getTableColumns('nurse_profiles');
          const profileSqlRow = db
            .prepare("SELECT sql FROM sqlite_master WHERE type='table' AND name='nurse_profiles'")
            .get() as { sql: string } | undefined;
          const needsProfileRebuild =
            !profileCols.has('verification_status') ||
            !(profileSqlRow?.sql || '').includes("'Incomplete'") ||
            !(profileSqlRow?.sql || '').includes("'Submitted'");

          if (needsProfileRebuild) {
            db.exec(`
              CREATE TABLE nurse_profiles_new (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL UNIQUE,
                application_id TEXT UNIQUE,
                application_status TEXT NOT NULL DEFAULT 'Draft'
                  CHECK(application_status IN ('Draft', 'Incomplete', 'Submitted', 'Under Review', 'Correction Required', 'Approved', 'Rejected', 'Suspended')),
                verification_status TEXT NOT NULL DEFAULT 'Not Started'
                  CHECK(verification_status IN ('Not Started', 'Pending', 'In Progress', 'Verified', 'Issue Found', 'Expired')),
                correction_reason TEXT DEFAULT '',
                admin_decision_reason TEXT DEFAULT '',
                credentials_locked INTEGER NOT NULL DEFAULT 0,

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

                qualification TEXT DEFAULT '',
                institution TEXT DEFAULT '',
                graduation_year TEXT DEFAULT '',
                council_name TEXT DEFAULT '',
                registration_number TEXT DEFAULT '',
                registration_expiry TEXT DEFAULT '',
                experience_years REAL DEFAULT 0,
                current_employer TEXT DEFAULT '',
                clinical_summary TEXT DEFAULT '',

                skills_json TEXT NOT NULL DEFAULT '[]',
                preferred_services_json TEXT NOT NULL DEFAULT '[]',
                high_risk_acknowledged INTEGER NOT NULL DEFAULT 0,

                availability_type TEXT DEFAULT 'Full-time',
                shift_preferences_json TEXT NOT NULL DEFAULT '[]',
                travel_radius_km INTEGER NOT NULL DEFAULT 10,
                service_area_notes TEXT DEFAULT '',
                available_from TEXT DEFAULT '',

                health_declaration INTEGER NOT NULL DEFAULT 0,
                conduct_declaration INTEGER NOT NULL DEFAULT 0,
                authenticity_declaration INTEGER NOT NULL DEFAULT 0,
                privacy_declaration INTEGER NOT NULL DEFAULT 0,

                submitted_at TEXT DEFAULT NULL,
                updated_at TEXT NOT NULL DEFAULT (datetime('now')),
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
              );
            `);
            const verifExpr = profileCols.has('verification_status')
              ? 'verification_status'
              : `CASE
                   WHEN application_status = 'Approved' THEN 'Verified'
                   WHEN application_status = 'Correction Required' THEN 'Issue Found'
                   WHEN application_status IN ('Under Review', 'Submitted') THEN 'In Progress'
                   ELSE 'Not Started'
                 END`;

            db.exec(`
              INSERT INTO nurse_profiles_new (
                id, user_id, application_id, application_status, verification_status,
                correction_reason, admin_decision_reason, credentials_locked,
                photo_file_name, photo_mime, dob, gender, emergency_contact_name, emergency_contact_phone,
                current_address, permanent_address, locality, city, state, pincode, lat, lng, languages_json,
                qualification, institution, graduation_year, council_name, registration_number, registration_expiry,
                experience_years, current_employer, clinical_summary,
                skills_json, preferred_services_json, high_risk_acknowledged,
                availability_type, shift_preferences_json, travel_radius_km, service_area_notes, available_from,
                health_declaration, conduct_declaration, authenticity_declaration, privacy_declaration,
                submitted_at, updated_at
              )
              SELECT
                id, user_id, application_id, application_status, ${verifExpr},
                correction_reason, admin_decision_reason, credentials_locked,
                photo_file_name, photo_mime, dob, gender, emergency_contact_name, emergency_contact_phone,
                current_address, permanent_address, locality, city, state, pincode, lat, lng, languages_json,
                qualification, institution, graduation_year, council_name, registration_number, registration_expiry,
                experience_years, current_employer, clinical_summary,
                skills_json, preferred_services_json, high_risk_acknowledged,
                availability_type, shift_preferences_json, travel_radius_km, service_area_notes, available_from,
                health_declaration, conduct_declaration, authenticity_declaration, privacy_declaration,
                submitted_at, updated_at
              FROM nurse_profiles;
              DROP TABLE nurse_profiles;
              ALTER TABLE nurse_profiles_new RENAME TO nurse_profiles;
            `);
          }

          // 4. Upgrade nurse_documents for standardized verification_status
          const docCols = getTableColumns('nurse_documents');
          const docSqlRow = db
            .prepare("SELECT sql FROM sqlite_master WHERE type='table' AND name='nurse_documents'")
            .get() as { sql: string } | undefined;
          const needsDocsRebuild =
            !docCols.has('verification_status') || !(docSqlRow?.sql || '').includes("'Issue Found'");

          if (needsDocsRebuild) {
            db.exec(`
              CREATE TABLE nurse_documents_new (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                doc_type TEXT NOT NULL,
                original_name TEXT NOT NULL,
                stored_name TEXT NOT NULL,
                mime_type TEXT NOT NULL,
                file_size INTEGER NOT NULL,
                expiry_date TEXT DEFAULT '',
                status TEXT NOT NULL DEFAULT 'Pending'
                  CHECK(status IN ('Uploaded', 'Pending', 'In Progress', 'Verified', 'Rejected', 'Issue Found', 'Expired')),
                verification_status TEXT NOT NULL DEFAULT 'Pending'
                  CHECK(verification_status IN ('Not Started', 'Pending', 'In Progress', 'Verified', 'Issue Found', 'Expired')),
                admin_comment TEXT DEFAULT '',
                ai_ocr_json TEXT DEFAULT NULL,
                uploaded_at TEXT NOT NULL DEFAULT (datetime('now')),
                updated_at TEXT NOT NULL DEFAULT (datetime('now')),
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
              );
            `);
            const docVerifExpr = docCols.has('verification_status')
              ? 'verification_status'
              : `CASE
                   WHEN status = 'Verified' THEN 'Verified'
                   WHEN status = 'Expired' THEN 'Expired'
                   WHEN status IN ('Rejected', 'Issue Found') THEN 'Issue Found'
                   WHEN status = 'In Progress' THEN 'In Progress'
                   ELSE 'Pending'
                 END`;
            db.exec(`
              INSERT INTO nurse_documents_new (
                id, user_id, doc_type, original_name, stored_name, mime_type, file_size,
                expiry_date, status, verification_status, admin_comment, ai_ocr_json, uploaded_at, updated_at
              )
              SELECT
                id, user_id, doc_type, original_name, stored_name, mime_type, file_size,
                expiry_date, status, ${docVerifExpr}, admin_comment, ai_ocr_json, uploaded_at, updated_at
              FROM nurse_documents;
              DROP TABLE nurse_documents;
              ALTER TABLE nurse_documents_new RENAME TO nurse_documents;
            `);
          }

          // 5. Upgrade police_verifications with standardized verification_status
          const policeCols = getTableColumns('police_verifications');
          if (!policeCols.has('verification_status')) {
            db.exec(`
              ALTER TABLE police_verifications
              ADD COLUMN verification_status TEXT NOT NULL DEFAULT 'Not Started';
              UPDATE police_verifications
              SET verification_status = CASE
                WHEN status = 'Verified' THEN 'Verified'
                WHEN status = 'Failed' THEN 'Issue Found'
                WHEN status IN ('Initiated', 'Pending Clearance') THEN 'In Progress'
                WHEN status = 'Consent Submitted' THEN 'Pending'
                ELSE 'Not Started'
              END;
            `);
          }

          // 6. Upgrade duty_offers to standardized Application statuses & migrate legacy statuses cleanly
          const offersSqlRow = db
            .prepare("SELECT sql FROM sqlite_master WHERE type='table' AND name='duty_offers'")
            .get() as { sql: string } | undefined;
          if (!(offersSqlRow?.sql || '').includes("'Assignment Confirmed'")) {
            db.exec(`
              CREATE TABLE duty_offers_new (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                duty_id INTEGER NOT NULL,
                nurse_id INTEGER NOT NULL,
                distance_km REAL DEFAULT NULL,
                ai_match_score INTEGER DEFAULT NULL,
                ai_match_reason TEXT DEFAULT '',
                status TEXT NOT NULL DEFAULT 'Offer Received'
                  CHECK(status IN (
                    'Submitted', 'Under Review', 'Shortlisted', 'Not Selected', 'Withdrawn',
                    'Offer Received', 'Accepted', 'Declined', 'Assignment Confirmed',
                    'Pending', 'Clarification Requested', 'Confirmed'
                  )),
                nurse_note TEXT DEFAULT '',
                admin_note TEXT DEFAULT '',
                created_at TEXT NOT NULL DEFAULT (datetime('now')),
                updated_at TEXT NOT NULL DEFAULT (datetime('now')),
                UNIQUE(duty_id, nurse_id),
                FOREIGN KEY (duty_id) REFERENCES duties(id) ON DELETE CASCADE,
                FOREIGN KEY (nurse_id) REFERENCES users(id) ON DELETE CASCADE
              );
              INSERT INTO duty_offers_new (
                id, duty_id, nurse_id, distance_km, ai_match_score, ai_match_reason,
                status, nurse_note, admin_note, created_at, updated_at
              )
              SELECT
                id, duty_id, nurse_id, distance_km, ai_match_score, ai_match_reason,
                CASE
                  WHEN status = 'Pending' THEN 'Offer Received'
                  WHEN status = 'Confirmed' THEN 'Assignment Confirmed'
                  ELSE status
                END,
                nurse_note, admin_note, created_at, updated_at
              FROM duty_offers;
              DROP TABLE duty_offers;
              ALTER TABLE duty_offers_new RENAME TO duty_offers;
            `);
          }

          // 7. Upgrade audit_logs to add proper foreign keys (ON DELETE SET NULL)
          const auditSqlRow = db
            .prepare("SELECT sql FROM sqlite_master WHERE type='table' AND name='audit_logs'")
            .get() as { sql: string } | undefined;
          if (!(auditSqlRow?.sql || '').includes('FOREIGN KEY')) {
            db.exec(`
              CREATE TABLE audit_logs_new (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                actor_id INTEGER DEFAULT NULL,
                actor_name TEXT NOT NULL,
                actor_role TEXT NOT NULL,
                target_nurse_id INTEGER DEFAULT NULL,
                action TEXT NOT NULL,
                reason TEXT DEFAULT '',
                metadata_json TEXT DEFAULT '{}',
                created_at TEXT NOT NULL DEFAULT (datetime('now')),
                FOREIGN KEY (actor_id) REFERENCES users(id) ON DELETE SET NULL,
                FOREIGN KEY (target_nurse_id) REFERENCES users(id) ON DELETE SET NULL
              );
              INSERT INTO audit_logs_new (id, actor_id, actor_name, actor_role, target_nurse_id, action, reason, metadata_json, created_at)
              SELECT
                a.id,
                CASE WHEN a.actor_id IN (SELECT id FROM users) THEN a.actor_id ELSE NULL END,
                a.actor_name,
                a.actor_role,
                CASE WHEN a.target_nurse_id IN (SELECT id FROM users) THEN a.target_nurse_id ELSE NULL END,
                a.action,
                a.reason,
                a.metadata_json,
                a.created_at
              FROM audit_logs a;
              DROP TABLE audit_logs;
              ALTER TABLE audit_logs_new RENAME TO audit_logs;
            `);
          }
        });
        tx();
      } finally {
        db.pragma('foreign_keys = ON');
      }

      const fkViolations = db.pragma('foreign_key_check') as unknown[];
      if (fkViolations.length > 0) {
        throw new Error(`Foreign key integrity check failed after migration 002: ${JSON.stringify(fkViolations)}`);
      }
    },
  },
  {
    id: '003_indexes_and_clinical_reviewer',
    description: 'Create performance indexes on core tables and ensure default sample Clinical Reviewer exists',
    run: () => {
      db.exec(`
        CREATE INDEX IF NOT EXISTS idx_users_role_active ON users(role, is_active);
        CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON sessions(user_id);
        CREATE INDEX IF NOT EXISTS idx_sessions_expires_at ON sessions(expires_at);
        CREATE INDEX IF NOT EXISTS idx_otp_email_consumed ON otp_codes(email, consumed);
        CREATE INDEX IF NOT EXISTS idx_profiles_status ON nurse_profiles(application_status);
        CREATE INDEX IF NOT EXISTS idx_profiles_verification ON nurse_profiles(verification_status);
        CREATE INDEX IF NOT EXISTS idx_profiles_city ON nurse_profiles(city);
        CREATE INDEX IF NOT EXISTS idx_documents_user_type ON nurse_documents(user_id, doc_type);
        CREATE INDEX IF NOT EXISTS idx_documents_verif_status ON nurse_documents(verification_status);
        CREATE INDEX IF NOT EXISTS idx_police_status ON police_verifications(status);
        CREATE INDEX IF NOT EXISTS idx_badge_status ON badge_applications(badge_status, assessment_status);
        CREATE INDEX IF NOT EXISTS idx_duties_status ON duties(status, city);
        CREATE INDEX IF NOT EXISTS idx_duty_offers_nurse_status ON duty_offers(nurse_id, status);
        CREATE INDEX IF NOT EXISTS idx_duty_offers_duty_status ON duty_offers(duty_id, status);
        CREATE INDEX IF NOT EXISTS idx_notifications_user_read ON notifications(user_id, is_read);
        CREATE INDEX IF NOT EXISTS idx_audit_target_created ON audit_logs(target_nurse_id, created_at DESC);
        CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_logs(created_at DESC);
      `);

      // Seed a sample Clinical Reviewer account if none exists yet (uses random unreachable password hash; preview login or Admin password reset can activate)
      if (tableExists('users')) {
        const reviewerExists = (
          db.prepare("SELECT COUNT(*) as c FROM users WHERE role = 'clinical_reviewer'").get() as { c: number }
        ).c;
        if (reviewerExists === 0) {
          const unusableHash = hashPasswordSync(crypto.randomBytes(24).toString('hex'));
          db.prepare(
            `INSERT OR IGNORE INTO users (role, full_name, email, mobile, password_hash, is_verified_otp, is_active)
             VALUES ('clinical_reviewer', 'Sr. Madhuri Joshi (RN)', 'madhuri.reviewer@marutidreamkits.in', '9822011490', ?, 1, 1)`
          ).run(unusableHash);
        }
      }
    },
  },
  {
    id: '004_enhanced_onboarding_skills_badge_and_risk_rules',
    description:
      'Add structured nurse_skills, document_versions re-upload history, 6-status police verification, screening reviewer fields, 10-status badge workflow with payment verification, platform_settings, and risk-based verification_rules',
    run: () => {
      db.pragma('foreign_keys = OFF');
      try {
        const tx = db.transaction(() => {
          // 1. Extend nurse_profiles with personal/professional/work-preference/re-review/clinical-recommendation fields
          const profileCols = getTableColumns('nurse_profiles');
          const addProfileCol = (name: string, ddl: string) => {
            if (!profileCols.has(name)) {
              db.exec(`ALTER TABLE nurse_profiles ADD COLUMN ${name} ${ddl};`);
            }
          };
          addProfileCol('preferred_language', "TEXT DEFAULT 'English'");
          addProfileCol('previous_employment', "TEXT DEFAULT ''");
          addProfileCol('care_engagement_mode', "TEXT DEFAULT 'Both'");
          addProfileCol('duty_duration_preference', "TEXT DEFAULT 'Both'");
          addProfileCol('preferred_working_days_json', `TEXT NOT NULL DEFAULT '["Mon","Tue","Wed","Thu","Fri","Sat"]'`);
          addProfileCol('expected_compensation_daily', 'INTEGER DEFAULT NULL');
          addProfileCol('expected_compensation_monthly', 'INTEGER DEFAULT NULL');
          addProfileCol('re_review_required', 'INTEGER NOT NULL DEFAULT 0');
          addProfileCol('re_review_reason', "TEXT DEFAULT ''");
          addProfileCol('clinical_recommendation', "TEXT DEFAULT 'Pending'");
          addProfileCol('clinical_recommendation_notes', "TEXT DEFAULT ''");
          addProfileCol('clinical_reviewed_by', 'INTEGER DEFAULT NULL');
          addProfileCol('clinical_reviewed_at', 'TEXT DEFAULT NULL');
          addProfileCol('subscription_status', "TEXT DEFAULT 'Standard Free Portal'");

          // 2. Create normalized nurse_skills table & backfill from nurse_profiles.skills_json
          db.exec(`
            CREATE TABLE IF NOT EXISTS nurse_skills (
              id INTEGER PRIMARY KEY AUTOINCREMENT,
              user_id INTEGER NOT NULL,
              skill_id TEXT NOT NULL,
              self_declared_level TEXT NOT NULL DEFAULT 'Intermediate',
              experience_duration TEXT DEFAULT '',
              cases_handled TEXT DEFAULT '',
              supporting_evidence TEXT DEFAULT '',
              assessment_status TEXT NOT NULL DEFAULT 'Self-Declared'
                CHECK(assessment_status IN ('Self-Declared', 'Under Clinical Review', 'Competent', 'Training Recommended', 'Not Competent')),
              reviewer_remarks TEXT DEFAULT '',
              reviewed_by INTEGER DEFAULT NULL,
              reviewed_at TEXT DEFAULT NULL,
              created_at TEXT NOT NULL DEFAULT (datetime('now')),
              updated_at TEXT NOT NULL DEFAULT (datetime('now')),
              UNIQUE(user_id, skill_id),
              FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
              FOREIGN KEY (reviewed_by) REFERENCES users(id) ON DELETE SET NULL
            );
          `);

          const existingProfiles = db
            .prepare('SELECT user_id, skills_json, experience_years, application_status FROM nurse_profiles')
            .all() as { user_id: number; skills_json: string; experience_years: number; application_status: string }[];
          const upsertSkill = db.prepare(`
            INSERT OR IGNORE INTO nurse_skills (
              user_id, skill_id, self_declared_level, experience_duration, assessment_status
            ) VALUES (?, ?, ?, ?, ?)
          `);
          for (const p of existingProfiles) {
            let parsed: { id: string; level?: string }[] = [];
            try {
              parsed = JSON.parse(p.skills_json || '[]');
            } catch {
              parsed = [];
            }
            for (const s of parsed) {
              if (!s?.id) continue;
              const expDur = p.experience_years ? `${p.experience_years} yrs` : '';
              upsertSkill.run(p.user_id, s.id, s.level || 'Intermediate', expDur, 'Self-Declared');
            }
          }

          // 3. Extend nurse_documents with file_reference & create document_versions table
          const docCols = getTableColumns('nurse_documents');
          if (!docCols.has('file_reference')) {
            db.exec("ALTER TABLE nurse_documents ADD COLUMN file_reference TEXT DEFAULT '';");
          }
          db.exec(`
            UPDATE nurse_documents
            SET file_reference = 'MDK-DOC-' || (10000 + id)
            WHERE file_reference IS NULL OR file_reference = '';

            CREATE TABLE IF NOT EXISTS document_versions (
              id INTEGER PRIMARY KEY AUTOINCREMENT,
              document_id INTEGER NOT NULL,
              user_id INTEGER NOT NULL,
              doc_type TEXT NOT NULL,
              file_reference TEXT DEFAULT '',
              original_name TEXT NOT NULL,
              stored_name TEXT NOT NULL,
              mime_type TEXT NOT NULL,
              file_size INTEGER NOT NULL,
              expiry_date TEXT DEFAULT '',
              previous_status TEXT NOT NULL DEFAULT 'Pending',
              previous_admin_comment TEXT DEFAULT '',
              uploaded_at TEXT NOT NULL,
              replaced_at TEXT NOT NULL DEFAULT (datetime('now')),
              FOREIGN KEY (document_id) REFERENCES nurse_documents(id) ON DELETE CASCADE,
              FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
            );
          `);

          // 4. Rebuild police_verifications for 6 standardized statuses + consent_date, supporting_evidence, reviewer_remarks
          const policeCols = getTableColumns('police_verifications');
          const policeSqlRow = db
            .prepare("SELECT sql FROM sqlite_master WHERE type='table' AND name='police_verifications'")
            .get() as { sql: string } | undefined;
          const needsPoliceRebuild =
            !policeCols.has('reviewer_remarks') ||
            !(policeSqlRow?.sql || '').includes('Additional Information Required');

          if (needsPoliceRebuild) {
            db.exec(`
              CREATE TABLE police_verifications_new (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL UNIQUE,
                reference_id TEXT UNIQUE,
                consent_given INTEGER NOT NULL DEFAULT 0,
                consent_date TEXT DEFAULT NULL,
                current_address TEXT DEFAULT '',
                permanent_address TEXT DEFAULT '',
                previous_address TEXT DEFAULT '',
                residence_duration TEXT DEFAULT '',
                police_station TEXT DEFAULT '',
                supporting_evidence TEXT DEFAULT '',
                status TEXT NOT NULL DEFAULT 'Not Started'
                  CHECK(status IN ('Not Started', 'Consent Submitted', 'In Progress', 'Verified', 'Issue Found', 'Additional Information Required')),
                verification_status TEXT NOT NULL DEFAULT 'Not Started'
                  CHECK(verification_status IN ('Not Started', 'Pending', 'In Progress', 'Verified', 'Issue Found', 'Expired')),
                reviewer_remarks TEXT DEFAULT '',
                admin_internal_notes TEXT DEFAULT '',
                submitted_at TEXT DEFAULT NULL,
                updated_at TEXT NOT NULL DEFAULT (datetime('now')),
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
              );
            `);
            const consentDateExpr = policeCols.has('consent_date') ? 'consent_date' : 'submitted_at';
            const supportEvExpr = policeCols.has('supporting_evidence') ? 'supporting_evidence' : "''";
            const reviewerRemExpr = policeCols.has('reviewer_remarks') ? 'reviewer_remarks' : "''";
            db.exec(`
              INSERT INTO police_verifications_new (
                id, user_id, reference_id, consent_given, consent_date,
                current_address, permanent_address, previous_address, residence_duration, police_station,
                supporting_evidence, status, verification_status, reviewer_remarks, admin_internal_notes,
                submitted_at, updated_at
              )
              SELECT
                id, user_id, reference_id, consent_given, ${consentDateExpr},
                current_address, permanent_address, previous_address, residence_duration, police_station,
                ${supportEvExpr},
                CASE
                  WHEN status IN ('Initiated', 'Pending Clearance') THEN 'In Progress'
                  WHEN status = 'Failed' THEN 'Issue Found'
                  WHEN status IN ('Not Started', 'Consent Submitted', 'In Progress', 'Verified', 'Issue Found', 'Additional Information Required') THEN status
                  ELSE 'Not Started'
                END,
                CASE
                  WHEN status = 'Verified' THEN 'Verified'
                  WHEN status IN ('Failed', 'Issue Found', 'Additional Information Required') THEN 'Issue Found'
                  WHEN status IN ('Initiated', 'Pending Clearance', 'In Progress') THEN 'In Progress'
                  WHEN status = 'Consent Submitted' THEN 'Pending'
                  ELSE 'Not Started'
                END,
                ${reviewerRemExpr},
                admin_internal_notes,
                submitted_at,
                updated_at
              FROM police_verifications;
              DROP TABLE police_verifications;
              ALTER TABLE police_verifications_new RENAME TO police_verifications;
            `);
          }

          // 5. Extend ai_screenings with knowledge gaps & human reviewer fields
          const screenCols = getTableColumns('ai_screenings');
          const addScreenCol = (name: string, ddl: string) => {
            if (!screenCols.has(name)) {
              db.exec(`ALTER TABLE ai_screenings ADD COLUMN ${name} ${ddl};`);
            }
          };
          addScreenCol('knowledge_gaps_json', "TEXT NOT NULL DEFAULT '[]'");
          addScreenCol('reviewer_status', "TEXT NOT NULL DEFAULT 'Pending Human Review'");
          addScreenCol('reviewer_remarks', "TEXT DEFAULT ''");
          addScreenCol('further_action_required', "TEXT DEFAULT ''");
          addScreenCol('reviewed_by', 'INTEGER DEFAULT NULL');
          addScreenCol('reviewed_at', 'TEXT DEFAULT NULL');

          // 6. Rebuild badge_applications for 10 standardized badge statuses + payment verification workflow
          const badgeCols = getTableColumns('badge_applications');
          const badgeSqlRow = db
            .prepare("SELECT sql FROM sqlite_master WHERE type='table' AND name='badge_applications'")
            .get() as { sql: string } | undefined;
          const needsBadgeRebuild =
            !badgeCols.has('payment_verified') ||
            !(badgeSqlRow?.sql || '').includes('Assessment Booking Required');

          if (needsBadgeRebuild) {
            db.exec(`
              CREATE TABLE badge_applications_new (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL UNIQUE,
                payment_status TEXT NOT NULL DEFAULT 'Not Paid'
                  CHECK(payment_status IN ('Not Paid', 'Pending Verification', 'Paid', 'Rejected')),
                fee_amount INTEGER NOT NULL DEFAULT 500,
                validity_days INTEGER NOT NULL DEFAULT 365,
                receipt_number TEXT DEFAULT '',
                transaction_ref TEXT DEFAULT '',
                payment_method TEXT DEFAULT '',
                receipt_file_name TEXT DEFAULT '',
                receipt_original_name TEXT DEFAULT '',
                receipt_mime TEXT DEFAULT '',
                paid_at TEXT DEFAULT NULL,
                payment_verified INTEGER NOT NULL DEFAULT 0,
                payment_verified_by INTEGER DEFAULT NULL,
                payment_verified_at TEXT DEFAULT NULL,
                payment_rejection_reason TEXT DEFAULT '',
                slot_date TEXT DEFAULT '',
                slot_time TEXT DEFAULT '',
                assessment_centre TEXT DEFAULT '',
                assessment_mode TEXT DEFAULT 'In-Person Centre Visit',
                assessment_status TEXT NOT NULL DEFAULT 'Not Started'
                  CHECK(assessment_status IN ('Not Started', 'Slot Booked', 'Under Assessment', 'Completed - Passed', 'Completed - Retest Needed', 'Failed')),
                score_knowledge INTEGER DEFAULT NULL,
                score_practical INTEGER DEFAULT NULL,
                score_communication INTEGER DEFAULT NULL,
                score_safety INTEGER DEFAULT NULL,
                assessor_name TEXT DEFAULT '',
                assessor_notes TEXT DEFAULT '',
                badge_status TEXT NOT NULL DEFAULT 'Not Available'
                  CHECK(badge_status IN (
                    'Not Available', 'Available', 'Payment Pending',
                    'Assessment Booking Required', 'Assessment Scheduled',
                    'Under Assessment', 'Verified', 'Not Approved', 'Expired', 'Suspended'
                  )),
                verification_level TEXT DEFAULT 'Standard Home Care',
                approved_services_json TEXT NOT NULL DEFAULT '[]',
                badge_issued_at TEXT DEFAULT NULL,
                badge_expires_at TEXT DEFAULT NULL,
                updated_at TEXT NOT NULL DEFAULT (datetime('now')),
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
                FOREIGN KEY (payment_verified_by) REFERENCES users(id) ON DELETE SET NULL
              );
            `);
            db.exec(`
              INSERT INTO badge_applications_new (
                id, user_id, payment_status, fee_amount, validity_days,
                receipt_number, transaction_ref, payment_method, paid_at,
                payment_verified, payment_verified_at,
                slot_date, slot_time, assessment_centre, assessment_mode, assessment_status,
                score_knowledge, score_practical, score_communication, score_safety,
                assessor_name, assessor_notes, badge_status, verification_level, approved_services_json,
                badge_issued_at, badge_expires_at, updated_at
              )
              SELECT
                b.id, b.user_id, b.payment_status, b.fee_amount, 365,
                b.receipt_number, b.receipt_number, b.payment_method, b.paid_at,
                CASE WHEN b.payment_status = 'Paid' THEN 1 ELSE 0 END,
                CASE WHEN b.payment_status = 'Paid' THEN COALESCE(b.paid_at, datetime('now')) ELSE NULL END,
                b.slot_date, b.slot_time, b.assessment_centre, b.assessment_mode, b.assessment_status,
                b.score_knowledge, b.score_practical, b.score_communication, b.score_safety,
                b.assessor_name, b.assessor_notes,
                CASE
                  WHEN b.badge_status = 'Verified' THEN 'Verified'
                  WHEN b.badge_status = 'Expired' THEN 'Expired'
                  WHEN b.badge_status = 'Revoked' THEN 'Suspended'
                  WHEN b.badge_status = 'In Progress' AND COALESCE(b.slot_date, '') != '' THEN 'Assessment Scheduled'
                  WHEN b.badge_status = 'In Progress' AND b.payment_status = 'Paid' THEN 'Assessment Booking Required'
                  WHEN b.badge_status = 'In Progress' THEN 'Payment Pending'
                  WHEN b.badge_status IN ('Not Available', 'Available', 'Payment Pending', 'Assessment Booking Required', 'Assessment Scheduled', 'Under Assessment', 'Not Approved', 'Suspended') THEN b.badge_status
                  WHEN (SELECT p.application_status FROM nurse_profiles p WHERE p.user_id = b.user_id) = 'Approved' THEN 'Available'
                  ELSE 'Not Available'
                END,
                b.verification_level, b.approved_services_json,
                b.badge_issued_at, b.badge_expires_at, b.updated_at
              FROM badge_applications b;
              DROP TABLE badge_applications;
              ALTER TABLE badge_applications_new RENAME TO badge_applications;
            `);
          }

          // 7. Create platform_settings table (configurable fee & validity)
          db.exec(`
            CREATE TABLE IF NOT EXISTS platform_settings (
              key TEXT PRIMARY KEY,
              value TEXT NOT NULL,
              updated_by INTEGER DEFAULT NULL,
              updated_at TEXT NOT NULL DEFAULT (datetime('now')),
              FOREIGN KEY (updated_by) REFERENCES users(id) ON DELETE SET NULL
            );
            INSERT OR IGNORE INTO platform_settings (key, value) VALUES ('verified_badge_fee_inr', '500');
            INSERT OR IGNORE INTO platform_settings (key, value) VALUES ('verified_badge_validity_days', '365');
          `);

          // 8. Create risk-based verification_rules table & seed sensible defaults
          db.exec(`
            CREATE TABLE IF NOT EXISTS verification_rules (
              id INTEGER PRIMARY KEY AUTOINCREMENT,
              entity_type TEXT NOT NULL CHECK(entity_type IN ('skill', 'duty_category')),
              entity_key TEXT NOT NULL,
              display_name TEXT NOT NULL,
              risk_level TEXT NOT NULL DEFAULT 'Low' CHECK(risk_level IN ('Low', 'Medium', 'High')),
              requires_verified_badge INTEGER NOT NULL DEFAULT 0,
              min_qualification TEXT DEFAULT 'Any',
              min_experience_years REAL NOT NULL DEFAULT 0,
              requires_skill_evidence INTEGER NOT NULL DEFAULT 0,
              requires_competency_assessment INTEGER NOT NULL DEFAULT 0,
              requires_council_registration INTEGER NOT NULL DEFAULT 0,
              requires_police_verified INTEGER NOT NULL DEFAULT 0,
              notes TEXT DEFAULT '',
              updated_by INTEGER DEFAULT NULL,
              updated_at TEXT NOT NULL DEFAULT (datetime('now')),
              UNIQUE(entity_type, entity_key),
              FOREIGN KEY (updated_by) REFERENCES users(id) ON DELETE SET NULL
            );
          `);

          const defaultRules: Array<[string, string, string, string, number, string, number, number, number, number, number, string]> = [
            ['skill', 'general_patient_care', 'General Patient Care', 'Low', 0, 'Any', 0, 0, 0, 0, 0, 'Standard baseline approval sufficient; Verified Badge optional.'],
            ['skill', 'elderly_care', 'Elderly Care', 'Low', 0, 'Any', 0, 0, 0, 0, 0, 'Standard baseline approval sufficient; Verified Badge optional.'],
            ['skill', 'bedridden_care', 'Bedridden Patient Care', 'Low', 0, 'Any', 0.5, 0, 0, 0, 0, 'Safe positioning and hygiene orientation recommended.'],
            ['skill', 'vital_signs', 'Vital Signs Monitoring', 'Low', 0, 'Any', 0, 0, 0, 0, 0, 'Baseline vitals monitoring covered in safety screening.'],
            ['skill', 'nebulisation', 'Nebulisation', 'Medium', 0, 'ANM / GNM / B.Sc.', 1, 0, 0, 0, 0, 'Requires medication dosage and respiratory escalation awareness.'],
            ['skill', 'wound_dressing', 'Wound and Dressing Care', 'Medium', 0, 'GNM / B.Sc.', 1, 1, 0, 0, 0, 'Sterile technique verification recommended before complex dressings.'],
            ['skill', 'post_surgical', 'Post-operative Care', 'Medium', 0, 'GNM / B.Sc.', 1, 1, 0, 0, 0, 'Experience in post-operative recovery ward or supervised home care.'],
            ['skill', 'stroke_recovery', 'Stroke Recovery Care', 'Medium', 0, 'GNM / B.Sc.', 1, 1, 0, 0, 0, 'Aspiration prevention and mobility safety checks required.'],
            ['skill', 'physiotherapy_assist', 'Physiotherapy Assistance', 'Low', 0, 'Any', 0.5, 0, 0, 0, 0, 'Assisting family/patient with prescribed physiotherapy exercises.'],
            ['skill', 'swallow_therapy_assist', 'Swallow Therapy Assistance', 'Medium', 0, 'GNM / B.Sc.', 1, 1, 0, 0, 0, 'Requires dysphagia precaution training and aspiration monitoring.'],
            ['skill', 'palliative_care', 'Palliative Care', 'Medium', 0, 'GNM / B.Sc.', 1, 0, 0, 0, 0, 'Empathy, comfort care, and escalation protocol review.'],
            ['skill', 'paediatric_care', 'Paediatric Care', 'Medium', 0, 'GNM / B.Sc.', 1, 1, 0, 0, 1, 'Police verification and paediatric handling experience advised.'],
            ['skill', 'dementia_care', 'Dementia Care', 'Medium', 0, 'Any', 1, 0, 0, 0, 1, 'Patience, wandering safety, and verified background check advised.'],
            ['skill', 'peg_tube_feeding', 'PEG Tube Feeding', 'High', 0, 'GNM / B.Sc.', 2, 1, 1, 1, 1, 'High-risk clinical care: requires nursing registration, skill evidence, and Clinical Reviewer competency sign-off (Verified Badge alone is not a substitute).'],
            ['skill', 'ryles_tube', 'Ryles Tube Care', 'High', 0, 'GNM / B.Sc.', 2, 1, 1, 1, 1, 'High-risk enteral feeding: requires clinical competency confirmation and registration check.'],
            ['skill', 'tracheostomy_care', 'Tracheostomy Care', 'High', 0, 'GNM / B.Sc.', 2, 1, 1, 1, 1, 'High-risk airway management: requires verified nursing qualification, documented ICU/ward experience, and practical competency assessment.'],
            ['skill', 'catheter_care', 'Urinary Catheter Care', 'High', 0, 'GNM / B.Sc.', 1, 1, 1, 1, 0, 'Sterile catheter maintenance and CAUTI prevention competency required.'],
            ['skill', 'oxygen_therapy', 'Oxygen Therapy', 'High', 0, 'GNM / B.Sc.', 1, 1, 1, 1, 0, 'SpO2 monitoring, cylinder/concentrator safety, and emergency escalation competency required.'],
            ['duty_category', 'General & Elderly Home Care', 'General & Elderly Home Care', 'Low', 0, 'Any', 0, 0, 0, 0, 0, 'Approved nurse profile eligible; Verified Badge optional.'],
            ['duty_category', 'Post-Surgical Recovery', 'Post-Surgical Recovery', 'Medium', 0, 'GNM / B.Sc.', 1, 1, 0, 0, 0, 'Verified wound/post-op competency recommended.'],
            ['duty_category', 'Palliative Care', 'Palliative Care', 'Medium', 0, 'GNM / B.Sc.', 1, 0, 0, 0, 1, 'Background clearance and compassionate care screening advised.'],
            ['duty_category', 'High-Acuity / Airway & Tube Care', 'High-Acuity / Airway & Tube Care', 'High', 0, 'GNM / B.Sc.', 2, 1, 1, 1, 1, 'Mandatory clinical competency sign-off and nursing council registration required; Verified Badge does not replace mandatory clinical checks.'],
            ['duty_category', 'Paediatric & Dementia Care', 'Paediatric & Dementia Care', 'Medium', 0, 'GNM / B.Sc.', 1, 1, 0, 0, 1, 'Police verification and relevant care evidence recommended.'],
          ];
          const insertRule = db.prepare(`
            INSERT OR IGNORE INTO verification_rules (
              entity_type, entity_key, display_name, risk_level, requires_verified_badge,
              min_qualification, min_experience_years, requires_skill_evidence,
              requires_competency_assessment, requires_council_registration, requires_police_verified, notes
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          `);
          for (const r of defaultRules) {
            insertRule.run(...r);
          }

          // 9. Performance indexes for new tables
          db.exec(`
            CREATE INDEX IF NOT EXISTS idx_nurse_skills_user ON nurse_skills(user_id);
            CREATE INDEX IF NOT EXISTS idx_nurse_skills_status ON nurse_skills(assessment_status);
            CREATE INDEX IF NOT EXISTS idx_doc_versions_doc ON document_versions(document_id, replaced_at DESC);
            CREATE INDEX IF NOT EXISTS idx_verification_rules_type ON verification_rules(entity_type, risk_level);
            CREATE INDEX IF NOT EXISTS idx_police_status_v2 ON police_verifications(status);
            CREATE INDEX IF NOT EXISTS idx_badge_status_v2 ON badge_applications(badge_status, payment_verified);
          `);
        });
        tx();
      } finally {
        db.pragma('foreign_keys = ON');
      }

      const fkViolations = db.pragma('foreign_key_check') as unknown[];
      if (fkViolations.length > 0) {
        throw new Error(`Foreign key integrity check failed after migration 004: ${JSON.stringify(fkViolations)}`);
      }
    },
  },
  {
    id: '005_marketplace_applications_and_subscriptions',
    description:
      'Add marketplace opportunity metadata & protected Admin-only family fields, standardize 9 application statuses, add configurable subscription plans & nurse subscriptions, and create atomic IST monthly application quota ledger',
    run: () => {
      db.pragma('foreign_keys = OFF');
      try {
        const tx = db.transaction(() => {
          // 1. Extend duties with marketplace fields and strictly Admin-only private family fields
          const dutyCols = getTableColumns('duties');
          const addDutyCol = (name: string, ddl: string) => {
            if (!dutyCols.has(name)) {
              db.exec(`ALTER TABLE duties ADD COLUMN ${name} ${ddl};`);
            }
          };

          addDutyCol('care_mode', "TEXT NOT NULL DEFAULT '12-Hour Duty'");
          addDutyCol('duty_frequency', "TEXT NOT NULL DEFAULT 'Continuous 12-Hour Shift'");
          addDutyCol('show_compensation', 'INTEGER NOT NULL DEFAULT 1');
          addDutyCol('min_qualification', "TEXT NOT NULL DEFAULT 'Any'");
          addDutyCol('min_experience_years', 'REAL NOT NULL DEFAULT 0');
          addDutyCol('require_police_verified', 'INTEGER NOT NULL DEFAULT 0');
          addDutyCol('require_council_registration', 'INTEGER NOT NULL DEFAULT 0');
          // Admin-only protected family/patient metadata (MUST NEVER be returned to nurse endpoints)
          addDutyCol('family_contact_name', "TEXT DEFAULT ''");
          addDutyCol('family_phone', "TEXT DEFAULT ''");
          addDutyCol('exact_address', "TEXT DEFAULT ''");
          addDutyCol('patient_private_notes', "TEXT DEFAULT ''");

          // Normalize care_mode & duty_frequency on existing duties based on shift_type
          db.exec(`
            UPDATE duties
            SET
              care_mode = CASE
                WHEN lower(shift_type) LIKE '%24%' OR lower(shift_type) LIKE '%live%' THEN 'Live-in Care'
                WHEN lower(shift_type) LIKE '%night%' THEN 'Night Duty'
                WHEN lower(shift_type) LIKE '%visit%' THEN 'Visiting Nurse'
                WHEN duration_days >= 30 THEN 'Long-term Home Care'
                WHEN duration_days <= 14 THEN 'Short-term Recovery Care'
                ELSE '12-Hour Duty'
              END,
              duty_frequency = CASE
                WHEN lower(shift_type) LIKE '%24%' THEN 'Continuous 24-Hour Shift'
                WHEN lower(shift_type) LIKE '%visit%' THEN 'Daily Visits'
                WHEN duration_days >= 30 THEN 'Long-term Home Care (1+ month)'
                ELSE 'Continuous 12-Hour Shift'
              END
            WHERE care_mode = '12-Hour Duty';
          `);

          // 2. Rebuild duty_offers to enforce the 9 canonical marketplace statuses and track application metadata
          const offerCols = getTableColumns('duty_offers');
          const offerSqlRow = db
            .prepare("SELECT sql FROM sqlite_master WHERE type='table' AND name='duty_offers'")
            .get() as { sql: string } | undefined;
          const needsOfferRebuild =
            !offerCols.has('source') ||
            !(offerSqlRow?.sql || '').includes('Under Admin Review') ||
            !(offerSqlRow?.sql || '').includes('Duty Offer Received');

          if (needsOfferRebuild) {
            db.exec(`
              CREATE TABLE duty_offers_new (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                duty_id INTEGER NOT NULL,
                nurse_id INTEGER NOT NULL,
                source TEXT NOT NULL DEFAULT 'admin_offer'
                  CHECK(source IN ('nurse_application', 'admin_offer')),
                status TEXT NOT NULL DEFAULT 'Submitted'
                  CHECK(status IN (
                    'Submitted',
                    'Under Admin Review',
                    'Shortlisted',
                    'Not Selected',
                    'Withdrawn',
                    'Duty Offer Received',
                    'Accepted',
                    'Declined',
                    'Assignment Confirmed'
                  )),
                distance_km REAL DEFAULT NULL,
                ai_match_score INTEGER DEFAULT NULL,
                ai_match_reason TEXT DEFAULT '',
                nurse_note TEXT DEFAULT '',
                admin_note TEXT DEFAULT '',
                eligibility_snapshot_json TEXT NOT NULL DEFAULT '{}',
                submitted_at TEXT NOT NULL DEFAULT (datetime('now')),
                submitted_month_ist TEXT DEFAULT '',
                created_at TEXT NOT NULL DEFAULT (datetime('now')),
                updated_at TEXT NOT NULL DEFAULT (datetime('now')),
                UNIQUE(duty_id, nurse_id),
                FOREIGN KEY (duty_id) REFERENCES duties(id) ON DELETE CASCADE,
                FOREIGN KEY (nurse_id) REFERENCES users(id) ON DELETE CASCADE
              );
            `);
            db.exec(`
              INSERT INTO duty_offers_new (
                id, duty_id, nurse_id, source, status, distance_km, ai_match_score, ai_match_reason,
                nurse_note, admin_note, eligibility_snapshot_json, submitted_at, submitted_month_ist,
                created_at, updated_at
              )
              SELECT
                id, duty_id, nurse_id,
                CASE WHEN status IN ('Submitted', 'Under Review', 'Shortlisted') THEN 'nurse_application' ELSE 'admin_offer' END,
                CASE
                  WHEN status = 'Under Review' THEN 'Under Admin Review'
                  WHEN status IN ('Offer Received', 'Pending', 'Clarification Requested') THEN 'Duty Offer Received'
                  WHEN status = 'Confirmed' THEN 'Assignment Confirmed'
                  WHEN status IN ('Submitted', 'Under Admin Review', 'Shortlisted', 'Not Selected', 'Withdrawn', 'Duty Offer Received', 'Accepted', 'Declined', 'Assignment Confirmed') THEN status
                  ELSE 'Duty Offer Received'
                END,
                distance_km, ai_match_score, ai_match_reason,
                nurse_note, admin_note, '{}',
                COALESCE(created_at, datetime('now')),
                strftime('%Y-%m', COALESCE(created_at, datetime('now'))),
                created_at, updated_at
              FROM duty_offers;
              DROP TABLE duty_offers;
              ALTER TABLE duty_offers_new RENAME TO duty_offers;
            `);
          }

          // 3. Create configurable subscription_plans table (NO payment collection in this phase)
          db.exec(`
            CREATE TABLE IF NOT EXISTS subscription_plans (
              code TEXT PRIMARY KEY CHECK(code IN ('free', 'pro')),
              name TEXT NOT NULL,
              monthly_price_inr INTEGER NOT NULL DEFAULT 0,
              monthly_application_limit INTEGER NOT NULL DEFAULT 1,
              expanded_opportunity_access INTEGER NOT NULL DEFAULT 0,
              priority_alerts INTEGER NOT NULL DEFAULT 0,
              description TEXT NOT NULL DEFAULT '',
              features_json TEXT NOT NULL DEFAULT '[]',
              is_active INTEGER NOT NULL DEFAULT 1,
              updated_by INTEGER DEFAULT NULL,
              updated_at TEXT NOT NULL DEFAULT (datetime('now')),
              FOREIGN KEY (updated_by) REFERENCES users(id) ON DELETE SET NULL
            );
          `);

          db.prepare(
            `INSERT OR IGNORE INTO subscription_plans (
              code, name, monthly_price_inr, monthly_application_limit,
              expanded_opportunity_access, priority_alerts, description, features_json, is_active
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)`
          ).run(
            'free',
            'Nurse Free',
            0,
            1,
            0,
            0,
            'Default free plan for all registered nurses. Includes full profile, verification, browsing eligible masked care opportunities, and 1 submitted opportunity application per calendar month (IST).',
            JSON.stringify([
              'Create and manage professional nursing profile',
              'Upload documents & complete screening',
              'Browse eligible masked care opportunities',
              '1 submitted opportunity application per calendar month (IST)',
              'Track application status & receive Maruti Dreamkits Admin notifications',
            ])
          );

          db.prepare(
            `INSERT OR IGNORE INTO subscription_plans (
              code, name, monthly_price_inr, monthly_application_limit,
              expanded_opportunity_access, priority_alerts, description, features_json, is_active
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)`
          ).run(
            'pro',
            'Nurse Pro',
            299,
            15,
            1,
            1,
            'Future-ready configurable plan for higher monthly opportunity application allowance. Subscription never guarantees assignment and never bypasses verification or clinical eligibility.',
            JSON.stringify([
              'Higher monthly opportunity application allowance (Admin-configurable)',
              'Expanded eligible opportunity alerts',
              'Priority application status updates',
              'All Nurse Free entitlements included',
            ])
          );

          // 4. Create nurse_subscriptions table and backfill all existing nurses with Nurse Free
          db.exec(`
            CREATE TABLE IF NOT EXISTS nurse_subscriptions (
              id INTEGER PRIMARY KEY AUTOINCREMENT,
              user_id INTEGER NOT NULL UNIQUE,
              plan_code TEXT NOT NULL DEFAULT 'free',
              status TEXT NOT NULL DEFAULT 'Active' CHECK(status IN ('Active', 'Expired', 'Paused')),
              starts_at TEXT NOT NULL DEFAULT (datetime('now')),
              expires_at TEXT DEFAULT NULL,
              assigned_by INTEGER DEFAULT NULL,
              notes TEXT DEFAULT '',
              updated_at TEXT NOT NULL DEFAULT (datetime('now')),
              FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
              FOREIGN KEY (plan_code) REFERENCES subscription_plans(code) ON DELETE RESTRICT,
              FOREIGN KEY (assigned_by) REFERENCES users(id) ON DELETE SET NULL
            );

            INSERT OR IGNORE INTO nurse_subscriptions (user_id, plan_code, status, notes)
            SELECT id, 'free', 'Active', 'Default Nurse Free entitlement'
            FROM users WHERE role = 'nurse';
          `);

          // 5. Create immutable monthly application quota ledger (counts Submitted, Withdrawn, Not Selected, etc.)
          db.exec(`
            CREATE TABLE IF NOT EXISTS application_quota_events (
              id INTEGER PRIMARY KEY AUTOINCREMENT,
              nurse_id INTEGER NOT NULL,
              duty_id INTEGER NOT NULL,
              month_ist TEXT NOT NULL,
              created_at TEXT NOT NULL DEFAULT (datetime('now')),
              FOREIGN KEY (nurse_id) REFERENCES users(id) ON DELETE CASCADE,
              FOREIGN KEY (duty_id) REFERENCES duties(id) ON DELETE CASCADE
            );
          `);

          // 6. Seed 2 additional masked open Pune care opportunities if fewer than 3 open duties exist
          const openCount = (
            db.prepare("SELECT COUNT(*) as c FROM duties WHERE status IN ('Open', 'Offered')").get() as { c: number }
          ).c;
          if (openCount < 3) {
            const existingDutyCodes = new Set(
              (db.prepare('SELECT duty_code FROM duties').all() as { duty_code: string }[]).map((r) => r.duty_code)
            );
            const seedOpportunities = [
              {
                duty_code: 'MDK-DT-2041',
                title: 'Elderly Mobility & Vitals Support (Day Duty)',
                care_type: 'General & Elderly Home Care',
                care_mode: 'Day Duty',
                duty_frequency: 'Continuous 12-Hour Shift',
                locality: 'Aundh',
                city: 'Pune',
                lat: 18.559,
                lng: 73.8077,
                shift_type: '12-Hour Day (8 AM – 8 PM)',
                start_date: new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10),
                duration_days: 15,
                daily_payout: 1350,
                show_compensation: 1,
                min_qualification: 'Any',
                min_experience_years: 0,
                required_skills: ['elderly_care', 'vital_signs'],
                require_verified_badge: 0,
                require_police_verified: 0,
                require_council_registration: 0,
                care_notes:
                  'Senior home-care support including daily vitals charting, medication reminders, safe ambulation assistance, and meal-time supervision. Family contact details shared only after Admin confirmation.',
                family_contact_name: 'Protected — Sharma Family',
                family_phone: '9822001122',
                exact_address: 'Flat 402, Gulmohar Residency, Lane 4, Aundh, Pune',
                patient_private_notes: 'Confidential: Hypertension & mild knee arthritis; prefers Hindi/Marathi communication.',
              },
              {
                duty_code: 'MDK-DT-2042',
                title: 'Short-term Post-Operative Dressing Visit',
                care_type: 'Post-Surgical Recovery',
                care_mode: 'Visiting Nurse',
                duty_frequency: 'Daily Visits',
                locality: 'Baner',
                city: 'Pune',
                lat: 18.5597,
                lng: 73.7799,
                shift_type: 'Morning Visit (9 AM – 11 AM)',
                start_date: new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10),
                duration_days: 7,
                daily_payout: 950,
                show_compensation: 0,
                min_qualification: 'GNM',
                min_experience_years: 1,
                required_skills: ['post_surgical', 'wound_dressing'],
                require_verified_badge: 0,
                require_police_verified: 0,
                require_council_registration: 0,
                care_notes:
                  'Daily sterile wound dressing inspection and post-operative vitals monitoring for a 7-day recovery plan. Compensation discussed directly with Maruti Dreamkits Coordinator.',
                family_contact_name: 'Protected — Kulkarni Family',
                family_phone: '9822003344',
                exact_address: 'Bungalow 12, Orchid Greens, Baner Road, Pune',
                patient_private_notes: 'Confidential: Laparoscopic recovery; sterile dressing kit provided by family.',
              },
            ];

            const creatorRow = (
              db.prepare("SELECT id FROM users WHERE role = 'admin' ORDER BY id ASC LIMIT 1").get() ||
              db.prepare('SELECT id FROM users ORDER BY id ASC LIMIT 1').get()
            ) as { id: number } | undefined;

            if (creatorRow) {
              const insertDuty = db.prepare(`
                INSERT INTO duties (
                  duty_code, title, care_type, care_mode, duty_frequency, locality, city, lat, lng,
                  shift_type, start_date, duration_days, daily_payout, show_compensation,
                  min_qualification, min_experience_years, required_skills_json,
                  require_verified_badge, require_police_verified, require_council_registration,
                  care_notes, family_contact_name, family_phone, exact_address, patient_private_notes,
                  status, created_by
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Open', ?)
              `);

              for (const opp of seedOpportunities) {
                if (!existingDutyCodes.has(opp.duty_code)) {
                  insertDuty.run(
                    opp.duty_code,
                    opp.title,
                    opp.care_type,
                    opp.care_mode,
                    opp.duty_frequency,
                    opp.locality,
                    opp.city,
                    opp.lat,
                    opp.lng,
                    opp.shift_type,
                    opp.start_date,
                    opp.duration_days,
                    opp.daily_payout,
                    opp.show_compensation,
                    opp.min_qualification,
                    opp.min_experience_years,
                    JSON.stringify(opp.required_skills),
                    opp.require_verified_badge,
                    opp.require_police_verified,
                    opp.require_council_registration,
                    opp.care_notes,
                    opp.family_contact_name,
                    opp.family_phone,
                    opp.exact_address,
                    opp.patient_private_notes,
                    creatorRow.id
                  );
                }
              }
            }
          }

          // 7. Indexes for fast marketplace queries & monthly quota enforcement
          db.exec(`
            CREATE INDEX IF NOT EXISTS idx_quota_nurse_month ON application_quota_events(nurse_id, month_ist);
            CREATE INDEX IF NOT EXISTS idx_duty_offers_status_v2 ON duty_offers(status, duty_id);
            CREATE INDEX IF NOT EXISTS idx_duty_offers_nurse_v2 ON duty_offers(nurse_id, updated_at DESC);
            CREATE INDEX IF NOT EXISTS idx_nurse_sub_plan ON nurse_subscriptions(plan_code, status);
          `);
        });
        tx();
      } finally {
        db.pragma('foreign_keys = ON');
      }

      const fkViolations = db.pragma('foreign_key_check') as unknown[];
      if (fkViolations.length > 0) {
        throw new Error(`Foreign key integrity check failed after migration 005: ${JSON.stringify(fkViolations)}`);
      }
    },
  },
  {
    id: '006_admin_matching_offers_and_messages',
    description:
      'Add care opportunity risk classification & clinical review metadata, configurable matching weights, candidate decisions & overrides, formal duty-offer lifecycle & family agreement tracking, and structured Admin-to-Nurse messaging',
    run() {
      db.pragma('foreign_keys = OFF');
      try {
        const tx = db.transaction(() => {
          // 1. Extend duties with risk classification, evidence/competency flags, special instructions & clinical review
          addColumnIfMissing(
            'duties',
            'risk_classification',
            "TEXT NOT NULL DEFAULT 'Basic Assistance'"
          );
          addColumnIfMissing('duties', 'require_skill_evidence', 'INTEGER NOT NULL DEFAULT 0');
          addColumnIfMissing('duties', 'require_competency_assessment', 'INTEGER NOT NULL DEFAULT 0');
          addColumnIfMissing('duties', 'special_instructions', "TEXT NOT NULL DEFAULT ''");
          addColumnIfMissing('duties', 'clinical_review_status', "TEXT NOT NULL DEFAULT 'Not Required'");
          addColumnIfMissing('duties', 'clinical_review_notes', "TEXT NOT NULL DEFAULT ''");
          addColumnIfMissing('duties', 'clinical_reviewed_by', 'INTEGER DEFAULT NULL');
          addColumnIfMissing('duties', 'clinical_reviewed_at', 'TEXT DEFAULT NULL');

          // Backfill sensible risk classification for existing duties based on care_type/skills
          db.exec(`
            UPDATE duties
            SET risk_classification = CASE
              WHEN lower(care_type) LIKE '%high-acuity%' OR lower(care_type) LIKE '%critical%' OR lower(required_skills_json) LIKE '%tracheostomy%' OR lower(required_skills_json) LIKE '%peg_tube%' OR lower(required_skills_json) LIKE '%ryles%' OR lower(required_skills_json) LIKE '%catheter%' OR lower(required_skills_json) LIKE '%oxygen%' THEN 'High-Risk Clinical Care'
              WHEN lower(care_type) LIKE '%post-surgical%' OR lower(care_type) LIKE '%palliative%' OR lower(required_skills_json) LIKE '%wound%' OR lower(required_skills_json) LIKE '%post_surgical%' THEN 'Moderate Care'
              ELSE 'Basic Assistance'
            END
            WHERE risk_classification = 'Basic Assistance';
          `);

          // 2. Extend duty_offers with formal offer workflow statuses, timestamps & family agreement
          addColumnIfMissing('duty_offers', 'offer_status', 'TEXT DEFAULT NULL');
          addColumnIfMissing('duty_offers', 'offer_conditions', "TEXT NOT NULL DEFAULT ''");
          addColumnIfMissing('duty_offers', 'offer_sent_at', 'TEXT DEFAULT NULL');
          addColumnIfMissing('duty_offers', 'offer_viewed_at', 'TEXT DEFAULT NULL');
          addColumnIfMissing('duty_offers', 'offer_responded_at', 'TEXT DEFAULT NULL');
          addColumnIfMissing('duty_offers', 'offer_expires_at', 'TEXT DEFAULT NULL');
          addColumnIfMissing('duty_offers', 'family_agreement_status', "TEXT NOT NULL DEFAULT 'Pending'");
          addColumnIfMissing('duty_offers', 'family_agreement_at', 'TEXT DEFAULT NULL');
          addColumnIfMissing('duty_offers', 'family_agreement_by', 'INTEGER DEFAULT NULL');
          addColumnIfMissing('duty_offers', 'family_agreement_notes', "TEXT NOT NULL DEFAULT ''");
          addColumnIfMissing('duty_offers', 'confirmed_at', 'TEXT DEFAULT NULL');
          addColumnIfMissing('duty_offers', 'confirmed_by', 'INTEGER DEFAULT NULL');

          // Backfill offer_status cleanly for existing offer rows
          db.exec(`
            UPDATE duty_offers
            SET offer_status = CASE
              WHEN status = 'Duty Offer Received' THEN 'Sent'
              WHEN status = 'Accepted' THEN 'Accepted'
              WHEN status = 'Declined' THEN 'Declined'
              WHEN status = 'Assignment Confirmed' THEN 'Assignment Confirmed'
              ELSE offer_status
            END,
            offer_sent_at = CASE
              WHEN status IN ('Duty Offer Received', 'Accepted', 'Declined', 'Assignment Confirmed') AND offer_sent_at IS NULL THEN created_at
              ELSE offer_sent_at
            END,
            family_agreement_status = CASE
              WHEN status = 'Assignment Confirmed' THEN 'Agreed'
              ELSE family_agreement_status
            END,
            confirmed_at = CASE
              WHEN status = 'Assignment Confirmed' AND confirmed_at IS NULL THEN updated_at
              ELSE confirmed_at
            END
            WHERE offer_status IS NULL;
          `);

          // 3. Seed configurable initial matching weights in platform_settings
          const insertSetting = db.prepare(
            "INSERT OR IGNORE INTO platform_settings (key, value) VALUES (?, ?)"
          );
          insertSetting.run(
            'matching_weights_json',
            JSON.stringify({
              experience: 35,
              skill_evidence: 25,
              qualifications: 15,
              location: 10,
              availability: 10,
              performance: 5,
            })
          );

          // 4. Candidate matching decisions, manual overrides & Clinical Reviewer duty referrals
          db.exec(`
            CREATE TABLE IF NOT EXISTS duty_candidate_decisions (
              id INTEGER PRIMARY KEY AUTOINCREMENT,
              duty_id INTEGER NOT NULL,
              nurse_id INTEGER NOT NULL,
              admin_status TEXT NOT NULL DEFAULT 'None' CHECK(admin_status IN (
                'None', 'Shortlisted', 'Excluded', 'Evidence Requested', 'Referred to Clinical Review'
              )),
              admin_remarks TEXT NOT NULL DEFAULT '',
              override_applied INTEGER NOT NULL DEFAULT 0,
              override_reason TEXT NOT NULL DEFAULT '',
              clinical_review_status TEXT NOT NULL DEFAULT 'Not Required' CHECK(clinical_review_status IN (
                'Not Required', 'Pending Clinical Review', 'Recommend Approval', 'Further Assessment Needed', 'Not Cleared'
              )),
              clinical_reviewer_remarks TEXT NOT NULL DEFAULT '',
              clinical_reviewed_by INTEGER DEFAULT NULL,
              clinical_reviewed_at TEXT DEFAULT NULL,
              updated_by INTEGER DEFAULT NULL,
              updated_at TEXT NOT NULL DEFAULT (datetime('now')),
              created_at TEXT NOT NULL DEFAULT (datetime('now')),
              UNIQUE(duty_id, nurse_id),
              FOREIGN KEY (duty_id) REFERENCES duties(id) ON DELETE CASCADE,
              FOREIGN KEY (nurse_id) REFERENCES users(id) ON DELETE CASCADE,
              FOREIGN KEY (clinical_reviewed_by) REFERENCES users(id) ON DELETE SET NULL,
              FOREIGN KEY (updated_by) REFERENCES users(id) ON DELETE SET NULL
            );
          `);

          // 5. Structured in-platform Admin-to-Nurse communication messages
          db.exec(`
            CREATE TABLE IF NOT EXISTS admin_messages (
              id INTEGER PRIMARY KEY AUTOINCREMENT,
              nurse_id INTEGER NOT NULL,
              sender_id INTEGER NOT NULL,
              sender_name TEXT NOT NULL,
              sender_role TEXT NOT NULL,
              category TEXT NOT NULL CHECK(category IN (
                'Additional Documents', 'Profile Corrections', 'Verification',
                'Assessment', 'Application Status', 'Duty Offers'
              )),
              subject TEXT NOT NULL,
              body TEXT NOT NULL,
              related_duty_id INTEGER DEFAULT NULL,
              is_read INTEGER NOT NULL DEFAULT 0,
              read_at TEXT DEFAULT NULL,
              created_at TEXT NOT NULL DEFAULT (datetime('now')),
              FOREIGN KEY (nurse_id) REFERENCES users(id) ON DELETE CASCADE,
              FOREIGN KEY (sender_id) REFERENCES users(id) ON DELETE CASCADE,
              FOREIGN KEY (related_duty_id) REFERENCES duties(id) ON DELETE SET NULL
            );
          `);

          // 6. Indexes for fast matching workbench & messaging queries
          db.exec(`
            CREATE INDEX IF NOT EXISTS idx_candidate_decisions_duty ON duty_candidate_decisions(duty_id, admin_status);
            CREATE INDEX IF NOT EXISTS idx_candidate_decisions_clinical ON duty_candidate_decisions(clinical_review_status);
            CREATE INDEX IF NOT EXISTS idx_admin_messages_nurse ON admin_messages(nurse_id, created_at DESC);
            CREATE INDEX IF NOT EXISTS idx_duty_offers_formal_status ON duty_offers(offer_status, duty_id);
          `);
        });
        tx();
      } finally {
        db.pragma('foreign_keys = ON');
      }

      const fkViolations = db.pragma('foreign_key_check') as unknown[];
      if (fkViolations.length > 0) {
        throw new Error(`Foreign key integrity check failed after migration 006: ${JSON.stringify(fkViolations)}`);
      }
    },
  },
  {
    id: '007_assignments_care_workspace_and_moderation',
    description:
      'Add confirmed assignments lifecycle, assignment-based care workspace (tasks, vitals, immutable care notes + amendments), family-facing structured linkage, and community reporting/moderation.',
    run() {
      db.pragma('foreign_keys = OFF');
      try {
        const tx = db.transaction(() => {
          // 1. Confirmed Assignments table (1-to-1 with Admin-confirmed duty offer, linked to structured patient ref)
          db.exec(`
            CREATE TABLE IF NOT EXISTS assignments (
              id INTEGER PRIMARY KEY AUTOINCREMENT,
              assignment_ref TEXT UNIQUE NOT NULL,
              duty_id INTEGER NOT NULL,
              offer_id INTEGER UNIQUE NOT NULL,
              nurse_id INTEGER NOT NULL,
              patient_ref_code TEXT NOT NULL,
              care_category TEXT NOT NULL DEFAULT 'Home Nursing Care',
              care_mode TEXT NOT NULL DEFAULT '12-Hour Duty',
              authorised_care_summary TEXT NOT NULL DEFAULT '',
              general_location TEXT NOT NULL DEFAULT '',
              city TEXT NOT NULL DEFAULT '',
              shift_timing TEXT NOT NULL DEFAULT '',
              duty_frequency TEXT NOT NULL DEFAULT '',
              start_date TEXT NOT NULL DEFAULT '',
              end_date TEXT NOT NULL DEFAULT '',
              compensation_display TEXT NOT NULL DEFAULT '',
              show_compensation INTEGER NOT NULL DEFAULT 1,
              status TEXT NOT NULL DEFAULT 'Confirmed' CHECK(status IN (
                'Confirmed', 'Upcoming', 'Active', 'On Hold', 'Completed', 'Cancelled', 'Disputed'
              )),
              admin_support_contact TEXT NOT NULL DEFAULT 'Maruti Dreamkits Care Desk • Help & Support Portal',
              care_plan_json TEXT NOT NULL DEFAULT '{}',
              emergency_escalation_instructions TEXT NOT NULL DEFAULT 'In case of clinical deterioration, abnormal vital readings, fall, or emergency: keep patient safe, alert family on site immediately, call 108/emergency medical services where urgent, and notify Maruti Dreamkits Admin Desk via Support & Incident Log.',
              workspace_access_revoked_at TEXT DEFAULT NULL,
              confirmed_by INTEGER DEFAULT NULL,
              confirmed_at TEXT NOT NULL DEFAULT (datetime('now')),
              created_at TEXT NOT NULL DEFAULT (datetime('now')),
              updated_at TEXT NOT NULL DEFAULT (datetime('now')),
              FOREIGN KEY (duty_id) REFERENCES duties(id) ON DELETE CASCADE,
              FOREIGN KEY (offer_id) REFERENCES duty_offers(id) ON DELETE CASCADE,
              FOREIGN KEY (nurse_id) REFERENCES users(id) ON DELETE CASCADE,
              FOREIGN KEY (confirmed_by) REFERENCES users(id) ON DELETE SET NULL
            );
          `);

          // 2. Assignment lifecycle status transition history
          db.exec(`
            CREATE TABLE IF NOT EXISTS assignment_status_history (
              id INTEGER PRIMARY KEY AUTOINCREMENT,
              assignment_id INTEGER NOT NULL,
              previous_status TEXT NOT NULL DEFAULT '',
              new_status TEXT NOT NULL CHECK(new_status IN (
                'Confirmed', 'Upcoming', 'Active', 'On Hold', 'Completed', 'Cancelled', 'Disputed'
              )),
              changed_by INTEGER DEFAULT NULL,
              changed_by_name TEXT NOT NULL DEFAULT 'System',
              changed_by_role TEXT NOT NULL DEFAULT 'admin',
              reason TEXT NOT NULL DEFAULT '',
              created_at TEXT NOT NULL DEFAULT (datetime('now')),
              FOREIGN KEY (assignment_id) REFERENCES assignments(id) ON DELETE CASCADE,
              FOREIGN KEY (changed_by) REFERENCES users(id) ON DELETE SET NULL
            );
          `);

          // 3. Configurable daily care tasks per assignment
          db.exec(`
            CREATE TABLE IF NOT EXISTS assignment_care_tasks (
              id INTEGER PRIMARY KEY AUTOINCREMENT,
              assignment_id INTEGER NOT NULL,
              patient_ref_code TEXT NOT NULL,
              task_date TEXT NOT NULL,
              task_key TEXT NOT NULL DEFAULT 'other_care',
              task_label TEXT NOT NULL,
              scheduled_time TEXT NOT NULL DEFAULT '09:00',
              completion_status TEXT NOT NULL DEFAULT 'Pending' CHECK(completion_status IN (
                'Pending', 'Completed', 'Partially Completed', 'Not Completed', 'Skipped - Exception'
              )),
              actual_completion_time TEXT DEFAULT NULL,
              nurse_remarks TEXT NOT NULL DEFAULT '',
              exception_reason TEXT NOT NULL DEFAULT '',
              completed_by_nurse_id INTEGER DEFAULT NULL,
              is_admin_configured INTEGER NOT NULL DEFAULT 1,
              created_at TEXT NOT NULL DEFAULT (datetime('now')),
              updated_at TEXT NOT NULL DEFAULT (datetime('now')),
              FOREIGN KEY (assignment_id) REFERENCES assignments(id) ON DELETE CASCADE,
              FOREIGN KEY (completed_by_nurse_id) REFERENCES users(id) ON DELETE SET NULL
            );
          `);

          // 4. Vital signs records linked to assignment, patient_ref_code & nurse_id
          db.exec(`
            CREATE TABLE IF NOT EXISTS assignment_vitals (
              id INTEGER PRIMARY KEY AUTOINCREMENT,
              assignment_id INTEGER NOT NULL,
              patient_ref_code TEXT NOT NULL,
              nurse_id INTEGER NOT NULL,
              recorded_date TEXT NOT NULL,
              recorded_time TEXT NOT NULL,
              vital_type TEXT NOT NULL,
              vital_label TEXT NOT NULL,
              recorded_value TEXT NOT NULL,
              unit TEXT NOT NULL DEFAULT '',
              systolic REAL DEFAULT NULL,
              diastolic REAL DEFAULT NULL,
              numeric_value REAL DEFAULT NULL,
              is_unusual INTEGER NOT NULL DEFAULT 0,
              flag_reason TEXT NOT NULL DEFAULT '',
              remarks TEXT NOT NULL DEFAULT '',
              reviewed_by INTEGER DEFAULT NULL,
              reviewed_at TEXT DEFAULT NULL,
              created_at TEXT NOT NULL DEFAULT (datetime('now')),
              FOREIGN KEY (assignment_id) REFERENCES assignments(id) ON DELETE CASCADE,
              FOREIGN KEY (nurse_id) REFERENCES users(id) ON DELETE CASCADE,
              FOREIGN KEY (reviewed_by) REFERENCES users(id) ON DELETE SET NULL
            );
          `);

          // 5. Immutable care notes (Daily observations, Care updates, Shift handover, Incidents, Admin Attention)
          db.exec(`
            CREATE TABLE IF NOT EXISTS assignment_care_notes (
              id INTEGER PRIMARY KEY AUTOINCREMENT,
              assignment_id INTEGER NOT NULL,
              patient_ref_code TEXT NOT NULL,
              nurse_id INTEGER NOT NULL,
              author_name TEXT NOT NULL,
              author_role TEXT NOT NULL DEFAULT 'nurse',
              note_type TEXT NOT NULL CHECK(note_type IN (
                'Daily Observation', 'Care Update', 'Shift Handover', 'Incident', 'Admin Attention'
              )),
              title TEXT NOT NULL,
              content TEXT NOT NULL,
              requires_admin_attention INTEGER NOT NULL DEFAULT 0,
              is_incident INTEGER NOT NULL DEFAULT 0,
              created_at TEXT NOT NULL DEFAULT (datetime('now')),
              FOREIGN KEY (assignment_id) REFERENCES assignments(id) ON DELETE CASCADE,
              FOREIGN KEY (nurse_id) REFERENCES users(id) ON DELETE CASCADE
            );
          `);

          // 6. Append-only amendment history for clinical care notes (no silent overwrites)
          db.exec(`
            CREATE TABLE IF NOT EXISTS assignment_note_amendments (
              id INTEGER PRIMARY KEY AUTOINCREMENT,
              note_id INTEGER NOT NULL,
              assignment_id INTEGER NOT NULL,
              amended_by INTEGER NOT NULL,
              amended_by_name TEXT NOT NULL,
              amended_by_role TEXT NOT NULL,
              amendment_reason TEXT NOT NULL,
              amended_content TEXT NOT NULL,
              created_at TEXT NOT NULL DEFAULT (datetime('now')),
              FOREIGN KEY (note_id) REFERENCES assignment_care_notes(id) ON DELETE CASCADE,
              FOREIGN KEY (assignment_id) REFERENCES assignments(id) ON DELETE CASCADE,
              FOREIGN KEY (amended_by) REFERENCES users(id) ON DELETE CASCADE
            );
          `);

          // 7. Community content reporting & moderation queue
          db.exec(`
            CREATE TABLE IF NOT EXISTS community_reports (
              id INTEGER PRIMARY KEY AUTOINCREMENT,
              post_id INTEGER NOT NULL,
              reporter_id INTEGER NOT NULL,
              reporter_name TEXT NOT NULL,
              reason TEXT NOT NULL,
              details TEXT NOT NULL DEFAULT '',
              status TEXT NOT NULL DEFAULT 'Open' CHECK(status IN (
                'Open', 'Reviewed - Kept', 'Reviewed - Hidden', 'Dismissed'
              )),
              reviewed_by INTEGER DEFAULT NULL,
              reviewed_at TEXT DEFAULT NULL,
              moderator_notes TEXT NOT NULL DEFAULT '',
              created_at TEXT NOT NULL DEFAULT (datetime('now')),
              FOREIGN KEY (post_id) REFERENCES community_posts(id) ON DELETE CASCADE,
              FOREIGN KEY (reporter_id) REFERENCES users(id) ON DELETE CASCADE,
              FOREIGN KEY (reviewed_by) REFERENCES users(id) ON DELETE SET NULL
            );
          `);

          // Backfill confirmed offers into assignments table if any already exist
          const confirmedOffers = db
            .prepare(
              `SELECT o.*, d.duty_code, d.title, d.care_type, d.care_mode, d.duty_frequency,
                      d.locality, d.city, d.shift_type, d.start_date, d.duration_days,
                      d.daily_payout, d.show_compensation, d.care_notes, d.special_instructions
               FROM duty_offers o
               JOIN duties d ON d.id = o.duty_id
               WHERE o.status IN ('Assignment Confirmed', 'Confirmed')
                 AND NOT EXISTS (SELECT 1 FROM assignments a WHERE a.offer_id = o.id)`
            )
            .all() as any[];

          const todayIso = new Date().toISOString().slice(0, 10);
          for (const co of confirmedOffers) {
            const startMs = Date.parse(co.start_date || todayIso);
            const duration = Math.max(1, Number(co.duration_days || 7));
            const endDate = Number.isFinite(startMs)
              ? new Date(startMs + (duration - 1) * 86400000).toISOString().slice(0, 10)
              : todayIso;
            const ref = `ASG-${new Date().getFullYear()}-${String(co.id).padStart(4, '0')}`;
            const patientRef = `PAT-${new Date().getFullYear()}-${String(co.duty_id).padStart(4, '0')}`;
            const comp =
              Number(co.show_compensation ?? 1) === 1
                ? `₹${Number(co.daily_payout || 0).toLocaleString('en-IN')}/day`
                : 'Confirmed with Admin Desk';
            const initialStatus =
              co.start_date && co.start_date <= todayIso && endDate >= todayIso ? 'Active' : 'Confirmed';
            const carePlan = JSON.stringify({
              summary: co.care_notes || `Authorised ${co.care_type} home care plan`,
              shiftInstructions: co.special_instructions || co.offer_conditions || 'Follow standard Maruti Dreamkits home-care handover protocol.',
              configuredVitals: ['blood_pressure', 'pulse', 'temperature', 'oxygen_saturation'],
              configuredTasks: ['medication_assistance', 'sponge_bath', 'mobility_assistance', 'seating'],
            });

            const info = db
              .prepare(
                `INSERT INTO assignments (
                  assignment_ref, duty_id, offer_id, nurse_id, patient_ref_code,
                  care_category, care_mode, authorised_care_summary, general_location, city,
                  shift_timing, duty_frequency, start_date, end_date,
                  compensation_display, show_compensation, status, care_plan_json,
                  confirmed_by, confirmed_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, COALESCE(?, datetime('now')))`
              )
              .run(
                ref,
                co.duty_id,
                co.id,
                co.nurse_id,
                patientRef,
                co.care_type || 'Home Nursing Care',
                co.care_mode || '12-Hour Duty',
                co.care_notes || co.title || 'Authorised home-care duty',
                co.locality || '',
                co.city || '',
                co.shift_type || '12-Hour Day',
                co.duty_frequency || 'Continuous Shift',
                co.start_date || todayIso,
                endDate,
                comp,
                Number(co.show_compensation ?? 1),
                initialStatus,
                carePlan,
                co.confirmed_by || null,
                co.confirmed_at || null
              );

            const asgId = Number(info.lastInsertRowid);
            db.prepare(
              `INSERT INTO assignment_status_history (assignment_id, previous_status, new_status, changed_by, changed_by_name, changed_by_role, reason)
               VALUES (?, '', ?, ?, 'Maruti Dreamkits Admin', 'admin', 'Backfilled from Admin-confirmed duty offer.')`
            ).run(asgId, initialStatus, co.confirmed_by || null);
          }

          // Indexes
          db.exec(`
            CREATE INDEX IF NOT EXISTS idx_assignments_nurse_status ON assignments(nurse_id, status);
            CREATE INDEX IF NOT EXISTS idx_assignments_duty ON assignments(duty_id);
            CREATE INDEX IF NOT EXISTS idx_asg_history_asg ON assignment_status_history(assignment_id, created_at DESC);
            CREATE INDEX IF NOT EXISTS idx_asg_tasks_asg_date ON assignment_care_tasks(assignment_id, task_date);
            CREATE INDEX IF NOT EXISTS idx_asg_vitals_asg ON assignment_vitals(assignment_id, recorded_date DESC, recorded_time DESC);
            CREATE INDEX IF NOT EXISTS idx_asg_notes_asg ON assignment_care_notes(assignment_id, created_at DESC);
            CREATE INDEX IF NOT EXISTS idx_asg_amend_note ON assignment_note_amendments(note_id, created_at ASC);
            CREATE INDEX IF NOT EXISTS idx_community_reports_status ON community_reports(status, created_at DESC);
          `);
        });
        tx();
      } finally {
        db.pragma('foreign_keys = ON');
      }

      const fkViolations = db.pragma('foreign_key_check') as unknown[];
      if (fkViolations.length > 0) {
        throw new Error(`Foreign key integrity check failed after migration 007: ${JSON.stringify(fkViolations)}`);
      }
    },
  },
  {
    id: '008_agency_demo_and_family_enquiries',
    description:
      'Add agency_demo_enquiries (DreamCare OS & White-label leads) and confidential family_care_enquiries tables with Admin tracking fields and indexes',
    run: () => {
      db.pragma('foreign_keys = OFF');
      try {
        const tx = db.transaction(() => {
          db.exec(`
            CREATE TABLE IF NOT EXISTS agency_demo_enquiries (
              id INTEGER PRIMARY KEY AUTOINCREMENT,
              enquiry_ref TEXT NOT NULL UNIQUE,
              full_name TEXT NOT NULL,
              organisation_name TEXT NOT NULL,
              work_email TEXT NOT NULL,
              mobile TEXT NOT NULL,
              city TEXT NOT NULL,
              organisation_type TEXT NOT NULL,
              approx_patients TEXT NOT NULL DEFAULT '',
              approx_nurses TEXT NOT NULL DEFAULT '',
              interested_in TEXT NOT NULL DEFAULT 'DreamCare OS'
                CHECK(interested_in IN (
                  'DreamCare OS',
                  'White-label Solution',
                  'Agency Partnership',
                  'Custom Homecare Platform'
                )),
              message TEXT DEFAULT '',
              status TEXT NOT NULL DEFAULT 'New'
                CHECK(status IN (
                  'New',
                  'Contacted',
                  'Demo Scheduled',
                  'Demo Completed',
                  'Proposal Sent',
                  'Converted',
                  'Not Proceeding'
                )),
              demo_scheduled_date TEXT DEFAULT '',
              internal_notes TEXT DEFAULT '',
              assigned_admin_id INTEGER DEFAULT NULL,
              ip_hash TEXT DEFAULT '',
              created_at TEXT NOT NULL DEFAULT (datetime('now')),
              updated_at TEXT NOT NULL DEFAULT (datetime('now')),
              FOREIGN KEY (assigned_admin_id) REFERENCES users(id) ON DELETE SET NULL
            );

            CREATE TABLE IF NOT EXISTS family_care_enquiries (
              id INTEGER PRIMARY KEY AUTOINCREMENT,
              enquiry_ref TEXT NOT NULL UNIQUE,
              full_name TEXT NOT NULL,
              mobile TEXT NOT NULL,
              email TEXT DEFAULT '',
              city_locality TEXT NOT NULL,
              patient_care_requirement TEXT NOT NULL,
              required_care_category TEXT NOT NULL,
              expected_start_date TEXT DEFAULT '',
              preferred_duty_type TEXT NOT NULL,
              message TEXT DEFAULT '',
              status TEXT NOT NULL DEFAULT 'New'
                CHECK(status IN (
                  'New',
                  'Contacted',
                  'Requirement Under Review',
                  'Professional Search',
                  'Coordination in Progress',
                  'Closed'
                )),
              internal_notes TEXT DEFAULT '',
              assigned_admin_id INTEGER DEFAULT NULL,
              ip_hash TEXT DEFAULT '',
              created_at TEXT NOT NULL DEFAULT (datetime('now')),
              updated_at TEXT NOT NULL DEFAULT (datetime('now')),
              FOREIGN KEY (assigned_admin_id) REFERENCES users(id) ON DELETE SET NULL
            );

            CREATE INDEX IF NOT EXISTS idx_agency_enq_status_created ON agency_demo_enquiries(status, created_at DESC);
            CREATE INDEX IF NOT EXISTS idx_agency_enq_interest ON agency_demo_enquiries(interested_in);
            CREATE INDEX IF NOT EXISTS idx_agency_enq_dup ON agency_demo_enquiries(work_email, mobile, created_at DESC);
            CREATE INDEX IF NOT EXISTS idx_family_enq_status_created ON family_care_enquiries(status, created_at DESC);
            CREATE INDEX IF NOT EXISTS idx_family_enq_category ON family_care_enquiries(required_care_category);
            CREATE INDEX IF NOT EXISTS idx_family_enq_dup ON family_care_enquiries(mobile, required_care_category, created_at DESC);
          `);
        });
        tx();
      } finally {
        db.pragma('foreign_keys = ON');
      }

      const fkViolations = db.pragma('foreign_key_check') as unknown[];
      if (fkViolations.length > 0) {
        throw new Error(`Foreign key integrity check failed after migration 008: ${JSON.stringify(fkViolations)}`);
      }
    },
  },
  {
    id: '009_phase6_privacy_consents_security_and_backups',
    description:
      'Add append-only user_consents audit history, privacy_requests & grievance tracking, short-lived document_download_tokens, per-account login brute-force lockout columns, and configurable legal placeholder settings',
    run: () => {
      db.pragma('foreign_keys = OFF');
      try {
        const tx = db.transaction(() => {
          addColumnIfMissing('users', 'failed_login_attempts', 'INTEGER NOT NULL DEFAULT 0');
          addColumnIfMissing('users', 'locked_until', 'TEXT DEFAULT NULL');

          db.exec(`
            CREATE TABLE IF NOT EXISTS user_consents (
              id INTEGER PRIMARY KEY AUTOINCREMENT,
              user_id INTEGER NOT NULL,
              consent_type TEXT NOT NULL,
              policy_version TEXT NOT NULL DEFAULT '1.0-draft',
              consent_given INTEGER NOT NULL CHECK(consent_given IN (0, 1)),
              is_optional INTEGER NOT NULL DEFAULT 0 CHECK(is_optional IN (0, 1)),
              action TEXT NOT NULL CHECK(action IN ('granted', 'withdrawn', 'renewed')),
              ip_hash TEXT DEFAULT '',
              user_agent TEXT DEFAULT '',
              created_at TEXT NOT NULL DEFAULT (datetime('now')),
              FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS privacy_requests (
              id INTEGER PRIMARY KEY AUTOINCREMENT,
              request_ref TEXT NOT NULL UNIQUE,
              user_id INTEGER NOT NULL,
              request_type TEXT NOT NULL CHECK(request_type IN (
                'Data Access Request',
                'Data Correction Request',
                'Account Closure / Deletion',
                'Privacy Grievance / Complaint'
              )),
              subject TEXT NOT NULL,
              details TEXT NOT NULL,
              status TEXT NOT NULL DEFAULT 'Submitted' CHECK(status IN (
                'Submitted',
                'Under Review',
                'In Progress',
                'Resolved',
                'Closed',
                'Escalated'
              )),
              admin_response TEXT DEFAULT '',
              handled_by INTEGER DEFAULT NULL,
              created_at TEXT NOT NULL DEFAULT (datetime('now')),
              updated_at TEXT NOT NULL DEFAULT (datetime('now')),
              FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
              FOREIGN KEY (handled_by) REFERENCES users(id) ON DELETE SET NULL
            );

            CREATE TABLE IF NOT EXISTS document_download_tokens (
              id INTEGER PRIMARY KEY AUTOINCREMENT,
              token_hash TEXT NOT NULL UNIQUE,
              document_id INTEGER NOT NULL,
              user_id INTEGER NOT NULL,
              expires_at TEXT NOT NULL,
              used_at TEXT DEFAULT NULL,
              created_at TEXT NOT NULL DEFAULT (datetime('now')),
              FOREIGN KEY (document_id) REFERENCES nurse_documents(id) ON DELETE CASCADE,
              FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
            );

            CREATE INDEX IF NOT EXISTS idx_user_consents_user_type ON user_consents(user_id, consent_type, created_at DESC);
            CREATE INDEX IF NOT EXISTS idx_privacy_requests_user ON privacy_requests(user_id, created_at DESC);
            CREATE INDEX IF NOT EXISTS idx_privacy_requests_status ON privacy_requests(status, created_at DESC);
            CREATE INDEX IF NOT EXISTS idx_doc_download_tokens_exp ON document_download_tokens(expires_at);
          `);

          // Seed configurable legal placeholder metadata into platform_settings
          const legalSeed: Array<[string, string]> = [
            ['legal_entity_name', '[LEGAL ENTITY NAME — PENDING BUSINESS APPROVAL]'],
            ['registered_address', '[REGISTERED OFFICE ADDRESS — PENDING BUSINESS APPROVAL]'],
            ['privacy_contact_email', '[PRIVACY CONTACT EMAIL — PENDING BUSINESS APPROVAL]'],
            ['grievance_officer_name', '[GRIEVANCE OFFICER NAME — PENDING APPOINTMENT]'],
            ['grievance_officer_contact', '[GRIEVANCE OFFICER EMAIL / PHONE — PENDING BUSINESS APPROVAL]'],
            ['grievance_response_timeline', '[RESPONSE & RESOLUTION TIMELINE — PENDING LEGAL & BUSINESS APPROVAL]'],
            ['retention_period_summary', '[SPECIFIC RETENTION PERIODS — PENDING LEGAL REVIEW UNDER APPLICABLE INDIAN LAW]'],
            ['refund_terms_summary', '[CANCELLATION & REFUND ELIGIBILITY TERMS — PENDING BUSINESS APPROVAL]'],
            ['legal_effective_date', 'Draft v1.0 — Pending Qualified Legal Review'],
          ];
          const seedStmt = db.prepare('INSERT OR IGNORE INTO platform_settings (key, value) VALUES (?, ?)');
          for (const [k, v] of legalSeed) {
            seedStmt.run(k, v);
          }
        });
        tx();
      } finally {
        db.pragma('foreign_keys = ON');
      }

      const fkViolations = db.pragma('foreign_key_check') as unknown[];
      if (fkViolations.length > 0) {
        throw new Error(`Foreign key integrity check failed after migration 009: ${JSON.stringify(fkViolations)}`);
      }
    },
  },
  {
    id: '010_phase7_network_availability_rewards_learning_reliability',
    description:
      'Add Phase 7 Nurse Availability fields, Nurse CRM notes/follow-ups, DreamCare Rewards rules/cycles/ledger, Referral tracking, Nurse Learning Centre modules/completions, Targeted Engagement announcements, and Duty Reliability & Dispute records',
    run: () => {
      db.pragma('foreign_keys = OFF');
      try {
        const tx = db.transaction(() => {
          // 1. Track last_active_at on users for 30/60-day inactivity monitoring
          addColumnIfMissing('users', 'last_active_at', 'TEXT DEFAULT NULL');
          db.exec("UPDATE users SET last_active_at = COALESCE(last_login_at, created_at) WHERE last_active_at IS NULL;");

          // 2. Extend nurse_profiles with dedicated Availability Manager & Network CRM fields
          addColumnIfMissing('nurse_profiles', 'availability_status', "TEXT NOT NULL DEFAULT 'Temporarily Unavailable'");
          addColumnIfMissing('nurse_profiles', 'availability_updated_at', 'TEXT DEFAULT NULL');
          addColumnIfMissing('nurse_profiles', 'preferred_localities_json', "TEXT NOT NULL DEFAULT '[]'");
          addColumnIfMissing('nurse_profiles', 'preferred_travel_area', "TEXT DEFAULT ''");
          addColumnIfMissing('nurse_profiles', 'shift_timing_pref', "TEXT DEFAULT 'Day'");
          addColumnIfMissing('nurse_profiles', 'duty_hours_pref', "TEXT DEFAULT '12-Hour'");
          addColumnIfMissing('nurse_profiles', 'work_arrangement_pref', "TEXT DEFAULT 'Both'");
          addColumnIfMissing('nurse_profiles', 'engagement_term_pref', "TEXT DEFAULT 'Both'");
          addColumnIfMissing('nurse_profiles', 'earliest_joining_date', "TEXT DEFAULT ''");
          addColumnIfMissing('nurse_profiles', 'recruitment_source', "TEXT DEFAULT 'Direct Portal'");
          addColumnIfMissing('nurse_profiles', 'referral_code', 'TEXT DEFAULT NULL');
          addColumnIfMissing('nurse_profiles', 'referred_by_code', "TEXT DEFAULT ''");

          // 3. Create Phase 7 normalized tables
          db.exec(`
            CREATE TABLE IF NOT EXISTS nurse_crm_notes (
              id INTEGER PRIMARY KEY AUTOINCREMENT,
              nurse_user_id INTEGER NOT NULL,
              author_id INTEGER DEFAULT NULL,
              author_name TEXT NOT NULL DEFAULT 'Admin',
              note_type TEXT NOT NULL DEFAULT 'Internal Note',
              note TEXT NOT NULL,
              follow_up_date TEXT DEFAULT '',
              follow_up_status TEXT NOT NULL DEFAULT 'Open'
                CHECK(follow_up_status IN ('Open', 'Completed', 'Cancelled')),
              created_at TEXT NOT NULL DEFAULT (datetime('now')),
              updated_at TEXT NOT NULL DEFAULT (datetime('now')),
              FOREIGN KEY (nurse_user_id) REFERENCES users(id) ON DELETE CASCADE,
              FOREIGN KEY (author_id) REFERENCES users(id) ON DELETE SET NULL
            );

            CREATE TABLE IF NOT EXISTS reward_cycles (
              id INTEGER PRIMARY KEY AUTOINCREMENT,
              cycle_code TEXT NOT NULL UNIQUE,
              title TEXT NOT NULL,
              start_date TEXT NOT NULL,
              end_date TEXT NOT NULL,
              status TEXT NOT NULL DEFAULT 'Active'
                CHECK(status IN ('Draft', 'Active', 'Under Review', 'Published', 'Closed')),
              redemption_terms TEXT NOT NULL DEFAULT 'Points recognize professional participation and verified contributions. Eligibility, cycle recognition, and redemption terms are configurable and subject to Admin verification. No automatic cash payout is guaranteed.',
              published_at TEXT DEFAULT NULL,
              published_by INTEGER DEFAULT NULL,
              created_at TEXT NOT NULL DEFAULT (datetime('now')),
              updated_at TEXT NOT NULL DEFAULT (datetime('now')),
              FOREIGN KEY (published_by) REFERENCES users(id) ON DELETE SET NULL
            );

            CREATE TABLE IF NOT EXISTS reward_rules (
              id INTEGER PRIMARY KEY AUTOINCREMENT,
              category TEXT NOT NULL UNIQUE,
              title TEXT NOT NULL,
              description TEXT NOT NULL,
              default_points INTEGER NOT NULL DEFAULT 50,
              eligibility_criteria TEXT NOT NULL DEFAULT '',
              is_active INTEGER NOT NULL DEFAULT 1,
              updated_by INTEGER DEFAULT NULL,
              updated_at TEXT NOT NULL DEFAULT (datetime('now')),
              FOREIGN KEY (updated_by) REFERENCES users(id) ON DELETE SET NULL
            );

            CREATE TABLE IF NOT EXISTS reward_ledger (
              id INTEGER PRIMARY KEY AUTOINCREMENT,
              nurse_user_id INTEGER NOT NULL,
              cycle_id INTEGER DEFAULT NULL,
              category TEXT NOT NULL,
              activity_ref TEXT NOT NULL DEFAULT '',
              title TEXT NOT NULL,
              points INTEGER NOT NULL DEFAULT 0,
              reward_value_note TEXT DEFAULT '',
              approval_status TEXT NOT NULL DEFAULT 'Pending Review'
                CHECK(approval_status IN ('Pending Review', 'Approved', 'Rejected', 'Fulfilled')),
              admin_remarks TEXT DEFAULT '',
              reviewed_by INTEGER DEFAULT NULL,
              reviewed_at TEXT DEFAULT NULL,
              fulfilment_status TEXT NOT NULL DEFAULT 'Pending'
                CHECK(fulfilment_status IN ('Not Applicable', 'Pending', 'Fulfilled')),
              fulfilment_reference TEXT DEFAULT '',
              fulfilled_at TEXT DEFAULT NULL,
              created_at TEXT NOT NULL DEFAULT (datetime('now')),
              updated_at TEXT NOT NULL DEFAULT (datetime('now')),
              FOREIGN KEY (nurse_user_id) REFERENCES users(id) ON DELETE CASCADE,
              FOREIGN KEY (cycle_id) REFERENCES reward_cycles(id) ON DELETE SET NULL,
              FOREIGN KEY (reviewed_by) REFERENCES users(id) ON DELETE SET NULL
            );

            CREATE TABLE IF NOT EXISTS nurse_referrals (
              id INTEGER PRIMARY KEY AUTOINCREMENT,
              referrer_user_id INTEGER NOT NULL,
              referred_user_id INTEGER NOT NULL UNIQUE,
              referral_code TEXT NOT NULL,
              eligibility_status TEXT NOT NULL DEFAULT 'Pending Profile'
                CHECK(eligibility_status IN ('Pending Profile', 'Pending Review', 'Eligible', 'Ineligible', 'Duplicate Blocked')),
              reward_status TEXT NOT NULL DEFAULT 'Not Issued'
                CHECK(reward_status IN ('Not Issued', 'Pending Approval', 'Approved', 'Rejected', 'Fulfilled')),
              reward_ledger_id INTEGER DEFAULT NULL,
              admin_remarks TEXT DEFAULT '',
              reviewed_by INTEGER DEFAULT NULL,
              reviewed_at TEXT DEFAULT NULL,
              created_at TEXT NOT NULL DEFAULT (datetime('now')),
              updated_at TEXT NOT NULL DEFAULT (datetime('now')),
              FOREIGN KEY (referrer_user_id) REFERENCES users(id) ON DELETE CASCADE,
              FOREIGN KEY (referred_user_id) REFERENCES users(id) ON DELETE CASCADE,
              FOREIGN KEY (reward_ledger_id) REFERENCES reward_ledger(id) ON DELETE SET NULL,
              FOREIGN KEY (reviewed_by) REFERENCES users(id) ON DELETE SET NULL
            );

            CREATE TABLE IF NOT EXISTS learning_modules (
              id INTEGER PRIMARY KEY AUTOINCREMENT,
              slug TEXT NOT NULL UNIQUE,
              category TEXT NOT NULL,
              title TEXT NOT NULL,
              summary TEXT NOT NULL,
              duration_mins INTEGER NOT NULL DEFAULT 8,
              content_sections_json TEXT NOT NULL DEFAULT '[]',
              quiz_questions_json TEXT NOT NULL DEFAULT '[]',
              pass_score INTEGER NOT NULL DEFAULT 70,
              points_eligible INTEGER NOT NULL DEFAULT 25,
              is_published INTEGER NOT NULL DEFAULT 1,
              created_by INTEGER DEFAULT NULL,
              created_at TEXT NOT NULL DEFAULT (datetime('now')),
              updated_at TEXT NOT NULL DEFAULT (datetime('now')),
              FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
            );

            CREATE TABLE IF NOT EXISTS learning_completions (
              id INTEGER PRIMARY KEY AUTOINCREMENT,
              module_id INTEGER NOT NULL,
              nurse_user_id INTEGER NOT NULL,
              score_percent INTEGER NOT NULL DEFAULT 0,
              passed INTEGER NOT NULL DEFAULT 0,
              answers_json TEXT NOT NULL DEFAULT '{}',
              attempts INTEGER NOT NULL DEFAULT 1,
              completed_at TEXT DEFAULT NULL,
              updated_at TEXT NOT NULL DEFAULT (datetime('now')),
              UNIQUE(module_id, nurse_user_id),
              FOREIGN KEY (module_id) REFERENCES learning_modules(id) ON DELETE CASCADE,
              FOREIGN KEY (nurse_user_id) REFERENCES users(id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS targeted_announcements (
              id INTEGER PRIMARY KEY AUTOINCREMENT,
              title TEXT NOT NULL,
              message TEXT NOT NULL,
              announcement_type TEXT NOT NULL DEFAULT 'Announcement',
              audience_filter_json TEXT NOT NULL DEFAULT '{}',
              recipient_count INTEGER NOT NULL DEFAULT 0,
              skipped_opt_out_count INTEGER NOT NULL DEFAULT 0,
              link TEXT DEFAULT '/nurse/notifications',
              respect_preferences INTEGER NOT NULL DEFAULT 1,
              created_by INTEGER DEFAULT NULL,
              created_at TEXT NOT NULL DEFAULT (datetime('now')),
              FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
            );

            CREATE TABLE IF NOT EXISTS duty_reliability_records (
              id INTEGER PRIMARY KEY AUTOINCREMENT,
              assignment_id INTEGER NOT NULL UNIQUE,
              nurse_user_id INTEGER NOT NULL,
              duty_accepted_on_time TEXT NOT NULL DEFAULT 'Yes'
                CHECK(duty_accepted_on_time IN ('Yes', 'Late', 'Not Recorded')),
              attendance_status TEXT NOT NULL DEFAULT 'Punctual'
                CHECK(attendance_status IN ('Punctual', 'Minor Delay', 'Unplanned Absence', 'Not Recorded')),
              completion_status TEXT NOT NULL DEFAULT 'In Progress'
                CHECK(completion_status IN ('Completed Smoothly', 'Completed with Notes', 'Early Exit', 'In Progress')),
              handover_status TEXT NOT NULL DEFAULT 'Not Recorded'
                CHECK(handover_status IN ('Proper Handover', 'Delayed Handover', 'Pending', 'Not Recorded')),
              incidents_count INTEGER NOT NULL DEFAULT 0,
              incident_notes TEXT DEFAULT '',
              verified_family_feedback TEXT DEFAULT '',
              family_feedback_verified INTEGER NOT NULL DEFAULT 0,
              admin_review_status TEXT NOT NULL DEFAULT 'Pending Review'
                CHECK(admin_review_status IN ('Pending Review', 'Verified', 'Under Dispute Review', 'Corrected')),
              admin_remarks TEXT DEFAULT '',
              dispute_status TEXT NOT NULL DEFAULT 'None'
                CHECK(dispute_status IN ('None', 'Disputed', 'Resolved - Updated', 'Resolved - Upheld')),
              dispute_reason TEXT DEFAULT '',
              dispute_submitted_at TEXT DEFAULT NULL,
              dispute_resolution_notes TEXT DEFAULT '',
              reviewed_by INTEGER DEFAULT NULL,
              reviewed_at TEXT DEFAULT NULL,
              created_at TEXT NOT NULL DEFAULT (datetime('now')),
              updated_at TEXT NOT NULL DEFAULT (datetime('now')),
              FOREIGN KEY (assignment_id) REFERENCES assignments(id) ON DELETE CASCADE,
              FOREIGN KEY (nurse_user_id) REFERENCES users(id) ON DELETE CASCADE,
              FOREIGN KEY (reviewed_by) REFERENCES users(id) ON DELETE SET NULL
            );

            CREATE INDEX IF NOT EXISTS idx_profiles_avail_status ON nurse_profiles(availability_status);
            CREATE INDEX IF NOT EXISTS idx_profiles_ref_code ON nurse_profiles(referral_code);
            CREATE INDEX IF NOT EXISTS idx_crm_notes_nurse ON nurse_crm_notes(nurse_user_id, created_at DESC);
            CREATE INDEX IF NOT EXISTS idx_reward_ledger_nurse ON reward_ledger(nurse_user_id, created_at DESC);
            CREATE INDEX IF NOT EXISTS idx_reward_ledger_cycle ON reward_ledger(cycle_id, approval_status);
            CREATE INDEX IF NOT EXISTS idx_referrals_referrer ON nurse_referrals(referrer_user_id, created_at DESC);
            CREATE INDEX IF NOT EXISTS idx_learning_comp_nurse ON learning_completions(nurse_user_id, passed);
            CREATE INDEX IF NOT EXISTS idx_reliability_nurse ON duty_reliability_records(nurse_user_id, admin_review_status);
          `);

          // 4. Backfill referral codes & realistic availability for existing nurse profiles (without auto-marking all approved nurses available)
          const existingNurses = db
            .prepare(
              `SELECT p.user_id, p.application_status, p.locality, p.city, p.referral_code, p.availability_updated_at, u.full_name, u.email
               FROM nurse_profiles p
               JOIN users u ON u.id = p.user_id
               WHERE u.role = 'nurse'`
            )
            .all() as any[];

          for (const n of existingNurses) {
            if (n.application_status === 'Approved' && !n.referral_code) {
              const firstNameClean = String(n.full_name || 'RN')
                .split(/\s+/)[0]
                .replace(/[^A-Za-z]/g, '')
                .toUpperCase()
                .slice(0, 6) || 'NURSE';
              const refCode = `MDK-${firstNameClean}${n.user_id}`;
              db.prepare('UPDATE nurse_profiles SET referral_code = ? WHERE user_id = ?').run(refCode, n.user_id);
            }
            if (!n.availability_updated_at) {
              const localities = n.locality ? JSON.stringify([n.locality]) : '[]';
              let avail = 'Temporarily Unavailable';
              if (n.email === 'ananya.sharma@marutidreamkits.in') avail = 'Available for Work';
              else if (n.email === 'nisha.menon@marutidreamkits.in') avail = 'Available from Future Date';
              else if (n.application_status === 'Approved') avail = 'Currently Working';
              db.prepare(
                `UPDATE nurse_profiles
                 SET availability_status = ?,
                     preferred_localities_json = ?,
                     preferred_travel_area = ?,
                     availability_updated_at = datetime('now', ? || ' days')
                 WHERE user_id = ?`
              ).run(
                avail,
                localities,
                n.city ? `${n.city} Metro` : '',
                n.email === 'farah.ali@marutidreamkits.in' ? '-42' : '-2',
                n.user_id
              );
              if (n.email === 'farah.ali@marutidreamkits.in') {
                db.prepare("UPDATE users SET last_active_at = datetime('now', '-42 days') WHERE id = ?").run(n.user_id);
              }
            }
          }

          // 5. Seed configurable DreamCare Rewards rules
          const defaultRules: Array<[string, string, string, number, string]> = [
            [
              'Completed Assignment',
              'Completed & Reviewed Care Assignment',
              'Awarded when a confirmed home-care assignment is completed safely with proper shift handover and Admin review.',
              100,
              'Assignment status Completed + Reliability review verified by Admin. Never auto-awarded without review.',
            ],
            [
              'Learning Achievement',
              'Nurse Learning Centre Module Completion',
              'Recognises nurses who complete short professional homecare safety, privacy, and documentation modules with a passing score.',
              25,
              'Passing score (>=70%) on an active Learning Centre module + Admin verification.',
            ],
            [
              'Verified Referral',
              'Successful Approved Nurse Referral',
              'Recognises approved nurses who refer qualified peers who complete registration, upload valid documents, and pass Admin approval.',
              75,
              'Referred nurse registers via unique referral code, completes profile, and achieves Approved status. Admin eligibility review required.',
            ],
            [
              'Verified Service Contribution',
              'Positive Verified Family / Clinical Feedback',
              'Recognises documented punctuality, compassionate communication, or verified positive care feedback reviewed by Admin.',
              50,
              'Written or verified feedback reviewed by Maruti Dreamkits Admin. Unverified ratings are never used.',
            ],
            [
              'Admin-Approved Activity',
              'Special Network Contribution',
              'Configurable recognition for community mentorship, timely emergency shift support, or other Admin-approved initiatives.',
              40,
              'Explicit Admin approval with documented activity reference and remarks.',
            ],
          ];
          const insertRule = db.prepare(
            `INSERT OR IGNORE INTO reward_rules (category, title, description, default_points, eligibility_criteria, is_active)
             VALUES (?, ?, ?, ?, ?, 1)`
          );
          for (const [cat, title, desc, pts, crit] of defaultRules) {
            insertRule.run(cat, title, desc, pts, crit);
          }

          // 6. Seed active bi-monthly Reward Cycle
          db.prepare(
            `INSERT OR IGNORE INTO reward_cycles (cycle_code, title, start_date, end_date, status)
             VALUES ('CYCLE-2026-NOVDEC', 'Bi-Monthly Cycle · Nov–Dec 2026', '2026-11-01', '2026-12-31', 'Active')`
          ).run();

          const activeCycle = db
            .prepare("SELECT id FROM reward_cycles WHERE cycle_code = 'CYCLE-2026-NOVDEC'")
            .get() as { id: number } | undefined;

          // Seed sample reward entry for Ananya Sharma if present
          const ananya = db
            .prepare("SELECT id FROM users WHERE email = 'ananya.sharma@marutidreamkits.in'")
            .get() as { id: number } | undefined;
          if (ananya && activeCycle) {
            const existingLedger = (
              db.prepare('SELECT COUNT(*) as c FROM reward_ledger WHERE nurse_user_id = ?').get(ananya.id) as { c: number }
            ).c;
            if (existingLedger === 0) {
              db.prepare(
                `INSERT INTO reward_ledger (
                  nurse_user_id, cycle_id, category, activity_ref, title, points, reward_value_note,
                  approval_status, admin_remarks, reviewed_at, fulfilment_status
                ) VALUES
                (?, ?, 'Completed Assignment', 'MDK-ASG-INITIAL', 'Safe post-operative recovery completion & handover', 100, 'Cycle recognition points', 'Approved', 'Verified smooth handover and punctual attendance.', datetime('now', '-5 days'), 'Pending'),
                (?, ?, 'Verified Service Contribution', 'MDK-FB-2026', 'Verified family appreciation for elder mobility support', 50, 'Service excellence recognition', 'Pending Review', 'Awaiting bi-monthly Admin review sign-off.', NULL, 'Pending')`
              ).run(ananya.id, activeCycle.id, ananya.id, activeCycle.id);
            }
          }

          // 7. Seed 7 Nurse Learning Centre modules across all 7 required categories
          const modules: Array<{
            slug: string;
            category: string;
            title: string;
            summary: string;
            duration_mins: number;
            points_eligible: number;
            sections: { heading: string; body: string }[];
            quiz: { q: string; options: string[]; correctIndex: number }[];
          }> = [
            {
              slug: 'homecare-safety-essentials',
              category: 'Homecare Safety',
              title: 'Homecare Safety & Fall Prevention Basics',
              summary: 'Practical safety checks when working in a patient home, fall prevention for seniors, and emergency escalation.',
              duration_mins: 6,
              points_eligible: 25,
              sections: [
                {
                  heading: '1. First-Day Home Environment Scan',
                  body: 'Check lighting along hallways to the washroom, remove loose rugs, verify wheelchair brakes, and keep prescribed mobility aids within easy reach.',
                },
                {
                  heading: '2. Safe Escalation',
                  body: 'Never alter doctor-prescribed medication doses on request. If vitals cross safety thresholds or the patient shows sudden distress, notify family and escalate immediately.',
                },
              ],
              quiz: [
                {
                  q: 'Before helping a post-operative elderly patient stand up, what should you check first?',
                  options: [
                    'Sit them at the bed edge first, check for dizziness, ensure non-slip footwear and a clear path',
                    'Ask them to stand quickly to test leg strength',
                    'Turn off overhead lighting to keep the room calm',
                  ],
                  correctIndex: 0,
                },
                {
                  q: 'If a family member asks to double a blood pressure tablet without doctor orders, you should:',
                  options: [
                    'Give the extra tablet if they sign a notebook',
                    'Check vitals, decline changing prescribed doses independently, and contact the treating doctor',
                    'Skip checking vitals until the next shift',
                  ],
                  correctIndex: 1,
                },
              ],
            },
            {
              slug: 'infection-prevention-home',
              category: 'Infection Prevention',
              title: 'Hand Hygiene, Sterile Care & Sharps Disposal',
              summary: 'WHO 5 Moments of Hand Hygiene adapted for Indian homes, dressing hygiene, and safe sharps handling.',
              duration_mins: 7,
              points_eligible: 25,
              sections: [
                {
                  heading: '1. Clean Hands Before Every Touch',
                  body: 'Perform thorough soap-and-water handwashing or alcohol hand rub before patient contact, before aseptic procedures, after body fluid exposure, and after leaving the bedside.',
                },
                {
                  heading: '2. Safe Sharps & Waste',
                  body: 'Never two-hand recap used needles. Dispose lancets and insulin syringes into a puncture-proof container as per local biomedical waste instructions.',
                },
              ],
              quiz: [
                {
                  q: 'Which is the safest way to handle a used insulin needle after an injection?',
                  options: [
                    'Recap tightly using both hands and toss in household waste',
                    'Place immediately into a puncture-proof sharps container without two-hand recapping',
                    'Keep on the bedside table for the next shift nurse',
                  ],
                  correctIndex: 1,
                },
                {
                  q: 'When should hand hygiene be performed during home care?',
                  options: [
                    'Only at the start and end of a 12-hour shift',
                    'Before and after patient contact, before clean/aseptic tasks, and after touching surroundings',
                    'Only when hands look visibly soiled',
                  ],
                  correctIndex: 1,
                },
              ],
            },
            {
              slug: 'safe-patient-handling',
              category: 'Patient Handling',
              title: 'Safe Positioning, Transfers & Pressure-Sore Care',
              summary: 'Protect both the patient and your own back during bed turning, seating transfers, and skin checks.',
              duration_mins: 6,
              points_eligible: 25,
              sections: [
                {
                  heading: '1. Regular Repositioning',
                  body: 'For bedridden patients, reposition gently every 2 hours using draw sheets to avoid skin shear, keeping bony prominences cushioned and dry.',
                },
                {
                  heading: '2. Body Mechanics for Nurses',
                  body: 'Bend at your knees—not your waist—keep your feet shoulder-width apart, and request a second person when transferring heavy or non-weight-bearing patients.',
                },
              ],
              quiz: [
                {
                  q: 'How often should a bedridden patient generally be repositioned to help prevent pressure sores?',
                  options: ['Every 2 hours', 'Once every 12 hours', 'Only when they complain of pain'],
                  correctIndex: 0,
                },
                {
                  q: 'When lifting or assisting a patient transfer, which posture protects your spine?',
                  options: [
                    'Lock knees straight and twist at the waist',
                    'Wide base of support, bend at knees, keep patient close, and ask for help if needed',
                    'Pull solely by the patient’s arm',
                  ],
                  correctIndex: 1,
                },
              ],
            },
            {
              slug: 'accurate-care-documentation',
              category: 'Documentation Practices',
              title: 'Clear Daily Care Logs & Vital Recording',
              summary: 'How to record factual, objective vitals, tasks, and observations inside your Maruti Dreamkits Care Workspace.',
              duration_mins: 5,
              points_eligible: 25,
              sections: [
                {
                  heading: '1. Objective, Timely Entries',
                  body: 'Record exact numbers with timestamps (e.g., BP 126/82 mmHg at 08:15 AM) rather than vague statements like "felt okay".',
                },
                {
                  heading: '2. Documenting Skipped or Delayed Tasks',
                  body: 'If a task was skipped because the patient was asleep or a family requested a pause, record the factual reason clearly so the next shift stays aligned.',
                },
              ],
              quiz: [
                {
                  q: 'Which is the best example of professional care documentation?',
                  options: [
                    'Patient seemed fine all morning',
                    '09:00 AM — Temp 98.4°F, SpO2 98% on room air, morning mobility walk completed for 10 mins without dizziness',
                    'Everything normal as usual',
                  ],
                  correctIndex: 1,
                },
                {
                  q: 'If a scheduled care task cannot be completed during your shift, you should:',
                  options: [
                    'Mark it Completed anyway so the checklist looks clean',
                    'Record it accurately as Skipped/Pending with a brief factual note for Admin and the next nurse',
                    'Leave the workspace completely blank',
                  ],
                  correctIndex: 1,
                },
              ],
            },
            {
              slug: 'professional-conduct-home-care',
              category: 'Professional Conduct',
              title: 'Dignity, Punctuality & Scope of Practice',
              summary: 'Building lasting trust with Indian families through respectful boundaries, punctuality, and honest communication.',
              duration_mins: 5,
              points_eligible: 25,
              sections: [
                {
                  heading: '1. Respectful Boundaries',
                  body: 'Arrive on time in neat attire, keep personal phone usage minimal during active duty, and treat the patient’s home and privacy with care.',
                },
                {
                  heading: '2. Practise Within Your Scope',
                  body: 'Politely decline any clinical procedure outside your verified training and coordinate with Maruti Dreamkits Admin rather than taking unsafe risks.',
                },
              ],
              quiz: [
                {
                  q: 'If unexpected traffic will delay your arrival by 20 minutes, what is the right conduct?',
                  options: [
                    'Arrive silently without informing anyone',
                    'Notify Maruti Dreamkits Admin and coordinate ETA in advance so the patient is never left unattended',
                    'Cancel the entire week without notice',
                  ],
                  correctIndex: 1,
                },
                {
                  q: 'If asked to perform an invasive procedure you are not trained for, you should:',
                  options: [
                    'Watch a quick video and attempt it',
                    'Politely decline outside-scope procedures and escalate to the treating doctor and Maruti Dreamkits Admin',
                    'Ask a family helper to try it',
                  ],
                  correctIndex: 1,
                },
              ],
            },
            {
              slug: 'patient-privacy-dpdp',
              category: 'Patient Privacy',
              title: 'Patient Confidentiality & Data Privacy',
              summary: 'Protecting patient identity, medical reports, home addresses, and family details under strict privacy ethics.',
              duration_mins: 5,
              points_eligible: 25,
              sections: [
                {
                  heading: '1. Zero Public Sharing',
                  body: 'Never photograph patients, prescriptions, or family interiors for personal social media, WhatsApp statuses, or public community groups.',
                },
                {
                  heading: '2. Portal-Only Care Records',
                  body: 'Keep care observations inside the authorised Assignment Care Workspace and discuss sensitive updates only with authorised family members and Admin coordinators.',
                },
              ],
              quiz: [
                {
                  q: 'Can you share a photo of an interesting patient prescription in a public nurse group for advice?',
                  options: [
                    'Yes, if you crop half the page',
                    'No — patient medical records and identities must remain strictly confidential',
                    'Yes, after the assignment ends',
                  ],
                  correctIndex: 1,
                },
                {
                  q: 'Who may view confidential assignment care details?',
                  options: [
                    'Only the assigned nurse, authorised Maruti Dreamkits coordinators, and authorised family/medical team',
                    'Any nurse registered on the portal',
                    'Anyone with the patient’s locality name',
                  ],
                  correctIndex: 0,
                },
              ],
            },
            {
              slug: 'structured-care-handover',
              category: 'Care Handover',
              title: 'Safe Shift Handover Checklist',
              summary: 'Ensuring smooth continuity between day and night nurses or when completing a short-term assignment.',
              duration_mins: 5,
              points_eligible: 25,
              sections: [
                {
                  heading: '1. SBAR-Style Brief Handover',
                  body: 'Before leaving a shift, walk the incoming nurse or family caregiver through: latest vitals, medicines given & next due time, intake/output, mood/sleep, and any pending items.',
                },
                {
                  heading: '2. Never Leave Unattended',
                  body: 'Confirm the incoming nurse or authorised family member has arrived and reviewed the shift handover note before signing off.',
                },
              ],
              quiz: [
                {
                  q: 'What should always be included in a shift handover note?',
                  options: [
                    'Latest vitals, completed/pending tasks, medication timing, and any observations needing attention',
                    'Only the time you signed out',
                    'Personal opinions about household routines',
                  ],
                  correctIndex: 0,
                },
                {
                  q: 'Before leaving at the end of a high-need care shift, you should:',
                  options: [
                    'Leave as soon as the clock hits shift end even if no one is home',
                    'Wait for safe handover to the incoming nurse or authorised family member and update Admin if delayed',
                    'Leave the front door unlocked',
                  ],
                  correctIndex: 1,
                },
              ],
            },
          ];

          const insertModule = db.prepare(
            `INSERT OR IGNORE INTO learning_modules (
              slug, category, title, summary, duration_mins, content_sections_json, quiz_questions_json, pass_score, points_eligible, is_published
            ) VALUES (?, ?, ?, ?, ?, ?, ?, 70, ?, 1)`
          );
          for (const m of modules) {
            insertModule.run(
              m.slug,
              m.category,
              m.title,
              m.summary,
              m.duration_mins,
              JSON.stringify(m.sections),
              JSON.stringify(m.quiz),
              m.points_eligible
            );
          }

          // 8. Seed reliability record for any existing assignments if missing
          const existingAssignments = db
            .prepare('SELECT id, nurse_id, status FROM assignments')
            .all() as { id: number; nurse_id: number; status: string }[];
          const insertRel = db.prepare(
            `INSERT OR IGNORE INTO duty_reliability_records (
              assignment_id, nurse_user_id, duty_accepted_on_time, attendance_status,
              completion_status, handover_status, admin_review_status, admin_remarks
            ) VALUES (?, ?, 'Yes', 'Punctual', ?, ?, ?, ?)`
          );
          for (const asg of existingAssignments) {
            const comp = asg.status === 'Completed' ? 'Completed Smoothly' : 'In Progress';
            const hand = asg.status === 'Completed' ? 'Proper Handover' : 'Pending';
            const rev = asg.status === 'Completed' ? 'Verified' : 'Pending Review';
            const rem =
              asg.status === 'Completed'
                ? 'Verified punctual attendance and complete care handover.'
                : 'Active assignment reliability tracking initialised.';
            insertRel.run(asg.id, asg.nurse_id, comp, hand, rev, rem);
          }
        });
        tx();
      } finally {
        db.pragma('foreign_keys = ON');
      }

      const fkViolations = db.pragma('foreign_key_check') as unknown[];
      if (fkViolations.length > 0) {
        throw new Error(`Foreign key integrity check failed after migration 010: ${JSON.stringify(fkViolations)}`);
      }
    },
  },
];

export function runMigrations(): { applied: string[]; total: number } {
  db.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      id TEXT PRIMARY KEY,
      description TEXT NOT NULL,
      applied_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  const appliedRows = db.prepare('SELECT id FROM schema_migrations').all() as { id: string }[];
  const alreadyApplied = new Set(appliedRows.map((r) => r.id));
  const newlyApplied: string[] = [];

  for (const migration of MIGRATIONS) {
    if (alreadyApplied.has(migration.id)) continue;
    migration.run();
    db.prepare('INSERT INTO schema_migrations (id, description) VALUES (?, ?)').run(
      migration.id,
      migration.description
    );
    newlyApplied.push(migration.id);
  }

  return {
    applied: newlyApplied,
    total: MIGRATIONS.length,
  };
}

export function getAppliedMigrations() {
  return db
    .prepare('SELECT id, description, applied_at FROM schema_migrations ORDER BY id ASC')
    .all() as { id: string; description: string; applied_at: string }[];
}
