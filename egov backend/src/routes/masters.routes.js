import { Router } from 'express';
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

// ---------------------------------------------------------------------------
// Vehicles Master (no vehicle_type / status; mapped to Agent)
// ---------------------------------------------------------------------------
router.get(
  '/vehicles',
  requirePermission('master.view'),
  asyncHandler(async (req, res) => {
    const orgId = resolveOrgId(req);
    const [rows] = await pool.query(
      'SELECT * FROM vehicles WHERE org_id = ? AND is_deleted = 0 ORDER BY id DESC',
      [orgId]
    );
    res.json(rows);
  })
);

router.post(
  '/vehicles',
  requirePermission('master.manage'),
  asyncHandler(async (req, res) => {
    const orgId = resolveOrgId(req);
    const vehicleNumber = String(req.body?.vehicle_number || req.body?.vehicleNumber || '')
      .trim()
      .toUpperCase();
    const agentId = req.body?.agent_id ?? req.body?.agentId ?? null;
    let agentName = req.body?.agent_name ?? req.body?.agentName ?? null;
    const ownership = req.body?.ownership || 'Own Fleet';
    const capacity = req.body?.capacity || null;
    const driverName = req.body?.driver_name ?? req.body?.driverName ?? null;
    const driverPhone = req.body?.driver_phone ?? req.body?.driverPhone ?? null;

    if (!vehicleNumber) {
      throw httpError(400, 'Vehicle number is required');
    }

    if (agentId && !agentName) {
      const [agentRows] = await pool.query(
        'SELECT agent_name FROM agents WHERE id = ? AND org_id = ? AND is_deleted = 0 LIMIT 1',
        [agentId, orgId]
      );
      agentName = agentRows[0]?.agent_name || null;
    }

    try {
      const [result] = await pool.query(
        `INSERT INTO vehicles (
          org_id, vehicle_number, agent_id, agent_name, ownership, capacity,
          driver_name, driver_phone, created_by, updated_log, is_deleted
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, JSON_ARRAY(), 0)`,
        [
          orgId,
          vehicleNumber,
          agentId,
          agentName,
          ownership,
          capacity,
          driverName,
          driverPhone,
          actorLabel(req),
        ]
      );
      const [rows] = await pool.query('SELECT * FROM vehicles WHERE id = ?', [result.insertId]);
      res.status(201).json(rows[0]);
    } catch (err) {
      if (err.code === 'ER_DUP_ENTRY') {
        throw httpError(409, 'Vehicle number already exists in this organisation');
      }
      throw err;
    }
  })
);

router.put(
  '/vehicles/:id',
  requirePermission('master.manage'),
  asyncHandler(async (req, res) => {
    const orgId = resolveOrgId(req);
    const id = Number(req.params.id);
    const vehicleNumber = String(req.body?.vehicle_number || req.body?.vehicleNumber || '')
      .trim()
      .toUpperCase();
    const agentId = req.body?.agent_id ?? req.body?.agentId ?? null;
    let agentName = req.body?.agent_name ?? req.body?.agentName ?? null;
    const ownership = req.body?.ownership || 'Own Fleet';
    const capacity = req.body?.capacity || null;
    const driverName = req.body?.driver_name ?? req.body?.driverName ?? null;
    const driverPhone = req.body?.driver_phone ?? req.body?.driverPhone ?? null;

    if (!vehicleNumber) {
      throw httpError(400, 'Vehicle number is required');
    }

    if (agentId && !agentName) {
      const [agentRows] = await pool.query(
        'SELECT agent_name FROM agents WHERE id = ? AND org_id = ? AND is_deleted = 0 LIMIT 1',
        [agentId, orgId]
      );
      agentName = agentRows[0]?.agent_name || null;
    }

    const logEntry = buildAuditEntry(req, 'UPDATE', {
      vehicle_number: vehicleNumber,
      agent_id: agentId,
      agent_name: agentName,
      ownership,
      capacity,
      driver_name: driverName,
    });

    try {
      const [result] = await pool.query(
        `UPDATE vehicles SET
          vehicle_number = ?, agent_id = ?, agent_name = ?, ownership = ?,
          capacity = ?, driver_name = ?, driver_phone = ?,
          updated_log = ${APPEND_UPDATED_LOG_SQL}
         WHERE id = ? AND org_id = ? AND is_deleted = 0`,
        [
          vehicleNumber,
          agentId,
          agentName,
          ownership,
          capacity,
          driverName,
          driverPhone,
          logEntry,
          id,
          orgId,
        ]
      );
      if (result.affectedRows === 0) {
        throw httpError(404, 'Vehicle not found');
      }
      const [rows] = await pool.query('SELECT * FROM vehicles WHERE id = ?', [id]);
      res.json(rows[0]);
    } catch (err) {
      if (err.code === 'ER_DUP_ENTRY') {
        throw httpError(409, 'Vehicle number already exists in this organisation');
      }
      throw err;
    }
  })
);

router.delete(
  '/vehicles/:id',
  requirePermission('master.manage'),
  asyncHandler(async (req, res) => {
    const orgId = resolveOrgId(req);
    const id = Number(req.params.id);
    const logEntry = buildAuditEntry(req, 'DELETE', { is_deleted: 1 });
    const [result] = await pool.query(
      `UPDATE vehicles
       SET is_deleted = 1, updated_log = ${APPEND_UPDATED_LOG_SQL}
       WHERE id = ? AND org_id = ? AND is_deleted = 0`,
      [logEntry, id, orgId]
    );
    if (result.affectedRows === 0) {
      throw httpError(404, 'Vehicle not found');
    }
    res.json({ deleted: true, id });
  })
);

// ---------------------------------------------------------------------------
// Agents / Brokers Master (with mapped vehicle_number)
// ---------------------------------------------------------------------------
router.get(
  '/agents',
  requirePermission('master.view'),
  asyncHandler(async (req, res) => {
    const orgId = resolveOrgId(req);
    const [rows] = await pool.query(
      'SELECT * FROM agents WHERE org_id = ? AND is_deleted = 0 ORDER BY id DESC',
      [orgId]
    );
    res.json(rows);
  })
);

router.post(
  '/agents',
  requirePermission('master.manage'),
  asyncHandler(async (req, res) => {
    const orgId = resolveOrgId(req);
    const agentName = String(req.body?.agent_name || req.body?.agentName || '').trim();
    const contactPerson = req.body?.contact_person ?? req.body?.contactPerson ?? null;
    const mobile = req.body?.mobile || null;
    const city = req.body?.city || null;
    const vehicleNumber = req.body?.vehicle_number || req.body?.vehicleNumber
      ? String(req.body.vehicle_number || req.body.vehicleNumber).trim().toUpperCase()
      : null;
    const address = req.body?.address || null;

    if (!agentName) {
      throw httpError(400, 'Agent name is required');
    }

    const [result] = await pool.query(
      `INSERT INTO agents (
        org_id, agent_name, contact_person, mobile, city, vehicle_number, address,
        created_by, updated_log, is_deleted
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, JSON_ARRAY(), 0)`,
      [orgId, agentName, contactPerson, mobile, city, vehicleNumber, address, actorLabel(req)]
    );
    const [rows] = await pool.query('SELECT * FROM agents WHERE id = ?', [result.insertId]);
    res.status(201).json(rows[0]);
  })
);

router.put(
  '/agents/:id',
  requirePermission('master.manage'),
  asyncHandler(async (req, res) => {
    const orgId = resolveOrgId(req);
    const id = Number(req.params.id);
    const agentName = String(req.body?.agent_name || req.body?.agentName || '').trim();
    const contactPerson = req.body?.contact_person ?? req.body?.contactPerson ?? null;
    const mobile = req.body?.mobile || null;
    const city = req.body?.city || null;
    const vehicleNumber = req.body?.vehicle_number || req.body?.vehicleNumber
      ? String(req.body.vehicle_number || req.body.vehicleNumber).trim().toUpperCase()
      : null;
    const address = req.body?.address || null;

    if (!agentName) {
      throw httpError(400, 'Agent name is required');
    }

    const logEntry = buildAuditEntry(req, 'UPDATE', {
      agent_name: agentName,
      contact_person: contactPerson,
      mobile,
      city,
      vehicle_number: vehicleNumber,
    });

    const [result] = await pool.query(
      `UPDATE agents SET
        agent_name = ?, contact_person = ?, mobile = ?, city = ?, vehicle_number = ?, address = ?,
        updated_log = ${APPEND_UPDATED_LOG_SQL}
       WHERE id = ? AND org_id = ? AND is_deleted = 0`,
      [agentName, contactPerson, mobile, city, vehicleNumber, address, logEntry, id, orgId]
    );
    if (result.affectedRows === 0) {
      throw httpError(404, 'Agent not found');
    }
    const [rows] = await pool.query('SELECT * FROM agents WHERE id = ?', [id]);
    res.json(rows[0]);
  })
);

router.delete(
  '/agents/:id',
  requirePermission('master.manage'),
  asyncHandler(async (req, res) => {
    const orgId = resolveOrgId(req);
    const id = Number(req.params.id);
    const logEntry = buildAuditEntry(req, 'DELETE', { is_deleted: 1 });
    const [result] = await pool.query(
      `UPDATE agents
       SET is_deleted = 1, updated_log = ${APPEND_UPDATED_LOG_SQL}
       WHERE id = ? AND org_id = ? AND is_deleted = 0`,
      [logEntry, id, orgId]
    );
    if (result.affectedRows === 0) {
      throw httpError(404, 'Agent not found');
    }
    res.json({ deleted: true, id });
  })
);

// ---------------------------------------------------------------------------
// Consigners Master
// ---------------------------------------------------------------------------
router.get(
  '/consigners',
  requirePermission('master.view'),
  asyncHandler(async (req, res) => {
    const orgId = resolveOrgId(req);
    const [rows] = await pool.query(
      'SELECT * FROM consigners WHERE org_id = ? AND is_deleted = 0 ORDER BY id DESC',
      [orgId]
    );
    res.json(rows);
  })
);

router.post(
  '/consigners',
  requirePermission('master.manage'),
  asyncHandler(async (req, res) => {
    const orgId = resolveOrgId(req);
    const name = String(req.body?.name || '').trim();
    const mobile = String(req.body?.mobile || '').trim();
    const billingType = req.body?.billing_type || req.body?.billingType || 'TBB';
    const gstin = req.body?.gstin ? String(req.body.gstin).trim().toUpperCase() : null;
    const city = req.body?.city || null;
    const address = req.body?.address || null;
    const status = req.body?.status || 'Active';

    if (!name || !mobile) {
      throw httpError(400, 'Consigner name and mobile are required');
    }

    const [result] = await pool.query(
      `INSERT INTO consigners (
        org_id, name, mobile, billing_type, gstin, city, address, status,
        created_by, updated_log, is_deleted
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, JSON_ARRAY(), 0)`,
      [orgId, name, mobile, billingType, gstin, city, address, status, actorLabel(req)]
    );
    const [rows] = await pool.query('SELECT * FROM consigners WHERE id = ?', [result.insertId]);
    res.status(201).json(rows[0]);
  })
);

router.put(
  '/consigners/:id',
  requirePermission('master.manage'),
  asyncHandler(async (req, res) => {
    const orgId = resolveOrgId(req);
    const id = Number(req.params.id);
    const name = String(req.body?.name || '').trim();
    const mobile = String(req.body?.mobile || '').trim();
    const billingType = req.body?.billing_type || req.body?.billingType || 'TBB';
    const gstin = req.body?.gstin ? String(req.body.gstin).trim().toUpperCase() : null;
    const city = req.body?.city || null;
    const address = req.body?.address || null;
    const status = req.body?.status || 'Active';

    if (!name || !mobile) {
      throw httpError(400, 'Consigner name and mobile are required');
    }

    const logEntry = buildAuditEntry(req, 'UPDATE', {
      name,
      mobile,
      billing_type: billingType,
      gstin,
      city,
      status,
    });

    const [result] = await pool.query(
      `UPDATE consigners SET
        name = ?, mobile = ?, billing_type = ?, gstin = ?, city = ?, address = ?, status = ?,
        updated_log = ${APPEND_UPDATED_LOG_SQL}
       WHERE id = ? AND org_id = ? AND is_deleted = 0`,
      [name, mobile, billingType, gstin, city, address, status, logEntry, id, orgId]
    );
    if (result.affectedRows === 0) {
      throw httpError(404, 'Consigner not found');
    }
    const [rows] = await pool.query('SELECT * FROM consigners WHERE id = ?', [id]);
    res.json(rows[0]);
  })
);

router.delete(
  '/consigners/:id',
  requirePermission('master.manage'),
  asyncHandler(async (req, res) => {
    const orgId = resolveOrgId(req);
    const id = Number(req.params.id);
    const logEntry = buildAuditEntry(req, 'DELETE', { is_deleted: 1 });
    const [result] = await pool.query(
      `UPDATE consigners
       SET is_deleted = 1, updated_log = ${APPEND_UPDATED_LOG_SQL}
       WHERE id = ? AND org_id = ? AND is_deleted = 0`,
      [logEntry, id, orgId]
    );
    if (result.affectedRows === 0) {
      throw httpError(404, 'Consigner not found');
    }
    res.json({ deleted: true, id });
  })
);

// ---------------------------------------------------------------------------
// Application Settings (per-organisation prefixes, GST, Bill numbering)
// ---------------------------------------------------------------------------
router.get(
  '/app-settings',
  asyncHandler(async (req, res) => {
    const orgId = resolveOrgId(req);
    const [rows] = await pool.query(
      'SELECT * FROM app_settings WHERE org_id = ? AND is_deleted = 0 LIMIT 1',
      [orgId]
    );
    res.json(rows[0] || null);
  })
);

router.put(
  '/app-settings',
  requirePermission('master.manage'),
  asyncHandler(async (req, res) => {
    const orgId = resolveOrgId(req);
    const appCode = String(req.body?.app_code || req.body?.appCode || 'APP-01').trim();
    const lrPrefix = String(req.body?.lr_prefix || req.body?.lrPrefix || 'LR/').trim();
    const nextLrNumber = Number(req.body?.next_lr_number ?? req.body?.nextLrNumber ?? 1001);
    const billPrefix = String(req.body?.bill_prefix || req.body?.billPrefix || 'BILL/').trim();
    const nextBillNumber = Number(req.body?.next_bill_number ?? req.body?.nextBillNumber ?? 1001);
    const voucherPrefix = String(req.body?.voucher_prefix || req.body?.voucherPrefix || 'VCH/').trim();
    const nextVoucherNumber = Number(
      req.body?.next_voucher_number ?? req.body?.nextVoucherNumber ?? 101
    );
    const defaultBilling = req.body?.default_billing || req.body?.defaultBilling || 'To-Pay';
    const gstRate = Number(req.body?.gst_rate ?? req.body?.gstRate ?? 5);
    const enableQr = req.body?.enable_qr !== undefined ? (req.body.enable_qr ? 1 : 0) : 1;
    const enableWhatsapp =
      req.body?.enable_whatsapp !== undefined ? (req.body.enable_whatsapp ? 1 : 0) : 1;

    const logEntry = buildAuditEntry(req, 'UPDATE', {
      app_code: appCode,
      lr_prefix: lrPrefix,
      next_lr_number: nextLrNumber,
      bill_prefix: billPrefix,
      next_bill_number: nextBillNumber,
      voucher_prefix: voucherPrefix,
      next_voucher_number: nextVoucherNumber,
      default_billing: defaultBilling,
      gst_rate: gstRate,
    });

    await pool.query(
      `INSERT INTO app_settings (
        org_id, app_code, lr_prefix, next_lr_number, bill_prefix, next_bill_number,
        voucher_prefix, next_voucher_number, default_billing, gst_rate, enable_qr, enable_whatsapp,
        created_by, updated_log, is_deleted
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, JSON_ARRAY(), 0)
      ON DUPLICATE KEY UPDATE
        app_code = VALUES(app_code),
        lr_prefix = VALUES(lr_prefix),
        next_lr_number = VALUES(next_lr_number),
        bill_prefix = VALUES(bill_prefix),
        next_bill_number = VALUES(next_bill_number),
        voucher_prefix = VALUES(voucher_prefix),
        next_voucher_number = VALUES(next_voucher_number),
        default_billing = VALUES(default_billing),
        gst_rate = VALUES(gst_rate),
        enable_qr = VALUES(enable_qr),
        enable_whatsapp = VALUES(enable_whatsapp),
        is_deleted = 0,
        updated_log = ${APPEND_UPDATED_LOG_SQL}`,
      [
        orgId,
        appCode,
        lrPrefix,
        nextLrNumber,
        billPrefix,
        nextBillNumber,
        voucherPrefix,
        nextVoucherNumber,
        defaultBilling,
        gstRate,
        enableQr,
        enableWhatsapp,
        actorLabel(req),
        logEntry,
      ]
    );

    const [rows] = await pool.query(
      'SELECT * FROM app_settings WHERE org_id = ? LIMIT 1',
      [orgId]
    );
    res.json(rows[0]);
  })
);

// ---------------------------------------------------------------------------
// Application Codes / Lookup Master (drives all dropdowns dynamically)
// ---------------------------------------------------------------------------
router.get(
  '/app-codes',
  asyncHandler(async (req, res) => {
    const orgId = resolveOrgId(req);
    const category = req.query?.category
      ? String(req.query.category).trim().toUpperCase()
      : null;

    const conditions = ['org_id = ?', 'is_deleted = 0'];
    const params = [orgId];
    if (category) {
      conditions.push('category = ?');
      params.push(category);
    }

    const [rows] = await pool.query(
      `SELECT * FROM app_codes
       WHERE ${conditions.join(' AND ')}
       ORDER BY category ASC, sort_order ASC, id ASC`,
      params
    );
    res.json(rows);
  })
);

router.post(
  '/app-codes',
  requirePermission('master.manage'),
  asyncHandler(async (req, res) => {
    const orgId = resolveOrgId(req);
    const category = String(req.body?.category || '').trim().toUpperCase();
    const code = String(req.body?.code || '').trim().toUpperCase();
    const label = String(req.body?.label || '').trim();
    const extraValue = req.body?.extra_value ?? req.body?.extraValue ?? null;
    const sortOrder = Number(req.body?.sort_order ?? req.body?.sortOrder ?? 0);
    const isActive = req.body?.is_active !== undefined ? (req.body.is_active ? 1 : 0) : 1;

    if (!category || !code || !label) {
      throw httpError(400, 'Category, code, and label are required');
    }

    try {
      const [result] = await pool.query(
        `INSERT INTO app_codes (
          org_id, category, code, label, extra_value, sort_order, is_active,
          created_by, updated_log, is_deleted
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, JSON_ARRAY(), 0)`,
        [orgId, category, code, label, extraValue, sortOrder, isActive, actorLabel(req)]
      );
      const [rows] = await pool.query('SELECT * FROM app_codes WHERE id = ?', [result.insertId]);
      res.status(201).json(rows[0]);
    } catch (err) {
      if (err.code === 'ER_DUP_ENTRY') {
        throw httpError(409, 'Application code already exists in this category');
      }
      throw err;
    }
  })
);

router.put(
  '/app-codes/:id',
  requirePermission('master.manage'),
  asyncHandler(async (req, res) => {
    const orgId = resolveOrgId(req);
    const id = Number(req.params.id);
    const category = String(req.body?.category || '').trim().toUpperCase();
    const code = String(req.body?.code || '').trim().toUpperCase();
    const label = String(req.body?.label || '').trim();
    const extraValue = req.body?.extra_value ?? req.body?.extraValue ?? null;
    const sortOrder = Number(req.body?.sort_order ?? req.body?.sortOrder ?? 0);
    const isActive = req.body?.is_active !== undefined ? (req.body.is_active ? 1 : 0) : 1;

    if (!category || !code || !label) {
      throw httpError(400, 'Category, code, and label are required');
    }

    const logEntry = buildAuditEntry(req, 'UPDATE', {
      category,
      code,
      label,
      extra_value: extraValue,
      sort_order: sortOrder,
      is_active: isActive,
    });

    try {
      const [result] = await pool.query(
        `UPDATE app_codes SET
          category = ?, code = ?, label = ?, extra_value = ?, sort_order = ?, is_active = ?,
          updated_log = ${APPEND_UPDATED_LOG_SQL}
         WHERE id = ? AND org_id = ? AND is_deleted = 0`,
        [category, code, label, extraValue, sortOrder, isActive, logEntry, id, orgId]
      );
      if (result.affectedRows === 0) {
        throw httpError(404, 'Application code not found');
      }
      const [rows] = await pool.query('SELECT * FROM app_codes WHERE id = ?', [id]);
      res.json(rows[0]);
    } catch (err) {
      if (err.code === 'ER_DUP_ENTRY') {
        throw httpError(409, 'Application code already exists in this category');
      }
      throw err;
    }
  })
);

router.delete(
  '/app-codes/:id',
  requirePermission('master.manage'),
  asyncHandler(async (req, res) => {
    const orgId = resolveOrgId(req);
    const id = Number(req.params.id);
    const logEntry = buildAuditEntry(req, 'DELETE', { is_deleted: 1 });
    const [result] = await pool.query(
      `UPDATE app_codes
       SET is_deleted = 1, is_active = 0, updated_log = ${APPEND_UPDATED_LOG_SQL}
       WHERE id = ? AND org_id = ? AND is_deleted = 0`,
      [logEntry, id, orgId]
    );
    if (result.affectedRows === 0) {
      throw httpError(404, 'Application code not found');
    }
    res.json({ deleted: true, id });
  })
);

// ---------------------------------------------------------------------------
// Application Modules Registry
// ---------------------------------------------------------------------------
router.get(
  '/app-modules',
  asyncHandler(async (req, res) => {
    const orgId = resolveOrgId(req);
    const [rows] = await pool.query(
      'SELECT * FROM app_modules WHERE org_id = ? AND is_deleted = 0 ORDER BY id ASC',
      [orgId]
    );
    res.json(rows);
  })
);

router.post(
  '/app-modules',
  requirePermission('master.manage'),
  asyncHandler(async (req, res) => {
    const orgId = resolveOrgId(req);
    const code = String(req.body?.code || '').trim().toUpperCase();
    const name = String(req.body?.name || '').trim();
    const category = String(req.body?.category || 'Master').trim();
    const route = String(req.body?.route || '').trim() || `/${name.toLowerCase().replace(/\s+/g, '-')}`;
    const status = req.body?.status === 'Inactive' ? 'Inactive' : 'Active';

    if (!code || !name) {
      throw httpError(400, 'Module code and name are required');
    }

    try {
      const [result] = await pool.query(
        `INSERT INTO app_modules (
          org_id, code, name, category, route, status, created_by, updated_log, is_deleted
        ) VALUES (?, ?, ?, ?, ?, ?, ?, JSON_ARRAY(), 0)`,
        [orgId, code, name, category, route, status, actorLabel(req)]
      );
      const [rows] = await pool.query('SELECT * FROM app_modules WHERE id = ?', [result.insertId]);
      res.status(201).json(rows[0]);
    } catch (err) {
      if (err.code === 'ER_DUP_ENTRY') {
        throw httpError(409, 'Module code already exists in this organisation');
      }
      throw err;
    }
  })
);

router.put(
  '/app-modules/:id',
  requirePermission('master.manage'),
  asyncHandler(async (req, res) => {
    const orgId = resolveOrgId(req);
    const id = Number(req.params.id);
    const code = String(req.body?.code || '').trim().toUpperCase();
    const name = String(req.body?.name || '').trim();
    const category = String(req.body?.category || 'Master').trim();
    const route = String(req.body?.route || '').trim();
    const status = req.body?.status === 'Inactive' ? 'Inactive' : 'Active';

    if (!code || !name) {
      throw httpError(400, 'Module code and name are required');
    }

    const logEntry = buildAuditEntry(req, 'UPDATE', { code, name, category, route, status });
    try {
      const [result] = await pool.query(
        `UPDATE app_modules SET
          code = ?, name = ?, category = ?, route = ?, status = ?,
          updated_log = ${APPEND_UPDATED_LOG_SQL}
         WHERE id = ? AND org_id = ? AND is_deleted = 0`,
        [code, name, category, route, status, logEntry, id, orgId]
      );
      if (result.affectedRows === 0) {
        throw httpError(404, 'Application module not found');
      }
      const [rows] = await pool.query('SELECT * FROM app_modules WHERE id = ?', [id]);
      res.json(rows[0]);
    } catch (err) {
      if (err.code === 'ER_DUP_ENTRY') {
        throw httpError(409, 'Module code already exists in this organisation');
      }
      throw err;
    }
  })
);

router.delete(
  '/app-modules/:id',
  requirePermission('master.manage'),
  asyncHandler(async (req, res) => {
    const orgId = resolveOrgId(req);
    const id = Number(req.params.id);
    const logEntry = buildAuditEntry(req, 'DELETE', { is_deleted: 1 });
    const [result] = await pool.query(
      `UPDATE app_modules
       SET is_deleted = 1, status = 'Inactive', updated_log = ${APPEND_UPDATED_LOG_SQL}
       WHERE id = ? AND org_id = ? AND is_deleted = 0`,
      [logEntry, id, orgId]
    );
    if (result.affectedRows === 0) {
      throw httpError(404, 'Application module not found');
    }
    res.json({ deleted: true, id });
  })
);

export default router;
