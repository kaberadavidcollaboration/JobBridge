ALTER TABLE public.jobs
    ADD COLUMN IF NOT EXISTS review_status TEXT
        NOT NULL DEFAULT 'pending',

    ADD COLUMN IF NOT EXISTS eligibility_status TEXT
        NOT NULL DEFAULT 'unconfirmed',

    ADD COLUMN IF NOT EXISTS eligibility_evidence JSONB
        NOT NULL DEFAULT '{}'::jsonb,

    ADD COLUMN IF NOT EXISTS approved_at TIMESTAMPTZ,

    ADD COLUMN IF NOT EXISTS approved_by UUID,

    ADD COLUMN IF NOT EXISTS approval_content_hash TEXT,

    ADD COLUMN IF NOT EXISTS rejection_reason TEXT;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conrelid = 'public.jobs'::regclass
          AND conname = 'jobs_review_status_check'
    ) THEN
        ALTER TABLE public.jobs
        ADD CONSTRAINT jobs_review_status_check
        CHECK (
            review_status IN ('pending', 'approved', 'rejected')
        );
    END IF;

    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conrelid = 'public.jobs'::regclass
          AND conname = 'jobs_eligibility_status_check'
    ) THEN
        ALTER TABLE public.jobs
        ADD CONSTRAINT jobs_eligibility_status_check
        CHECK (
            eligibility_status IN (
                'unconfirmed',
                'rwanda_based',
                'rwanda_eligible',
                'not_eligible'
            )
        );
    END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_jobs_publication_review
ON public.jobs (review_status, eligibility_status, deadline_at)
WHERE status = 'draft';