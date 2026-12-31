import { pool } from "../lib/db.js";
import { supabase } from "../lib/supabase.js";
import { isInvalidAccessTokenError } from "../lib/supabase-auth-error.js";

export async function authenticate(req, res, next) {
  const match = /^Bearer\s+([^\s]+)$/i.exec(req.get("authorization") || "");
  if (!match) {
    return res.status(401).json({ error: "A valid bearer access token is required." });
  }

  try {
    const { data: { user }, error } = await supabase.auth.getUser(match[1]);
    if (error && !isInvalidAccessTokenError(error)) {
      console.error("Supabase access-token verification failed.", {
        code: error.code || null,
        status: error.status || null,
      });
      return res.status(502).json({
        error: "The API could not verify your sign-in with Supabase. Check Supabase connectivity and try again.",
      });
    }

    if (error || !user) {
      console.warn("Supabase rejected an API access token.", {
        code: error?.code || null,
        status: error?.status || null,
      });
      return res.status(401).json({ error: "The access token is invalid or expired." });
    }

    const { rows } = await pool.query(
      "SELECT role FROM public.profiles WHERE id = $1",
      [user.id],
    );
    if (rows.length === 0) {
      return res.status(403).json({ error: "The account does not have an application profile." });
    }

    req.auth = { id: user.id, email: user.email, role: rows[0].role };
    return next();
  } catch (error) {
    return next(error);
  }
}

export async function authenticateAdminBypass(req, res, next) {
  if (process.env.ALLOW_UNAUTHENTICATED_ADMIN === "true") {
    req.auth = {
      id: "temporary-admin",
      email: "temporary-admin@jobbridge.local",
      role: "admin",
    };
    return next();
  }
  return authenticate(req, res, next);
}

export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.auth || !roles.includes(req.auth.role)) {
      return res.status(403).json({ error: "You do not have permission to perform this action." });
    }
    return next();
  };
}
