import jwt from "jsonwebtoken";
import pool from "../config/db.js";
import { asyncHandler, httpError } from "../utils/http.js";

export function getJwtSecret() {
  return process.env.JWT_SECRET || "dev_easycargo_secret_change_in_env";
}

export function signAuthToken(user) {
  return jwt.sign(
    {
      sub: user.id,
      orgId: user.org_id,
      roleCode: user.role_code,
    },
    getJwtSecret(),
    { expiresIn: "7d" }
  );
}

export async function loadUserWithPermissions(userId) {
  const [rows] = await pool.query(
    `SELECT u.id, u.org_id, u.role_id, u.full_name, u.staff_id, u.mobile, u.branch, u.status,
            r.code AS role_code, r.name AS role_name
     FROM users u
     JOIN roles r ON r.id = u.role_id
     WHERE u.id = ? AND u.is_deleted = 0 AND r.is_deleted = 0
     LIMIT 1`,
    [userId]
  );

  const user = rows[0];
  if (!user) return null;

  const [permRows] = await pool.query(
    `SELECT p.code
     FROM role_permissions rp
     JOIN permissions p ON p.id = rp.permission_id
     WHERE rp.role_id = ? AND rp.is_deleted = 0 AND p.is_deleted = 0`,
    [user.role_id]
  );

  return {
    ...user,
    permissions: permRows.map((p) => p.code),
  };
}

export const authenticate = asyncHandler(async (req, _res, next) => {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7).trim() : "";

  if (!token) {
    throw httpError(401, "Authentication required.");
  }

  let payload;
  try {
    payload = jwt.verify(token, getJwtSecret());
  } catch {
    throw httpError(401, "Invalid or expired token.");
  }

  const user = await loadUserWithPermissions(payload.sub);
  if (!user) {
    throw httpError(401, "User account not found.");
  }
  if (user.status !== "Active") {
    throw httpError(403, "User account is inactive.");
  }

  req.user = user;
  next();
});

export function requirePermission(...requiredCodes) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(httpError(401, "Authentication required."));
    }
    if (req.user.role_code === "ADMIN") {
      return next();
    }
    const granted = new Set(req.user.permissions || []);
    const hasAll = requiredCodes.every((code) => granted.has(code));
    if (!hasAll) {
      return next(httpError(403, `Missing permission: ${requiredCodes.join(", ")}`));
    }
    return next();
  };
}

/**
 * Resolves organisation scope. Admins with `org.manage` can inspect another org via
 * `?orgId=` or `x-org-id`; all other users are strictly locked to `req.user.org_id`.
 */
export function resolveOrgId(req) {
  const requested = Number(req.headers["x-org-id"] || req.query.orgId);
  if (
    requested &&
    Number.isInteger(requested) &&
    requested > 0 &&
    (req.user.role_code === "ADMIN" || (req.user.permissions || []).includes("org.manage"))
  ) {
    return requested;
  }
  return req.user.org_id;
}
