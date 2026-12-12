# JobBridge API

The API is an Express service backed by Supabase PostgreSQL. Supabase Auth issues access tokens; the API verifies each bearer token with Supabase and reads the user's role from `public.profiles`. PostgreSQL credentials stay server-side.

## Setup

1. Install frontend and API packages with `npm install` and `npm install --prefix server`.
2. Copy the repository-root `.env.example` to `.env`. Set the frontend's `VITE_API_BASE_URL` to the backend origin and set the Supabase URL and publishable key. Vite variables are included in browser code; only the Supabase publishable key belongs here.
3. Copy this directory's `.env.example` to `server/.env`. Set `DATABASE_URL`, the Supabase URL, and the publishable key. Never put `DATABASE_URL` or a Supabase secret/service-role key in the frontend or commit either `.env` file.
4. In the Supabase dashboard, use the project's connection details for the server-only `DATABASE_URL`. Keep `DATABASE_SSL=true`.
5. Apply the schema with `npm run api:migrate` from the repository root.
6. Start the API with `npm run api:dev`. The health endpoint is `http://localhost:3001/api/health`.
7. In Supabase Auth, create or invite an administrator account. After its profile is created, assign its role in the SQL editor:

   ```sql
   UPDATE public.profiles
   SET role = 'admin'
   WHERE id = (SELECT id FROM auth.users WHERE email = 'admin@example.com');
   ```

   Assign `employer` to approved employer accounts in the same way. New Auth users default to `candidate`; they cannot grant themselves elevated roles. Administrators can activate jobs. Employers can create, edit, and delete their own draft jobs.

Set `CLIENT_ORIGIN` to the frontend origin. The Vite development server proxies `/api` to port 3001 when `VITE_API_BASE_URL` is empty; for a separate backend origin, set that public URL in the frontend environment and allow the frontend origin in `CLIENT_ORIGIN`.
Restart the Vite process after changing frontend environment variables; Vite substitutes them during build/startup.

## Social sign-in providers

The login page opens Google, LinkedIn (OIDC), and Microsoft (Azure) OAuth through Supabase Auth in a popup window. Allow popups for the app's origin. In the Supabase dashboard, enable each provider under **Authentication → Sign In / Providers** and enter its provider-issued client ID and secret there. Do not put OAuth client secrets in either `.env` file.

Register the Supabase callback URL shown on the provider settings page with each OAuth provider. It usually has the form `https://<project-ref>.supabase.co/auth/v1/callback`. Also add the app redirects `http://localhost:5173/login` and your production `/login` URL to **Authentication → URL Configuration → Redirect URLs**. Microsoft sign-in requests the required `email` scope.

Provider setup guides: [Google](https://supabase.com/docs/guides/auth/social-sign-in/auth-google), [LinkedIn](https://supabase.com/docs/guides/auth/social-sign-in/auth-linkedin), and [Microsoft/Azure](https://supabase.com/docs/guides/auth/social-sign-in/auth-azure).

## Routes

- `GET /api/health` — database connectivity check
- `GET /api/jobs` — active, unexpired jobs; supports `q`, `location`, `contract_type`, `limit`, and `offset`
- `GET /api/jobs/:slug` — active job details
- `GET /api/jobs/manage` — authenticated employer/admin listings (employers see only their own; administrators see all; maximum 100)
- `GET /api/auth/me` — current Supabase user and application role
- `POST /api/jobs` — authenticated employer/admin; employer submissions default to draft
- `PATCH /api/jobs/:slug` and `DELETE /api/jobs/:slug` — authenticated owner of a draft job or administrator

Protected routes require `Authorization: Bearer <supabase-access-token>`. Only administrators can set a job's status. Run API validation tests with `npm run api:test`.

The browser can always see the API origin and the Supabase publishable key. That key is designed to be public; authorization is enforced by Supabase Auth, backend role checks, and database row-level security. The database password stays only in `server/.env`.
