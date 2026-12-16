import { useEffect, useMemo, useState } from "react";
import { erpService } from "../services/erpService";

export default function TrackScreen({ appCodes = {} }) {
  const lrStatuses = useMemo(
    () => (appCodes.LR_STATUS || []).map((c) => c.label),
    [appCodes]
  );

  const [lrs, setLrs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [activeLrNumber, setActiveLrNumber] = useState("");

  useEffect(() => {
    let cancelled = false;
    erpService.lrs
      .list()
      .then((rows) => {
        if (cancelled) return;
        setLrs(rows);
        if (rows[0]?.lrNumber) {
          setQuery(rows[0].lrNumber);
          setActiveLrNumber(rows[0].lrNumber);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const trackedLr = useMemo(
    () =>
      lrs.find(
        (lr) => lr.lrNumber.trim().toLowerCase() === activeLrNumber.trim().toLowerCase()
      ) || null,
    [lrs, activeLrNumber]
  );

  const currentStepIndex = trackedLr ? lrStatuses.indexOf(trackedLr.status) : -1;

  function handleSearch(event) {
    event.preventDefault();
    setActiveLrNumber(query.trim());
  }

  return (
    <section className="workspace-container" aria-label="Parcel tracking">
      <header className="section-header">
        <div>
          <span className="eyebrow">Live Tracking</span>
          <h1>Track Parcel / LR Status</h1>
          <p className="muted">
            Enter an LR Number or click a recent shipment to view live progress.
          </p>
        </div>
      </header>

      <div className="panel-card track-search-card">
        <form className="track-form" onSubmit={handleSearch}>
          <input
            type="search"
            placeholder="Enter LR Number"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <button type="submit" className="primary-btn inline-primary">
            Track LR
          </button>
        </form>

        {lrs.length > 0 && (
          <div className="quick-lr-chips">
            <span className="sub-text">Recent LRs:</span>
            {lrs.slice(0, 5).map((lr) => (
              <button
                key={lr.id}
                type="button"
                className={`master-pill chip-sm ${
                  trackedLr?.lrNumber === lr.lrNumber ? "active" : ""
                }`}
                onClick={() => {
                  setQuery(lr.lrNumber);
                  setActiveLrNumber(lr.lrNumber);
                }}
              >
                {lr.lrNumber}
              </button>
            ))}
          </div>
        )}
      </div>

      {loading ? (
        <div className="panel-card empty-state" style={{ marginTop: 20 }}>
          <p>Loading shipments...</p>
        </div>
      ) : !trackedLr ? (
        <div className="panel-card empty-state" style={{ marginTop: 20 }}>
          <p>
            No shipment found{activeLrNumber ? ` for "${activeLrNumber}"` : ""}. Check the LR number and try again.
          </p>
        </div>
      ) : (
        <div className="panel-card track-result-card">
          <div className="slip-header">
            <div>
              <span className="eyebrow">
                {trackedLr.fromCity} → {trackedLr.toCity}
              </span>
              <h3>{trackedLr.lrNumber}</h3>
              <p className="muted">
                {trackedLr.packages} {trackedLr.packageType || "pkgs"} • Vehicle:{" "}
                {trackedLr.vehicleNumber || "Unassigned"} • Payment: {trackedLr.billingType}
              </p>
            </div>
            <span
              className={`badge-btn ${
                trackedLr.status === "Delivered"
                  ? "badge-active"
                  : trackedLr.status === "In Transit"
                  ? "badge-transit"
                  : "badge-maint"
              }`}
            >
              {trackedLr.status}
            </span>
          </div>

          <div className="timeline-steps">
            {lrStatuses.map((step, index) => {
              const reached = index <= currentStepIndex;
              return (
                <div key={step} className={`timeline-step ${reached ? "done" : ""}`}>
                  <span className="timeline-dot">{reached ? "✓" : index + 1}</span>
                  <div>
                    <strong>{step}</strong>
                    <span className="sub-text">
                      {index === 0 && `Booked on ${trackedLr.date} (${trackedLr.fromCity})`}
                      {index === 1 && `Vehicle: ${trackedLr.vehicleNumber || "Unassigned"}`}
                      {index === 2 &&
                        (trackedLr.status === step
                          ? `Unloaded / Delivered at ${trackedLr.toCity}`
                          : "Awaiting unloading")}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="slip-grid" style={{ marginTop: 20 }}>
            <div>
              <span className="sub-text">Consigner</span>
              <strong>{trackedLr.consignerName}</strong>
              <span className="sub-text">+91 {trackedLr.consignerMobile}</span>
            </div>
            <div>
              <span className="sub-text">Consignee</span>
              <strong>{trackedLr.consigneeName}</strong>
              <span className="sub-text">+91 {trackedLr.consigneeMobile}</span>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
