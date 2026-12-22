-- Migration 007: Job Classification & Search Filtering Taxonomy
-- Adds structured classification fields to the jobs table per the JobBridge taxonomy.

-- New taxonomy columns on public.jobs
ALTER TABLE public.jobs
  ADD COLUMN IF NOT EXISTS job_function_primary TEXT,
  ADD COLUMN IF NOT EXISTS job_functions_secondary TEXT[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS sectors TEXT[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS seniority_level TEXT,
  ADD COLUMN IF NOT EXISTS experience_min_years INTEGER,
  ADD COLUMN IF NOT EXISTS employment_schedule TEXT NOT NULL DEFAULT 'not specified',
  ADD COLUMN IF NOT EXISTS country_code TEXT,
  ADD COLUMN IF NOT EXISTS city TEXT,
  ADD COLUMN IF NOT EXISTS duty_station TEXT,
  ADD COLUMN IF NOT EXISTS work_arrangement TEXT NOT NULL DEFAULT 'Not specified',
  ADD COLUMN IF NOT EXISTS remote_eligibility TEXT,
  ADD COLUMN IF NOT EXISTS travel_requirement TEXT,
  ADD COLUMN IF NOT EXISTS relocation TEXT,
  ADD COLUMN IF NOT EXISTS organisation_type TEXT,
  ADD COLUMN IF NOT EXISTS education_requirements TEXT,
  ADD COLUMN IF NOT EXISTS languages JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS skills TEXT[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS salary_min DECIMAL(10,2),
  ADD COLUMN IF NOT EXISTS salary_max DECIMAL(10,2),
  ADD COLUMN IF NOT EXISTS currency TEXT,
  ADD COLUMN IF NOT EXISTS raw_source_payload JSONB,
  ADD COLUMN IF NOT EXISTS last_synced_at TIMESTAMPTZ;

-- Indexes for filter performance
CREATE INDEX IF NOT EXISTS jobs_job_function_primary_idx
  ON public.jobs (job_function_primary);
CREATE INDEX IF NOT EXISTS jobs_sectors_gin_idx
  ON public.jobs USING GIN (sectors);
CREATE INDEX IF NOT EXISTS jobs_seniority_level_idx
  ON public.jobs (seniority_level);
CREATE INDEX IF NOT EXISTS jobs_work_arrangement_idx
  ON public.jobs (work_arrangement);
CREATE INDEX IF NOT EXISTS jobs_organisation_type_idx
  ON public.jobs (organisation_type);
CREATE INDEX IF NOT EXISTS jobs_country_code_idx
  ON public.jobs (country_code);
CREATE INDEX IF NOT EXISTS jobs_skills_gin_idx
  ON public.jobs USING GIN (skills);
CREATE INDEX IF NOT EXISTS jobs_experience_min_years_idx
  ON public.jobs (experience_min_years);
CREATE INDEX IF NOT EXISTS jobs_salary_min_max_idx
  ON public.jobs (salary_min, salary_max);

-- Update RLS: anon and authenticated can read all new columns (already covered by existing SELECT policy)
-- No new policies needed; existing jobs_public_read_active covers SELECT for all columns.

COMMENT ON COLUMN public.jobs.job_function_primary IS 'Primary standard job function (one per vacancy)';
COMMENT ON COLUMN public.jobs.job_functions_secondary IS 'Secondary standard job functions (zero or more)';
COMMENT ON COLUMN public.jobs.sectors IS 'Standard sector/thematic tags (one or more)';
COMMENT ON COLUMN public.jobs.seniority_level IS 'Normalised seniority level';
COMMENT ON COLUMN public.jobs.experience_min_years IS 'Minimum years of experience stated';
COMMENT ON COLUMN public.jobs.employment_schedule IS 'Full-time, part-time, or not specified';
COMMENT ON COLUMN public.jobs.country_code IS 'ISO 3166-1 alpha-2 country code';
COMMENT ON COLUMN public.jobs.city IS 'City or duty station supplied by employer';
COMMENT ON COLUMN public.jobs.duty_station IS 'Normalised duty station';
COMMENT ON COLUMN public.jobs.work_arrangement IS 'Remote, Hybrid, On-site, or Not specified';
COMMENT ON COLUMN public.jobs.remote_eligibility IS 'Global, selected countries, or region';
COMMENT ON COLUMN public.jobs.travel_requirement IS 'Frequent, Occasional, No travel stated, Not specified';
COMMENT ON COLUMN public.jobs.relocation IS 'Offered, Required, Not offered, Not stated';
COMMENT ON COLUMN public.jobs.organisation_type IS 'Normalised organisation category';
COMMENT ON COLUMN public.jobs.education_requirements IS 'Structured education requirement';
COMMENT ON COLUMN public.jobs.languages IS 'Array of {language, proficiency} objects';
COMMENT ON COLUMN public.jobs.skills IS 'Searchable skill tags';
COMMENT ON COLUMN public.jobs.salary_min IS 'Minimum salary when disclosed';
COMMENT ON COLUMN public.jobs.salary_max IS 'Maximum salary when disclosed';
COMMENT ON COLUMN public.jobs.currency IS 'Salary currency code';
COMMENT ON COLUMN public.jobs.raw_source_payload IS 'Original provider API response for traceability';
COMMENT ON COLUMN public.jobs.last_synced_at IS 'Timestamp of last successful source update';