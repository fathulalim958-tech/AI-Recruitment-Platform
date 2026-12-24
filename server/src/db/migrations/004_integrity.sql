-- Migration 004: Add interview integrity & focus monitoring columns to interview_assessments
ALTER TABLE interview_assessments ADD COLUMN IF NOT EXISTS integrity_score INTEGER NOT NULL DEFAULT 100;
ALTER TABLE interview_assessments ADD COLUMN IF NOT EXISTS integrity_metrics JSONB NOT NULL DEFAULT '{}'::jsonb;
