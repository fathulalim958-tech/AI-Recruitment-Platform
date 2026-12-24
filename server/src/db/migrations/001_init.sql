-- DevInterview AI 2.0 — Relational PostgreSQL Schema (Migration 001)

CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  email VARCHAR(255) UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  role VARCHAR(20) NOT NULL CHECK (role IN ('user', 'company')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS user_sessions (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash VARCHAR(128) UNIQUE NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_user_sessions_token ON user_sessions(token_hash);
CREATE INDEX IF NOT EXISTS idx_user_sessions_user ON user_sessions(user_id);

-- COMPANY TABLES
CREATE TABLE IF NOT EXISTS company_profiles (
  id SERIAL PRIMARY KEY,
  user_id INTEGER UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  company_name VARCHAR(200) NOT NULL,
  logo_url TEXT NOT NULL DEFAULT '',
  industry VARCHAR(120) NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  address TEXT NOT NULL DEFAULT '',
  website VARCHAR(255) NOT NULL DEFAULT '',
  contact_email VARCHAR(255) NOT NULL DEFAULT '',
  phone VARCHAR(60) NOT NULL DEFAULT '',
  vision TEXT NOT NULL DEFAULT '',
  mission TEXT NOT NULL DEFAULT '',
  profile_status VARCHAR(20) NOT NULL DEFAULT 'active' CHECK (profile_status IN ('active', 'inactive')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS company_settings (
  id SERIAL PRIMARY KEY,
  company_id INTEGER UNIQUE NOT NULL REFERENCES company_profiles(id) ON DELETE CASCADE,
  default_interview_language VARCHAR(10) NOT NULL DEFAULT 'id' CHECK (default_interview_language IN ('id', 'en')),
  max_questions INTEGER NOT NULL DEFAULT 7,
  rubric_weights JSONB NOT NULL DEFAULT '{"technical_accuracy":30,"conceptual_understanding":25,"answer_relevance":20,"problem_solving":15,"communication":10}'::jsonb,
  email_notifications BOOLEAN NOT NULL DEFAULT TRUE,
  retention_days INTEGER NOT NULL DEFAULT 365,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- CANDIDATE TABLES
CREATE TABLE IF NOT EXISTS candidate_profiles (
  id SERIAL PRIMARY KEY,
  user_id INTEGER UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  full_name VARCHAR(160) NOT NULL,
  email VARCHAR(255) NOT NULL,
  phone VARCHAR(60) NOT NULL DEFAULT '',
  address TEXT NOT NULL DEFAULT '',
  education TEXT NOT NULL DEFAULT '',
  skills TEXT NOT NULL DEFAULT '',
  work_experience TEXT NOT NULL DEFAULT '',
  certifications TEXT NOT NULL DEFAULT '',
  portfolio_url VARCHAR(255) NOT NULL DEFAULT '',
  linkedin_url VARCHAR(255) NOT NULL DEFAULT '',
  github_url VARCHAR(255) NOT NULL DEFAULT '',
  photo_url TEXT NOT NULL DEFAULT '',
  target_position VARCHAR(160) NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS candidate_documents (
  id SERIAL PRIMARY KEY,
  candidate_id INTEGER NOT NULL REFERENCES candidate_profiles(id) ON DELETE CASCADE,
  file_name VARCHAR(255) NOT NULL,
  file_type VARCHAR(20) NOT NULL,
  file_size INTEGER NOT NULL,
  extracted_text TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_candidate_docs_candidate ON candidate_documents(candidate_id);

-- JOB MANAGEMENT TABLES
CREATE TABLE IF NOT EXISTS jobs (
  id SERIAL PRIMARY KEY,
  company_id INTEGER NOT NULL REFERENCES company_profiles(id) ON DELETE CASCADE,
  title VARCHAR(160) NOT NULL,
  department VARCHAR(120) NOT NULL DEFAULT 'Teknologi Informasi',
  employment_type VARCHAR(60) NOT NULL DEFAULT 'Full-time',
  location VARCHAR(120) NOT NULL DEFAULT 'Jakarta',
  salary_range VARCHAR(120) NOT NULL DEFAULT '',
  description TEXT NOT NULL,
  responsibilities TEXT NOT NULL DEFAULT '',
  min_education VARCHAR(120) NOT NULL DEFAULT '',
  min_experience VARCHAR(120) NOT NULL DEFAULT '',
  interview_language VARCHAR(10) NOT NULL DEFAULT 'id' CHECK (interview_language IN ('id', 'en')),
  rubric_weights JSONB NOT NULL DEFAULT '{"technical_accuracy":30,"conceptual_understanding":25,"answer_relevance":20,"problem_solving":15,"communication":10}'::jsonb,
  status VARCHAR(20) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive', 'archived')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE jobs ADD COLUMN IF NOT EXISTS salary_range VARCHAR(120) NOT NULL DEFAULT '';
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS rubric_weights JSONB NOT NULL DEFAULT '{"technical_accuracy":30,"conceptual_understanding":25,"answer_relevance":20,"problem_solving":15,"communication":10}'::jsonb;
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS opened_at DATE;
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS closed_at DATE;

CREATE INDEX IF NOT EXISTS idx_jobs_company ON jobs(company_id);
CREATE INDEX IF NOT EXISTS idx_jobs_status ON jobs(status);

CREATE TABLE IF NOT EXISTS job_requirements (
  id SERIAL PRIMARY KEY,
  job_id INTEGER NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
  requirement_text TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS job_skills (
  id SERIAL PRIMARY KEY,
  job_id INTEGER NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
  skill_name VARCHAR(120) NOT NULL,
  skill_type VARCHAR(20) NOT NULL DEFAULT 'technical' CHECK (skill_type IN ('technical', 'soft'))
);

CREATE TABLE IF NOT EXISTS job_competencies (
  id SERIAL PRIMARY KEY,
  job_id INTEGER NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
  competency_name VARCHAR(120) NOT NULL,
  weight INTEGER NOT NULL DEFAULT 20
);

-- RECRUITMENT & APPLICATIONS
CREATE TABLE IF NOT EXISTS applications (
  id SERIAL PRIMARY KEY,
  candidate_id INTEGER NOT NULL REFERENCES candidate_profiles(id) ON DELETE CASCADE,
  company_id INTEGER NOT NULL REFERENCES company_profiles(id) ON DELETE CASCADE,
  job_id INTEGER NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
  document_id INTEGER REFERENCES candidate_documents(id) ON DELETE SET NULL,
  submission_method VARCHAR(20) NOT NULL DEFAULT 'manual' CHECK (submission_method IN ('manual', 'cv')),
  applicant_snapshot JSONB NOT NULL DEFAULT '{}'::jsonb,
  status VARCHAR(30) NOT NULL DEFAULT 'Applied' CHECK (
    status IN (
      'Applied',
      'CV Screening',
      'Interview Pending',
      'Interview Completed',
      'HR Review',
      'Shortlisted',
      'Accepted',
      'Rejected'
    )
  ),
  hr_notes TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(candidate_id, job_id)
);

CREATE INDEX IF NOT EXISTS idx_applications_company ON applications(company_id);
CREATE INDEX IF NOT EXISTS idx_applications_candidate ON applications(candidate_id);
CREATE INDEX IF NOT EXISTS idx_applications_job ON applications(job_id);

CREATE TABLE IF NOT EXISTS application_events (
  id SERIAL PRIMARY KEY,
  application_id INTEGER NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
  event_type VARCHAR(60) NOT NULL,
  notes TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- CV ANALYSES
CREATE TABLE IF NOT EXISTS cv_analyses (
  id SERIAL PRIMARY KEY,
  candidate_id INTEGER NOT NULL REFERENCES candidate_profiles(id) ON DELETE CASCADE,
  document_id INTEGER REFERENCES candidate_documents(id) ON DELETE CASCADE,
  job_id INTEGER REFERENCES jobs(id) ON DELETE SET NULL,
  application_id INTEGER REFERENCES applications(id) ON DELETE SET NULL,
  target_position VARCHAR(160) NOT NULL DEFAULT '',
  match_score INTEGER NOT NULL DEFAULT 0,
  extracted_facts JSONB NOT NULL DEFAULT '{}'::jsonb,
  skills_analysis JSONB NOT NULL DEFAULT '{}'::jsonb,
  strengths JSONB NOT NULL DEFAULT '[]'::jsonb,
  missing_qualifications JSONB NOT NULL DEFAULT '[]'::jsonb,
  recommendations JSONB NOT NULL DEFAULT '[]'::jsonb,
  tailored_questions JSONB NOT NULL DEFAULT '[]'::jsonb,
  ai_explanation TEXT NOT NULL DEFAULT '',
  analyzed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_cv_analyses_candidate ON cv_analyses(candidate_id);
CREATE INDEX IF NOT EXISTS idx_cv_analyses_application ON cv_analyses(application_id);

-- INTERVIEWS & STRUCTURED EVALUATIONS
CREATE TABLE IF NOT EXISTS interviews (
  id SERIAL PRIMARY KEY,
  candidate_id INTEGER NOT NULL REFERENCES candidate_profiles(id) ON DELETE CASCADE,
  company_id INTEGER REFERENCES company_profiles(id) ON DELETE CASCADE,
  job_id INTEGER REFERENCES jobs(id) ON DELETE SET NULL,
  application_id INTEGER REFERENCES applications(id) ON DELETE SET NULL,
  target_position VARCHAR(160) NOT NULL,
  language VARCHAR(10) NOT NULL DEFAULT 'id' CHECK (language IN ('id', 'en')),
  status VARCHAR(25) NOT NULL DEFAULT 'in_progress' CHECK (status IN ('in_progress', 'completed', 'abandoned')),
  current_stage VARCHAR(40) NOT NULL DEFAULT 'INTRODUCTION',
  current_difficulty VARCHAR(20) NOT NULL DEFAULT 'MEDIUM',
  follow_up_count INTEGER NOT NULL DEFAULT 0,
  max_questions INTEGER NOT NULL DEFAULT 7,
  duration_seconds INTEGER NOT NULL DEFAULT 0,
  consent_given BOOLEAN NOT NULL DEFAULT TRUE,
  rubric_weights JSONB NOT NULL DEFAULT '{"technical_accuracy":30,"conceptual_understanding":25,"answer_relevance":20,"problem_solving":15,"communication":10}'::jsonb,
  memory_state JSONB NOT NULL DEFAULT '{}'::jsonb,
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  completed_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_interviews_candidate ON interviews(candidate_id);
CREATE INDEX IF NOT EXISTS idx_interviews_company ON interviews(company_id);
CREATE INDEX IF NOT EXISTS idx_interviews_application ON interviews(application_id);

CREATE TABLE IF NOT EXISTS interview_questions (
  id SERIAL PRIMARY KEY,
  interview_id INTEGER NOT NULL REFERENCES interviews(id) ON DELETE CASCADE,
  turn_number INTEGER NOT NULL,
  stage VARCHAR(40) NOT NULL,
  difficulty VARCHAR(20) NOT NULL,
  topic VARCHAR(160) NOT NULL DEFAULT '',
  question_text TEXT NOT NULL,
  interviewer_reaction TEXT NOT NULL DEFAULT '',
  decision_type VARCHAR(40) NOT NULL DEFAULT '',
  decision_reason TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_interview_questions_interview ON interview_questions(interview_id);

CREATE TABLE IF NOT EXISTS interview_answers (
  id SERIAL PRIMARY KEY,
  question_id INTEGER UNIQUE NOT NULL REFERENCES interview_questions(id) ON DELETE CASCADE,
  interview_id INTEGER NOT NULL REFERENCES interviews(id) ON DELETE CASCADE,
  answer_text TEXT NOT NULL DEFAULT '',
  input_mode VARCHAR(20) NOT NULL DEFAULT 'text',
  technical_accuracy INTEGER NOT NULL DEFAULT 0,
  conceptual_understanding INTEGER NOT NULL DEFAULT 0,
  answer_relevance INTEGER NOT NULL DEFAULT 0,
  problem_solving INTEGER NOT NULL DEFAULT 0,
  communication INTEGER NOT NULL DEFAULT 0,
  answer_quality VARCHAR(30) NOT NULL DEFAULT 'PARTIAL',
  answer_summary TEXT NOT NULL DEFAULT '',
  strengths JSONB NOT NULL DEFAULT '[]'::jsonb,
  gaps JSONB NOT NULL DEFAULT '[]'::jsonb,
  english_metrics JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS interview_assessments (
  id SERIAL PRIMARY KEY,
  interview_id INTEGER UNIQUE NOT NULL REFERENCES interviews(id) ON DELETE CASCADE,
  overall_score INTEGER NOT NULL DEFAULT 0,
  technical_score INTEGER NOT NULL DEFAULT 0,
  conceptual_score INTEGER NOT NULL DEFAULT 0,
  relevance_score INTEGER NOT NULL DEFAULT 0,
  problem_solving_score INTEGER NOT NULL DEFAULT 0,
  communication_score INTEGER NOT NULL DEFAULT 0,
  verdict VARCHAR(80) NOT NULL DEFAULT '',
  overall_summary TEXT NOT NULL DEFAULT '',
  strengths JSONB NOT NULL DEFAULT '[]'::jsonb,
  improvement_areas JSONB NOT NULL DEFAULT '[]'::jsonb,
  recommendations JSONB NOT NULL DEFAULT '[]'::jsonb,
  strongest_answers JSONB NOT NULL DEFAULT '[]'::jsonb,
  english_feedback JSONB,
  hr_override_score INTEGER,
  hr_review_notes TEXT NOT NULL DEFAULT '',
  assessed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS assessment_criteria (
  id SERIAL PRIMARY KEY,
  assessment_id INTEGER NOT NULL REFERENCES interview_assessments(id) ON DELETE CASCADE,
  criterion_name VARCHAR(120) NOT NULL,
  weight INTEGER NOT NULL,
  score INTEGER NOT NULL
);

-- LEARNING MATERIALS & PROGRESS
CREATE TABLE IF NOT EXISTS learning_materials (
  id SERIAL PRIMARY KEY,
  candidate_id INTEGER NOT NULL REFERENCES candidate_profiles(id) ON DELETE CASCADE,
  interview_id INTEGER REFERENCES interviews(id) ON DELETE SET NULL,
  competency_tag VARCHAR(100) NOT NULL,
  title VARCHAR(200) NOT NULL,
  explanation TEXT NOT NULL,
  practice_question TEXT NOT NULL,
  priority VARCHAR(20) NOT NULL DEFAULT 'MEDIUM',
  timeframe VARCHAR(60) NOT NULL DEFAULT 'Minggu 1',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS learning_progress (
  id SERIAL PRIMARY KEY,
  candidate_id INTEGER NOT NULL REFERENCES candidate_profiles(id) ON DELETE CASCADE,
  material_id INTEGER NOT NULL REFERENCES learning_materials(id) ON DELETE CASCADE,
  status VARCHAR(20) NOT NULL DEFAULT 'not_started' CHECK (status IN ('not_started', 'in_progress', 'completed')),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(candidate_id, material_id)
);

-- SYSTEM NOTIFICATIONS & AUDIT LOGS
CREATE TABLE IF NOT EXISTS notifications (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title VARCHAR(200) NOT NULL,
  message TEXT NOT NULL,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id);

CREATE TABLE IF NOT EXISTS audit_logs (
  id SERIAL PRIMARY KEY,
  actor_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  action VARCHAR(100) NOT NULL,
  entity_type VARCHAR(60) NOT NULL,
  entity_id INTEGER,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
