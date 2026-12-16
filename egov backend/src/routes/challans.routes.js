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

async function fetchChallansWithLrs(orgId, singleId = null) {
  const challanSql = singleId
    ? 'SELECT * FROM challans WHERE org_id = ? AND id = ? AND is_deleted = 0 LIMIT 1'
    : 'SELECT * FROM challans WHERE org_id = ? AND is_deleted = 0 ORDER BY challan_date DESC, id DESC';
  const challanParams = singleId ? [orgId, singleId] : [orgId];

  const [challans] = await pool.query(challanSql, challanParams);
  if (challans.length === 0) return singleId ? null : [];

  const challanIds = challans.map((c) => c.id);
  const [lrRows] = await pool.query(
    `SELECT cl.challan_id, cl.unload_status, cl.unloaded_at,
            l.id AS lr_id, l.lr_number, l.lr_date, l.consigner_name, l.consignee_name,
            l.from_city, l.to_city, l.package_type, l.packages, l.weight_kg,
            l.description, l.billing_type, l.total_amount, l.status AS lr_status
     FROM challan_lrs cl
     INNER JOIN lrs l ON l.id = cl.lr_id
     WHERE cl.challan_id IN (?) AND cl.is_deleted = 0 AND l.is_deleted = 0
     ORDER BY cl.id ASC`,
    [challanIds]
  );

  const lrsByChallan = new Map();
  for (const row of lrRows) {
    if (!lrsByChallan.has(row.challan_id)) lrsByChallan.set(row.challan_id, []);
    lrsByChallan.get(row.challan_id).push(row);
  }

  const enriched = challans.map((c) => ({
    ...c,
    lrs: lrsByChallan.get(c.id) || [],
  }));

  return singleId ? enriched[0] : enriched;
}

router.get(
  '/',
  requirePermission('challan.view'),
  asyncHandler(async (req, res) => {
    const orgId = resolveOrgId(req);
    const challans = await fetchChallansWithLrs(orgId);
    res.json(challans);
  })
);

router.get(
  '/:id',
  requirePermission('challan.view'),
  asyncHandler(async (req, res) => {
    const orgId = resolveOrgId(req);
    const challan = await fetchChallansWithLrs(orgId, Number(req.params.id));
    if (!challan) {
      throw httpError(404, 'Challan not found');
    }
    res.json(challan);
  })
);

router.post(
  '/',
  requirePermission('challan.create'),
  asyncHandler(async (req, res) => {
    const orgId = resolveOrgId(req);
    const challanNumber = String(req.body?.challan_number || req.body?.challanNumber || '').trim();
    const challanDate = req.body?.challan_date || req.body?.challanDate || new Date().toISOString().slice(0, 10);
    const vehicleNumber = String(req.body?.vehicle_number || req.body?.vehicleNumber || '')
      .trim()
      .toUpperCase();
    const driverName = req.body?.driver_name ?? req.body?.driverName ?? null;
    const ownerAgentName = req.body?.owner_agent_name ?? req.body?.ownerAgentName ?? null;
    const fromCity = String(req.body?.from_city || req.body?.fromCity || '').trim();
    const toCity = String(req.body?.to_city || req.body?.toCity || '').trim();
    const viaCities = req.body?.via_cities ?? req.body?.viaCities ?? null;
    const remark = req.body?.remark || null;
    const hire = Number(req.body?.hire || 0);
    const advance = Number(req.body?.advance || 0);
    const balance = req.body?.balance !== undefined ? Number(req.body.balance) : Math.max(0, hire - advance);
    const payableAt = req.body?.payable_at || req.body?.payableAt || fromCity || 'Bangalore';
    const rawLrIds = Array.isArray(req.body?.lr_ids)
      ? req.body.lr_ids
      : Array.isArray(req.body?.lrIds)
        ? req.body.lrIds
        : [];
    const lrIds = [...new Set(rawLrIds.map(Number).filter(Boolean))];

    if (!challanNumber || !vehicleNumber || !fromCity || !toCity || lrIds.length === 0) {
      throw httpError(
        400,
        'Challan number, vehicle number, from/to cities, and at least one LR are required'
      );
    }

    const createdBy = actorLabel(req);
    const dispatchLogEntry = buildAuditEntry(req, 'DISPATCHED', {
      challan_number: challanNumber,
      vehicle_number: vehicleNumber,
      status: 'In Transit',
    });

    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();

      const [lrCheck] = await conn.query(
        'SELECT id FROM lrs WHERE org_id = ? AND id IN (?) AND is_deleted = 0',
        [orgId, lrIds]
      );
      if (lrCheck.length !== lrIds.length) {
        throw httpError(400, 'One or more selected LRs do not belong to this organisation');
      }

      const [result] = await conn.query(
        `INSERT INTO challans (
          org_id, challan_number, challan_date, vehicle_number, driver_name, owner_agent_name,
          from_city, to_city, via_cities, remark, hire, advance, balance, balance_status,
          payable_at, status, created_by, updated_log, is_deleted
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'In Transit', ?, JSON_ARRAY(), 0)`,
        [
          orgId,
          challanNumber,
          challanDate,
          vehicleNumber,
          driverName,
          ownerAgentName,
          fromCity,
          toCity,
          viaCities,
          remark,
          hire,
          advance,
          balance,
          balance <= 0 ? 'Settled' : 'Pending',
          payableAt,
          createdBy,
        ]
      );

      const challanId = result.insertId;
      const mappingValues = lrIds.map((lrId) => [challanId, lrId, 'In Transit', createdBy, '[]', 0]);
      await conn.query(
        'INSERT INTO challan_lrs (challan_id, lr_id, unload_status, created_by, updated_log, is_deleted) VALUES ?',
        [mappingValues]
      );

      await conn.query(
        `UPDATE lrs
         SET status = 'In Transit',
             vehicle_number = COALESCE(NULLIF(?, ''), vehicle_number),
             agent_name = COALESCE(NULLIF(?, ''), agent_name),
             updated_log = ${APPEND_UPDATED_LOG_SQL}
         WHERE org_id = ? AND id IN (?) AND is_deleted = 0`,
        [vehicleNumber, ownerAgentName || '', dispatchLogEntry, orgId, lrIds]
      );

      await conn.commit();

      const created = await fetchChallansWithLrs(orgId, challanId);
      res.status(201).json(created);
    } catch (err) {
      await conn.rollback();
      if (err.code === 'ER_DUP_ENTRY') {
        throw httpError(409, 'Challan number or LR assignment already exists');
      }
      throw err;
    } finally {
      conn.release();
    }
  })
);

router.patch(
  '/:id/unload/:lrId',
  requirePermission('challan.unload'),
  asyncHandler(async (req, res) => {
    const orgId = resolveOrgId(req);
    const challanId = Number(req.params.id);
    const lrId = Number(req.params.lrId);

    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();

      const [challanRows] = await conn.query(
        'SELECT id FROM challans WHERE id = ? AND org_id = ? AND is_deleted = 0 LIMIT 1',
        [challanId, orgId]
      );
      if (!challanRows[0]) {
        throw httpError(404, 'Challan not found');
      }

      const unloadMapLog = buildAuditEntry(req, 'UNLOAD_LR', {
        challan_id: challanId,
        lr_id: lrId,
        unload_status: 'Unloaded',
      });
      const [mapResult] = await conn.query(
        `UPDATE challan_lrs
         SET unload_status = 'Unloaded', unloaded_at = NOW(),
             updated_log = ${APPEND_UPDATED_LOG_SQL}
         WHERE challan_id = ? AND lr_id = ? AND is_deleted = 0`,
        [unloadMapLog, challanId, lrId]
      );
      if (mapResult.affectedRows === 0) {
        throw httpError(404, 'LR is not mapped to this challan');
      }

      const lrLog = buildAuditEntry(req, 'DELIVERED', {
        challan_id: challanId,
        status: 'Delivered',
      });
      await conn.query(
        `UPDATE lrs
         SET status = 'Delivered', updated_log = ${APPEND_UPDATED_LOG_SQL}
         WHERE id = ? AND org_id = ? AND is_deleted = 0`,
        [lrLog, lrId, orgId]
      );

      const [counts] = await conn.query(
        `SELECT COUNT(*) AS total,
                SUM(CASE WHEN unload_status = 'Unloaded' THEN 1 ELSE 0 END) AS unloaded
         FROM challan_lrs WHERE challan_id = ? AND is_deleted = 0`,
        [challanId]
      );

      const total = Number(counts[0]?.total || 0);
      const unloaded = Number(counts[0]?.unloaded || 0);
      const nextStatus = unloaded >= total ? 'Completed' : unloaded > 0 ? 'Partial Unload' : 'In Transit';

      const challanLog = buildAuditEntry(req, 'UNLOAD_PROGRESS', {
        lr_id: lrId,
        status: nextStatus,
      });
      await conn.query(
        `UPDATE challans SET status = ?, updated_log = ${APPEND_UPDATED_LOG_SQL} WHERE id = ?`,
        [nextStatus, challanLog, challanId]
      );

      await conn.commit();
      const updated = await fetchChallansWithLrs(orgId, challanId);
      res.json(updated);
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  })
);

router.patch(
  '/:id/unload-all',
  requirePermission('challan.unload'),
  asyncHandler(async (req, res) => {
    const orgId = resolveOrgId(req);
    const challanId = Number(req.params.id);

    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();

      const [challanRows] = await conn.query(
        'SELECT id FROM challans WHERE id = ? AND org_id = ? AND is_deleted = 0 LIMIT 1',
        [challanId, orgId]
      );
      if (!challanRows[0]) {
        throw httpError(404, 'Challan not found');
      }

      const mapLog = buildAuditEntry(req, 'UNLOAD_ALL', { unload_status: 'Unloaded' });
      await conn.query(
        `UPDATE challan_lrs
         SET unload_status = 'Unloaded', unloaded_at = NOW(),
             updated_log = ${APPEND_UPDATED_LOG_SQL}
         WHERE challan_id = ? AND is_deleted = 0`,
        [mapLog, challanId]
      );

      const lrLog = buildAuditEntry(req, 'DELIVERED', { challan_id: challanId, status: 'Delivered' });
      await conn.query(
        `UPDATE lrs l
         INNER JOIN challan_lrs cl ON cl.lr_id = l.id
         SET l.status = 'Delivered', l.updated_log = JSON_ARRAY_APPEND(COALESCE(l.updated_log, JSON_ARRAY()), '$', CAST(? AS JSON))
         WHERE cl.challan_id = ? AND cl.is_deleted = 0 AND l.org_id = ? AND l.is_deleted = 0`,
        [lrLog, challanId, orgId]
      );

      const challanLog = buildAuditEntry(req, 'UNLOAD_ALL', { status: 'Completed' });
      await conn.query(
        `UPDATE challans SET status = 'Completed', updated_log = ${APPEND_UPDATED_LOG_SQL} WHERE id = ?`,
        [challanLog, challanId]
      );

      await conn.commit();
      const updated = await fetchChallansWithLrs(orgId, challanId);
      res.json(updated);
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  })
);

router.patch(
  '/:id/settle-balance',
  requirePermission('challan.settle'),
  asyncHandler(async (req, res) => {
    const orgId = resolveOrgId(req);
    const challanId = Number(req.params.id);
    const nextStatus = req.body?.balance_status || req.body?.balanceStatus || 'Settled';

    if (!['Pending', 'Settled'].includes(nextStatus)) {
      throw httpError(400, 'balance_status must be Pending or Settled');
    }

    const logEntry = buildAuditEntry(req, 'BALANCE_SETTLEMENT', { balance_status: nextStatus });
    const [result] = await pool.query(
      `UPDATE challans
       SET balance_status = ?, updated_log = ${APPEND_UPDATED_LOG_SQL}
       WHERE id = ? AND org_id = ? AND is_deleted = 0`,
      [nextStatus, logEntry, challanId, orgId]
    );
    if (result.affectedRows === 0) {
      throw httpError(404, 'Challan not found');
    }

    const updated = await fetchChallansWithLrs(orgId, challanId);
    res.json(updated);
  })
);

router.delete(
  '/:id',
  requirePermission('challan.create'),
  asyncHandler(async (req, res) => {
    const orgId = resolveOrgId(req);
    const challanId = Number(req.params.id);
    const deleteLog = buildAuditEntry(req, 'DELETE', { is_deleted: 1 });
    const lrRevertLog = buildAuditEntry(req, 'CHALLAN_CANCELLED', {
      challan_id: challanId,
      status: 'Booked',
    });

    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();

      const [mappedLrs] = await conn.query(
        'SELECT lr_id FROM challan_lrs WHERE challan_id = ? AND is_deleted = 0',
        [challanId]
      );

      const [delResult] = await conn.query(
        `UPDATE challans
         SET is_deleted = 1, updated_log = ${APPEND_UPDATED_LOG_SQL}
         WHERE id = ? AND org_id = ? AND is_deleted = 0`,
        [deleteLog, challanId, orgId]
      );
      if (delResult.affectedRows === 0) {
        throw httpError(404, 'Challan not found');
      }

      await conn.query(
        `UPDATE challan_lrs
         SET is_deleted = 1, updated_log = ${APPEND_UPDATED_LOG_SQL}
         WHERE challan_id = ? AND is_deleted = 0`,
        [deleteLog, challanId]
      );

      if (mappedLrs.length > 0) {
        await conn.query(
          `UPDATE lrs
           SET status = 'Booked', updated_log = ${APPEND_UPDATED_LOG_SQL}
           WHERE org_id = ? AND id IN (?) AND status = 'In Transit' AND is_deleted = 0`,
          [lrRevertLog, orgId, mappedLrs.map((r) => r.lr_id)]
        );
      }

      await conn.commit();
      res.json({ deleted: true, id: challanId });
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  })
);

export default router;
