import { Router } from 'express';
import pool from '../config/db.js';
import { asyncHandler } from '../utils/http.js';
import { authenticate, requirePermission, resolveOrgId } from '../middleware/auth.js';

const router = Router();

router.use(authenticate);
router.use(requirePermission('reports.view'));

function buildDateRangeFilter(column, fromDate, toDate, params) {
  const clauses = [];
  if (fromDate) {
    clauses.push(`${column} >= ?`);
    params.push(fromDate);
  }
  if (toDate) {
    clauses.push(`${column} <= ?`);
    params.push(toDate);
  }
  return clauses;
}

router.get(
  '/lr',
  asyncHandler(async (req, res) => {
    const orgId = resolveOrgId(req);
    const { fromDate, toDate, status, billingType } = req.query;

    const params = [orgId];
    const conditions = ['org_id = ?', 'is_deleted = 0', ...buildDateRangeFilter('lr_date', fromDate, toDate, params)];

    if (status && status !== 'All') {
      conditions.push('status = ?');
      params.push(status);
    }
    if (billingType && billingType !== 'All') {
      conditions.push('billing_type = ?');
      params.push(billingType);
    }

    const where = conditions.join(' AND ');
    const [rows] = await pool.query(
      `SELECT * FROM lrs WHERE ${where} ORDER BY lr_date DESC, id DESC`,
      params
    );
    const [summary] = await pool.query(
      `SELECT COUNT(*) AS lr_count,
              COALESCE(SUM(packages), 0) AS total_packages,
              COALESCE(SUM(weight_kg), 0) AS total_weight_kg,
              COALESCE(SUM(freight), 0) AS total_freight,
              COALESCE(SUM(hamali), 0) AS total_hamali,
              COALESCE(SUM(gst_amount), 0) AS total_gst,
              COALESCE(SUM(total_amount), 0) AS grand_total
       FROM lrs WHERE ${where}`,
      params
    );

    res.json({ rows, summary: summary[0] });
  })
);

router.get(
  '/challan',
  asyncHandler(async (req, res) => {
    const orgId = resolveOrgId(req);
    const { fromDate, toDate, status, balanceStatus } = req.query;

    const params = [orgId];
    const conditions = ['c.org_id = ?', 'c.is_deleted = 0', ...buildDateRangeFilter('c.challan_date', fromDate, toDate, params)];

    if (status && status !== 'All') {
      conditions.push('c.status = ?');
      params.push(status);
    }
    if (balanceStatus && balanceStatus !== 'All') {
      conditions.push('c.balance_status = ?');
      params.push(balanceStatus);
    }

    const where = conditions.join(' AND ');
    const [rows] = await pool.query(
      `SELECT c.*,
              COUNT(CASE WHEN cl.is_deleted = 0 THEN cl.id END) AS lr_count,
              SUM(CASE WHEN cl.is_deleted = 0 AND cl.unload_status = 'Unloaded' THEN 1 ELSE 0 END) AS unloaded_count
       FROM challans c
       LEFT JOIN challan_lrs cl ON cl.challan_id = c.id
       WHERE ${where}
       GROUP BY c.id
       ORDER BY c.challan_date DESC, c.id DESC`,
      params
    );

    const [summary] = await pool.query(
      `SELECT COUNT(*) AS challan_count,
              COALESCE(SUM(hire), 0) AS total_hire,
              COALESCE(SUM(advance), 0) AS total_advance,
              COALESCE(SUM(balance), 0) AS total_balance,
              COALESCE(SUM(CASE WHEN balance_status = 'Pending' THEN balance ELSE 0 END), 0) AS pending_balance
       FROM challans c WHERE ${where}`,
      params
    );

    res.json({ rows, summary: summary[0] });
  })
);

router.get(
  '/party',
  asyncHandler(async (req, res) => {
    const orgId = resolveOrgId(req);
    const { fromDate, toDate } = req.query;

    const lrParams = [orgId];
    const lrConditions = ['org_id = ?', 'is_deleted = 0', ...buildDateRangeFilter('lr_date', fromDate, toDate, lrParams)];

    const [lrByParty] = await pool.query(
      `SELECT consigner_name AS party_name,
              MAX(consigner_mobile) AS mobile,
              COUNT(*) AS lr_count,
              COALESCE(SUM(packages), 0) AS total_packages,
              COALESCE(SUM(weight_kg), 0) AS total_weight_kg,
              COALESCE(SUM(CASE WHEN billing_type = 'Paid' THEN total_amount ELSE 0 END), 0) AS paid_amount,
              COALESCE(SUM(CASE WHEN billing_type = 'To-Pay' THEN total_amount ELSE 0 END), 0) AS topay_amount,
              COALESCE(SUM(CASE WHEN billing_type = 'TBB' THEN total_amount ELSE 0 END), 0) AS tbb_amount,
              COALESCE(SUM(total_amount), 0) AS total_freight_amount
       FROM lrs
       WHERE ${lrConditions.join(' AND ')}
       GROUP BY consigner_name
       ORDER BY total_freight_amount DESC`,
      lrParams
    );

    const billParams = [orgId];
    const billConditions = ['org_id = ?', 'is_deleted = 0', ...buildDateRangeFilter('bill_date', fromDate, toDate, billParams)];

    const [billsByParty] = await pool.query(
      `SELECT party_name,
              COUNT(*) AS bill_count,
              COALESCE(SUM(total_amount), 0) AS total_billed,
              COALESCE(SUM(CASE WHEN payment_status = 'Settled' THEN total_amount ELSE 0 END), 0) AS settled_amount,
              COALESCE(SUM(CASE WHEN payment_status = 'Pending' THEN total_amount ELSE 0 END), 0) AS pending_amount
       FROM freight_bills
       WHERE ${billConditions.join(' AND ')}
       GROUP BY party_name`,
      billParams
    );

    const billMap = new Map(billsByParty.map((b) => [b.party_name, b]));
    const rows = lrByParty.map((party) => {
      const billing = billMap.get(party.party_name) || {
        bill_count: 0,
        total_billed: 0,
        settled_amount: 0,
        pending_amount: 0,
      };
      return {
        ...party,
        bill_count: billing.bill_count,
        total_billed: billing.total_billed,
        settled_amount: billing.settled_amount,
        pending_amount: billing.pending_amount,
      };
    });

    res.json({ rows });
  })
);

router.get(
  '/vehicle',
  asyncHandler(async (req, res) => {
    const orgId = resolveOrgId(req);
    const { fromDate, toDate } = req.query;

    const params = [orgId];
    const conditions = ['c.org_id = ?', 'c.is_deleted = 0', ...buildDateRangeFilter('c.challan_date', fromDate, toDate, params)];

    const [rows] = await pool.query(
      `SELECT c.vehicle_number,
              MAX(c.owner_agent_name) AS agent_name,
              COUNT(DISTINCT c.id) AS trip_count,
              COUNT(CASE WHEN cl.is_deleted = 0 THEN cl.id END) AS lr_count,
              COALESCE(SUM(c.hire), 0) AS total_hire,
              COALESCE(SUM(c.advance), 0) AS total_advance,
              COALESCE(SUM(c.balance), 0) AS total_balance,
              COALESCE(SUM(CASE WHEN c.balance_status = 'Pending' THEN c.balance ELSE 0 END), 0) AS pending_balance
       FROM challans c
       LEFT JOIN challan_lrs cl ON cl.challan_id = c.id
       WHERE ${conditions.join(' AND ')}
       GROUP BY c.vehicle_number
       ORDER BY trip_count DESC, total_hire DESC`,
      params
    );

    res.json({ rows });
  })
);

export default router;
