DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM public.jobs
    WHERE source_url IS NOT NULL AND BTRIM(source_url) = ''
  ) THEN
    RAISE EXCEPTION 'Blank source_url values exist; replace them with NULL before applying migration 008.';
  END IF;
END;
$$;

CREATE UNIQUE INDEX IF NOT EXISTS jobs_source_url_upsert_unique_idx
  ON public.jobs (source_url);
