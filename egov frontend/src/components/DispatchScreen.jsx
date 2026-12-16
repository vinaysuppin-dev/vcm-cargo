import { useEffect, useMemo, useState } from "react";
import ActionMenu from "./ActionMenu.jsx";
import { erpService } from "../services/erpService";
import LorryHireChallanPrint from "./LorryHireChallanPrint.jsx";

export default function DispatchScreen({ activeOrg, appConfig: appConfigProp }) {
  const [appConfig, setAppConfig] = useState(appConfigProp || {});
  const [vehicles, setVehicles] = useState([]);
  const [agents, setAgents] = useState([]);
  const [lrs, setLrs] = useState([]);
  const [dispatches, setDispatches] = useState([]);

  const [lrLookupInput, setLrLookupInput] = useState("");
  const [selectedLrIds, setSelectedLrIds] = useState([]);
  const [fallbackVehicle, setFallbackVehicle] = useState("");
  const [changingVehicle, setChangingVehicle] = useState(false);
  const [overrideVehicle, setOverrideVehicle] = useState("");
  const [hire, setHire] = useState("");
  const [advance, setAdvance] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [feedback, setFeedback] = useState(null);
  const [printTrip, setPrintTrip] = useState(null);

  async function loadAll() {
    try {
      const [lrRows, challanRows, vehRows, agentRows, cfg] = await Promise.all([
        erpService.lrs.list(),
        erpService.challans.list(),
        erpService.vehicles.list().catch(() => []),
        erpService.agents.list().catch(() => []),
        appConfigProp ? Promise.resolve(appConfigProp) : erpService.appConfig.get().catch(() => ({})),
      ]);
      setLrs(lrRows);
      setDispatches(challanRows);
      setVehicles(vehRows);
      setAgents(agentRows);
      if (cfg) setAppConfig(cfg);
      setFallbackVehicle((prev) => prev || vehRows[0]?.vehicleNumber || "");
    } catch (err) {
      setFeedback({ type: "error", message: err.message });
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  const bookedLrs = useMemo(
    () => lrs.filter((lr) => lr.status === "Booked"),
    [lrs]
  );

  const lrByNumber = useMemo(() => {
    const map = new Map();
    lrs.forEach((lr) => map.set(lr.lrNumber, lr));
    return map;
  }, [lrs]);

  const selectedLrs = useMemo(
    () => bookedLrs.filter((lr) => selectedLrIds.includes(lr.id)),
    [bookedLrs, selectedLrIds]
  );

  // Automatically fetch Vehicle, Driver, Agent, Route & Cargo from selected LRs
  const fetchedDetails = useMemo(() => {
    if (selectedLrs.length === 0) return null;

    const firstWithVehicle = selectedLrs.find(
      (lr) => lr.vehicleNumber && lr.vehicleNumber !== "Unassigned"
    );
    const vehicleNumber =
      (changingVehicle && overrideVehicle) ||
      firstWithVehicle?.vehicleNumber ||
      fallbackVehicle ||
      "";
    const matchedVehicle = vehicles.find((v) => v.vehicleNumber === vehicleNumber);

    let ownerAgentName =
      (!changingVehicle
        ? selectedLrs.find((lr) => lr.agentName && lr.agentName !== "—")?.agentName
        : "") ||
      (matchedVehicle?.agentName && matchedVehicle.agentName !== "—"
        ? matchedVehicle.agentName
        : "");
    if (!ownerAgentName && vehicleNumber) {
      const agentMatch = agents.find(
        (a) => (a.vehicleNumber || "").toUpperCase() === vehicleNumber.toUpperCase()
      );
      ownerAgentName = agentMatch?.agentName || "—";
    }

    const driverName = matchedVehicle?.driverName || "Assigned Driver";
    const fromCity = selectedLrs[0].fromCity || "";
    const destinations = Array.from(
      new Set(selectedLrs.map((lr) => lr.toCity).filter(Boolean))
    );
    const toCity = destinations[destinations.length - 1] || "";
    const viaCities = destinations.length > 1 ? destinations.slice(0, -1).join(", ") : "";
    const totalPackages = selectedLrs.reduce((sum, lr) => sum + (Number(lr.packages) || 0), 0);
    const totalWeight = selectedLrs.reduce((sum, lr) => sum + (Number(lr.weightKg) || 0), 0);

    return {
      needsVehicleFallback: !firstWithVehicle,
      vehicleNumber,
      driverName,
      ownerAgentName: ownerAgentName || "—",
      fromCity,
      toCity,
      viaCities,
      totalPackages,
      totalWeight,
    };
  }, [selectedLrs, fallbackVehicle, changingVehicle, overrideVehicle, vehicles, agents]);

  const hireNum = Math.max(0, Number.parseFloat(hire) || 0);
  const advanceNum = Math.max(0, Number.parseFloat(advance) || 0);
  const balanceNum = Math.max(0, hireNum - advanceNum);

  function getChallanProgress(trip) {
    const mapped = (trip.lrNumbers || [])
      .map((num) => lrByNumber.get(num))
      .filter(Boolean);
    const total = mapped.length || trip.lrNumbers?.length || 0;
    const unloadedCount = mapped.filter((lr) => lr.status === "Delivered").length;

    let label = trip.status || "In Transit";
    let badgeClass = "badge-transit";

    if (total > 0 && unloadedCount === total) {
      label = "Completed";
      badgeClass = "badge-active";
    } else if (unloadedCount > 0) {
      label = `Partial Unload (${unloadedCount}/${total})`;
      badgeClass = "badge-maint";
    } else if (trip.status === "Arrived") {
      label = "Arrived";
      badgeClass = "badge-active";
    }

    return { mapped, total, unloadedCount, label, badgeClass };
  }

  const filteredDispatches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return dispatches;
    return dispatches.filter(
      (trip) =>
        trip.manifestNumber.toLowerCase().includes(q) ||
        trip.vehicleNumber.toLowerCase().includes(q) ||
        trip.driverName.toLowerCase().includes(q) ||
        trip.toCity.toLowerCase().includes(q) ||
        (trip.viaCities || "").toLowerCase().includes(q) ||
        (trip.lrNumbers || []).some((num) => num.toLowerCase().includes(q))
    );
  }, [dispatches, searchQuery]);

  const stats = useMemo(() => {
    let inTransit = 0;
    let completed = 0;
    dispatches.forEach((trip) => {
      const progress = getChallanProgress(trip);
      if (progress.label === "Completed" || progress.label === "Arrived") {
        completed += 1;
      } else {
        inTransit += 1;
      }
    });
    return { readyToLoad: bookedLrs.length, inTransit, completed };
  }, [bookedLrs.length, dispatches, lrByNumber]);

  function toggleLrSelection(lrId) {
    setFeedback(null);
    setSelectedLrIds((prev) =>
      prev.includes(lrId) ? prev.filter((id) => id !== lrId) : [...prev, lrId]
    );
  }

  function handleAddLrByNumber() {
    setFeedback(null);
    const code = lrLookupInput.trim().toUpperCase();
    if (!code) return;

    const matched = bookedLrs.find((lr) => lr.lrNumber.toUpperCase() === code);
    if (!matched) {
      const existing = lrs.find((lr) => lr.lrNumber.toUpperCase() === code);
      setFeedback({
        type: "error",
        message: existing
          ? `LR ${code} is already "${existing.status}".`
          : `LR ${code} not found in Booked LRs.`,
      });
      return;
    }

    if (!selectedLrIds.includes(matched.id)) {
      setSelectedLrIds((prev) => [...prev, matched.id]);
    }
    setLrLookupInput("");
  }

  function handleSelectAllBooked() {
    if (selectedLrIds.length === bookedLrs.length) {
      setSelectedLrIds([]);
    } else {
      setSelectedLrIds(bookedLrs.map((lr) => lr.id));
    }
  }

  async function handleCreateDispatch(event) {
    event.preventDefault();
    setFeedback(null);

    if (selectedLrs.length === 0 || !fetchedDetails) {
      setFeedback({ type: "error", message: "Enter or select at least 1 LR Number." });
      return;
    }
    if (!fetchedDetails.vehicleNumber) {
      setFeedback({ type: "error", message: "Please choose a Vehicle for these LRs." });
      return;
    }

    const prefix = activeOrg?.shortCode || "CH";
    const challanSeq = `${prefix}-${Date.now().toString().slice(-5)}`;
    const today = new Date().toISOString().slice(0, 10);

    try {
      const created = await erpService.challans.create({
        manifestNumber: challanSeq,
        date: today,
        vehicleNumber: fetchedDetails.vehicleNumber,
        driverName: fetchedDetails.driverName,
        ownerAgentName: fetchedDetails.ownerAgentName,
        fromCity: fetchedDetails.fromCity,
        toCity: fetchedDetails.toCity,
        viaCities: fetchedDetails.viaCities,
        remark: today,
        hire: hireNum,
        advance: advanceNum,
        balance: balanceNum,
        payableAt: fetchedDetails.fromCity,
        lrIds: selectedLrIds,
      });

      setSelectedLrIds([]);
      setLrLookupInput("");
      setChangingVehicle(false);
      setOverrideVehicle("");
      setHire("");
      setAdvance("");
      setPrintTrip(created);
      setFeedback({
        type: "success",
        message: `Created Challan ${created.manifestNumber} from LR data. 3 copies ready to print.`,
      });
      await loadAll();
    } catch (err) {
      setFeedback({ type: "error", message: err.message });
    }
  }

  async function handleToggleBalanceStatus(trip) {
    const next = trip.balanceStatus === "Settled" ? "Pending" : "Settled";
    try {
      await erpService.challans.settleBalance(trip.id, next);
      setFeedback({
        type: "success",
        message: `${trip.manifestNumber} lorry balance marked ${next}.`,
      });
      await loadAll();
    } catch (err) {
      setFeedback({ type: "error", message: err.message });
    }
  }

  async function handleUnloadSingleLr(lrId, challanId, lrNumber, challanNumber) {
    try {
      await erpService.challans.unloadLr(challanId, lrId);
      setFeedback({
        type: "success",
        message: `Unloaded ${lrNumber} from ${challanNumber}. Remaining LRs stay In Transit.`,
      });
      await loadAll();
    } catch (err) {
      setFeedback({ type: "error", message: err.message });
    }
  }

  async function handleCompleteChallan(trip) {
    try {
      await erpService.challans.unloadAll(trip.id);
      setFeedback({
        type: "success",
        message: `All LRs on ${trip.manifestNumber} marked unloaded at ${trip.toCity}.`,
      });
      await loadAll();
    } catch (err) {
      setFeedback({ type: "error", message: err.message });
    }
  }

  async function handleDeleteTrip(trip) {
    try {
      await erpService.challans.remove(trip.id);
      if (printTrip?.id === trip.id) setPrintTrip(null);
      setFeedback({ type: "success", message: `Removed Challan ${trip.manifestNumber}.` });
      await loadAll();
    } catch (err) {
      setFeedback({ type: "error", message: err.message });
    }
  }

  return (
    <section className="workspace-container" aria-label="Challan and dispatch">
      <header className="section-header no-print">
        <div>
          <span className="eyebrow">Step 2 • Challan (Auto-Fetched from LR)</span>
          <h1>Challan &amp; Dispatch</h1>
          <p className="muted">
            Just pick LR Number(s) and enter Hire / Advance — vehicle, agent, and route come automatically from LR.
          </p>
        </div>
      </header>

      <div className="stats-strip lr-stats no-print">
        <div className="stat-box">
          <span className="stat-label">Ready to Load (Booked LRs)</span>
          <strong className="stat-value text-warn">{stats.readyToLoad}</strong>
        </div>
        <div className="stat-box">
          <span className="stat-label">Active Challans</span>
          <strong className="stat-value text-info">{stats.inTransit}</strong>
        </div>
        <div className="stat-box">
          <span className="stat-label">Completed Challans</span>
          <strong className="stat-value text-success">{stats.completed}</strong>
        </div>
      </div>

      <div className="lr-grid no-print">
        {/* Left: Ultra-Simple 2-Option Challan Form */}
        <section className="panel-card" aria-label="Create challan">
          <div className="panel-head">
            <div>
              <h3>Create Challan</h3>
              <p>Only 2 steps: 1) Select LR Number(s) • 2) Hire &amp; Advance.</p>
            </div>
          </div>

          <form onSubmit={handleCreateDispatch} noValidate>
            {/* Option 1: LR Number(s) */}
            <div className="form-step-block">
              <div className="step-title-row">
                <span className="step-badge">1</span>
                <strong>LR Number(s) *</strong>
              </div>

              <div className="field-group">
                <div className="track-form">
                  <input
                    id="disp-lr-lookup"
                    list="booked-lr-options"
                    type="text"
                    placeholder="Type LR Number (e.g. LR-2026-1000)"
                    value={lrLookupInput}
                    onChange={(e) => setLrLookupInput(e.target.value.toUpperCase())}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleAddLrByNumber();
                      }
                    }}
                  />
                  <datalist id="booked-lr-options">
                    {bookedLrs.map((lr) => (
                      <option key={lr.id} value={lr.lrNumber} />
                    ))}
                  </datalist>
                  <button
                    type="button"
                    className="secondary-btn"
                    onClick={handleAddLrByNumber}
                  >
                    Fetch LR
                  </button>
                </div>
              </div>

              <div className="field-group">
                <div className="label-row">
                  <label>Booked LRs ({selectedLrIds.length} selected)</label>
                  {bookedLrs.length > 0 && (
                    <button type="button" className="text-link" onClick={handleSelectAllBooked}>
                      {selectedLrIds.length === bookedLrs.length ? "Clear All" : "Select All"}
                    </button>
                  )}
                </div>

                {bookedLrs.length === 0 ? (
                  <div className="empty-box">
                    No Booked LRs waiting. Book an LR first.
                  </div>
                ) : (
                  <div className="lr-pick-list">
                    {bookedLrs.map((lr) => (
                      <label key={lr.id} className="lr-pick-item">
                        <input
                          type="checkbox"
                          checked={selectedLrIds.includes(lr.id)}
                          onChange={() => toggleLrSelection(lr.id)}
                        />
                        <div className="lr-pick-meta">
                          <strong>
                            {lr.lrNumber} • {lr.fromCity} → {lr.toCity}
                          </strong>
                          <span className="sub-text">
                            {lr.vehicleNumber || "No Vehicle"} • {lr.packages}{" "}
                            {lr.packageType || "Box"} • {lr.consignerName}
                          </span>
                        </div>
                      </label>
                    ))}
                  </div>
                )}
              </div>

              {/* Auto-Fetched Preview Box */}
              {fetchedDetails && (
                <div className="extras-box" style={{ marginBottom: 0 }}>
                  <div className="slip-grid" style={{ gap: 10 }}>
                    <div>
                      <span className="sub-text">Route (Auto-Fetched)</span>
                      <strong>
                        {fetchedDetails.fromCity} → {fetchedDetails.toCity}
                      </strong>
                      {fetchedDetails.viaCities && (
                        <span className="sub-text">Via: {fetchedDetails.viaCities}</span>
                      )}
                    </div>
                    <div>
                      <div className="label-row" style={{ marginBottom: 2 }}>
                        <span className="sub-text">Vehicle &amp; Agent</span>
                        {!fetchedDetails.needsVehicleFallback && (
                          <button
                            type="button"
                            className="text-link"
                            onClick={() => {
                              setChangingVehicle((prev) => !prev);
                              setOverrideVehicle(fetchedDetails.vehicleNumber);
                            }}
                          >
                            {changingVehicle ? "Use LR Vehicle" : "Change Vehicle"}
                          </button>
                        )}
                      </div>
                      <strong>{fetchedDetails.vehicleNumber || "Select below"}</strong>
                      <span className="sub-text">
                        {fetchedDetails.ownerAgentName} • Driver: {fetchedDetails.driverName}
                      </span>
                    </div>
                  </div>

                  {(fetchedDetails.needsVehicleFallback || changingVehicle) && (
                    <div className="field-group" style={{ marginTop: 10, marginBottom: 0 }}>
                      <label htmlFor="disp-fallback-veh">
                        {changingVehicle ? "Swap Truck / Vehicle" : "Assign Vehicle (LR had none)"}
                      </label>
                      <select
                        id="disp-fallback-veh"
                        value={changingVehicle ? overrideVehicle : fallbackVehicle}
                        onChange={(e) =>
                          changingVehicle
                            ? setOverrideVehicle(e.target.value)
                            : setFallbackVehicle(e.target.value)
                        }
                      >
                        {vehicles.map((v) => (
                          <option key={v.id} value={v.vehicleNumber}>
                            {v.vehicleNumber}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Option 2: Hire & Advance */}
            <div className="form-step-block">
              <div className="step-title-row">
                <span className="step-badge">2</span>
                <strong>Hire &amp; Advance (₹)</strong>
              </div>

              <div className="form-three-col">
                <div className="field-group">
                  <label htmlFor="disp-hire">Hire (₹)</label>
                  <input
                    id="disp-hire"
                    type="number"
                    min={0}
                    placeholder="e.g. 55000"
                    value={hire}
                    onChange={(e) => setHire(e.target.value)}
                  />
                </div>
                <div className="field-group">
                  <label htmlFor="disp-advance">Advance (₹)</label>
                  <input
                    id="disp-advance"
                    type="number"
                    min={0}
                    placeholder="e.g. 53000"
                    value={advance}
                    onChange={(e) => setAdvance(e.target.value)}
                  />
                </div>
                <div className="field-group">
                  <label htmlFor="disp-balance">Balance (₹)</label>
                  <input
                    id="disp-balance"
                    type="text"
                    readOnly
                    value={`₹${balanceNum}`}
                  />
                </div>
              </div>
            </div>

            {feedback && (
              <div className={`feedback ${feedback.type}`} role="alert">
                {feedback.message}
              </div>
            )}

            <button type="submit" className="primary-btn">
              Submit Challan &amp; Print 3 Copies
            </button>
          </form>
        </section>

        {/* Right: Challans List */}
        <section className="panel-card" aria-label="Challans list">
          <div className="list-toolbar">
            <input
              type="search"
              className="search-input"
              placeholder="Search challan no., LR no., vehicle, or stop city..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          {filteredDispatches.length === 0 ? (
            <div className="empty-state">
              <p>No challans found.</p>
            </div>
          ) : (
            <div className="challan-list">
              {filteredDispatches.map((trip) => {
                const progress = getChallanProgress(trip);
                return (
                  <article key={trip.id} className="challan-card">
                    <div className="challan-header">
                      <div>
                        <div className="challan-title-row">
                          <strong>{trip.manifestNumber}</strong>
                          <span className={`badge-btn ${progress.badgeClass}`}>
                            {progress.label}
                          </span>
                        </div>
                        <span className="sub-text">
                          {trip.fromCity} → {trip.toCity}
                          {trip.viaCities ? ` (Via: ${trip.viaCities})` : ""} • {trip.date}
                        </span>
                        <span className="sub-text">
                          Vehicle: <strong>{trip.vehicleNumber}</strong> • Owner/Agent:{" "}
                          {trip.ownerAgentName || "—"}
                        </span>
                        <span className="sub-text">
                          Hire: ₹{trip.hire || 0} • Advance: ₹{trip.advance || 0} • Balance: ₹
                          {trip.balance ?? Math.max(0, (trip.hire || 0) - (trip.advance || 0))}{" "}
                          <strong
                            className={
                              trip.balanceStatus === "Settled" ? "text-success" : "text-warn"
                            }
                          >
                            ({trip.balanceStatus || "Pending"})
                          </strong>
                        </span>
                      </div>

                      <ActionMenu
                        items={[
                          { label: "Print 3 Copies", onClick: () => setPrintTrip(trip) },
                          {
                            label:
                              trip.balanceStatus === "Settled"
                                ? "Mark Balance Pending"
                                : "Mark Balance Settled",
                            hidden: (trip.balance ?? Math.max(0, (trip.hire || 0) - (trip.advance || 0))) === 0,
                            onClick: () => handleToggleBalanceStatus(trip),
                          },
                          {
                            label: "Unload All",
                            hidden: progress.label === "Completed",
                            onClick: () => handleCompleteChallan(trip),
                          },
                          { label: "Delete", danger: true, onClick: () => handleDeleteTrip(trip) },
                        ]}
                      />
                    </div>

                    <div className="challan-lr-list">
                      {(trip.lrNumbers || []).map((lrNum) => {
                        const lr = lrByNumber.get(lrNum);
                        const isUnloaded = lr?.status === "Delivered";
                        return (
                          <div key={lrNum} className="challan-lr-row">
                            <div>
                              <strong>{lrNum}</strong>
                              {lr ? (
                                <span className="sub-text">
                                  {lr.fromCity} → <strong>{lr.toCity}</strong> • {lr.packages}{" "}
                                  {lr.packageType || "Box"} • {lr.consigneeName}
                                </span>
                              ) : (
                                <span className="sub-text">LR details unavailable</span>
                              )}
                            </div>

                            <div className="row-actions">
                              <span
                                className={`badge-btn ${
                                  isUnloaded ? "badge-active" : "badge-transit"
                                }`}
                              >
                                {isUnloaded ? "Unloaded" : "In Transit"}
                              </span>
                              {lr && !isUnloaded && (
                                <ActionMenu
                                  items={[
                                    {
                                      label: `Unload at ${lr.toCity}`,
                                      onClick: () =>
                                        handleUnloadSingleLr(
                                          lr.id,
                                          trip.id,
                                          lrNum,
                                          trip.manifestNumber
                                        ),
                                    },
                                  ]}
                                />
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {printTrip && (
        <LorryHireChallanPrint
          trip={printTrip}
          lrByNumber={lrByNumber}
          appConfig={appConfig}
          activeOrg={activeOrg}
          onClose={() => setPrintTrip(null)}
        />
      )}
    </section>
  );
}
