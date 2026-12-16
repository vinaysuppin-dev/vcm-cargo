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

function parseLrBody(body = {}) {
  const freight = Number(body.freight || 0);
  const hamali = Number(body.hamali || 0);
  const gstRate = Number(body.gst_rate ?? body.gstRate ?? 0);
  const subtotal = freight + hamali;
  const gstAmount =
    body.gst_amount !== undefined
      ? Number(body.gst_amount)
      : Number(((subtotal * gstRate) / 100).toFixed(2));
  const totalAmount =
    body.total_amount !== undefined
      ? Number(body.total_amount)
      : Number((subtotal + gstAmount).toFixed(2));

  return {
    lr_number: String(body.lr_number || body.lrNumber || '').trim(),
    lr_date: body.lr_date || body.lrDate || new Date().toISOString().slice(0, 10),
    consigner_id: body.consigner_id ?? body.consignerId ?? null,
    consigner_name: String(body.consigner_name || body.consignerName || '').trim(),
    consigner_mobile: body.consigner_mobile || body.consignerMobile || null,
    from_city: String(body.from_city || body.fromCity || '').trim(),
    consignee_name: String(body.consignee_name || body.consigneeName || '').trim(),
    consignee_mobile: body.consignee_mobile || body.consigneeMobile || null,
    to_city: String(body.to_city || body.toCity || '').trim(),
    package_type: body.package_type || body.packageType || 'Box',
    packages: Number(body.packages || 1),
    weight_kg: Number(body.weight_kg ?? body.weightKg ?? 0),
    description: body.description || null,
    eway_bill_no: body.eway_bill_no || body.ewayBillNo || null,
    eway_bill_valid_upto: body.eway_bill_valid_upto || body.ewayBillValidUpto || null,
    billing_type: body.billing_type || body.billingType || 'To-Pay',
    freight,
    hamali,
    gst_rate: gstRate,
    gst_amount: gstAmount,
    total_amount: totalAmount,
    vehicle_number:
      body.vehicle_number || body.vehicleNumber
        ? String(body.vehicle_number || body.vehicleNumber).trim().toUpperCase()
        : null,
    agent_name: body.agent_name ?? body.agentName ?? null,
    status: body.status || 'Booked',
  };
}

router.get(
  '/',
  requirePermission('lr.view'),
  asyncHandler(async (req, res) => {
    const orgId = resolveOrgId(req);
    const { status, billingType, search } = req.query;

    const conditions = ['org_id = ?', 'is_deleted = 0'];
    const params = [orgId];

    if (status && status !== 'All') {
      conditions.push('status = ?');
      params.push(status);
    }
    if (billingType && billingType !== 'All') {
      conditions.push('billing_type = ?');
      params.push(billingType);
    }
    if (search) {
      const term = `%${String(search).trim()}%`;
      conditions.push(
        '(lr_number LIKE ? OR consigner_name LIKE ? OR consignee_name LIKE ? OR to_city LIKE ? OR vehicle_number LIKE ?)'
      );
      params.push(term, term, term, term, term);
    }

    const [rows] = await pool.query(
      `SELECT * FROM lrs WHERE ${conditions.join(' AND ')} ORDER BY lr_date DESC, id DESC`,
      params
    );
    res.json(rows);
  })
);

router.get(
  '/:id',
  requirePermission('lr.view'),
  asyncHandler(async (req, res) => {
    const orgId = resolveOrgId(req);
    const id = Number(req.params.id);
    const [rows] = await pool.query(
      'SELECT * FROM lrs WHERE id = ? AND org_id = ? AND is_deleted = 0 LIMIT 1',
      [id, orgId]
    );
    if (!rows[0]) {
      throw httpError(404, 'LR not found');
    }
    res.json(rows[0]);
  })
);

router.post(
  '/',
  requirePermission('lr.create'),
  asyncHandler(async (req, res) => {
    const orgId = resolveOrgId(req);
    const data = parseLrBody(req.body);

    if (!data.lr_number || !data.consigner_name || !data.from_city || !data.consignee_name || !data.to_city) {
      throw httpError(
        400,
        'LR number, consigner name, from city, consignee name, and to city are required'
      );
    }

    try {
      const [result] = await pool.query(
        `INSERT INTO lrs (
          org_id, lr_number, lr_date, consigner_id, consigner_name, consigner_mobile,
          from_city, consignee_name, consignee_mobile, to_city,
          package_type, packages, weight_kg, description,
          eway_bill_no, eway_bill_valid_upto, billing_type,
          freight, hamali, gst_rate, gst_amount, total_amount,
          vehicle_number, agent_name, status,
          created_by, updated_log, is_deleted
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, JSON_ARRAY(), 0)`,
        [
          orgId,
          data.lr_number,
          data.lr_date,
          data.consigner_id,
          data.consigner_name,
          data.consigner_mobile,
          data.from_city,
          data.consignee_name,
          data.consignee_mobile,
          data.to_city,
          data.package_type,
          data.packages,
          data.weight_kg,
          data.description,
          data.eway_bill_no,
          data.eway_bill_valid_upto,
          data.billing_type,
          data.freight,
          data.hamali,
          data.gst_rate,
          data.gst_amount,
          data.total_amount,
          data.vehicle_number,
          data.agent_name,
          data.status,
          actorLabel(req),
        ]
      );

      const [rows] = await pool.query('SELECT * FROM lrs WHERE id = ?', [result.insertId]);
      res.status(201).json(rows[0]);
    } catch (err) {
      if (err.code === 'ER_DUP_ENTRY') {
        throw httpError(409, 'LR number already exists in this organisation');
      }
      throw err;
    }
  })
);

router.put(
  '/:id',
  requirePermission('lr.edit'),
  asyncHandler(async (req, res) => {
    const orgId = resolveOrgId(req);
    const id = Number(req.params.id);
    const data = parseLrBody(req.body);

    if (!data.lr_number || !data.consigner_name || !data.from_city || !data.consignee_name || !data.to_city) {
      throw httpError(
        400,
        'LR number, consigner name, from city, consignee name, and to city are required'
      );
    }

    const logEntry = buildAuditEntry(req, 'UPDATE', {
      lr_number: data.lr_number,
      billing_type: data.billing_type,
      packages: data.packages,
      weight_kg: data.weight_kg,
      freight: data.freight,
      total_amount: data.total_amount,
      vehicle_number: data.vehicle_number,
      status: data.status,
    });

    try {
      const [result] = await pool.query(
        `UPDATE lrs SET
          lr_number = ?, lr_date = ?, consigner_id = ?, consigner_name = ?, consigner_mobile = ?,
          from_city = ?, consignee_name = ?, consignee_mobile = ?, to_city = ?,
          package_type = ?, packages = ?, weight_kg = ?, description = ?,
          eway_bill_no = ?, eway_bill_valid_upto = ?, billing_type = ?,
          freight = ?, hamali = ?, gst_rate = ?, gst_amount = ?, total_amount = ?,
          vehicle_number = ?, agent_name = ?, status = ?,
          updated_log = ${APPEND_UPDATED_LOG_SQL}
         WHERE id = ? AND org_id = ? AND is_deleted = 0`,
        [
          data.lr_number,
          data.lr_date,
          data.consigner_id,
          data.consigner_name,
          data.consigner_mobile,
          data.from_city,
          data.consignee_name,
          data.consignee_mobile,
          data.to_city,
          data.package_type,
          data.packages,
          data.weight_kg,
          data.description,
          data.eway_bill_no,
          data.eway_bill_valid_upto,
          data.billing_type,
          data.freight,
          data.hamali,
          data.gst_rate,
          data.gst_amount,
          data.total_amount,
          data.vehicle_number,
          data.agent_name,
          data.status,
          logEntry,
          id,
          orgId,
        ]
      );

      if (result.affectedRows === 0) {
        throw httpError(404, 'LR not found');
      }

      const [rows] = await pool.query('SELECT * FROM lrs WHERE id = ?', [id]);
      res.json(rows[0]);
    } catch (err) {
      if (err.code === 'ER_DUP_ENTRY') {
        throw httpError(409, 'LR number already exists in this organisation');
      }
      throw err;
    }
  })
);

router.patch(
  '/:id/status',
  requirePermission('lr.edit'),
  asyncHandler(async (req, res) => {
    const orgId = resolveOrgId(req);
    const id = Number(req.params.id);
    const status = req.body?.status;

    if (!['Booked', 'In Transit', 'Delivered'].includes(status)) {
      throw httpError(400, 'Invalid LR status');
    }

    const logEntry = buildAuditEntry(req, 'STATUS_CHANGE', { status });
    const [result] = await pool.query(
      `UPDATE lrs
       SET status = ?, updated_log = ${APPEND_UPDATED_LOG_SQL}
       WHERE id = ? AND org_id = ? AND is_deleted = 0`,
      [status, logEntry, id, orgId]
    );
    if (result.affectedRows === 0) {
      throw httpError(404, 'LR not found');
    }
    res.json({ id, status });
  })
);

router.delete(
  '/:id',
  requirePermission('lr.delete'),
  asyncHandler(async (req, res) => {
    const orgId = resolveOrgId(req);
    const id = Number(req.params.id);
    const logEntry = buildAuditEntry(req, 'DELETE', { is_deleted: 1 });
    const [result] = await pool.query(
      `UPDATE lrs
       SET is_deleted = 1, updated_log = ${APPEND_UPDATED_LOG_SQL}
       WHERE id = ? AND org_id = ? AND is_deleted = 0`,
      [logEntry, id, orgId]
    );
    if (result.affectedRows === 0) {
      throw httpError(404, 'LR not found');
    }
    res.json({ deleted: true, id });
  })
);

export default router;
