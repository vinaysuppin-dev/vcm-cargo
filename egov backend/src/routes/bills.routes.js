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

async function fetchBillsWithItems(orgId, singleId = null) {
  const billSql = singleId
    ? 'SELECT * FROM freight_bills WHERE org_id = ? AND id = ? AND is_deleted = 0 LIMIT 1'
    : 'SELECT * FROM freight_bills WHERE org_id = ? AND is_deleted = 0 ORDER BY bill_date DESC, id DESC';
  const params = singleId ? [orgId, singleId] : [orgId];

  const [bills] = await pool.query(billSql, params);
  if (bills.length === 0) return singleId ? null : [];

  const billIds = bills.map((b) => b.id);
  const [itemRows] = await pool.query(
    `SELECT fbi.*,
            l.lr_number, l.lr_date, l.packages, l.from_city, l.to_city,
            l.vehicle_number, l.weight_kg
     FROM freight_bill_items fbi
     INNER JOIN lrs l ON l.id = fbi.lr_id
     WHERE fbi.bill_id IN (?) AND fbi.is_deleted = 0 AND l.is_deleted = 0
     ORDER BY fbi.id ASC`,
    [billIds]
  );

  const itemsByBill = new Map();
  for (const row of itemRows) {
    if (!itemsByBill.has(row.bill_id)) itemsByBill.set(row.bill_id, []);
    itemsByBill.get(row.bill_id).push(row);
  }

  const enriched = bills.map((b) => ({
    ...b,
    items: itemsByBill.get(b.id) || [],
  }));

  return singleId ? enriched[0] : enriched;
}

router.get(
  '/',
  requirePermission('billing.view'),
  asyncHandler(async (req, res) => {
    const orgId = resolveOrgId(req);
    const bills = await fetchBillsWithItems(orgId);

    const [dailySummary] = await pool.query(
      `SELECT lr_date AS summary_date,
              COUNT(*) AS lr_count,
              COALESCE(SUM(packages), 0) AS total_packages,
              COALESCE(SUM(weight_kg), 0) AS total_weight_kg,
              COALESCE(SUM(CASE WHEN billing_type = 'Paid' THEN total_amount ELSE 0 END), 0) AS paid_amount,
              COALESCE(SUM(CASE WHEN billing_type = 'To-Pay' THEN total_amount ELSE 0 END), 0) AS topay_amount,
              COALESCE(SUM(CASE WHEN billing_type = 'TBB' THEN total_amount ELSE 0 END), 0) AS tbb_amount,
              COALESCE(SUM(total_amount), 0) AS grand_total
       FROM lrs
       WHERE org_id = ? AND is_deleted = 0
       GROUP BY lr_date
       ORDER BY lr_date DESC
       LIMIT 30`,
      [orgId]
    );

    const [tbbSummary] = await pool.query(
      `SELECT COUNT(*) AS bill_count,
              COALESCE(SUM(total_amount), 0) AS total_billed,
              COALESCE(SUM(CASE WHEN payment_status = 'Settled' THEN total_amount ELSE 0 END), 0) AS settled_amount,
              COALESCE(SUM(CASE WHEN payment_status = 'Pending' THEN total_amount ELSE 0 END), 0) AS pending_amount
       FROM freight_bills
       WHERE org_id = ? AND is_deleted = 0`,
      [orgId]
    );

    const [settingsRows] = await pool.query(
      'SELECT bill_prefix, next_bill_number FROM app_settings WHERE org_id = ? AND is_deleted = 0 LIMIT 1',
      [orgId]
    );
    const nextSettings = settingsRows[0] || { bill_prefix: 'BILL/', next_bill_number: 1001 };

    res.json({
      bills,
      dailySummary,
      tbbTotals: tbbSummary[0],
      nextBillPreview: `${nextSettings.bill_prefix}${nextSettings.next_bill_number}`,
    });
  })
);

router.get(
  '/:id',
  requirePermission('billing.view'),
  asyncHandler(async (req, res) => {
    const orgId = resolveOrgId(req);
    const bill = await fetchBillsWithItems(orgId, Number(req.params.id));
    if (!bill) {
      throw httpError(404, 'Freight bill not found');
    }
    res.json(bill);
  })
);

router.post(
  '/',
  requirePermission('billing.create'),
  asyncHandler(async (req, res) => {
    const orgId = resolveOrgId(req);
    const billDate = req.body?.bill_date || req.body?.billDate || new Date().toISOString().slice(0, 10);
    const consignerId = req.body?.consigner_id ?? req.body?.consignerId ?? null;
    const partyName = String(req.body?.party_name || req.body?.partyName || '').trim();
    const partyAddress = req.body?.party_address ?? req.body?.partyAddress ?? null;
    const partyGstin = req.body?.party_gstin ?? req.body?.partyGstin ?? null;
    const remarks = req.body?.remarks || null;
    const rawItems = Array.isArray(req.body?.items) ? req.body.items : [];

    if (!partyName || rawItems.length === 0) {
      throw httpError(400, 'Party name and at least one bill item are required');
    }

    const createdBy = actorLabel(req);
    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();

      // Lock app_settings row so bill_prefix + next_bill_number auto-increments safely
      const [settingsRows] = await conn.query(
        'SELECT id, bill_prefix, next_bill_number FROM app_settings WHERE org_id = ? AND is_deleted = 0 LIMIT 1 FOR UPDATE',
        [orgId]
      );

      let generatedBillNumber;
      if (settingsRows[0]) {
        const prefix = settingsRows[0].bill_prefix || 'BILL/';
        const seq = Number(settingsRows[0].next_bill_number || 1001);
        generatedBillNumber = `${prefix}${seq}`;
        const seqLog = buildAuditEntry(req, 'AUTO_INCREMENT_BILL_NO', {
          bill_number: generatedBillNumber,
          next_bill_number: seq + 1,
        });
        await conn.query(
          `UPDATE app_settings
           SET next_bill_number = ?, updated_log = ${APPEND_UPDATED_LOG_SQL}
           WHERE id = ?`,
          [seq + 1, seqLog, settingsRows[0].id]
        );
      } else {
        const [orgRows] = await conn.query(
          'SELECT short_code FROM organisations WHERE id = ? AND is_deleted = 0 LIMIT 1',
          [orgId]
        );
        const prefix = `${orgRows[0]?.short_code || 'BILL'}/`;
        generatedBillNumber = `${prefix}1001`;
        await conn.query(
          `INSERT INTO app_settings (
            org_id, app_code, lr_prefix, next_lr_number, bill_prefix, next_bill_number,
            created_by, updated_log, is_deleted
          ) VALUES (?, ?, ?, 1001, ?, 1002, ?, JSON_ARRAY(), 0)`,
          [orgId, `${orgRows[0]?.short_code || 'APP'}-ERP`, prefix, prefix, createdBy]
        );
      }

      const normalizedItems = rawItems.map((item) => {
        const lrId = Number(item.lr_id || item.lrId);
        const halting = Number(item.halting || 0);
        const hamali = Number(item.hamali || 0);
        const freight = Number(item.freight || 0);
        const rowTotal =
          item.row_total !== undefined
            ? Number(item.row_total)
            : Number((halting + hamali + freight).toFixed(2));
        return {
          lrId,
          rfqNumber: item.rfq_number || item.rfqNumber || '',
          halting,
          hamali,
          freight,
          rowTotal,
        };
      });

      if (normalizedItems.some((item) => !item.lrId)) {
        throw httpError(400, 'Every freight bill item must specify a valid lr_id');
      }

      const lrIds = [...new Set(normalizedItems.map((item) => item.lrId))];
      const [lrCheck] = await conn.query(
        'SELECT id FROM lrs WHERE org_id = ? AND id IN (?) AND is_deleted = 0',
        [orgId, lrIds]
      );
      if (lrCheck.length !== lrIds.length) {
        throw httpError(400, 'One or more LRs do not belong to this organisation');
      }

      const totalAmount = Number(
        normalizedItems.reduce((sum, item) => sum + item.rowTotal, 0).toFixed(2)
      );

      const [billResult] = await conn.query(
        `INSERT INTO freight_bills (
          org_id, bill_number, bill_date, consigner_id, party_name, party_address,
          party_gstin, remarks, payment_status, total_amount,
          created_by, updated_log, is_deleted
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Pending', ?, ?, JSON_ARRAY(), 0)`,
        [
          orgId,
          generatedBillNumber,
          billDate,
          consignerId,
          partyName,
          partyAddress,
          partyGstin,
          remarks,
          totalAmount,
          createdBy,
        ]
      );

      const billId = billResult.insertId;
      const itemValues = normalizedItems.map((item) => [
        billId,
        item.lrId,
        item.rfqNumber,
        item.halting,
        item.hamali,
        item.freight,
        item.rowTotal,
        createdBy,
        '[]',
        0,
      ]);

      await conn.query(
        `INSERT INTO freight_bill_items (
          bill_id, lr_id, rfq_number, halting, hamali, freight, row_total,
          created_by, updated_log, is_deleted
        ) VALUES ?`,
        [itemValues]
      );

      await conn.commit();

      const created = await fetchBillsWithItems(orgId, billId);
      res.status(201).json(created);
    } catch (err) {
      await conn.rollback();
      if (err.code === 'ER_DUP_ENTRY') {
        throw httpError(409, 'Generated bill number already exists');
      }
      throw err;
    } finally {
      conn.release();
    }
  })
);

router.patch(
  '/:id/payment-status',
  requirePermission('billing.settle'),
  asyncHandler(async (req, res) => {
    const orgId = resolveOrgId(req);
    const billId = Number(req.params.id);
    const paymentStatus = req.body?.payment_status || req.body?.paymentStatus;

    if (!['Pending', 'Settled'].includes(paymentStatus)) {
      throw httpError(400, 'payment_status must be Pending or Settled');
    }

    const logEntry = buildAuditEntry(req, 'PAYMENT_STATUS', { payment_status: paymentStatus });
    const [result] = await pool.query(
      `UPDATE freight_bills
       SET payment_status = ?,
           settled_at = CASE WHEN ? = 'Settled' THEN NOW() ELSE NULL END,
           updated_log = ${APPEND_UPDATED_LOG_SQL}
       WHERE id = ? AND org_id = ? AND is_deleted = 0`,
      [paymentStatus, paymentStatus, logEntry, billId, orgId]
    );
    if (result.affectedRows === 0) {
      throw httpError(404, 'Freight bill not found');
    }

    const updated = await fetchBillsWithItems(orgId, billId);
    res.json(updated);
  })
);

router.delete(
  '/:id',
  requirePermission('billing.create'),
  asyncHandler(async (req, res) => {
    const orgId = resolveOrgId(req);
    const billId = Number(req.params.id);
    const deleteLog = buildAuditEntry(req, 'DELETE', { is_deleted: 1 });

    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();

      const [result] = await conn.query(
        `UPDATE freight_bills
         SET is_deleted = 1, updated_log = ${APPEND_UPDATED_LOG_SQL}
         WHERE id = ? AND org_id = ? AND is_deleted = 0`,
        [deleteLog, billId, orgId]
      );
      if (result.affectedRows === 0) {
        throw httpError(404, 'Freight bill not found');
      }

      await conn.query(
        `UPDATE freight_bill_items
         SET is_deleted = 1, updated_log = ${APPEND_UPDATED_LOG_SQL}
         WHERE bill_id = ? AND is_deleted = 0`,
        [deleteLog, billId]
      );

      await conn.commit();
      res.json({ deleted: true, id: billId });
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  })
);

export default router;
