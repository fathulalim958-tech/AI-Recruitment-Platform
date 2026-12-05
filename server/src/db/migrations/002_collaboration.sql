-- Migration 002: HR Internal Notes, Status Audit Logs, Follow-up Schedules, and Email Delivery Logs

CREATE TABLE IF NOT EXISTS application_internal_notes (
  id SERIAL PRIMARY KEY,
  application_id INTEGER NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
  company_id INTEGER NOT NULL REFERENCES company_profiles(id) ON DELETE CASCADE,
  author_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  author_name VARCHAR(160) NOT NULL DEFAULT 'Tim HR',
  body TEXT NOT NULL,
  is_pinned BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_app_internal_notes_app
  ON application_internal_notes(application_id, is_pinned DESC, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_app_internal_notes_company
  ON application_internal_notes(company_id);

CREATE TABLE IF NOT EXISTS application_status_logs (
  id SERIAL PRIMARY KEY,
  application_id INTEGER NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
  company_id INTEGER NOT NULL REFERENCES company_profiles(id) ON DELETE CASCADE,
  actor_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  actor_name VARCHAR(160) NOT NULL DEFAULT 'Sistem',
  from_status VARCHAR(30),
  to_status VARCHAR(30) NOT NULL,
  reason_note TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_app_status_logs_app
  ON application_status_logs(application_id, created_at DESC);

CREATE TABLE IF NOT EXISTS interview_schedules (
  id SERIAL PRIMARY KEY,
  application_id INTEGER NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
  company_id INTEGER NOT NULL REFERENCES company_profiles(id) ON DELETE CASCADE,
  candidate_id INTEGER NOT NULL REFERENCES candidate_profiles(id) ON DELETE CASCADE,
  job_id INTEGER NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
  stage_title VARCHAR(180) NOT NULL,
  interview_mode VARCHAR(20) NOT NULL DEFAULT 'online' CHECK (interview_mode IN ('online', 'onsite')),
  scheduled_start TIMESTAMPTZ NOT NULL,
  scheduled_end TIMESTAMPTZ NOT NULL,
  timezone VARCHAR(60) NOT NULL DEFAULT 'Asia/Jakarta',
  location_or_url TEXT NOT NULL DEFAULT '',
  interviewer_name VARCHAR(160) NOT NULL DEFAULT '',
  candidate_instructions TEXT NOT NULL DEFAULT '',
  status VARCHAR(20) NOT NULL DEFAULT 'scheduled' CHECK (
    status IN ('scheduled', 'rescheduled', 'completed', 'cancelled')
  ),
  ics_uid VARCHAR(160) NOT NULL,
  sequence_num INTEGER NOT NULL DEFAULT 0,
  created_by_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_interview_schedules_app
  ON interview_schedules(application_id, scheduled_start ASC);
CREATE INDEX IF NOT EXISTS idx_interview_schedules_company
  ON interview_schedules(company_id, scheduled_start ASC);
CREATE INDEX IF NOT EXISTS idx_interview_schedules_candidate
  ON interview_schedules(candidate_id, scheduled_start ASC);

CREATE TABLE IF NOT EXISTS email_delivery_logs (
  id SERIAL PRIMARY KEY,
  company_id INTEGER REFERENCES company_profiles(id) ON DELETE CASCADE,
  application_id INTEGER REFERENCES applications(id) ON DELETE CASCADE,
  schedule_id INTEGER REFERENCES interview_schedules(id) ON DELETE SET NULL,
  recipient_email VARCHAR(255) NOT NULL,
  event_type VARCHAR(60) NOT NULL,
  subject VARCHAR(255) NOT NULL,
  provider VARCHAR(30) NOT NULL DEFAULT 'log',
  delivery_status VARCHAR(30) NOT NULL CHECK (delivery_status IN ('sent', 'skipped', 'failed')),
  error_message TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_email_delivery_logs_app
  ON email_delivery_logs(application_id, created_at DESC);
