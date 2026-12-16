import { Router } from 'express';
import bcrypt from 'bcryptjs';
import pool from '../config/db.js';
import { asyncHandler, httpError } from '../utils/http.js';
import {
  actorLabel,
  APPEND_UPDATED_LOG_SQL,
  buildAuditEntry,
} from '../utils/audit.js';
import { authenticate, requirePermission, resolveOrgId } from '../middleware/auth.js';

const router = Router();

router.use(authenticate);

router.get(
  '/roles',
  requirePermission('users.manage'),
  asyncHandler(async (_req, res) => {
    const [roles] = await pool.query(
      'SELECT id, org_id, code, name, description, is_system FROM roles WHERE is_deleted = 0 ORDER BY id ASC'
    );
    const [permMappings] = await pool.query(
      `SELECT rp.role_id, p.code, p.module, p.description
       FROM role_permissions rp
       INNER JOIN permissions p ON p.id = rp.permission_id
       WHERE rp.is_deleted = 0 AND p.is_deleted = 0
       ORDER BY p.id ASC`
    );

    const grouped = new Map();
    for (const row of permMappings) {
      if (!grouped.has(row.role_id)) grouped.set(row.role_id, []);
      grouped.get(row.role_id).push(row.code);
    }

    res.json(
      roles.map((role) => ({
        ...role,
        permissions: grouped.get(role.id) || [],
      }))
    );
  })
);

router.get(
  '/permissions',
  requirePermission('users.manage'),
  asyncHandler(async (_req, res) => {
    const [rows] = await pool.query(
      'SELECT id, code, module, description FROM permissions WHERE is_deleted = 0 ORDER BY module, id'
    );
    res.json(rows);
  })
);

router.get(
  '/',
  requirePermission('users.manage'),
  asyncHandler(async (req, res) => {
    const filterOrgId = req.query.orgId ? Number(req.query.orgId) : null;
    const canViewAllOrgs =
      req.user.role_code === 'ADMIN' || req.user.permissions.includes('org.manage');

    const params = [];
    const conditions = ['u.is_deleted = 0', 'o.is_deleted = 0', 'r.is_deleted = 0'];
    if (!canViewAllOrgs) {
      conditions.push('u.org_id = ?');
      params.push(req.user.org_id);
    } else if (filterOrgId) {
      conditions.push('u.org_id = ?');
      params.push(filterOrgId);
    }

    const [rows] = await pool.query(
      `SELECT u.id, u.org_id, o.org_name, o.short_code, u.role_id,
              r.code AS role_code, r.name AS role_name,
              u.full_name, u.staff_id, u.mobile, u.branch, u.status,
              u.created_at, u.created_by, u.updated_at, u.updated_log
       FROM users u
       INNER JOIN organisations o ON o.id = u.org_id
       INNER JOIN roles r ON r.id = u.role_id
       WHERE ${conditions.join(' AND ')}
       ORDER BY u.id DESC`,
      params
    );

    res.json(rows);
  })
);

router.post(
  '/',
  requirePermission('users.manage'),
  asyncHandler(async (req, res) => {
    const orgId = req.body?.org_id || req.body?.orgId ? Number(req.body.org_id || req.body.orgId) : resolveOrgId(req);
    const roleId = Number(req.body?.role_id || req.body?.roleId);
    const fullName = String(req.body?.full_name || req.body?.fullName || '').trim();
    const staffId = String(req.body?.staff_id || req.body?.staffId || '').trim();
    const mobile = req.body?.mobile ? String(req.body.mobile).trim() : null;
    const branch = req.body?.branch ? String(req.body.branch).trim() : 'Main Hub';
    const password = String(req.body?.password || '');
    const status = req.body?.status === 'Inactive' ? 'Inactive' : 'Active';

    if (!roleId || !fullName || !staffId || !password) {
      throw httpError(400, 'Role, full name, staff ID, and password are required');
    }

    const passwordHash = await bcrypt.hash(password, 10);

    try {
      const [result] = await pool.query(
        `INSERT INTO users (
          org_id, role_id, full_name, staff_id, mobile, branch, password_hash, status,
          created_by, updated_log, is_deleted
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, JSON_ARRAY(), 0)`,
        [orgId, roleId, fullName, staffId, mobile, branch, passwordHash, status, actorLabel(req)]
      );

      const [rows] = await pool.query(
        `SELECT u.id, u.org_id, o.org_name, o.short_code, u.role_id,
                r.code AS role_code, r.name AS role_name,
                u.full_name, u.staff_id, u.mobile, u.branch, u.status,
                u.created_at, u.created_by, u.updated_log
         FROM users u
         INNER JOIN organisations o ON o.id = u.org_id
         INNER JOIN roles r ON r.id = u.role_id
         WHERE u.id = ?`,
        [result.insertId]
      );
      res.status(201).json(rows[0]);
    } catch (err) {
      if (err.code === 'ER_DUP_ENTRY') {
        throw httpError(409, 'Staff ID already exists');
      }
      throw err;
    }
  })
);

router.put(
  '/:id',
  requirePermission('users.manage'),
  asyncHandler(async (req, res) => {
    const userId = Number(req.params.id);
    const orgId = Number(req.body?.org_id || req.body?.orgId || resolveOrgId(req));
    const roleId = Number(req.body?.role_id || req.body?.roleId);
    const fullName = String(req.body?.full_name || req.body?.fullName || '').trim();
    const staffId = String(req.body?.staff_id || req.body?.staffId || '').trim();
    const mobile = req.body?.mobile ? String(req.body.mobile).trim() : null;
    const branch = req.body?.branch ? String(req.body.branch).trim() : 'Main Hub';
    const password = req.body?.password ? String(req.body.password) : null;
    const status = req.body?.status === 'Inactive' ? 'Inactive' : 'Active';

    if (!roleId || !fullName || !staffId) {
      throw httpError(400, 'Role, full name, and staff ID are required');
    }

    const logEntry = buildAuditEntry(req, 'UPDATE', {
      org_id: orgId,
      role_id: roleId,
      full_name: fullName,
      staff_id: staffId,
      branch,
      status,
      password_changed: Boolean(password),
    });

    try {
      let query;
      let params;
      if (password) {
        const passwordHash = await bcrypt.hash(password, 10);
        query = `UPDATE users SET
          org_id = ?, role_id = ?, full_name = ?, staff_id = ?,
          mobile = ?, branch = ?, password_hash = ?, status = ?,
          updated_log = ${APPEND_UPDATED_LOG_SQL}
          WHERE id = ? AND is_deleted = 0`;
        params = [orgId, roleId, fullName, staffId, mobile, branch, passwordHash, status, logEntry, userId];
      } else {
        query = `UPDATE users SET
          org_id = ?, role_id = ?, full_name = ?, staff_id = ?,
          mobile = ?, branch = ?, status = ?,
          updated_log = ${APPEND_UPDATED_LOG_SQL}
          WHERE id = ? AND is_deleted = 0`;
        params = [orgId, roleId, fullName, staffId, mobile, branch, status, logEntry, userId];
      }

      const [result] = await pool.query(query, params);
      if (result.affectedRows === 0) {
        throw httpError(404, 'User not found');
      }

      const [rows] = await pool.query(
        `SELECT u.id, u.org_id, o.org_name, o.short_code, u.role_id,
                r.code AS role_code, r.name AS role_name,
                u.full_name, u.staff_id, u.mobile, u.branch, u.status,
                u.created_at, u.created_by, u.updated_at, u.updated_log
         FROM users u
         INNER JOIN organisations o ON o.id = u.org_id
         INNER JOIN roles r ON r.id = u.role_id
         WHERE u.id = ?`,
        [userId]
      );
      res.json(rows[0]);
    } catch (err) {
      if (err.code === 'ER_DUP_ENTRY') {
        throw httpError(409, 'Staff ID already exists');
      }
      throw err;
    }
  })
);

router.patch(
  '/:id/status',
  requirePermission('users.manage'),
  asyncHandler(async (req, res) => {
    const userId = Number(req.params.id);
    const status = req.body?.status === 'Inactive' ? 'Inactive' : 'Active';
    const logEntry = buildAuditEntry(req, 'STATUS_CHANGE', { status });

    const [result] = await pool.query(
      `UPDATE users
       SET status = ?, updated_log = ${APPEND_UPDATED_LOG_SQL}
       WHERE id = ? AND is_deleted = 0`,
      [status, logEntry, userId]
    );
    if (result.affectedRows === 0) {
      throw httpError(404, 'User not found');
    }
    res.json({ id: userId, status });
  })
);

router.delete(
  '/:id',
  requirePermission('users.manage'),
  asyncHandler(async (req, res) => {
    const userId = Number(req.params.id);
    if (userId === req.user.id) {
      throw httpError(400, 'You cannot delete your own account');
    }

    const logEntry = buildAuditEntry(req, 'DELETE', { is_deleted: 1 });
    const [result] = await pool.query(
      `UPDATE users
       SET is_deleted = 1, status = 'Inactive', updated_log = ${APPEND_UPDATED_LOG_SQL}
       WHERE id = ? AND is_deleted = 0`,
      [logEntry, userId]
    );
    if (result.affectedRows === 0) {
      throw httpError(404, 'User not found');
    }
    res.json({ deleted: true, id: userId });
  })
);

export default router;
