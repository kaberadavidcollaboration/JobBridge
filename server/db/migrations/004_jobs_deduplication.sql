DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM public.jobs
    WHERE source_url IS NOT NULL AND BTRIM(source_url) <> ''
    GROUP BY LOWER(BTRIM(source_url))
    HAVING COUNT(*) > 1
  ) THEN
    RAISE EXCEPTION 'Duplicate job source URLs exist; review and resolve them before applying migration 004.';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.jobs
    GROUP BY
      LOWER(REGEXP_REPLACE(BTRIM(title), '[[:space:]]+', ' ', 'g')),
      LOWER(REGEXP_REPLACE(BTRIM(organization), '[[:space:]]+', ' ', 'g'))
    HAVING COUNT(*) > 1
  ) THEN
    RAISE EXCEPTION 'Duplicate normalized job title and organization pairs exist; review and resolve them before applying migration 004.';
  END IF;
END;
$$;

CREATE UNIQUE INDEX IF NOT EXISTS jobs_source_url_unique_idx
  ON public.jobs (LOWER(BTRIM(source_url)))
  WHERE source_url IS NOT NULL AND BTRIM(source_url) <> '';

CREATE UNIQUE INDEX IF NOT EXISTS jobs_title_organization_unique_idx
  ON public.jobs (
    LOWER(REGEXP_REPLACE(BTRIM(title), '[[:space:]]+', ' ', 'g')),
    LOWER(REGEXP_REPLACE(BTRIM(organization), '[[:space:]]+', ' ', 'g'))
  );
