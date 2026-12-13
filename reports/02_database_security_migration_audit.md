# Maruti Dreamkits Nurse Portal — Second-Pass Database, Security & Migration Audit

> **Audit Mode:** Forensic, read-only ground-truth inventory. All personal data, credentials, tokens, and document contents are excluded; only schema metadata, aggregate statistics, and synthetic examples are reported.

---

## 1. Complete Database Inventory

### 1.1 Active, Orphan & Backup Database Files

| File Path | Size | Role / Status | Audit Notes |
| :--- | ---: | :--- | :--- |
| `data/app.db` | 536,576 B | **Active SQLite database** (`SQLITE_DB_PATH`) | 48 tables, 53 custom indexes, 10 applied migrations, `WAL` mode, `foreign_keys = ON`, `0` FK violations. |
| `data/app.db-wal` | 4,214,792 B | Active SQLite Write-Ahead Log | Large uncheckpointed WAL (~4.2 MB vs 536 KB main DB). Must run `PRAGMA wal_checkpoint(TRUNCATE)` in a clean maintenance window before any export. |
| `data/app.db-shm` | 32,768 B | Active WAL shared-memory index | Ephemeral runtime file; exclude from migration. |
| `data/maruti_dreamkits.sqlite` (+ `-shm`, `-wal`) | 4,096 B (+ 32 KB / 0 B) | **Orphan / Empty DB** (0 tables) | Default fallback path in `server/db/connection.ts` when `SQLITE_DB_PATH` is unset. Conflicting path risk if env var is omitted. |
| `data/nurse_portal.db` | 0 B | **Orphan / Empty file** | Legacy zero-byte placeholder. |
| `private_backups/mdk-backup-2026-12-08_21-36-55-131.sqlite-shm` & `-wal` | 32,768 B / 0 B | **Orphan backup sidecars** | Leftover WAL/SHM sidecars from an old backup whose primary `.sqlite` file is absent. Created by `POST /api/admin/system/backup` (`server/controllers/privacy.controller.ts`). |

---

### 1.2 The 10 Executed Migrations (Chronological Order)

| Order | Migration ID | Applied (UTC) | Scope |
| :---: | :--- | :--- | :--- |
| 1 | `001_initial_schema` | 2026-12-02 22:53:43 | Core tables (`users`, `sessions`, `otp_codes`, `nurse_profiles`, `nurse_references`, `nurse_documents`, `police_verifications`, `ai_screenings`, `badge_applications`, `duties`, `duty_offers`, `notifications`, `community_*`, `support_messages`, `audit_logs`). |
| 2 | `002_roles_standardized_statuses_and_fks` | 2026-12-02 22:53:43 | Added `clinical_reviewer` role, standardized Profile/Verification/Application statuses, session/OTP hardening, and `audit_logs` FKs. |
| 3 | `003_indexes_and_clinical_reviewer` | 2026-12-02 22:53:43 | Core performance indexes and default seeded Clinical Reviewer account. |
| 4 | `004_enhanced_onboarding_skills_badge_and_risk_rules` | 2026-12-02 23:18:40 | Added `nurse_skills`, `document_versions`, 6-status police workflow, screening reviewer columns, 10-status Verified Badge + payment verification, `platform_settings`, `verification_rules`. |
| 5 | `005_marketplace_applications_and_subscriptions` | 2026-12-02 23:55:44 | Added marketplace fields & Admin-only family PII columns to `duties`, standardized 9 application statuses, added `subscription_plans`, `nurse_subscriptions`, `application_quota_events`. |
| 6 | `006_admin_matching_offers_and_messages` | 2026-12-03 21:47:01 | Added duty risk classification, configurable matching weights, `duty_candidate_decisions`, formal offer & family agreement columns on `duty_offers`, and `admin_messages`. |
| 7 | `007_assignments_care_workspace_and_moderation` | 2026-12-04 21:34:28 | Added `assignments`, `assignment_status_history`, `assignment_care_tasks`, `assignment_vitals`, `assignment_care_notes`, `assignment_note_amendments`, and `community_reports`. |
| 8 | `008_agency_demo_and_family_enquiries` | 2026-12-04 22:44:51 | Added `agency_demo_enquiries` and `family_care_enquiries`. |
| 9 | `009_phase6_privacy_consents_security_and_backups` | 2026-12-08 21:31:51 | Added `user_consents`, `privacy_requests`, `document_download_tokens`, login lockout columns on `users`, and legal placeholder keys in `platform_settings`. |
| 10 | `010_phase7_network_availability_rewards_learning_reliability` | 2026-12-08 23:02:43 | Added Nurse Availability fields, `nurse_crm_notes`, `reward_rules`, `reward_cycles`, `reward_ledger`, `nurse_referrals`, `learning_modules`, `learning_completions`, `targeted_announcements`, `duty_reliability_records`. |

---

### 1.3 Complete 48-Table Inventory (Columns, Types, PKs, FKs & All 53 Custom Indexes)

> All `INTEGER[PK]` columns use SQLite `INTEGER PRIMARY KEY AUTOINCREMENT` unless marked composite PK. All timestamps are stored as `TEXT`. All booleans are stored as `INTEGER` (`0`/`1`).

| # | Table | Rows | Primary Key | Key Columns & Types | Foreign Keys | Custom Indexes (53 total) |
| :-: | :--- | :-: | :--- | :--- | :--- | :--- |
| 1 | `users` | 7 | `id:INT` | `role`, `full_name`, `email`, `mobile`, `password_hash`, `is_verified_otp:INT`, `is_active:INT`, `failed_login_attempts:INT`, `locked_until`, `last_login_at`, `last_active_at`, `created_at` | None | `idx_users_role_active(role, is_active)` |
| 2 | `sessions` | 2 | `id:INT` | `user_id:INT`, `token_hash:TEXT`, `expires_at`, `created_at`, `last_seen_at` | `user_id→users.id` | `idx_sessions_user_id(user_id)`, `idx_sessions_expires_at(expires_at)` |
| 3 | `otp_codes` | 13 | `id:INT` | `email`, `mobile`, `code_hash`, `expires_at`, `consumed:INT`, `attempts:INT`, `created_at` | None | `idx_otp_email_consumed(email, consumed)` |
| 4 | `user_consents` | 0 | `id:INT` | `user_id:INT`, `consent_type`, `policy_version`, `consent_given:INT`, `is_optional:INT`, `action`, `ip_hash`, `user_agent`, `created_at` | `user_id→users.id` | `idx_user_consents_user_type(user_id, consent_type, created_at DESC)` |
| 5 | `privacy_requests` | 0 | `id:INT` | `request_ref`, `user_id:INT`, `request_type`, `subject`, `details`, `status`, `admin_response`, `handled_by:INT`, `created_at`, `updated_at` | `user_id→users.id`, `handled_by→users.id` | `idx_privacy_requests_user(user_id, created_at DESC)`, `idx_privacy_requests_status(status, created_at DESC)` |
| 6 | `nurse_profiles` | 5 | `id:INT` | 71 cols: `user_id:INT`, `application_id`, `application_status`, `verification_status`, `correction_reason`, `admin_decision_reason`, `credentials_locked:INT`, `photo_file_name`, `photo_mime`, `dob`, `gender`, `emergency_contact_*`, `current_address`, `permanent_address`, `locality`, `city`, `state`, `pincode`, `lat:REAL`, `lng:REAL`, `languages_json`, `preferred_language`, `qualification`, `institution`, `graduation_year`, `council_name`, `registration_number`, `registration_expiry`, `experience_years:REAL`, `current_employer`, `previous_employment`, `clinical_summary`, `skills_json`, `preferred_services_json`, `high_risk_acknowledged:INT`, `availability_type`, `care_engagement_mode`, `duty_duration_preference`, `shift_preferences_json`, `preferred_working_days_json`, `expected_compensation_daily:INT`, `expected_compensation_monthly:INT`, `travel_radius_km:INT`, `service_area_notes`, `available_from`, `health/conduct/authenticity/privacy_declaration:INT`, `re_review_required:INT`, `re_review_reason`, `clinical_recommendation*`, `clinical_reviewed_by:INT`, `subscription_status`, `availability_status`, `availability_updated_at`, `preferred_localities_json`, `preferred_travel_area`, `shift_timing_pref`, `duty_hours_pref`, `work_arrangement_pref`, `engagement_term_pref`, `earliest_joining_date`, `recruitment_source`, `referral_code`, `referred_by_code`, `submitted_at`, `updated_at` | `user_id→users.id` | `idx_profiles_status(application_status)`, `idx_profiles_verification(verification_status)`, `idx_profiles_city(city)`, `idx_profiles_avail_status(availability_status)`, `idx_profiles_ref_code(referral_code)` |
| 7 | `nurse_skills` | 23 | `id:INT` | `user_id:INT`, `skill_id`, `self_declared_level`, `experience_duration`, `cases_handled`, `supporting_evidence`, `assessment_status`, `reviewer_remarks`, `reviewed_by:INT`, `reviewed_at`, `created_at`, `updated_at` | `user_id→users.id`, `reviewed_by→users.id` | `idx_nurse_skills_user(user_id)`, `idx_nurse_skills_status(assessment_status)` |
| 8 | `nurse_references` | 5 | `id:INT` | `user_id:INT`, `ref_name`, `designation`, `organization`, `phone`, `relationship`, `created_at` | `user_id→users.id` | *(PK only)* |
| 9 | `nurse_documents` | 6 | `id:INT` | `user_id:INT`, `doc_type`, `file_reference`, `original_name`, `stored_name`, `mime_type`, `file_size:INT`, `expiry_date`, `status`, `verification_status`, `admin_comment`, `ai_ocr_json`, `uploaded_at`, `updated_at` | `user_id→users.id` | `idx_documents_user_type(user_id, doc_type)`, `idx_documents_verif_status(verification_status)` |
| 10 | `document_versions` | 0 | `id:INT` | `document_id:INT`, `user_id:INT`, `doc_type`, `file_reference`, `original_name`, `stored_name`, `mime_type`, `file_size:INT`, `expiry_date`, `previous_status`, `previous_admin_comment`, `uploaded_at`, `replaced_at` | `document_id→nurse_documents.id`, `user_id→users.id` | `idx_doc_versions_doc(document_id, replaced_at DESC)` |
| 11 | `document_download_tokens` | 0 | `id:INT` | `token_hash`, `document_id:INT`, `user_id:INT`, `expires_at`, `used_at`, `created_at` | `document_id→nurse_documents.id`, `user_id→users.id` | `idx_doc_download_tokens_exp(expires_at)` |
| 12 | `police_verifications` | 5 | `id:INT` | `user_id:INT`, `reference_id`, `consent_given:INT`, `consent_date`, `current_address`, `permanent_address`, `previous_address`, `residence_duration`, `police_station`, `supporting_evidence`, `status`, `verification_status`, `reviewer_remarks`, `admin_internal_notes`, `submitted_at`, `updated_at` | `user_id→users.id` | `idx_police_status_v2(status)` |
| 13 | `ai_screenings` | 5 | `id:INT` | `user_id:INT`, `answers_json`, `mcq_score:INT`, `knowledge_score:INT`, `safety_rating`, `communication_rating`, `risk_level`, `risk_flags_json`, `knowledge_gaps_json`, `admin_brief`, `reviewer_status`, `reviewer_remarks`, `further_action_required`, `reviewed_by:INT`, `reviewed_at`, `completed_at`, `updated_at` | `user_id→users.id` | *(unique user_id / PK)* |
| 14 | `badge_applications` | 2 | `id:INT` | `user_id:INT`, `payment_status`, `fee_amount:INT`, `validity_days:INT`, `receipt_number`, `transaction_ref`, `payment_method`, `receipt_file_name`, `receipt_original_name`, `receipt_mime`, `paid_at`, `payment_verified:INT`, `payment_verified_by:INT`, `payment_verified_at`, `payment_rejection_reason`, `slot_date`, `slot_time`, `assessment_centre`, `assessment_mode`, `assessment_status`, `score_knowledge/practical/communication/safety:INT`, `assessor_name`, `assessor_notes`, `badge_status`, `verification_level`, `approved_services_json`, `badge_issued_at`, `badge_expires_at`, `updated_at` | `user_id→users.id`, `payment_verified_by→users.id` | `idx_badge_status_v2(badge_status, payment_verified)` |
| 15 | `verification_rules` | 23 | `id:INT` | `entity_type`, `entity_key`, `display_name`, `risk_level`, `requires_verified_badge:INT`, `min_qualification`, `min_experience_years:REAL`, `requires_skill_evidence:INT`, `requires_competency_assessment:INT`, `requires_council_registration:INT`, `requires_police_verified:INT`, `notes`, `updated_by:INT`, `updated_at` | `updated_by→users.id` | `idx_verification_rules_type(entity_type, risk_level)` |
| 16 | `subscription_plans` | 2 | `code:TEXT` | `name`, `monthly_price_inr:INT`, `monthly_application_limit:INT`, `expanded_opportunity_access:INT`, `priority_alerts:INT`, `description`, `features_json`, `is_active:INT`, `updated_by:INT`, `updated_at` | `updated_by→users.id` | *(PK only)* |
| 17 | `nurse_subscriptions` | 5 | `id:INT` | `user_id:INT`, `plan_code`, `status`, `starts_at`, `expires_at`, `assigned_by:INT`, `notes`, `updated_at` | `user_id→users.id`, `plan_code→subscription_plans.code`, `assigned_by→users.id` | `idx_nurse_sub_plan(plan_code, status)` |
| 18 | `application_quota_events` | 0 | `id:INT` | `nurse_id:INT`, `duty_id:INT`, `month_ist`, `created_at` | `nurse_id→users.id`, `duty_id→duties.id` | `idx_quota_nurse_month(nurse_id, month_ist)` |
| 19 | `duties` | 5 | `id:INT` | 38 cols: `duty_code`, `title`, `care_type`, `care_mode`, `duty_frequency`, `risk_classification`, `locality`, `city`, `lat:REAL`, `lng:REAL`, `shift_type`, `start_date`, `duration_days:INT`, `daily_payout:INT`, `show_compensation:INT`, `min_qualification`, `min_experience_years:REAL`, `required_skills_json`, `require_skill_evidence/competency_assessment/verified_badge/police_verified/council_registration:INT`, `care_notes`, `special_instructions`, `clinical_review_status/notes`, `clinical_reviewed_by:INT`, `clinical_reviewed_at`, `family_contact_name`, `family_phone`, `exact_address`, `patient_private_notes`, `status`, `assigned_nurse_id:INT`, `created_by:INT`, `created_at` | `assigned_nurse_id→users.id`, `created_by→users.id` | `idx_duties_status(status, city)` |
| 20 | `duty_offers` | 1 | `id:INT` | `duty_id:INT`, `nurse_id:INT`, `source`, `status`, `offer_status`, `offer_conditions`, `offer_sent_at`, `offer_viewed_at`, `offer_responded_at`, `offer_expires_at`, `family_agreement_status`, `family_agreement_at`, `family_agreement_by:INT`, `family_agreement_notes`, `confirmed_at`, `confirmed_by:INT`, `distance_km:REAL`, `ai_match_score:INT`, `ai_match_reason`, `nurse_note`, `admin_note`, `eligibility_snapshot_json`, `submitted_at`, `submitted_month_ist`, `created_at`, `updated_at` | `duty_id→duties.id`, `nurse_id→users.id` | `idx_duty_offers_status_v2(status, duty_id)`, `idx_duty_offers_formal_status(offer_status, duty_id)`, `idx_duty_offers_nurse_v2(nurse_id, updated_at DESC)` |
| 21 | `duty_candidate_decisions` | 0 | `id:INT` | `duty_id:INT`, `nurse_id:INT`, `admin_status`, `admin_remarks`, `override_applied:INT`, `override_reason`, `clinical_review_status`, `clinical_reviewer_remarks`, `clinical_reviewed_by:INT`, `clinical_reviewed_at`, `updated_by:INT`, `updated_at`, `created_at` | `duty_id→duties.id`, `nurse_id→users.id`, `clinical_reviewed_by→users.id`, `updated_by→users.id` | `idx_candidate_decisions_duty(duty_id, admin_status)`, `idx_candidate_decisions_clinical(clinical_review_status)` |
| 22 | `assignments` | 1 | `id:INT` | `assignment_ref`, `duty_id:INT`, `offer_id:INT`, `nurse_id:INT`, `patient_ref_code`, `care_category`, `care_mode`, `authorised_care_summary`, `general_location`, `city`, `shift_timing`, `duty_frequency`, `start_date`, `end_date`, `compensation_display`, `show_compensation:INT`, `status`, `admin_support_contact`, `care_plan_json`, `emergency_escalation_instructions`, `workspace_access_revoked_at`, `confirmed_by:INT`, `confirmed_at`, `created_at`, `updated_at` | `duty_id→duties.id`, `offer_id→duty_offers.id`, `nurse_id→users.id`, `confirmed_by→users.id` | `idx_assignments_duty(duty_id)`, `idx_assignments_nurse_status(nurse_id, status)` |
| 23 | `assignment_status_history` | 1 | `id:INT` | `assignment_id:INT`, `previous_status`, `new_status`, `changed_by:INT`, `changed_by_name`, `changed_by_role`, `reason`, `created_at` | `assignment_id→assignments.id`, `changed_by→users.id` | `idx_asg_history_asg(assignment_id, created_at DESC)` |
| 24 | `assignment_care_tasks` | 0 | `id:INT` | `assignment_id:INT`, `patient_ref_code`, `task_date`, `task_key`, `task_label`, `scheduled_time`, `completion_status`, `actual_completion_time`, `nurse_remarks`, `exception_reason`, `completed_by_nurse_id:INT`, `is_admin_configured:INT`, `created_at`, `updated_at` | `assignment_id→assignments.id`, `completed_by_nurse_id→users.id` | `idx_asg_tasks_asg_date(assignment_id, task_date)` |
| 25 | `assignment_vitals` | 0 | `id:INT` | `assignment_id:INT`, `patient_ref_code`, `nurse_id:INT`, `recorded_date`, `recorded_time`, `vital_type`, `vital_label`, `recorded_value`, `unit`, `systolic:REAL`, `diastolic:REAL`, `numeric_value:REAL`, `is_unusual:INT`, `flag_reason`, `remarks`, `reviewed_by:INT`, `reviewed_at`, `created_at` | `assignment_id→assignments.id`, `nurse_id→users.id`, `reviewed_by→users.id` | `idx_asg_vitals_asg(assignment_id, recorded_date DESC, recorded_time DESC)` |
| 26 | `assignment_care_notes` | 0 | `id:INT` | `assignment_id:INT`, `patient_ref_code`, `nurse_id:INT`, `author_name`, `author_role`, `note_type`, `title`, `content`, `requires_admin_attention:INT`, `is_incident:INT`, `created_at` | `assignment_id→assignments.id`, `nurse_id→users.id` | `idx_asg_notes_asg(assignment_id, created_at DESC)` |
| 27 | `assignment_note_amendments` | 0 | `id:INT` | `note_id:INT`, `assignment_id:INT`, `amended_by:INT`, `amended_by_name`, `amended_by_role`, `amendment_reason`, `amended_content`, `created_at` | `note_id→assignment_care_notes.id`, `assignment_id→assignments.id`, `amended_by→users.id` | `idx_asg_amend_note(note_id, created_at ASC)` |
| 28 | `duty_reliability_records` | 1 | `id:INT` | `assignment_id:INT`, `nurse_user_id:INT`, `duty_accepted_on_time`, `attendance_status`, `completion_status`, `handover_status`, `incidents_count:INT`, `incident_notes`, `verified_family_feedback`, `family_feedback_verified:INT`, `admin_review_status`, `admin_remarks`, `dispute_status`, `dispute_reason`, `dispute_submitted_at`, `dispute_resolution_notes`, `reviewed_by:INT`, `reviewed_at`, `created_at`, `updated_at` | `assignment_id→assignments.id`, `nurse_user_id→users.id`, `reviewed_by→users.id` | `idx_reliability_nurse(nurse_user_id, admin_review_status)` |
| 29 | `nurse_crm_notes` | 0 | `id:INT` | `nurse_user_id:INT`, `author_id:INT`, `author_name`, `note_type`, `note`, `follow_up_date`, `follow_up_status`, `created_at`, `updated_at` | `nurse_user_id→users.id`, `author_id→users.id` | `idx_crm_notes_nurse(nurse_user_id, created_at DESC)` |
| 30 | `reward_rules` | 5 | `id:INT` | `category`, `title`, `description`, `default_points:INT`, `eligibility_criteria`, `is_active:INT`, `updated_by:INT`, `updated_at` | `updated_by→users.id` | *(PK only)* |
| 31 | `reward_cycles` | 1 | `id:INT` | `cycle_code`, `title`, `start_date`, `end_date`, `status`, `redemption_terms`, `published_at`, `published_by:INT`, `created_at`, `updated_at` | `published_by→users.id` | *(PK only)* |
| 32 | `reward_ledger` | 2 | `id:INT` | `nurse_user_id:INT`, `cycle_id:INT`, `category`, `activity_ref`, `title`, `points:INT`, `reward_value_note`, `approval_status`, `admin_remarks`, `reviewed_by:INT`, `reviewed_at`, `fulfilment_status`, `fulfilment_reference`, `fulfilled_at`, `created_at`, `updated_at` | `nurse_user_id→users.id`, `cycle_id→reward_cycles.id`, `reviewed_by→users.id` | `idx_reward_ledger_nurse(nurse_user_id, created_at DESC)`, `idx_reward_ledger_cycle(cycle_id, approval_status)` |
| 33 | `nurse_referrals` | 0 | `id:INT` | `referrer_user_id:INT`, `referred_user_id:INT`, `referral_code`, `eligibility_status`, `reward_status`, `reward_ledger_id:INT`, `admin_remarks`, `reviewed_by:INT`, `reviewed_at`, `created_at`, `updated_at` | `referrer_user_id→users.id`, `referred_user_id→users.id`, `reward_ledger_id→reward_ledger.id`, `reviewed_by→users.id` | `idx_referrals_referrer(referrer_user_id, created_at DESC)` |
| 34 | `learning_modules` | 7 | `id:INT` | `slug`, `category`, `title`, `summary`, `duration_mins:INT`, `content_sections_json`, `quiz_questions_json`, `pass_score:INT`, `points_eligible:INT`, `is_published:INT`, `created_by:INT`, `created_at`, `updated_at` | `created_by→users.id` | *(PK / unique slug)* |
| 35 | `learning_completions` | 0 | `id:INT` | `module_id:INT`, `nurse_user_id:INT`, `score_percent:INT`, `passed:INT`, `answers_json`, `attempts:INT`, `completed_at`, `updated_at` | `module_id→learning_modules.id`, `nurse_user_id→users.id` | `idx_learning_comp_nurse(nurse_user_id, passed)` |
| 36 | `targeted_announcements` | 0 | `id:INT` | `title`, `message`, `announcement_type`, `audience_filter_json`, `recipient_count:INT`, `skipped_opt_out_count:INT`, `link`, `respect_preferences:INT`, `created_by:INT`, `created_at` | `created_by→users.id` | *(PK only)* |
| 37 | `notifications` | 3 | `id:INT` | `user_id:INT`, `title`, `message`, `type`, `link`, `is_read:INT`, `created_at` | `user_id→users.id` | `idx_notifications_user_read(user_id, is_read)` |
| 38 | `admin_messages` | 0 | `id:INT` | `nurse_id:INT`, `sender_id:INT`, `sender_name`, `sender_role`, `category`, `subject`, `body`, `related_duty_id:INT`, `is_read:INT`, `read_at`, `created_at` | `nurse_id→users.id`, `sender_id→users.id`, `related_duty_id→duties.id` | `idx_admin_messages_nurse(nurse_id, created_at DESC)` |
| 39 | `support_messages` | 0 | `id:INT` | `user_id:INT`, `subject`, `category`, `message`, `status`, `admin_reply`, `created_at` | `user_id→users.id` | *(PK only)* |
| 40 | `community_posts` | 3 | `id:INT` | `user_id:INT`, `author_first_name`, `author_city`, `category`, `title`, `body`, `likes_count:INT`, `moderation_status`, `created_at` | `user_id→users.id` | *(PK only)* |
| 41 | `community_comments` | 2 | `id:INT` | `post_id:INT`, `user_id:INT`, `author_first_name`, `author_city`, `body`, `created_at` | `post_id→community_posts.id`, `user_id→users.id` | *(PK only)* |
| 42 | `community_likes` | 0 | `(post_id, user_id)` | Composite PK `(post_id:INT, user_id:INT)` | `post_id→community_posts.id`, `user_id→users.id` | *(Composite PK)* |
| 43 | `community_reports` | 0 | `id:INT` | `post_id:INT`, `reporter_id:INT`, `reporter_name`, `reason`, `details`, `status`, `reviewed_by:INT`, `reviewed_at`, `moderator_notes`, `created_at` | `post_id→community_posts.id`, `reporter_id→users.id`, `reviewed_by→users.id` | `idx_community_reports_status(status, created_at DESC)` |
| 44 | `agency_demo_enquiries` | 0 | `id:INT` | `enquiry_ref`, `full_name`, `organisation_name`, `work_email`, `mobile`, `city`, `organisation_type`, `approx_patients`, `approx_nurses`, `interested_in`, `message`, `status`, `demo_scheduled_date`, `internal_notes`, `assigned_admin_id:INT`, `ip_hash`, `created_at`, `updated_at` | `assigned_admin_id→users.id` | `idx_agency_enq_status_created`, `idx_agency_enq_interest`, `idx_agency_enq_dup` |
| 45 | `family_care_enquiries` | 0 | `id:INT` | `enquiry_ref`, `full_name`, `mobile`, `email`, `city_locality`, `patient_care_requirement`, `required_care_category`, `expected_start_date`, `preferred_duty_type`, `message`, `status`, `internal_notes`, `assigned_admin_id:INT`, `ip_hash`, `created_at`, `updated_at` | `assigned_admin_id→users.id` | `idx_family_enq_status_created`, `idx_family_enq_category`, `idx_family_enq_dup` |
| 46 | `audit_logs` | 14 | `id:INT` | `actor_id:INT`, `actor_name`, `actor_role`, `target_nurse_id:INT`, `action`, `reason`, `metadata_json`, `created_at` | `actor_id→users.id`, `target_nurse_id→users.id` | `idx_audit_created(created_at DESC)`, `idx_audit_target_created(target_nurse_id, created_at DESC)` |
| 47 | `platform_settings` | 12 | `key:TEXT` | `value:TEXT`, `updated_by:INT`, `updated_at` | `updated_by→users.id` | *(PK only)* |
| 48 | `schema_migrations` | 10 | `id:TEXT` | `description`, `applied_at` | None | *(PK only)* |

---

### 1.4 Duplicate, Obsolete, or Conflicting Data Structures

1. **Duplicate Skills Representation:** `nurse_profiles.skills_json` (JSON text) duplicates the normalized `nurse_skills` table (`server/controllers/nurse.controller.ts:546-702`).
2. **Duplicate Availability & Preference Columns on `nurse_profiles`:** Legacy Phase 1–4 columns (`availability_type`, `care_engagement_mode`, `duty_duration_preference`, `shift_preferences_json`, `available_from`) coexist alongside overlapping Phase 7 columns (`availability_status`, `work_arrangement_pref`, `engagement_term_pref`, `shift_timing_pref`, `duty_hours_pref`, `earliest_joining_date`).
3. **Duplicate Subscription Status:** `nurse_profiles.subscription_status` duplicates authoritative subscription state in `nurse_subscriptions`.
4. **Dual Status Columns on `nurse_documents`, `police_verifications`, and `duty_offers`:**
   - `nurse_documents` stores both `status` and `verification_status`.
   - `police_verifications` stores both `status` and `verification_status`.
   - `duty_offers` stores both `status` (application lifecycle) and `offer_status` (formal offer lifecycle) with overlapping values (`Accepted`, `Declined`, `Assignment Confirmed`), creating potential state drift.
5. **Dual Address Storage:** `current_address` and `permanent_address` exist on both `nurse_profiles` and `police_verifications` without synchronization.
6. **Obsolete / Retired Public Feature Table:** `agency_demo_enquiries` remains active in DB and API routes despite the "For Agencies" experience being removed from the Nurse-only public UI.
7. **Unenforced Foreign Keys on Staff Audit Columns:** Several `*_by` columns (`ai_screenings.reviewed_by`, `nurse_profiles.clinical_reviewed_by`, `duties.clinical_reviewed_by`, `duty_offers.family_agreement_by`, `duty_offers.confirmed_by`) are plain `INTEGER` without FK constraints in SQLite.
8. **Missing Core Entities for Multi-Portal Architecture:** No `families` or `patients` tables exist; family PII (`family_contact_name`, `family_phone`, `exact_address`, `patient_private_notes`) is denormalized inside `duties`, and `assignments.patient_ref_code` is a synthetic text string (`PAT-YYYY-NNNN`) with no relational parent.

---

### 1.5 Entity Relationship Summary

- **Identity Core (`users`)** is the universal root (`role ∈ {nurse, admin, clinical_reviewer}`).
- **Nurse Onboarding & Verification** hangs 1:1 off `users.id`: `nurse_profiles`, `police_verifications`, `ai_screenings`, `badge_applications`, `nurse_subscriptions`; and 1:N off `users.id`: `nurse_skills`, `nurse_references`, `nurse_documents` (→ 1:N `document_versions`, 1:N `document_download_tokens`), `nurse_crm_notes`.
- **Payments** are split: ₹500 Verified Badge manual payment fields (`transaction_ref`, `receipt_number`, `receipt_file_name`, `payment_verified`, `payment_verified_by`) live directly inside `badge_applications`, while subscription entitlements live in `subscription_plans` ← `nurse_subscriptions` (Admin-assigned, no transaction ledger table).
- **Opportunities → Offers → Assignments:** Admin creates `duties` → Nurses apply (consuming an immutable row in `application_quota_events` keyed by `(nurse_id, month_ist)`) or Admin evaluates `duty_candidate_decisions` & sends `duty_offers` → Upon Nurse acceptance + Admin-recorded `family_agreement_status='Agreed'` + Admin confirmation, a 1:1 `assignments` record is created from `duty_offers.id` → Care Workspace hangs 1:N off `assignments.id` (`assignment_status_history`, `assignment_care_tasks`, `assignment_vitals`, `assignment_care_notes` → 1:N `assignment_note_amendments`, plus `duty_reliability_records`).

---

## 2. Data & File Inventory (Aggregate Only — Zero PII Exposed)

### 2.1 Approximate Record Counts & Domain Breakdown (`data/app.db`)

| Domain | Total Rows | Aggregate Non-PII Breakdown |
| :--- | :---: | :--- |
| **Users (`users`)** | 7 | 1 active `admin`, 1 active `clinical_reviewer`, 5 active `nurse` accounts (seeded dataset). |
| **Nurse Profiles (`nurse_profiles`)** | 5 | App status: 2 `Approved`, 2 `Under Review`, 1 `Correction Required`. Verification status: 2 `Verified`, 2 `In Progress`, 1 `Issue Found`. |
| **Nurse Skills (`nurse_skills`)** | 23 | Structured skill declarations across the 5 seeded nurses. |
| **Nurse References (`nurse_references`)** | 5 | 1 reference per seeded nurse. |
| **Documents (`nurse_documents` / `document_versions`)** | 6 / 0 | 5 `council_registration` (2 Verified, 2 Uploaded/Pending, 1 Rejected/Issue Found) + 1 `government_id` (Verified). All 6 have `seed_*` filenames. |
| **Police Verifications (`police_verifications`)** | 5 | 2 `Verified`, 2 `In Progress`, 1 `Consent Submitted`. |
| **Clinical Screenings (`ai_screenings`)** | 5 | Risk levels: 2 `Low`, 2 `Medium`, 1 `High`; all 5 `Pending Human Review`. |
| **Badge Payments & Assessments (`badge_applications`)** | 2 | Both ₹500 `Paid` + `payment_verified=1` (1 `Verified`, 1 `Assessment Scheduled`). |
| **Subscriptions & Quota (`nurse_subscriptions` / `application_quota_events`)** | 5 / 0 | All 5 nurses on `free` (`Active`, 1 app/month limit); 0 quota events consumed yet. |
| **Duties (`duties`)** | 5 | 4 `Open` (2 Basic Assistance, 1 Moderate Care, 1 High-Risk Clinical Care) + 1 `Assigned` (Moderate Care). |
| **Applications / Offers (`duty_offers`)** | 1 | 1 `admin_offer` with status `Assignment Confirmed` & `family_agreement_status='Agreed'`. |
| **Assignments & Care Workspace (`assignments` / `tasks` / `vitals` / `notes`)** | 1 / 0 / 0 / 0 | 1 `Confirmed` assignment (1 status history row, 1 reliability record; 0 vitals, 0 tasks, 0 notes recorded yet). |
| **Rewards / Learning / Community / Audit** | 2 / 7 / 5 / 14 | 2 `reward_ledger` entries (1 cycle, 5 rules), 7 `learning_modules` (0 completions), 3 `community_posts` + 2 `community_comments`, 14 `audit_logs`, 13 `otp_codes`, 2 `sessions`. |

### 2.2 Sensitive Personal Information (PII) & Protected Health Information (PHI) Classification

| Sensitivity Tier | Data Elements | Storage Locations |
| :--- | :--- | :--- |
| **Restricted Auth / Credentials** | Password scrypt hashes, SHA-256 session token hashes, SHA-256 OTP hashes, SHA-256 download token hashes | `users.password_hash`, `sessions.token_hash`, `otp_codes.code_hash`, `document_download_tokens.token_hash` |
| **High-Sensitivity Identity & KYC (DPDP Personal Data)** | Full name, DOB, gender, email, mobile, emergency contacts, current/permanent/previous residential addresses, GPS lat/lng, police station, nursing council registration numbers, Government Photo IDs (Aadhaar/PAN), professional references, AI-extracted OCR copies | `users`, `nurse_profiles`, `nurse_references`, `nurse_documents` (`stored_name`, `ai_ocr_json`), `document_versions`, `police_verifications` |
| **High-Sensitivity Family & Patient Health Data (PHI)** | Family contact name, family phone, exact patient residential address, private clinical/patient notes, family care enquiry clinical requirements, daily care tasks, vital signs (BP, SpO2, pulse, temp, glucose, RR), shift care notes, incident reports, note amendments | `duties` (`family_*`, `exact_address`, `patient_private_notes`), `family_care_enquiries`, `assignments`, `assignment_care_tasks`, `assignment_vitals`, `assignment_care_notes`, `assignment_note_amendments` |
| **Financial / Payment Evidence** | Payment references, receipt numbers, uploaded payment receipt images/PDFs, expected daily/monthly compensation | `badge_applications`, `nurse_profiles.expected_compensation_*` |

### 2.3 Forensic Inventory of the 63 Local Files in `private_uploads/`

| Category | File Count | Extension / Size | Naming Pattern | DB Reference Status | Audit Finding |
| :--- | :---: | :--- | :--- | :--- | :--- |
| **Unreferenced Disk Orphans** | **63** | `.png` (all **63 files are exactly 70 bytes**; total 4,410 B) | `<timestamp>_<24hex>.png` (Multer format) | **0 referenced in DB** | All 63 files are tiny 70-byte synthetic test PNGs (1×1 pixel QA artifacts) left behind from earlier upload tests — **none belong to live DB records**. |
| **Referenced Active Documents (Missing on Disk)** | **6 DB rows** | `.pdf` (851–921 B recorded in DB) | `seed_*.pdf` | Referenced in `nurse_documents` (5 `council_registration`, 1 `government_id`) | **BROKEN INTEGRITY:** All 6 DB-referenced seed PDFs are **missing from `private_uploads/`** (`resolvePrivateFilePath` returns `null` → `404 FILE_UNAVAILABLE`). |
| **Referenced Profile Photos** | **0** | N/A | N/A | 0 non-empty `photo_file_name` rows | None currently stored. |
| **Referenced Badge Receipts** | **0** | N/A | N/A | 0 non-empty `receipt_file_name` rows | None currently stored. |
| **Public Non-Brand Static Files (`public/assets/aistudio/`)** | **3 non-logo files** | 1 `.pdf` + 2 `.jpg` | Uploaded review screenshots & app PDF | Unauthenticated static files | Publicly downloadable without login; must be purged before production. |

---

## 3. Authentication and RBAC Deep-Dive

### 3.1 Password Hashing & Session Implementation
- **Password Hashing (`server/utils/helpers.ts:6-20`):**
  - Uses Node.js `crypto.scryptSync(password, salt, 64)` with a 16-byte random hex salt (`salt:derivedHex`).
  - Uses default Node scrypt cost parameters (`N=16384, r=8, p=1`) and runs **synchronously on the Node event loop**, enabling CPU-exhaustion DoS under concurrent login load.
  - Verification uses `crypto.timingSafeEqual` after length check.
- **Session Generation & Validation (`server/services/auth.service.ts:62-78`, `server/middleware/auth.middleware.ts:75-130`):**
  - Generates 32 cryptographically random bytes (`64` hex chars = 256 bits entropy); stores `SHA-256(token)` in `sessions.token_hash`.
  - Fixed **24-hour absolute TTL** (`SESSION_TTL_MS`), plus executes 2 synchronous SQLite `UPDATE` writes (`sessions.last_seen_at`, `users.last_active_at`) on **every single authenticated API request**.
  - **Timestamp Format Mismatch Bug:** `expires_at` is stored as ISO-8601 (`YYYY-MM-DDTHH:MM:SS.sssZ`), while cleanup runs `DELETE FROM sessions WHERE expires_at < datetime('now')` (space-separated `YYYY-MM-DD HH:MM:SS`). Same-day expired rows are not pruned until the next UTC day (JS `Date` check still blocks expired tokens at request time).
- **Client Token Handling (`src/lib/api.ts:1-11`):**
  - Stores bearer token strictly in module memory (`inMemoryToken`) — zero `localStorage`/`sessionStorage` exposure, but any browser refresh or mobile PWA resume logs the user out immediately.

### 3.2 `ADMIN_PASSCODE` Bypass Analysis (`server/services/auth.service.ts:158-197`)
- When `process.env.ADMIN_PASSCODE` is set (undocumented in `.env.example`):
  1. Matching `password === ADMIN_PASSCODE` with blank email or `'admin@marutidreamkits.com'` calls `ensureEnvAdminUser()`, returning the **first active admin row in `users`** regardless of email.
  2. **Bypasses `assertAccountNotLocked`** (no brute-force lockout protection).
  3. **Auto-provisions an Admin account** if none exists.
  4. **Zero non-repudiation** across multiple operators sharing the env passcode.

### 3.3 Audit of All 16 RBAC Permissions & Enforcement Drift

`ROLE_PERMISSIONS` (`server/middleware/auth.middleware.ts:22-68`) declares **16 permissions**, yet **only 1 (`community:participate`) is actually enforced via `requirePermission(...)`** (`server/routes/community.routes.ts:17-21`). The other 15 permissions are unused declarations while routes rely on coarse role checks (`requireNurse`, `requireAdmin`, `requireReviewerOrAdmin`, `requireAuth`).

| # | Permission Key | Granted To | Actual Middleware Enforcement | Enforcement Gap / Risk |
| :-: | :--- | :--- | :--- | :--- |
| 1 | `nurse:self` | `nurse` | Not called (`requireNurse`) | Low today; breaks if granular nurse tiers added. |
| 2 | `clinical:review_dossiers` | `clinical_reviewer`, `admin` | Not called (`requireReviewerOrAdmin`) | Low today. |
| 3 | `clinical:assess_competency` | `clinical_reviewer`, `admin` | Not called (`requireReviewerOrAdmin`) | **Medium:** Clinical Reviewer can award `Verified` badge directly via `POST /api/admin/badge/:userId/assess`. |
| 4 | `clinical:review_screening` | `clinical_reviewer`, `admin` | Not called (`requireReviewerOrAdmin`) | Low today. |
| 5 | `clinical:recommend_status` | `clinical_reviewer`, `admin` | Not called (`requireReviewerOrAdmin`) | Low today. |
| 6 | `clinical:manage_risk_rules` | `clinical_reviewer`, `admin` | Not called (`requireReviewerOrAdmin`) | **Medium:** Clinical Reviewer can mutate global `verification_rules`. |
| 7 | `admin:approve_documents` | `admin` | Not called (`requireAdmin`) | Low today. |
| 8 | `admin:manage_profiles` | `admin` | Not called (`requireAdmin`) | Low today. |
| 9 | `admin:verify_payments` | `admin` | Not called (`requireAdmin`) | Low today. |
| 10 | `admin:manage_settings` | `admin` | Not called (`requireAdmin`) | Low today. |
| 11 | `admin:manage_police` | `admin` | Not called (`requireAdmin`) | Low today. |
| 12 | `admin:manage_duties` | `admin` | Not called (`requireAdmin`) | Low today. |
| 13 | `admin:manage_users` | `admin` | Not called (`requireAdmin`) | Low today. |
| 14 | `admin:manage_support` | `admin` | Not called (`requireAdmin`) | Low today. |
| 15 | `community:participate` | All 3 roles | **Enforced** via `requirePermission('community:participate')` | Properly enforced across 5 community routes. |
| 16 | `dashboard:view_metrics` | `clinical_reviewer`, `admin` | Not called (`requireReviewerOrAdmin`) | Low today. |

---

## 4. Complete API Security Audit

### 4.1 Complete API Route Authorization Matrix (~126 Endpoints)

| Router / Prefix | Auth Level | Routes |
| :--- | :--- | :--- |
| **Public (No Auth)** | **Unauthenticated** | `GET /api/health`, `GET /api/meta`, `GET /api/legal/config`, `POST /api/auth/{register,resend-otp,verify-otp,login,admin/claim,admin/login,staff/login}` *(rate-limited)*, `POST /api/auth/{test-nurse,test-reviewer}` *(non-prod, NO rate limit)*, `POST /api/enquiries/{agency-demo,family-care}` *(rate-limited + honeypot)* |
| **Token-or-Auth** | `optionalAuth` + 60s single-use token | `GET /api/documents/:docId/file` *(Bearer or `?dt=<token>`, owner/Admin/Clinical Reviewer, audit-logged)* |
| **Any Authenticated User** | `requireAuth` | `GET /api/verification-rules`, `GET /api/auth/me`, `POST /api/auth/{logout,logout-all}`, `GET /api/privacy/me`, `POST /api/privacy/{consents,requests}`, `GET /api/nurse/photo/:userId`, `POST /api/documents/:docId/download-token`, `POST /api/documents/:docId/ocr` *(NO rate limit)*, `GET /api/badge/receipt/:userId` *(owner/Admin)*, `GET /api/assignments(/:assignmentId)`, `POST /api/assignments/:assignmentId/notes/:noteId/amend`, `GET /api/notifications`, `POST /api/notifications/read-all`, `GET/POST /api/support` |
| **Permission-Gated** | `requirePermission('community:participate')` | `GET/POST /api/community/posts`, `POST /api/community/posts/:postId/{like,comments,report}` |
| **Nurse Only** | `requireNurse` | `GET /api/nurse/{overview,opportunities,opportunities/:dutyId,applications,messages}`, `POST /api/nurse/opportunities/:dutyId/apply`, `POST /api/nurse/applications/:applicationId/withdraw`, `POST /api/nurse/messages/:messageId/read`, `PUT /api/nurse/profile` *(NO Zod schema)*, `POST /api/nurse/photo`, `POST/DELETE /api/nurse/references(/:id)`, `GET/POST /api/documents`, `POST /api/documents/upload`, `POST /api/{police,screening,nurse/submit}`, `POST /api/badge/{pay,receipt,schedule}`, `GET /api/duties/my`, `POST /api/duties/offers/:offerId/{view,respond}`, `PATCH /api/assignments/:assignmentId/tasks/:taskId`, `POST /api/assignments/:assignmentId/{vitals,notes}`, `GET/PUT /api/nurse/availability`, `GET /api/nurse/{rewards,referrals,learning,reliability}`, `POST /api/nurse/learning/:moduleId/complete`, `POST /api/nurse/reliability/:recordId/dispute` |
| **Reviewer or Admin** | `requireReviewerOrAdmin` | `GET /api/admin/{metrics,applications,applications/:userId,verification-rules,duties,duties/:dutyId/matches,matching-weights,messages,community/reports}`, `POST /api/admin/applications/:userId/{clinical-recommendation,screening/review}`, `PATCH /api/admin/applications/:userId/skills/:skillId/assess`, `POST /api/admin/badge/:userId/assess`, `PUT /api/admin/verification-rules/:id`, `PATCH /api/admin/duties/:dutyId/risk`, `POST /api/admin/duties/:dutyId/{match,clinical-review/:nurseId}`, `GET /api/assignments/:assignmentId/family-export`, `GET /api/admin/network/{nurses,nurses/:userId/notes,analytics}`, `GET /api/admin/{rewards,referrals,learning,engagement/announcements,reliability}` |
| **Admin Only** | `requireAdmin` | `POST /api/admin/applications/:userId/{decision,verification-status}`, `PUT /api/admin/applications/:userId/subscription`, `POST /api/admin/documents/:docId/review`, `POST /api/admin/police/:userId`, `POST /api/admin/badge/:userId/{verify-payment,schedule}`, `GET/PUT /api/admin/{settings,subscription-plans(/:code)}`, `PUT /api/admin/matching-weights`, `POST /api/admin/duties`, `GET /api/admin/marketplace/applications`, `POST /api/admin/duties/:dutyId/{candidates/:nurseId/action,offer}`, `POST /api/admin/duties/offers/:offerId/{formal-action,family-agreement,status,confirm}`, `POST /api/admin/messages`, `POST /api/admin/community/posts/:postId/moderate`, `GET /api/admin/support`, `POST /api/admin/support/:ticketId/reply`, `GET/POST /api/admin/staff`, `PATCH /api/admin/staff/:userId/role`, `GET/PATCH /api/admin/enquiries/{agency-demo,family-care}(/:id)`, `PATCH /api/assignments/:assignmentId/status`, `PUT /api/assignments/:assignmentId/care-plan`, `POST /api/assignments/:assignmentId/tasks`, `GET /api/admin/network/export.csv`, `POST /api/admin/network/nurses/:userId/notes`, `PATCH /api/admin/network/notes/:noteId`, `PUT/POST/PATCH /api/admin/rewards/{rules/:id,cycles(/:id),ledger(/:id)}`, `PATCH /api/admin/referrals/:id/review`, `POST /api/admin/learning/modules`, `POST /api/admin/engagement/announcements`, `PUT /api/admin/reliability/:assignmentId`, `GET/PATCH /api/admin/privacy/requests(/:id)`, `PUT /api/admin/legal/config`, `GET /api/admin/system/export/nurses`, `POST/GET /api/admin/system/backup(s)(/:filename)` |

### 4.2 Controls Audit (CORS, CSRF, Rate Limiting, Validation, Uploads & Download Tokens)

- **CORS (`server.ts:21-63`):** Strict allowlist (`sameHost` or `ALLOWED_ORIGINS`); no wildcard `*`; `OPTIONS` returns `403` for disallowed origins.
- **CSRF:** Mitigated today by `Authorization: Bearer` header; **must add explicit CSRF defenses** when migrating to `HttpOnly` cookies.
- **Security Headers (`server.ts:28-71`):** Sets `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, `Cache-Control: private, no-store` on `/api/*`. **Missing:** CSP, HSTS, `X-Frame-Options` / `frame-ancestors`.
- **Rate Limiting (`server/middleware/rateLimit.middleware.ts`):** Process-local `Map` (ineffective on serverless); covers only `/api/auth/*` (except test logins) and `/api/enquiries/*`. **Missing** on Gemini OCR, screening, uploads, community posting, and exports.
- **Validation Gaps:** `PUT /api/nurse/profile` lacks a Zod schema; `GET /api/meta` exposes `SCREENING_QUESTIONS` directly without stripping `correctIndex`.
- **Multer Uploads (`server/services/upload.service.ts`):** Size limits (5 MB docs / 3 MB photos) + random filenames + path-traversal checks, but relies solely on client-supplied MIME without magic-byte verification or malware scanning.
- **Download Tokens (`nurse.controller.ts:939-1057`):** Single-use 60s SHA-256 token bound to `docId` with RBAC + audit log; minor gaps include `?dt=` query param logging risk, ISO-vs-space cleanup mismatch, and `inline` rendering on the main origin.

---

## 5. Gemini Integration & Privacy Security Audit

### 5.1 Complete Inventory of Gemini API Calls (`server/ai.ts`)

| Function & Status | Trigger Route | Model ID | Exact Data Transmitted to Gemini | Storage / Logging Behaviour | Risk |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `analyzeDocumentWithGemini` (**Active**) | `POST /api/documents/:docId/ocr` | Hardcoded `gemini-4-hydrogen` | **Raw base64 bytes** of uploaded document (`government_id`, `council_registration`, etc.) + **`profileName`, `profileDob`, `profileRegNo`, `declaredExpiry`** + `expectedDocType`. | Full AI response JSON (extracted name, DOB, reg no, expiry, mismatches) **persisted verbatim in `nurse_documents.ai_ocr_json`**. `audit_logs` logs metadata counts only. | **Critical** |
| `evaluateScreeningWithGemini` (**Active**) | `POST /api/screening` | Hardcoded `gemini-4-hydrogen` | `qualification`, `experienceYears`, `registrationExpiry`, `skills[]`, `mcqScore`, `mcqWrongDomains[]`, `shortAnswers[]`. **No nurse name, email, mobile, or DOB sent.** | Stored in `ai_screenings`. | **Medium** |
| `moderateCommunityContent` (**Active**) | `POST /api/community/posts`, `.../comments` | Hardcoded `gemini-4-hydrogen` | Post `title` and `body` — **only after** `PII_REGEXES` filter Indian phone numbers, emails, 12-digit IDs, PAN, patient names, MRN/UHID/bed numbers, and addresses. | Blocked posts rejected with HTTP 400; passing decisions not persisted. | **Medium** |
| `rankNursesForDutyWithGemini` (**Dead / Unused**) | None (zero callers) | Hardcoded `gemini-4-hydrogen` | If called: `duty` + candidate array with **`fullName`, `locality`, `qualification`, `skills`**. | Not called. | **Low** (Delete) |

### 5.2 Privacy-Preserving Redesign Recommendations
1. **Endpoint & Residency:** Route all healthcare AI calls through **Google Cloud Vertex AI in `asia-south1` (Mumbai)** with Zero Data Retention (ZDR) and signed DPA; configure model via `GEMINI_MODEL_ID` (GA model).
2. **Minimum Necessary Data & Redaction:**
   - **Never send Government Photo IDs (Aadhaar/PAN) to an LLM.** Use UIDAI-compliant Masked Aadhaar / DigiLocker / Indian KYC verification APIs or human-only review.
   - For nursing council certificates, strip portraits/non-essential regions before OCR and **never pass `profileName`/`profileDob` in the prompt** — compare extracted fields deterministically on your own server.
   - Keep `PII_REGEXES` + NER scrubbing before community moderation; scrub accidental phone/name tokens from screening short answers.
   - Delete dead `rankNursesForDutyWithGemini`.
3. **Retention:** Store only boolean match/mismatch flags (not copied DOB/ID numbers) in `ai_ocr_json`, and purge after verification retention window.

---

## 6. Migration Plan to Supabase (PostgreSQL Mumbai + Private Storage)

### 6.1 Table-by-Table SQLite → Supabase PostgreSQL Mapping (All 48 Tables)

> **Global Conversions:** `INTEGER PK AUTOINCREMENT` → `UUID PRIMARY KEY DEFAULT gen_random_uuid()`; `TEXT` timestamps → `TIMESTAMPTZ NOT NULL DEFAULT now()`; `*_json TEXT` → `JSONB`; `0/1 INTEGER` → `BOOLEAN`; `ENUM`/`CHECK` constraints on statuses.

| # | SQLite Table | Target Supabase PG Table | Action | Key Schema Changes & New Shared Relationships |
| :-: | :--- | :--- | :--- | :--- |
| 1 | `users` | `auth.users` + `public.profiles` + `public.user_roles` | **Split & Migrate** | Credentials in Supabase Auth (`UUID`); profile fields in `public.profiles`; multi-portal roles (`nurse`, `family`, `admin`, `clinical_reviewer`, `coordinator`) in `public.user_roles`. |
| 2 | `sessions` | *(Retired — Supabase Auth)* | **Exclude** | Replaced by Supabase Auth JWT + `HttpOnly` cookies. |
| 3 | `otp_codes` | *(Retired — Supabase Auth / Phone Hook)* | **Exclude** | Replaced by Supabase Auth OTP + MSG91 DLT SMS hook. |
| 4 | `user_consents` | `public.user_consents` | **Preserve** | Append-only (`REVOKE UPDATE, DELETE`); FK `user_id→profiles.id`. |
| 5 | `privacy_requests` | `public.privacy_requests` | **Preserve** | FK `user_id`, `handled_by→profiles.id`. |
| 6 | `nurse_profiles` | `public.nurse_profiles` | **Refactor & Preserve** | Drop redundant `skills_json`, `subscription_status`, legacy availability cols; `JSONB`; PostGIS `GEOGRAPHY(POINT, 4326)`; `photo_storage_path`. |
| 7 | `nurse_skills` | `public.nurse_skills` | **Preserve** | Single source of truth; `UNIQUE (user_id, skill_id)`. |
| 8 | `nurse_references` | `public.nurse_references` | **Preserve** | FK `user_id→nurse_profiles.user_id`. |
| 9 | `nurse_documents` | `public.nurse_documents` | **Refactor & Preserve** | `storage_bucket`, `storage_path`, `sha256_checksum`; single canonical status enum; minimized `ai_check_summary JSONB`. |
| 10 | `document_versions` | `public.document_versions` | **Preserve** | `storage_path`, `sha256_checksum`. |
| 11 | `document_download_tokens` | *(Retired — Supabase Signed URLs)* | **Exclude** | Replaced by 60s server-minted `storage.createSignedUrl()`. |
| 12 | `police_verifications` | `public.police_verifications` | **Preserve** | Single status enum; `consent_record_id→user_consents.id`. |
| 13 | `ai_screenings` | `public.clinical_screenings` | **Preserve** | Enforce FK `reviewed_by→profiles.id`; `JSONB`. |
| 14 | `badge_applications` | `public.badge_applications` + `public.payment_transactions` | **Split & Preserve** | Extract payment/receipt/Razorpay fields into `payment_transactions`. |
| 15 | `verification_rules` | `public.verification_rules` | **Preserve** | DreamCare OS governance rules. |
| 16 | `subscription_plans` | `public.subscription_plans` | **Preserve** | `features JSONB`; `razorpay_plan_id`. |
| 17 | `nurse_subscriptions` | `public.nurse_subscriptions` | **Preserve** | Link `latest_payment_id→payment_transactions.id`. |
| 18 | `application_quota_events` | `public.application_quota_events` | **Preserve** | Enforce via PG RPC (`SELECT ... FOR UPDATE`); `UNIQUE (nurse_id, duty_id)`. |
| 19 | `duties` | `public.duties` + **NEW `families` / `patients` / `care_requests`** | **Split & Normalize** | Remove inline family PII from `duties` → `families` & `patients`; add `care_request_id` & `patient_id` FKs; expose `v_masked_opportunities` view. |
| 20 | `duty_offers` | `public.duty_offers` | **Refactor & Preserve** | Clarify `application_status` vs `offer_status`; link Family Portal agreement events; add FKs on `confirmed_by`, `family_agreement_by`. |
| 21 | `duty_candidate_decisions` | `public.duty_candidate_decisions` | **Preserve** | `UNIQUE (duty_id, nurse_id)`. |
| 22 | `assignments` | `public.assignments` | **Refactor & Preserve** | Add real `patient_id UUID FK→patients.id` & `family_id UUID FK→families.id` (keep `patient_ref_code` as display code). |
| 23 | `assignment_status_history` | `public.assignment_status_history` | **Preserve** | Append-only (`REVOKE UPDATE, DELETE`). |
| 24 | `assignment_care_tasks` | `public.assignment_care_tasks` | **Preserve** | `patient_id UUID FK`; role-scoped RLS (Nurse RW when Active, Family R, Staff R/Config). |
| 25 | `assignment_vitals` | `public.assignment_vitals` | **Preserve** | `patient_id UUID FK`; Realtime trigger for critical `is_unusual=true` alerts. |
| 26 | `assignment_care_notes` | `public.assignment_care_notes` | **Preserve** | DB trigger enforcing immutability (`RAISE EXCEPTION` on `UPDATE`/`DELETE`). |
| 27 | `assignment_note_amendments` | `public.assignment_note_amendments` | **Preserve** | Append-only (`REVOKE UPDATE, DELETE`). |
| 28 | `duty_reliability_records` | `public.duty_reliability_records` | **Preserve** | `UNIQUE (assignment_id)`. |
| 29 | `nurse_crm_notes` | `public.nurse_crm_notes` | **Preserve** | Admin/Reviewer RLS only. |
| 30–32 | `reward_rules`, `reward_cycles`, `reward_ledger` | `public.reward_rules`, `public.reward_cycles`, `public.reward_ledger` | **Preserve** | UUID FKs + Nurse self-read RLS. |
| 33 | `nurse_referrals` | `public.nurse_referrals` | **Preserve** | `CHECK (referrer_user_id <> referred_user_id)`, `UNIQUE (referred_user_id)`. |
| 34–35 | `learning_modules`, `learning_completions` | `public.learning_modules`, `public.learning_completions` | **Preserve** | Isolate quiz answer key so RLS never exposes `correctIndex` to nurses. |
| 36 | `targeted_announcements` | `public.targeted_announcements` | **Preserve** | Add `delivery_channels JSONB`. |
| 37 | `notifications` | `public.notifications` | **Preserve** | Supabase Realtime per-user channel. |
| 38 | `admin_messages` | `public.admin_messages` | **Preserve** | Staff-to-nurse structured inbox. |
| 39 | `support_messages` | `public.support_messages` | **Preserve** | Add `portal_source` (`nurse` / `family`). |
| 40–43 | `community_posts`, `community_comments`, `community_likes`, `community_reports` | `public.community_*` | **Preserve** | Replace manual `likes_count` increment with PG trigger/view. |
| 44 | `agency_demo_enquiries` | `public.agency_demo_enquiries` *(or Archive)* | **Archive / DreamCare OS** | Move to DreamCare OS B2B CRM if retained. |
| 45 | `family_care_enquiries` | `public.care_requests` | **Merge** | Unified Family intake table. |
| 46 | `audit_logs` | `public.audit_logs` | **Preserve** | Append-only partitioned table (`REVOKE UPDATE, DELETE`). |
| 47 | `platform_settings` | `public.platform_settings` | **Preserve** | Replace `[PENDING BUSINESS APPROVAL]` legal strings before cutover. |
| 48 | `schema_migrations` | `supabase_migrations.schema_migrations` | **Exclude** | Native Supabase CLI migrations. |

### 6.2 File Migration Mapping (63 Local Files + 6 DB Document Records → Private Supabase Storage)

| Source Asset | Count | Migration Disposition | Target Private Supabase Storage Bucket & Path Convention |
| :--- | :---: | :--- | :--- |
| **63 orphaned 70-byte `.png` files** in `private_uploads/` | 63 | **EXCLUDE & ARCHIVE** (tar-archive offline for 30 days; do NOT upload to live buckets) | N/A |
| **6 seeded `nurse_documents` rows** referencing missing `seed_*.pdf` | 6 | **EXCLUDE** (development seed data with missing source blobs) | N/A |
| **Real Nurse KYC & Credential Docs** | 0 live | **Migrate** | Private bucket `nurse-documents`: `{nurse_uuid}/{doc_type}/{doc_uuid}_v{version}.{ext}` (synthetic example: `nurse-uuid-001/council_registration/doc-uuid-901_v1.pdf`) |
| **Real Nurse Profile Photos** | 0 live | **Migrate** | Private bucket `nurse-photos`: `{nurse_uuid}/avatar_{photo_uuid}.{ext}` |
| **Real Badge Payment Receipts** | 0 live | **Migrate** | Private bucket `payment-receipts`: `{nurse_uuid}/badge/{txn_uuid}.{ext}` |
| **3 non-logo files** in `public/assets/aistudio/` | 3 | **EXCLUDE / PURGE** | Keep only `MD_Nurse_Heartbeat_Logo_450bf6e5.png`. |

### 6.3 Authentication & Identity Migration Plan
- **Do NOT migrate seeded demo users (`users` has 7 seeded rows today).**
- **For real accounts created pre-cutover:**
  - **Option A (Recommended):** Provision in `auth.users` via Supabase Admin API (`email`, `phone`, `email_confirm: true`), keep `profiles.legacy_user_id`, and trigger one-time **Mobile OTP + Set New Password** on first login.
  - **Option B (Lazy Re-hash Bridge):** Keep legacy scrypt hashes in a restricted server-only `legacy_password_hashes` table; on first login verify with `scryptSync`, re-hash via Supabase Admin API (`bcrypt`), and delete the legacy row (retire after 30 days).
- **Never migrate `sessions` or `otp_codes`.** Force clean re-authentication on cutover.
- **Staff:** Provision individual named accounts in Supabase Auth with **TOTP MFA mandatory** and delete `ADMIN_PASSCODE`.

### 6.4 Foreign-Key Dependency Order (Migration Waves)
1. **Wave 0 (Static Governance):** `subscription_plans`, `platform_settings`, `verification_rules`, `reward_rules`, `learning_modules`.
2. **Wave 1 (Identities):** `auth.users` → `public.profiles` → `public.user_roles`, `families`, `patients`.
3. **Wave 2 (Nurse Core):** `nurse_profiles`, `nurse_skills`, `nurse_references`, `police_verifications`, `clinical_screenings`, `nurse_subscriptions`, `user_consents`, `privacy_requests`, `nurse_crm_notes`.
4. **Wave 3 (Files, Badges & Payments):** Storage uploads → `payment_transactions` → `badge_applications`, `nurse_documents` → `document_versions`.
5. **Wave 4 (Marketplace):** `care_requests` → `duties` → `application_quota_events`, `duty_candidate_decisions`, `duty_offers`.
6. **Wave 5 (Assignments & Care Workspace):** `assignments` → `assignment_status_history`, `assignment_care_tasks`, `assignment_vitals`, `assignment_care_notes` → `assignment_note_amendments`, `duty_reliability_records`.
7. **Wave 6 (Network, Comms & Audit):** `reward_cycles` → `reward_ledger` → `nurse_referrals`, `learning_completions`, `targeted_announcements`, `notifications`, `admin_messages`, `support_messages`, `community_posts` → `community_comments`, `community_likes`, `community_reports`, `audit_logs`.

### 6.5 Post-Migration Validation Checklist
1. **Row-Count Parity:** Zero delta across all migrated tables.
2. **Referential Integrity:** Zero orphaned FKs across all 45+ target PG tables.
3. **File Integrity:** Object existence + byte size + `SHA-256` checksum parity for every migrated file.
4. **RLS Penetration Matrix:** Automated synthetic-token checks (`anon`, `nurse A`, `nurse B`, `family A`, `clinical_reviewer`, `admin`).
5. **Quota Concurrency Test:** 5 parallel application submissions for a `free`-tier synthetic nurse → exactly 1 `201` + 4 `429`.

---

## 7. Production Readiness & Vercel Serverless Compatibility

| Component | Vercel Serverless Compatibility | Recommended Target Placement |
| :--- | :--- | :--- |
| React 19 + Vite 7 SPA | **Fully Compatible** | Deploy `dist/` to Vercel (`bom1`). |
| `better-sqlite3` (`data/app.db`) | **Incompatible** (local disk / native C++) | **Supabase PostgreSQL (`ap-south-1` Mumbai)**. |
| `multer.diskStorage` (`private_uploads/`) | **Incompatible** (ephemeral disk + 4.5 MB Vercel payload cap) | **Direct-to-Supabase Storage signed uploads**. |
| In-memory `Map` rate limiter | **Incompatible** (resets per isolate) | **Upstash Redis** / **Vercel WAF**. |
| Monolithic Express 5 API (`server.ts`) | **Incompatible** (`app.listen(3000)`) | Keep Express 5 on a **Mumbai Node container (Cloud Run `asia-south1` / Fly.io `bom`)** with async PG/Storage/JWT adapters for minimum churn. |
| Webhooks, OTP hook, AI proxy, Cron jobs | Event-driven | **Supabase Edge Functions (Mumbai)** for MSG91 OTP hook, Razorpay webhooks, critical vital alerts, Vertex AI ZDR proxy, and scheduled retention/expiry jobs. |

---

## 8. Security Risk Register & Ordered Migration / Rollback Plan

### 8.1 Security Risk Register

| ID | Risk | Severity | Location | Mitigation |
| :--- | :--- | :---: | :--- | :--- |
| **SR-01** | Production OTP non-deliverable (mocked `devOtpPreview`) | **Critical** | `server/services/auth.service.ts:88-102` | Wire MSG91/Twilio DLT SMS + Email OTP via Supabase Auth. |
| **SR-02** | Unredacted Indian Gov IDs & PII sent to preview Gemini model + duplicated in `ai_ocr_json` | **Critical** | `server/ai.ts:3-82`, `nurse.controller.ts:1095` | Stop sending raw Gov IDs to LLMs; move allowed AI to Vertex AI Mumbai ZDR; server-side comparison; scheduled OCR purge. |
| **SR-03** | Local SQLite + disk uploads; 6/6 DB docs missing on disk & 63 orphan PNGs | **Critical** | `server/db/connection.ts`, `private_uploads/`, `data/app.db` | Migrate to Supabase PG (`ap-south-1`) + private Storage + checksum verification. |
| **SR-04** | `ADMIN_PASSCODE` env backdoor bypasses lockout & audit attribution | **High** | `server/services/auth.service.ts:158-197` | Delete `ADMIN_PASSCODE`; enforce named Supabase Auth admins + TOTP MFA. |
| **SR-05** | `GET /api/admin/system/backups/:filename` downloads raw unencrypted SQLite DB | **High** | `server/routes/privacy.routes.ts:35` | Retire manual SQLite backup download; use Supabase managed PITR backups. |
| **SR-06** | Unauthenticated non-logo PDF & screenshots in `public/assets/aistudio/` | **High** | `public/assets/aistudio/` | Purge all 3 non-logo files before deployment. |
| **SR-07** | Unthrottled Gemini OCR, screening, uploads & non-prod `test-nurse`/`test-reviewer` | **High** | `nurse.routes.ts:57`, `auth.routes.ts:27-28` | Strip test-login routes from prod; enforce Upstash Redis per-user rate limits. |
| **SR-08** | 15 of 16 RBAC permissions unreferenced in middleware | **Medium** | `server/middleware/auth.middleware.ts:22-68` | Enforce granular permissions in API middleware + PostgreSQL RLS. |
| **SR-09** | `PUT /api/nurse/profile` lacks Zod schema validation | **Medium** | `server/controllers/nurse.controller.ts:439` | Add strict Zod schema with bounds/length validation. |
| **SR-10** | `GET /api/meta` exposes `SCREENING_QUESTIONS` and `googleMapsApiKey` | **Medium** | `server/routes/index.ts:96,140` | Strip `correctIndex` from `/api/meta`; remove redundant Maps key; referrer-restrict key. |
| **SR-11** | Missing CSP, HSTS, `frame-ancestors`, magic-byte upload check, password reset | **Medium** | `server.ts:28-63`, `upload.service.ts`, `auth.routes.ts` | Add strict headers, magic-byte validation, and Supabase Auth password recovery. |
| **SR-12** | ISO-8601 `T...Z` vs SQLite `datetime('now')` cleanup bug | **Low** | `auth.service.ts:65-68`, `nurse.controller.ts:957-959` | Resolved natively by `TIMESTAMPTZ` in PostgreSQL. |
| **SR-13** | `[PENDING BUSINESS APPROVAL]` DPDP legal placeholders in `platform_settings` | **High** | `server/config/constants.ts:670-680` | Populate counsel-approved DPDP Act 2023 disclosures before launch. |

### 8.2 Ordered Migration & Rollback Plan

#### Migration Sequence
1. **Stage 0 — Freeze & Baseline:** Initialize Git repo, purge 3 non-logo files from `public/assets/aistudio/`, checkpoint `data/app.db`, archive encrypted offline backup.
2. **Stage 1 — Provision Supabase Mumbai (`ap-south-1`):** Apply Wave 0–6 PG migrations, enable RLS on all tables, create 3 private Storage buckets, configure Supabase Auth + MSG91 + TOTP MFA.
3. **Stage 2 — Adapter Cutover & Staging Verification:** Port Express adapters to async PG / Supabase Storage / Upstash Redis / Vertex AI Mumbai ZDR; deploy staging (Vercel + Mumbai API) and pass RLS, quota concurrency, Care Workspace, and Razorpay tests.
4. **Stage 3 — Production Cutover (15–30 min Maintenance Window):** Freeze legacy writes, checkpoint SQLite, execute idempotent Wave 0–6 ETL, pass Post-Migration Validation Checklist, cut over DNS (`nurse.marutidreamkits.com`), and monitor for 72h.

#### Rollback Plan (RTO < 15 Minutes)
- **Triggers:** Auth/OTP failure > 2%, any RLS cross-tenant leak, data parity mismatch, or P0 Care Workspace write failure within 24h.
- **Steps:**
  1. Revert DNS to warm standby legacy host.
  2. Export any post-cutover Supabase delta rows (`created_at >= cutover_timestamp`) to encrypted archive before halting writes.
  3. Re-enable read-write on legacy host from verified pre-cutover `data/app.db` snapshot.
  4. Fix root cause in staging, re-validate, and reschedule cutover.
