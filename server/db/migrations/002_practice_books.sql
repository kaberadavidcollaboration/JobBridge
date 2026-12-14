CREATE TABLE public.practice_books (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  price NUMERIC(10, 2) NOT NULL,
  image_url TEXT NOT NULL,
  source_url TEXT NOT NULL UNIQUE,
  scraped_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.practice_books ENABLE ROW LEVEL SECURITY;
