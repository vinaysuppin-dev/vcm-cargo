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

async function fetchVoucherById(orgId, id) {
  const [rows] = await pool.query(
    `SELECT v.*,
            l.lr_number,
            c.challan_number,
            fb.bill_number
     FROM vouchers v
     LEFT JOIN lrs l ON l.id = v.lr_id AND l.is_deleted = 0
     LEFT JOIN challans c ON c.id = v.challan_id AND c.is_deleted = 0
     LEFT JOIN freight_bills fb ON fb.id = v.bill_id AND fb.is_deleted = 0
     WHERE v.org_id = ? AND v.id = ? AND v.is_deleted = 0
     LIMIT 1`,
    [orgId, id]
  );
  return rows[0] || null;
}

router.get(
  '/',
  requirePermission('voucher.view'),
  asyncHandler(async (req, res) => {
    const orgId = resolveOrgId(req);

    const [vouchers] = await pool.query(
      `SELECT v.*,
              l.lr_number,
              c.challan_number,
              fb.bill_number
       FROM vouchers v
       LEFT JOIN lrs l ON l.id = v.lr_id AND l.is_deleted = 0
       LEFT JOIN challans c ON c.id = v.challan_id AND c.is_deleted = 0
       LEFT JOIN freight_bills fb ON fb.id = v.bill_id AND fb.is_deleted = 0
       WHERE v.org_id = ? AND v.is_deleted = 0
       ORDER BY v.voucher_date DESC, v.id DESC`,
      [orgId]
    );

    const [summaryRows] = await pool.query(
      `SELECT COUNT(*) AS voucher_count,
              COALESCE(SUM(CASE WHEN voucher_type = 'Receipt' THEN amount ELSE 0 END), 0) AS total_receipts,
              COALESCE(SUM(CASE WHEN voucher_type = 'Payment' THEN amount ELSE 0 END), 0) AS total_payments
       FROM vouchers
       WHERE org_id = ? AND is_deleted = 0`,
      [orgId]
    );

    const totalReceipts = Number(summaryRows[0]?.total_receipts || 0);
    const totalPayments = Number(summaryRows[0]?.total_payments || 0);

    // 1-Click Auto-Fill Suggestions from existing Challans, Bills, and To-Pay LRs
    const [pendingChallans] = await pool.query(
      `SELECT id, challan_number, challan_date, vehicle_number, owner_agent_name,
              driver_name, from_city, to_city, balance
       FROM challans
       WHERE org_id = ? AND balance_status = 'Pending' AND balance > 0 AND is_deleted = 0
       ORDER BY challan_date DESC, id DESC`,
      [orgId]
    );

    const [pendingBills] = await pool.query(
      `SELECT id, bill_number, bill_date, party_name, total_amount
       FROM freight_bills
       WHERE org_id = ? AND payment_status = 'Pending' AND is_deleted = 0
       ORDER BY bill_date DESC, id DESC`,
      [orgId]
    );

    const [uncollectedToPayLrs] = await pool.query(
      `SELECT l.id, l.lr_number, l.lr_date, l.consignee_name, l.consigner_name,
              l.from_city, l.to_city, l.vehicle_number, l.total_amount
       FROM lrs l
       WHERE l.org_id = ? AND l.billing_type = 'To-Pay' AND l.is_deleted = 0
         AND NOT EXISTS (
           SELECT 1 FROM vouchers v
           WHERE v.lr_id = l.id AND v.voucher_type = 'Receipt' AND v.is_deleted = 0
         )
       ORDER BY l.lr_date DESC, l.id DESC`,
      [orgId]
    );

    const [settingsRows] = await pool.query(
      'SELECT voucher_prefix, next_voucher_number FROM app_settings WHERE org_id = ? AND is_deleted = 0 LIMIT 1',
      [orgId]
    );
    const nextSettings = settingsRows[0] || { voucher_prefix: 'VCH/', next_voucher_number: 101 };

    res.json({
      vouchers,
      summary: {
        voucher_count: Number(summaryRows[0]?.voucher_count || 0),
        total_receipts: totalReceipts,
        total_payments: totalPayments,
        net_cash: Number((totalReceipts - totalPayments).toFixed(2)),
      },
      pendingSuggestions: {
        pendingChallans,
        pendingBills,
        uncollectedToPayLrs,
      },
      nextVoucherPreview: `${nextSettings.voucher_prefix || 'VCH/'}${nextSettings.next_voucher_number || 101}`,
    });
  })
);

router.post(
  '/',
  requirePermission('voucher.create'),
  asyncHandler(async (req, res) => {
    const orgId = resolveOrgId(req);
    const voucherDate =
      req.body?.voucher_date || req.body?.voucherDate || new Date().toISOString().slice(0, 10);
    const voucherType = req.body?.voucher_type || req.body?.voucherType || 'Payment';
    const category = String(req.body?.category || '').trim();
    const paymentMode = String(req.body?.payment_mode || req.body?.paymentMode || 'Cash').trim();
    const amount = Number(req.body?.amount || 0);
    const partyName = String(req.body?.party_name || req.body?.partyName || '').trim();
    const vehicleNumber = req.body?.vehicle_number || req.body?.vehicleNumber
      ? String(req.body.vehicle_number || req.body.vehicleNumber).trim().toUpperCase()
      : null;
    const lrId = req.body?.lr_id ?? req.body?.lrId ?? null;
    const challanId = req.body?.challan_id ?? req.body?.challanId ?? null;
    const billId = req.body?.bill_id ?? req.body?.billId ?? null;
    const narration = req.body?.narration ? String(req.body.narration).trim() : null;

    if (!['Payment', 'Receipt'].includes(voucherType)) {
      throw httpError(400, 'voucher_type must be Payment or Receipt');
    }
    if (!category || !partyName || !Number.isFinite(amount) || amount <= 0) {
      throw httpError(400, 'Category, party name, and positive amount are required');
    }

    const createdBy = actorLabel(req);
    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();

      // Atomic auto-numbering from app_settings
      const [settingsRows] = await conn.query(
        'SELECT id, voucher_prefix, next_voucher_number FROM app_settings WHERE org_id = ? AND is_deleted = 0 LIMIT 1 FOR UPDATE',
        [orgId]
      );

      let voucherNumber;
      if (settingsRows[0]) {
        const prefix = settingsRows[0].voucher_prefix || 'VCH/';
        const seq = Number(settingsRows[0].next_voucher_number || 101);
        voucherNumber = `${prefix}${seq}`;
        const seqLog = buildAuditEntry(req, 'AUTO_INCREMENT_VOUCHER_NO', {
          voucher_number: voucherNumber,
          next_voucher_number: seq + 1,
        });
        await conn.query(
          `UPDATE app_settings
           SET next_voucher_number = ?, updated_log = ${APPEND_UPDATED_LOG_SQL}
           WHERE id = ?`,
          [seq + 1, seqLog, settingsRows[0].id]
        );
      } else {
        voucherNumber = `VCH/101`;
      }

      const [result] = await conn.query(
        `INSERT INTO vouchers (
          org_id, voucher_number, voucher_date, voucher_type, category, payment_mode,
          amount, party_name, vehicle_number, lr_id, challan_id, bill_id, narration,
          created_by, updated_log, is_deleted
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, JSON_ARRAY(), 0)`,
        [
          orgId,
          voucherNumber,
          voucherDate,
          voucherType,
          category,
          paymentMode,
          amount,
          partyName,
          vehicleNumber,
          lrId || null,
          challanId || null,
          billId || null,
          narration,
          createdBy,
        ]
      );

      // Auto-settle linked Challan Balance (BLHPV)
      if (challanId && voucherType === 'Payment') {
        const settleLog = buildAuditEntry(req, 'VOUCHER_SETTLED_BALANCE', {
          voucher_number: voucherNumber,
          balance_status: 'Settled',
        });
        await conn.query(
          `UPDATE challans
           SET balance_status = 'Settled', updated_log = ${APPEND_UPDATED_LOG_SQL}
           WHERE id = ? AND org_id = ? AND is_deleted = 0`,
          [settleLog, challanId, orgId]
        );
      }

      // Auto-settle linked Freight Bill
      if (billId && voucherType === 'Receipt') {
        const settleLog = buildAuditEntry(req, 'VOUCHER_SETTLED_BILL', {
          voucher_number: voucherNumber,
          payment_status: 'Settled',
        });
        await conn.query(
          `UPDATE freight_bills
           SET payment_status = 'Settled', settled_at = NOW(), updated_log = ${APPEND_UPDATED_LOG_SQL}
           WHERE id = ? AND org_id = ? AND is_deleted = 0`,
          [settleLog, billId, orgId]
        );
      }

      await conn.commit();

      const created = await fetchVoucherById(orgId, result.insertId);
      res.status(201).json(created);
    } catch (err) {
      await conn.rollback();
      if (err.code === 'ER_DUP_ENTRY') {
        throw httpError(409, 'Generated voucher number already exists');
      }
      throw err;
    } finally {
      conn.release();
    }
  })
);

router.delete(
  '/:id',
  requirePermission('voucher.delete'),
  asyncHandler(async (req, res) => {
    const orgId = resolveOrgId(req);
    const id = Number(req.params.id);
    const deleteLog = buildAuditEntry(req, 'DELETE', { is_deleted: 1 });

    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();

      const [existing] = await conn.query(
        'SELECT challan_id, bill_id, voucher_number FROM vouchers WHERE id = ? AND org_id = ? AND is_deleted = 0 LIMIT 1',
        [id, orgId]
      );
      if (!existing[0]) {
        throw httpError(404, 'Voucher not found');
      }

      await conn.query(
        `UPDATE vouchers
         SET is_deleted = 1, updated_log = ${APPEND_UPDATED_LOG_SQL}
         WHERE id = ? AND org_id = ?`,
        [deleteLog, id, orgId]
      );

      if (existing[0].challan_id) {
        const revertLog = buildAuditEntry(req, 'VOUCHER_DELETED_REVERT', {
          voucher_number: existing[0].voucher_number,
          balance_status: 'Pending',
        });
        await conn.query(
          `UPDATE challans
           SET balance_status = 'Pending', updated_log = ${APPEND_UPDATED_LOG_SQL}
           WHERE id = ? AND org_id = ?`,
          [revertLog, existing[0].challan_id, orgId]
        );
      }

      if (existing[0].bill_id) {
        const revertLog = buildAuditEntry(req, 'VOUCHER_DELETED_REVERT', {
          voucher_number: existing[0].voucher_number,
          payment_status: 'Pending',
        });
        await conn.query(
          `UPDATE freight_bills
           SET payment_status = 'Pending', settled_at = NULL, updated_log = ${APPEND_UPDATED_LOG_SQL}
           WHERE id = ? AND org_id = ?`,
          [revertLog, existing[0].bill_id, orgId]
        );
      }

      await conn.commit();
      res.json({ deleted: true, id });
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  })
);

export default router;
