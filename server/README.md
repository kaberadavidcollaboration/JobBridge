# JobBridge API

The API is an Express service backed by Supabase PostgreSQL. Supabase Auth issues access tokens; the API verifies each bearer token with Supabase and reads the user's role from `public.profiles`. The frontend reads the signed-in user's own profile directly from Supabase for dashboard routing, so role detection does not depend on the API being deployed. Job-management data and writes still use the API and its server-side authorization. PostgreSQL credentials stay server-side.

## Setup

1. Install frontend and API packages with `npm install` and `npm install --prefix server`.
2. Copy the repository-root `.env.example` to `.env`. Set the frontend's `VITE_API_BASE_URL` to the backend origin and set the Supabase URL and publishable key. Vite variables are included in browser code; only the Supabase publishable key belongs here.
3. Copy this directory's `.env.example` to `server/.env`. Set `DATABASE_URL`, the Supabase URL, and the publishable key. Never put `DATABASE_URL` or a Supabase secret/service-role key in the frontend or commit either `.env` file.
4. In the Supabase dashboard, use the project's connection details for the server-only `DATABASE_URL`. The API and migration scripts verify PostgreSQL TLS using the bundled `supabase-ca.crt`; keep this public CA certificate available to local runs and deployments.
5. Apply the schema with `npm run api:migrate` from the repository root.
6. Start the API with `npm run api:dev`. The health endpoint is `http://localhost:3001/api/health`.
7. In Supabase Auth, create or invite an administrator account. After its profile is created, assign its role in the SQL editor:

   ```sql
   UPDATE public.profiles
   SET role = 'admin'
   WHERE id = (SELECT id FROM auth.users WHERE email = 'admin@example.com');
   ```

   Assign `employer` to approved employer accounts in the same way. New Auth users default to `candidate`; they cannot grant themselves elevated roles. Administrators can activate jobs. Employers can create, edit, and delete their own draft jobs.

The existing `npm run api:migrate` command applies only `001_initial_schema.sql`. Practice books have been retired. Migration `005_remove_practice_books.sql` drops only `public.practice_books` (without `CASCADE`); run `npm run api:migrate:practice-books-removal` from the repository root to apply it. The historical migrations 002 and 003 remain for migration history and should not be reapplied. To enforce job deduplication, review `004_jobs_deduplication.sql` and run `npm run api:migrate:job-deduplication`. To add nullable `description` and `image_url` columns to `public.jobs`, review `006_job_descriptions_and_images.sql` and then run `npm run api:migrate:job-content`. This targeted command applies only migration 006; do not deploy the code using the new columns until the migration has succeeded. It does not alter any other table. Targeted commands use verified TLS and never print `.env` values.

Set `CLIENT_ORIGIN` to the frontend origin. The Vite development server proxies `/api` to port 3001 when `VITE_API_BASE_URL` is empty; for a separate backend origin, set that public URL in the frontend environment and allow the frontend origin in `CLIENT_ORIGIN`.
Restart the Vite process after changing frontend environment variables; Vite substitutes them during build/startup.

## Production deployment (Vercel frontend + Render API)

The repository's Vercel configuration builds only the frontend. `render.yaml` defines a separate Docker-based Render API service and installs Python Requests for the ReliefWeb page-image reader. The Docker context excludes local environment files. Render prompts for `DATABASE_URL`, `SUPABASE_URL`, and `SUPABASE_PUBLISHABLE_KEY`; enter these secrets in Render's environment settings and never commit them. The Blueprint sets `CLIENT_ORIGIN` to the production Vercel origin `https://job-bridge-eight.vercel.app`.

Before deploying the new API version, apply migration 006 to the production Supabase database. In the SQL editor, review and run only:

```sql
ALTER TABLE public.jobs
  ADD COLUMN IF NOT EXISTS description TEXT,
  ADD COLUMN IF NOT EXISTS image_url TEXT;
```

This adds only the two nullable fields to `public.jobs`. Alternatively, after verifying the server `.env` points to the intended production database, run `npm run api:migrate:job-content` from the repository root. Do not deploy the code before the migration succeeds; the API selects these columns on every jobs request.

Then connect the repository to Render using the root `render.yaml` Blueprint and enter the requested database and Supabase values. The existing `https://jobridge-1.onrender.com` address is currently serving a static placeholder page, not this API; its `/api/health` route returns 404. Do not use that address as `VITE_API_BASE_URL`. Once Render creates and starts the `jobbridge-api` web service, copy that service's actual HTTPS `onrender.com` URL from its dashboard. Set the Vercel production environment variable `VITE_API_BASE_URL` to that API origin (no trailing slash), then redeploy the Vercel frontend. The Blueprint already sets CORS to allow the production Vercel origin. If you use a different frontend domain, update Render's `CLIENT_ORIGIN` to that exact origin and redeploy the API. Add the production frontend URL to Supabase Auth's allowed site and redirect URLs. Verify the API URL plus `/api/health`, sign in as an admin, fetch jobs, edit a listing, and publish drafts from the deployed site. The API requires a reachable Supabase PostgreSQL database at startup; health checks intentionally fail if it cannot connect.

## Social sign-in providers

The login page opens Google, LinkedIn (OIDC), and Microsoft (Azure) OAuth through Supabase Auth in a popup window. Allow popups for the app's origin. In the Supabase dashboard, enable each provider under **Authentication → Sign In / Providers** and enter its provider-issued client ID and secret there. Do not put OAuth client secrets in either `.env` file.

Register the Supabase callback URL shown on the provider settings page with each OAuth provider. It usually has the form `https://<project-ref>.supabase.co/auth/v1/callback`. Also add the app redirects `http://localhost:5173/login` and your production `/login` URL to **Authentication → URL Configuration → Redirect URLs**. Microsoft sign-in requests the required `email` scope.

Provider setup guides: [Google](https://supabase.com/docs/guides/auth/social-sign-in/auth-google), [LinkedIn](https://supabase.com/docs/guides/auth/social-sign-in/auth-linkedin), and [Microsoft/Azure](https://supabase.com/docs/guides/auth/social-sign-in/auth-azure).

## Routes

- `GET /api/health` — database connectivity check
- `GET /api/jobs` — active, unexpired jobs; supports `q`, `location`, `contract_type`, `limit`, and `offset`
- `GET /api/jobs/:slug` — active job details
- `GET /api/jobs/manage` — authenticated employer/admin listings (employers see only their own; administrators see all; maximum 100)
- `POST /api/jobs/ingest/reliefweb` — administrator-only immediate ReliefWeb RSS import; creates or updates drafts
- `POST /api/jobs/ingest/akazi` — administrator-only Akazi Rwanda import; creates or updates drafts
- `POST /api/jobs/publish-all` — administrator-only; activates all unexpired draft jobs and returns the count
- `GET /api/auth/me` — current Supabase user and application role
- `POST /api/jobs` — authenticated employer/admin; employer submissions default to draft
- `PATCH /api/jobs/:slug` and `DELETE /api/jobs/:slug` — authenticated owner of a draft job or administrator

Protected routes require `Authorization: Bearer <supabase-access-token>`. Only administrators can set a job's status. Run API validation tests with `npm run api:test`.

## Job source ingestion

ReliefWeb imports use the approved jobs RSS feed at `https://reliefweb.int/jobs/rss.xml`; no API appname is required for this feed. The feed includes listings from multiple countries, and the importer keeps all valid job items. Country metadata is shown as the listing location; items without country metadata are labeled `International`. The importer saves the feed description as plain text, and requests up to 20 same-site ReliefWeb job pages to read social image metadata, starting requests one second apart and keeping TLS verification enabled. Images are optional; the importer never follows application links. New listings remain drafts, and repeat imports refresh source details without changing review status. Public job cards and details omit provider badges; source websites are listed on the About page. Respect the feed's source and reuse terms. Scheduled imports are disabled unless `INGEST_ENABLED=true`; `INGEST_INTERVAL_HOURS` sets the interval and defaults to 6 hours. An administrator can import immediately from the dashboard, or run `npm run ingest:reliefweb` from the `server` directory.

The admin dashboard's source buttons import ReliefWeb RSS and Akazi Rwanda listings as drafts. The admin can publish all unexpired drafts from the dashboard after confirmation; expired listings remain drafts. ReliefWeb RSS imports cover every country in the feed; the public jobs page defaults to all locations and offers location filters from the loaded listings. Akazi's public listing allows search indexing and use by reference; its importer collects listing metadata, keeps a source-search link, uses Akazi's sign-in page for applications, waits one second between pages, follows only same-site next-page links, and stops after 10 pages or 500 jobs. It does not copy full job descriptions. Imports preserve existing review status and skip jobs matching either source URL or normalized title and organization. The job-deduplication migration enforces the same rules for all job inserts, including manual admin/employer submissions.

Local-only dashboard test data can be added with `npm run test:seed:local` and removed with `npm run test:cleanup:local`, both from the `server` directory. These scripts are never run automatically and refuse any database URL that does not point to `localhost`, `127.0.0.1`, or `::1`. Use `LOCAL_TEST_DATABASE_URL` for the local database; do not point them at Supabase or production.

The UN Talent API/RSS connector remains pending endpoint/access details. Impactpool and Devex remain link-out-only; do not scrape their pages. ReliefWeb's [jobs RSS feed](https://reliefweb.int/jobs/rss.xml) and [terms and conditions](https://reliefweb.int/terms-conditions) are the reference for source attribution and permitted reuse.

The browser can always see the API origin and the Supabase publishable key. That key is designed to be public; authorization is enforced by Supabase Auth, backend role checks, and database row-level security. The database password stays only in `server/.env`.
