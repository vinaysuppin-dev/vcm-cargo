import { Router } from 'express';
import pool from '../config/db.js';
import { asyncHandler, httpError } from '../utils/http.js';
import {
  actorLabel,
  APPEND_UPDATED_LOG_SQL,
  buildAuditEntry,
} from '../utils/audit.js';
import { authenticate, requirePermission } from '../middleware/auth.js';

const router = Router();

router.use(authenticate);

function extractOrgPayload(body = {}) {
  return {
    org_name: String(body.org_name || body.orgName || '').trim(),
    short_code: String(body.short_code || body.shortCode || '').trim().toUpperCase(),
    logo_data_url: body.logo_data_url ?? body.logoDataUrl ?? null,
    address: body.address ? String(body.address).trim() : null,
    gstin: body.gstin ? String(body.gstin).trim().toUpperCase() : null,
    pan_no: body.pan_no || body.panNo ? String(body.pan_no || body.panNo).trim().toUpperCase() : null,
    mobile: body.mobile ? String(body.mobile).trim() : null,
    email: body.email ? String(body.email).trim() : null,
    jurisdiction: body.jurisdiction ? String(body.jurisdiction).trim() : 'Bangalore Jurisdiction',
    account_name: body.account_name || body.accountName ? String(body.account_name || body.accountName).trim() : null,
    bank_name: body.bank_name || body.bankName ? String(body.bank_name || body.bankName).trim() : null,
    bank_address: body.bank_address || body.bankAddress ? String(body.bank_address || body.bankAddress).trim() : null,
    ifsc_code: body.ifsc_code || body.ifscCode ? String(body.ifsc_code || body.ifscCode).trim().toUpperCase() : null,
    account_no: body.account_no || body.accountNo ? String(body.account_no || body.accountNo).trim() : null,
    is_active: body.is_active !== undefined ? (body.is_active ? 1 : 0) : 1,
  };
}

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const canManageAll =
      req.user.role_code === 'ADMIN' || req.user.permissions.includes('org.manage');

    if (canManageAll) {
      const [rows] = await pool.query(
        'SELECT * FROM organisations WHERE is_deleted = 0 ORDER BY id ASC'
      );
      return res.json(rows);
    }

    const [rows] = await pool.query(
      'SELECT * FROM organisations WHERE id = ? AND is_deleted = 0 LIMIT 1',
      [req.user.org_id]
    );
    return res.json(rows);
  })
);

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const orgId = Number(req.params.id);
    const canManageAll =
      req.user.role_code === 'ADMIN' || req.user.permissions.includes('org.manage');

    if (!canManageAll && orgId !== req.user.org_id) {
      throw httpError(403, 'Access denied to this organisation');
    }

    const [rows] = await pool.query(
      'SELECT * FROM organisations WHERE id = ? AND is_deleted = 0 LIMIT 1',
      [orgId]
    );
    if (!rows[0]) {
      throw httpError(404, 'Organisation not found');
    }
    res.json(rows[0]);
  })
);

router.post(
  '/',
  requirePermission('org.manage'),
  asyncHandler(async (req, res) => {
    const data = extractOrgPayload(req.body);
    if (!data.org_name || !data.short_code) {
      throw httpError(400, 'Organisation name and short code are required');
    }

    const createdBy = actorLabel(req);
    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();

      const [result] = await conn.query(
        `INSERT INTO organisations (
          org_name, short_code, logo_data_url, address, gstin, pan_no,
          mobile, email, jurisdiction, account_name, bank_name, bank_address,
          ifsc_code, account_no, is_active, created_by, updated_log, is_deleted
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, JSON_ARRAY(), 0)`,
        [
          data.org_name,
          data.short_code,
          data.logo_data_url,
          data.address,
          data.gstin,
          data.pan_no,
          data.mobile,
          data.email,
          data.jurisdiction,
          data.account_name,
          data.bank_name,
          data.bank_address,
          data.ifsc_code,
          data.account_no,
          data.is_active,
          createdBy,
        ]
      );

      const newOrgId = result.insertId;
      await conn.query(
        `INSERT INTO app_settings (
          org_id, app_code, lr_prefix, next_lr_number, bill_prefix, next_bill_number,
          voucher_prefix, next_voucher_number, default_billing, gst_rate, enable_qr, enable_whatsapp,
          created_by, updated_log, is_deleted
        ) VALUES (?, ?, ?, 1001, ?, 1001, ?, 101, 'To-Pay', 5.00, 1, 1, ?, JSON_ARRAY(), 0)`,
        [
          newOrgId,
          `${data.short_code}-ERP`,
          `${data.short_code}/BNG/`,
          `${data.short_code}/`,
          `${data.short_code}/V/`,
          createdBy,
        ]
      );

      // Copy starter Application Codes from template org (id=1) or fallback baseline
      await conn.query(
        `INSERT INTO app_codes (org_id, category, code, label, extra_value, sort_order, is_active, created_by, updated_log, is_deleted)
         SELECT ?, category, code, label, extra_value, sort_order, is_active, ?, JSON_ARRAY(), 0
         FROM app_codes
         WHERE org_id = (SELECT MIN(org_id) FROM (SELECT org_id FROM app_codes WHERE is_deleted = 0) AS t)
           AND is_deleted = 0`,
        [newOrgId, createdBy]
      );

      await conn.commit();

      const [created] = await pool.query(
        'SELECT * FROM organisations WHERE id = ?',
        [newOrgId]
      );
      res.status(201).json(created[0]);
    } catch (err) {
      await conn.rollback();
      if (err.code === 'ER_DUP_ENTRY') {
        throw httpError(409, 'Organisation short code already exists');
      }
      throw err;
    } finally {
      conn.release();
    }
  })
);

router.put(
  '/:id',
  requirePermission('org.manage'),
  asyncHandler(async (req, res) => {
    const orgId = Number(req.params.id);
    const data = extractOrgPayload(req.body);
    if (!data.org_name || !data.short_code) {
      throw httpError(400, 'Organisation name and short code are required');
    }

    const logEntry = buildAuditEntry(req, 'UPDATE', {
      org_name: data.org_name,
      short_code: data.short_code,
      gstin: data.gstin,
      is_active: data.is_active,
    });

    try {
      const [result] = await pool.query(
        `UPDATE organisations SET
          org_name = ?, short_code = ?, logo_data_url = ?, address = ?, gstin = ?, pan_no = ?,
          mobile = ?, email = ?, jurisdiction = ?, account_name = ?, bank_name = ?, bank_address = ?,
          ifsc_code = ?, account_no = ?, is_active = ?,
          updated_log = ${APPEND_UPDATED_LOG_SQL}
         WHERE id = ? AND is_deleted = 0`,
        [
          data.org_name,
          data.short_code,
          data.logo_data_url,
          data.address,
          data.gstin,
          data.pan_no,
          data.mobile,
          data.email,
          data.jurisdiction,
          data.account_name,
          data.bank_name,
          data.bank_address,
          data.ifsc_code,
          data.account_no,
          data.is_active,
          logEntry,
          orgId,
        ]
      );

      if (result.affectedRows === 0) {
        throw httpError(404, 'Organisation not found');
      }

      const [rows] = await pool.query('SELECT * FROM organisations WHERE id = ?', [orgId]);
      res.json(rows[0]);
    } catch (err) {
      if (err.code === 'ER_DUP_ENTRY') {
        throw httpError(409, 'Organisation short code already exists');
      }
      throw err;
    }
  })
);

router.delete(
  '/:id',
  requirePermission('org.manage'),
  asyncHandler(async (req, res) => {
    const orgId = Number(req.params.id);
    if (orgId === req.user.org_id) {
      throw httpError(400, 'Cannot delete your currently active organisation');
    }

    const logEntry = buildAuditEntry(req, 'DELETE', { is_deleted: 1 });
    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();

      const [result] = await conn.query(
        `UPDATE organisations
         SET is_deleted = 1, is_active = 0, updated_log = ${APPEND_UPDATED_LOG_SQL}
         WHERE id = ? AND is_deleted = 0`,
        [logEntry, orgId]
      );
      if (result.affectedRows === 0) {
        throw httpError(404, 'Organisation not found');
      }

      await conn.query(
        `UPDATE app_settings
         SET is_deleted = 1, updated_log = ${APPEND_UPDATED_LOG_SQL}
         WHERE org_id = ? AND is_deleted = 0`,
        [logEntry, orgId]
      );

      await conn.commit();
      res.json({ deleted: true, id: orgId });
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  })
);

export default router;
