import { useEffect, useState } from "react";
import { erpService } from "../services/erpService";

function formatMoney(amount) {
  return `₹${Number(amount || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })}`;
}

export default function CounterHome({ session, onNavigate, canAccess }) {
  const can = canAccess || (() => true);

  const [loading, setLoading] = useState(true);
  const [recentLrs, setRecentLrs] = useState([]);
  const [pendingChallans, setPendingChallans] = useState([]);
  const [pendingBills, setPendingBills] = useState([]);
  const [stats, setStats] = useState({
    bookedCount: 0,
    inTransitCount: 0,
    deliveredCount: 0,
    totalFreight: 0,
    pendingDuesAmount: 0,
  });

  useEffect(() => {
    let cancelled = false;
    async function loadDashboard() {
      try {
        setLoading(true);
        const [lrs, challans, billData] = await Promise.all([
          can("lr") ? erpService.lrs.list().catch(() => []) : Promise.resolve([]),
          can("dispatch") ? erpService.challans.list().catch(() => []) : Promise.resolve([]),
          can("billing") ? erpService.bills.list().catch(() => ({ bills: [] })) : Promise.resolve({ bills: [] }),
        ]);

        if (cancelled) return;

        const unpaidChallans = challans.filter(
          (c) => c.balanceStatus === "Pending" && Number(c.balance || 0) > 0
        );
        const unpaidBills = (billData.bills || []).filter((b) => b.paymentStatus === "Pending");

        const pendingChallanAmt = unpaidChallans.reduce((s, c) => s + Number(c.balance || 0), 0);
        const pendingBillAmt = unpaidBills.reduce((s, b) => s + Number(b.totalAmount || 0), 0);

        setRecentLrs(lrs.slice(0, 5));
        setPendingChallans(unpaidChallans.slice(0, 3));
        setPendingBills(unpaidBills.slice(0, 3));
        setStats({
          bookedCount: lrs.filter((lr) => lr.status === "Booked").length,
          inTransitCount: lrs.filter((lr) => lr.status === "In Transit").length,
          deliveredCount: lrs.filter((lr) => lr.status === "Delivered").length,
          totalFreight: lrs.reduce((sum, lr) => sum + (Number(lr.totalAmount) || 0), 0),
          pendingDuesAmount: pendingChallanAmt + pendingBillAmt,
        });
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    loadDashboard();
    return () => {
      cancelled = true;
    };
  }, []);

  const hasAlerts =
    stats.bookedCount > 0 || pendingChallans.length > 0 || pendingBills.length > 0;

  return (
    <section className="workspace-container" aria-label="Home dashboard">
      <div className="welcome-card" style={{ marginBottom: 20 }}>
        <div className="welcome-header" style={{ marginBottom: 18 }}>
          <div>
            <span className="status-pill">{session.role || "Counter Ready"}</span>
            <h2>Hello, {session.fullName || session.staffId}</h2>
            <p className="muted">Live overview of your bookings, dispatches, and pending dues.</p>
          </div>

          <div className="row-actions">
            {can("dispatch") && (
              <button
                type="button"
                className="secondary-btn compact-btn"
                onClick={() => onNavigate("dispatch")}
              >
                Create Challan
              </button>
            )}
            {can("lr") && (
              <button
                type="button"
                className="primary-btn inline-primary"
                onClick={() => onNavigate("lr")}
              >
                + Book New LR
              </button>
            )}
          </div>
        </div>

        <div className="stats-strip billing-stats" style={{ marginBottom: 0 }}>
          <div className="stat-box">
            <span className="stat-label">Waiting for Dispatch</span>
            <strong className="stat-value text-warn">{stats.bookedCount} LRs</strong>
          </div>
          <div className="stat-box">
            <span className="stat-label">On the Way (In Transit)</span>
            <strong className="stat-value text-info">{stats.inTransitCount} LRs</strong>
          </div>
          <div className="stat-box">
            <span className="stat-label">Delivered</span>
            <strong className="stat-value text-success">{stats.deliveredCount} LRs</strong>
          </div>
          <div className="stat-box">
            <span className="stat-label">Total Freight Value</span>
            <strong className="stat-value">{formatMoney(stats.totalFreight)}</strong>
          </div>
        </div>
      </div>

      <div className="lr-grid">
        {/* Left: Actionable Needs Attention */}
        <section className="panel-card" aria-label="Needs attention">
          <div className="panel-head">
            <div>
              <h3>Needs Attention</h3>
              <p>Pending actions you can handle in 1 click.</p>
            </div>
          </div>

          {loading ? (
            <div className="empty-state">
              <p>Loading pending items...</p>
            </div>
          ) : !hasAlerts ? (
            <div className="empty-state">
              <p>All caught up! No pending dispatches, balances, or unpaid bills.</p>
            </div>
          ) : (
            <div className="challan-lr-list" style={{ marginTop: 0 }}>
              {stats.bookedCount > 0 && can("dispatch") && (
                <div className="challan-lr-row">
                  <div>
                    <strong>{stats.bookedCount} Booked LR(s) waiting</strong>
                    <span className="sub-text">Ready to load onto a Challan</span>
                  </div>
                  <button
                    type="button"
                    className="mini-btn"
                    onClick={() => onNavigate("dispatch")}
                  >
                    Create Challan →
                  </button>
                </div>
              )}

              {pendingChallans.map((ch) => (
                <div key={`ch-${ch.id}`} className="challan-lr-row">
                  <div>
                    <strong>
                      Challan {ch.challanNumber || ch.manifestNumber} ({ch.vehicleNumber})
                    </strong>
                    <span className="sub-text">
                      Balance Due: {formatMoney(ch.balance)}
                    </span>
                  </div>
                  <button
                    type="button"
                    className="mini-btn"
                    onClick={() => onNavigate(can("vouchers") ? "vouchers" : "dispatch")}
                  >
                    Pay Balance →
                  </button>
                </div>
              ))}

              {pendingBills.map((bill) => (
                <div key={`bill-${bill.id}`} className="challan-lr-row">
                  <div>
                    <strong>
                      Bill {bill.billNumber} • {bill.partyName}
                    </strong>
                    <span className="sub-text">
                      Pending Receipt: {formatMoney(bill.totalAmount)}
                    </span>
                  </div>
                  <button
                    type="button"
                    className="mini-btn"
                    onClick={() => onNavigate(can("vouchers") ? "vouchers" : "billing")}
                  >
                    Collect →
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Right: Recent LRs */}
        <section className="panel-card" aria-label="Recent bookings">
          <div className="panel-head">
            <div>
              <h3>Recent Bookings</h3>
              <p>Latest 5 consignment notes (LRs).</p>
            </div>
            {can("lr") && (
              <button type="button" className="text-link" onClick={() => onNavigate("lr")}>
                View All →
              </button>
            )}
          </div>

          {loading ? (
            <div className="empty-state">
              <p>Loading recent LRs...</p>
            </div>
          ) : recentLrs.length === 0 ? (
            <div className="empty-state">
              <p>No LRs booked yet. Click &ldquo;+ Book New LR&rdquo; to create your first slip.</p>
            </div>
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>LR &amp; Date</th>
                    <th>Party &amp; Route</th>
                    <th>Total</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {recentLrs.map((lr) => (
                    <tr key={lr.id}>
                      <td>
                        <strong className="veh-plate">{lr.lrNumber}</strong>
                        <span className="sub-text">{lr.date}</span>
                      </td>
                      <td>
                        <span>{lr.consignerName}</span>
                        <span className="sub-text">
                          {lr.fromCity} → {lr.toCity}
                        </span>
                      </td>
                      <td>
                        <strong>{formatMoney(lr.totalAmount)}</strong>
                        <span className="sub-text">{lr.billingType}</span>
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
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </section>
  );
}
