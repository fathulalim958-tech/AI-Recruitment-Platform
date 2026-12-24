-- Migration 003: Add opened_at and closed_at date range columns to jobs
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS opened_at DATE;
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS closed_at DATE;
