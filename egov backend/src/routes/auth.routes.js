import { Router } from 'express';
import bcrypt from 'bcryptjs';
import pool from '../config/db.js';
import { asyncHandler, httpError } from '../utils/http.js';
import {
  authenticate,
  loadUserWithPermissions,
  signAuthToken,
} from '../middleware/auth.js';

const router = Router();

router.get(
  '/branding',
  asyncHandler(async (req, res) => {
    const shortCode = req.query?.shortCode ? String(req.query.shortCode).trim().toUpperCase() : null;
    const [rows] = shortCode
      ? await pool.query(
          `SELECT id, org_name, short_code, logo_data_url
           FROM organisations
           WHERE short_code = ? AND is_deleted = 0 AND is_active = 1
           LIMIT 1`,
          [shortCode]
        )
      : await pool.query(
          `SELECT id, org_name, short_code, logo_data_url
           FROM organisations
           WHERE is_deleted = 0 AND is_active = 1
           ORDER BY id ASC
           LIMIT 1`
        );

    res.json(rows[0] || null);
  })
);

router.post(
  '/login',
  asyncHandler(async (req, res) => {
    const staffId = String(req.body?.staffId || req.body?.staff_id || '').trim();
    const password = String(req.body?.password || '');

    if (!staffId || !password) {
      throw httpError(400, 'Staff ID and password are required');
    }

    const [rows] = await pool.query(
      `SELECT id, org_id, role_id, staff_id, password_hash, status
       FROM users
       WHERE LOWER(staff_id) = LOWER(?) AND is_deleted = 0
       LIMIT 1`,
      [staffId]
    );

    const userRow = rows[0];
    if (!userRow) {
      throw httpError(401, 'Invalid Staff ID or password');
    }

    if (userRow.status !== 'Active') {
      throw httpError(403, 'User account is inactive. Contact administrator.');
    }

    const passwordMatches = await bcrypt.compare(password, userRow.password_hash);
    if (!passwordMatches) {
      throw httpError(401, 'Invalid Staff ID or password');
    }

    const fullUser = await loadUserWithPermissions(userRow.id);
    if (!fullUser) {
      throw httpError(401, 'User profile could not be loaded');
    }

    const token = signAuthToken(fullUser);

    const [orgRows] = await pool.query(
      'SELECT * FROM organisations WHERE id = ? AND is_deleted = 0 LIMIT 1',
      [fullUser.org_id]
    );

    res.json({
      token,
      user: fullUser,
      organisation: orgRows[0] || null,
    });
  })
);

router.get(
  '/me',
  authenticate,
  asyncHandler(async (req, res) => {
    const [orgRows] = await pool.query(
      'SELECT * FROM organisations WHERE id = ? AND is_deleted = 0 LIMIT 1',
      [req.user.org_id]
    );

    res.json({
      user: req.user,
      organisation: orgRows[0] || null,
    });
  })
);

export default router;
