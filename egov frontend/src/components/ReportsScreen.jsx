import { useEffect, useMemo, useState } from "react";
import { erpService } from "../services/erpService";

const REPORT_TABS = [
  { id: "lr", label: "LR Booking Report" },
  { id: "challan", label: "Challan & Hire Report" },
  { id: "party", label: "Party-Wise Report" },
  { id: "vehicle", label: "Vehicle-Wise Report" },
];

function formatMoney(amount) {
  return `₹${Number(amount || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })}`;
}

function escapeCsv(value) {
  return `"${String(value ?? "").replace(/"/g, '""')}"`;
}

function isWithinDateRange(dateStr, fromDate, toDate) {
  if (!dateStr) return true;
  if (fromDate && dateStr < fromDate) return false;
  if (toDate && dateStr > toDate) return false;
  return true;
}

export default function ReportsScreen({ activeOrg: activeOrgProp, appCodes = {} }) {
  const activeOrg = activeOrgProp || {};
  const lrStatuses = useMemo(
    () => (appCodes.LR_STATUS || []).map((c) => c.label),
    [appCodes]
  );

  const [lrs, setLrs] = useState([]);
  const [challans, setChallans] = useState([]);
  const [bills, setBills] = useState([]);

  useEffect(() => {
    let cancelled = false;
    async function loadAll() {
      const [lrRows, challanRows, billData] = await Promise.all([
        erpService.lrs.list().catch(() => []),
        erpService.challans.list().catch(() => []),
        erpService.bills.list().catch(() => ({ bills: [] })),
      ]);
      if (cancelled) return;
      setLrs(lrRows);
      setChallans(challanRows);
      setBills(billData.bills || []);
    }
    loadAll();
    return () => {
      cancelled = true;
    };
  }, []);

  const [activeTab, setActiveTab] = useState("lr");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [exportNotice, setExportNotice] = useState("");

  const filteredLrs = useMemo(
    () =>
      lrs.filter((lr) => {
        if (!isWithinDateRange(lr.date, fromDate, toDate)) return false;
        if (activeTab === "lr" && statusFilter !== "All" && lr.status !== statusFilter) {
          return false;
        }
        return true;
      }),
    [lrs, fromDate, toDate, activeTab, statusFilter]
  );

  const filteredChallans = useMemo(
    () => challans.filter((c) => isWithinDateRange(c.date, fromDate, toDate)),
    [challans, fromDate, toDate]
  );

  const partyRows = useMemo(() => {
    const map = new Map();
    filteredLrs.forEach((lr) => {
      const key = lr.consignerName || "Walk-in";
      const existing = map.get(key) || {
        party: key,
        mobile: lr.consignerMobile || "—",
        lrCount: 0,
        packages: 0,
        paid: 0,
        toPay: 0,
        tbb: 0,
        total: 0,
      };
      const amt = Number(lr.totalAmount) || 0;
      existing.lrCount += 1;
      existing.packages += Number(lr.packages) || 0;
      if (lr.billingType === "Paid") existing.paid += amt;
      else if (lr.billingType === "To-Pay") existing.toPay += amt;
      else existing.tbb += amt;
      existing.total += amt;
      map.set(key, existing);
    });
    return Array.from(map.values()).sort((a, b) => b.total - a.total);
  }, [filteredLrs]);

  const vehicleRows = useMemo(() => {
    const map = new Map();
    filteredChallans.forEach((trip) => {
      const key = trip.vehicleNumber || "Unassigned";
      const existing = map.get(key) || {
        vehicleNumber: key,
        agentName: trip.ownerAgentName || "—",
        trips: 0,
        lrCount: 0,
        hire: 0,
        advance: 0,
        balance: 0,
      };
      const hire = Number(trip.hire) || 0;
      const advance = Number(trip.advance) || 0;
      const balance = trip.balance !== undefined ? Number(trip.balance) : Math.max(0, hire - advance);

      existing.trips += 1;
      existing.lrCount += (trip.lrNumbers || []).length;
      existing.hire += hire;
      existing.advance += advance;
      existing.balance += balance;
      map.set(key, existing);
    });
    return Array.from(map.values()).sort((a, b) => b.trips - a.trips);
  }, [filteredChallans]);

  const lrTotals = useMemo(
    () => ({
      count: filteredLrs.length,
      packages: filteredLrs.reduce((s, r) => s + (Number(r.packages) || 0), 0),
      weight: filteredLrs.reduce((s, r) => s + (Number(r.weightKg) || 0), 0),
      amount: filteredLrs.reduce((s, r) => s + (Number(r.totalAmount) || 0), 0),
    }),
    [filteredLrs]
  );

  const challanTotals = useMemo(
    () => ({
      count: filteredChallans.length,
      hire: filteredChallans.reduce((s, c) => s + (Number(c.hire) || 0), 0),
      advance: filteredChallans.reduce((s, c) => s + (Number(c.advance) || 0), 0),
      balance: filteredChallans.reduce(
        (s, c) =>
          s + (c.balance !== undefined ? Number(c.balance) : Math.max(0, (c.hire || 0) - (c.advance || 0))),
        0
      ),
    }),
    [filteredChallans]
  );

  function handleExportCsv() {
    let headers = [];
    let rows = [];

    if (activeTab === "lr") {
      headers = ["LR Number", "Date", "Consigner", "Consignee", "From", "To", "Type", "Qty", "Weight (kg)", "Payment", "Total", "Status"];
      rows = filteredLrs.map((r) => [
        r.lrNumber,
        r.date,
        r.consignerName,
        r.consigneeName,
        r.fromCity,
        r.toCity,
        r.packageType || "Box",
        r.packages,
        r.weightKg || 0,
        r.billingType,
        r.totalAmount,
        r.status,
      ]);
    } else if (activeTab === "challan") {
      headers = ["Challan No", "Date", "Vehicle", "Agent", "From", "To", "Via", "LRs", "Hire", "Advance", "Balance", "Status"];
      rows = filteredChallans.map((c) => [
        c.manifestNumber,
        c.date,
        c.vehicleNumber,
        c.ownerAgentName || "",
        c.fromCity,
        c.toCity,
        c.viaCities || "",
        (c.lrNumbers || []).join(" | "),
        c.hire || 0,
        c.advance || 0,
        c.balance ?? Math.max(0, (c.hire || 0) - (c.advance || 0)),
        c.status,
      ]);
    } else if (activeTab === "party") {
      headers = ["Party Name", "Mobile", "LRs", "Packages", "Paid", "To-Pay", "TBB", "Total"];
      rows = partyRows.map((p) => [p.party, p.mobile, p.lrCount, p.packages, p.paid, p.toPay, p.tbb, p.total]);
    } else {
      headers = ["Vehicle Number", "Agent Name", "Trips", "LRs Carried", "Total Hire", "Advance Paid", "Balance Due"];
      rows = vehicleRows.map((v) => [v.vehicleNumber, v.agentName, v.trips, v.lrCount, v.hire, v.advance, v.balance]);
    }

    const csv = [headers, ...rows].map((row) => row.map(escapeCsv).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `easycargo-${activeTab}-report-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    setExportNotice(`Downloaded ${activeTab.toUpperCase()} Report CSV.`);
  }

  return (
    <section className="workspace-container" aria-label="Reports">
      <header className="section-header">
        <div>
          <span className="eyebrow">Analytics • {activeOrg.orgName}</span>
          <h1>Reports</h1>
          <p className="muted">
            Filter by date range, switch report views, print, or export CSV for Excel &amp; Tally.
          </p>
        </div>

        <div className="row-actions no-print">
          <button type="button" className="secondary-btn" onClick={() => window.print()}>
            Print Report
          </button>
          <button type="button" className="primary-btn inline-primary" onClick={handleExportCsv}>
            Export CSV
          </button>
        </div>
      </header>

      {/* Report Tabs + Date Filters */}
      <div className="panel-card no-print" style={{ marginBottom: 20 }}>
        <div className="master-pills" style={{ marginBottom: 14 }}>
          {REPORT_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              className={`master-pill ${activeTab === tab.id ? "active" : ""}`}
              onClick={() => {
                setActiveTab(tab.id);
                setExportNotice("");
              }}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="report-filter-bar">
          <div className="field-group" style={{ marginBottom: 0 }}>
            <label htmlFor="rep-from">From Date</label>
            <input
              id="rep-from"
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
            />
          </div>

          <div className="field-group" style={{ marginBottom: 0 }}>
            <label htmlFor="rep-to">To Date</label>
            <input
              id="rep-to"
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
            />
          </div>

          {activeTab === "lr" && (
            <div className="field-group" style={{ marginBottom: 0 }}>
              <label htmlFor="rep-status">LR Status</label>
              <select
                id="rep-status"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <option value="All">All Status</option>
                {lrStatuses.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          )}

          {(fromDate || toDate || statusFilter !== "All") && (
            <button
              type="button"
              className="secondary-btn"
              style={{ alignSelf: "flex-end" }}
              onClick={() => {
                setFromDate("");
                setToDate("");
                setStatusFilter("All");
              }}
            >
              Reset Filters
            </button>
          )}
        </div>
      </div>

      {exportNotice && (
        <div className="feedback success no-print" role="status">
          {exportNotice}
        </div>
      )}

      {/* Summary KPIs */}
      {activeTab === "challan" || activeTab === "vehicle" ? (
        <div className="stats-strip billing-stats">
          <div className="stat-box">
            <span className="stat-label">Total Challans</span>
            <strong className="stat-value">{challanTotals.count}</strong>
          </div>
          <div className="stat-box">
            <span className="stat-label">Total Lorry Hire</span>
            <strong className="stat-value text-info">{formatMoney(challanTotals.hire)}</strong>
          </div>
          <div className="stat-box">
            <span className="stat-label">Advance Paid</span>
            <strong className="stat-value text-success">{formatMoney(challanTotals.advance)}</strong>
          </div>
          <div className="stat-box">
            <span className="stat-label">Balance Payable</span>
            <strong className="stat-value text-warn">{formatMoney(challanTotals.balance)}</strong>
          </div>
        </div>
      ) : (
        <div className="stats-strip billing-stats">
          <div className="stat-box">
            <span className="stat-label">Total LRs</span>
            <strong className="stat-value">{lrTotals.count}</strong>
          </div>
          <div className="stat-box">
            <span className="stat-label">Total Packages &amp; Weight</span>
            <strong className="stat-value text-info">
              {lrTotals.packages} Pkgs ({lrTotals.weight} kg)
            </strong>
          </div>
          <div className="stat-box">
            <span className="stat-label">Total Freight Value</span>
            <strong className="stat-value text-success">{formatMoney(lrTotals.amount)}</strong>
          </div>
          <div className="stat-box">
            <span className="stat-label">Generated Bills</span>
            <strong className="stat-value">{bills.length}</strong>
          </div>
        </div>
      )}

      {/* Report Table Card */}
      <section className="panel-card" aria-label="Report data table">
        {activeTab === "lr" && (
          <div className="table-wrap">
            {filteredLrs.length === 0 ? (
              <div className="empty-state">No LRs match the selected filters.</div>
            ) : (
              <table className="data-table">
                <thead>
                  <tr>
                    <th>LR No. &amp; Date</th>
                    <th>Sender → Receiver</th>
                    <th>Route</th>
                    <th>Cargo</th>
                    <th>Payment</th>
                    <th>Status</th>
                    <th className="align-right">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredLrs.map((lr) => (
                    <tr key={lr.id}>
                      <td>
                        <strong>{lr.lrNumber}</strong>
                        <span className="sub-text">{lr.date}</span>
                      </td>
                      <td>
                        <span>{lr.consignerName}</span>
                        <span className="sub-text">To: {lr.consigneeName}</span>
                      </td>
                      <td>
                        {lr.fromCity} → {lr.toCity}
                      </td>
                      <td>
                        {lr.packages} {lr.packageType || "Box"} ({lr.weightKg || 0} kg)
                      </td>
                      <td>
                        <span className="billing-pill">{lr.billingType}</span>
                      </td>
                      <td>
                        <span
                          className={`badge-btn ${
                            lr.status === "Delivered"
                              ? "badge-active"
                              : lr.status === "In Transit"
                              ? "badge-transit"
                              : "badge-maint"
                          }`}
                        >
                          {lr.status}
                        </span>
                      </td>
                      <td className="align-right">
                        <strong>{formatMoney(lr.totalAmount)}</strong>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}

        {activeTab === "challan" && (
          <div className="table-wrap">
            {filteredChallans.length === 0 ? (
              <div className="empty-state">No Challans match the selected date range.</div>
            ) : (
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Challan No. &amp; Date</th>
                    <th>Vehicle &amp; Agent</th>
                    <th>Route</th>
                    <th>LRs</th>
                    <th>Hire</th>
                    <th>Advance</th>
                    <th className="align-right">Balance</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredChallans.map((c) => {
                    const balance =
                      c.balance !== undefined
                        ? Number(c.balance)
                        : Math.max(0, (c.hire || 0) - (c.advance || 0));
                    return (
                      <tr key={c.id}>
                        <td>
                          <strong>{c.manifestNumber}</strong>
                          <span className="sub-text">{c.date}</span>
                        </td>
                        <td>
                          <strong>{c.vehicleNumber}</strong>
                          <span className="sub-text">{c.ownerAgentName || "—"}</span>
                        </td>
                        <td>
                          {c.fromCity} → {c.toCity}
                          {c.viaCities && <span className="sub-text">Via: {c.viaCities}</span>}
                        </td>
                        <td>{(c.lrNumbers || []).join(", ") || "—"}</td>
                        <td>{formatMoney(c.hire || 0)}</td>
                        <td>{formatMoney(c.advance || 0)}</td>
                        <td className="align-right">
                          <strong className="text-warn">{formatMoney(balance)}</strong>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        )}

        {activeTab === "party" && (
          <div className="table-wrap">
            {partyRows.length === 0 ? (
              <div className="empty-state">No party records in this date range.</div>
            ) : (
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Consigner / Party</th>
                    <th>LRs &amp; Boxes</th>
                    <th>Paid</th>
                    <th>To-Pay</th>
                    <th>TBB Credit</th>
                    <th className="align-right">Total Business</th>
                  </tr>
                </thead>
                <tbody>
                  {partyRows.map((p) => (
                    <tr key={p.party}>
                      <td>
                        <strong>{p.party}</strong>
                        <span className="sub-text">+91 {p.mobile}</span>
                      </td>
                      <td>
                        {p.lrCount} LR(s) • {p.packages} boxes
                      </td>
                      <td>{formatMoney(p.paid)}</td>
                      <td>{formatMoney(p.toPay)}</td>
                      <td>{formatMoney(p.tbb)}</td>
                      <td className="align-right">
                        <strong className="text-info">{formatMoney(p.total)}</strong>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}

        {activeTab === "vehicle" && (
          <div className="table-wrap">
            {vehicleRows.length === 0 ? (
              <div className="empty-state">No vehicle trip records in this date range.</div>
            ) : (
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Vehicle Number</th>
                    <th>Owner / Agent</th>
                    <th>Total Trips</th>
                    <th>LRs Carried</th>
                    <th>Total Hire</th>
                    <th>Advance Paid</th>
                    <th className="align-right">Balance Due</th>
                  </tr>
                </thead>
                <tbody>
                  {vehicleRows.map((v) => (
                    <tr key={v.vehicleNumber}>
                      <td>
                        <strong>{v.vehicleNumber}</strong>
                      </td>
                      <td>{v.agentName}</td>
                      <td>{v.trips}</td>
                      <td>{v.lrCount}</td>
                      <td>{formatMoney(v.hire)}</td>
                      <td>{formatMoney(v.advance)}</td>
                      <td className="align-right">
                        <strong className="text-warn">{formatMoney(v.balance)}</strong>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}
      </section>
    </section>
  );
}
