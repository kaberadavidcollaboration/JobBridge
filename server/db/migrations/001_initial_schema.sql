CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT,
  role TEXT NOT NULL DEFAULT 'candidate'
    CHECK (role IN ('candidate', 'employer', 'admin')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  INSERT INTO public.profiles (id, email)
  VALUES (NEW.id, NEW.email)
  ON CONFLICT (id) DO UPDATE SET email = EXCLUDED.email;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_auth_user();

INSERT INTO public.profiles (id, email)
SELECT id, email FROM auth.users
ON CONFLICT (id) DO UPDATE SET email = EXCLUDED.email;

CREATE TABLE IF NOT EXISTS public.jobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  source_name TEXT NOT NULL DEFAULT 'Employer submission',
  external_id TEXT,
  dedup_hash TEXT,
  title TEXT NOT NULL,
  organization TEXT NOT NULL,
  location TEXT NOT NULL,
  location_type TEXT NOT NULL,
  contract_type TEXT NOT NULL,
  category TEXT NOT NULL,
  posted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deadline_at TIMESTAMPTZ,
  summary TEXT NOT NULL,
  responsibilities TEXT[] NOT NULL DEFAULT '{}',
  qualifications TEXT[] NOT NULL DEFAULT '{}',
  official_apply_url TEXT NOT NULL,
  source_url TEXT,
  status TEXT NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft', 'active', 'closed')),
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (source_name, external_id)
);

CREATE INDEX IF NOT EXISTS jobs_status_deadline_posted_idx
  ON public.jobs (status, deadline_at, posted_at DESC);
CREATE INDEX IF NOT EXISTS jobs_created_by_idx
  ON public.jobs (created_by);
CREATE UNIQUE INDEX IF NOT EXISTS jobs_dedup_hash_unique_idx
  ON public.jobs (dedup_hash) WHERE dedup_hash IS NOT NULL;

CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS profiles_set_updated_at ON public.profiles;
CREATE TRIGGER profiles_set_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS jobs_set_updated_at ON public.jobs;
CREATE TRIGGER jobs_set_updated_at
  BEFORE UPDATE ON public.jobs
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.jobs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS profiles_select_self ON public.profiles;
CREATE POLICY profiles_select_self ON public.profiles
  FOR SELECT TO authenticated USING (id = (SELECT auth.uid()));

DROP POLICY IF EXISTS jobs_public_read_active ON public.jobs;
CREATE POLICY jobs_public_read_active ON public.jobs
  FOR SELECT TO anon, authenticated USING (status = 'active');

DROP POLICY IF EXISTS jobs_read_own ON public.jobs;
CREATE POLICY jobs_read_own ON public.jobs
  FOR SELECT TO authenticated USING (created_by = (SELECT auth.uid()));

DROP POLICY IF EXISTS jobs_admin_manage_all ON public.jobs;
CREATE POLICY jobs_admin_manage_all ON public.jobs
  FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = (SELECT auth.uid()) AND role = 'admin'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = (SELECT auth.uid()) AND role = 'admin'
    )
  );

DROP POLICY IF EXISTS jobs_employer_insert_draft ON public.jobs;
CREATE POLICY jobs_employer_insert_draft ON public.jobs
  FOR INSERT TO authenticated
  WITH CHECK (
    created_by = (SELECT auth.uid())
    AND status = 'draft'
    AND EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = (SELECT auth.uid()) AND role = 'employer'
    )
  );

DROP POLICY IF EXISTS jobs_employer_update_own_draft ON public.jobs;
CREATE POLICY jobs_employer_update_own_draft ON public.jobs
  FOR UPDATE TO authenticated
  USING (
    created_by = (SELECT auth.uid())
    AND status = 'draft'
    AND EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = (SELECT auth.uid()) AND role = 'employer'
    )
  )
  WITH CHECK (
    created_by = (SELECT auth.uid())
    AND status = 'draft'
    AND EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = (SELECT auth.uid()) AND role = 'employer'
    )
  );

DROP POLICY IF EXISTS jobs_employer_delete_own_draft ON public.jobs;
CREATE POLICY jobs_employer_delete_own_draft ON public.jobs
  FOR DELETE TO authenticated
  USING (
    created_by = (SELECT auth.uid())
    AND status = 'draft'
    AND EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = (SELECT auth.uid()) AND role = 'employer'
    )
  );

GRANT SELECT ON public.jobs TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.jobs TO authenticated;
GRANT SELECT ON public.profiles TO authenticated;
