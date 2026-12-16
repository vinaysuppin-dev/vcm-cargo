import { useEffect, useMemo, useState } from "react";
import ActionMenu from "./ActionMenu.jsx";
import LrSlipPrint from "./LrSlipPrint.jsx";
import { erpService, parseGstPercent } from "../services/erpService";

function buildInitialForm(appConfig, defaultPackageType, defaultBillingType) {
  return {
    lrNumber: "",
    selectedConsignerId: "",
    consignerName: "",
    consignerMobile: "",
    fromCity: "",
    selectedConsigneeId: "",
    consigneeName: "",
    consigneeMobile: "",
    toCity: "",
    packageType: defaultPackageType || "",
    packages: "1",
    weightKg: "",
    description: "",
    ewayBillNumber: "",
    ewayBillValidUpto: "",
    vehicleNumber: "",
    agentName: "",
    billingType: appConfig?.defaultBilling || defaultBillingType || "Paid",
    freight: "",
    hamali: "0",
  };
}

function formatMoney(amount) {
  return `₹${Number(amount || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })}`;
}

export default function LrScreen({
  activeOrg,
  appConfig: appConfigProp,
  appCodes = {},
  aiDraft = null,
  onClearAiDraft,
}) {
  const packageTypes = useMemo(
    () => (appCodes.PACKAGE_TYPE || []).map((c) => c.label),
    [appCodes]
  );
  const billingTypes = useMemo(
    () => (appCodes.BILLING_TYPE || []).map((c) => c.label),
    [appCodes]
  );
  const lrStatuses = useMemo(
    () => (appCodes.LR_STATUS || []).map((c) => c.label),
    [appCodes]
  );
  const quickRoutes = useMemo(
    () =>
      (appCodes.POPULAR_ROUTE || [])
        .map((c) => {
          const parts = (c.extraValue || c.label || "").split(/\||->|→/);
          return {
            id: c.id,
            from: (parts[0] || "").trim(),
            to: (parts[1] || "").trim(),
          };
        })
        .filter((r) => r.from && r.to),
    [appCodes]
  );

  const [appConfig, setAppConfig] = useState(
    () => appConfigProp || { gstRate: "0%", defaultBilling: "Paid" }
  );
  const [activeConsigners, setActiveConsigners] = useState([]);
  const [vehicles, setVehicles] = useState([]);
  const [agents, setAgents] = useState([]);
  const [lrs, setLrs] = useState([]);
  const [form, setForm] = useState(() =>
    buildInitialForm(appConfigProp, packageTypes[0], billingTypes[0])
  );
  const [editingId, setEditingId] = useState(null);
  const [showExtras, setShowExtras] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [feedback, setFeedback] = useState(null);
  const [previewLr, setPreviewLr] = useState(null);
  const [printLr, setPrintLr] = useState(null);

  async function loadAll() {
    try {
      const [lrRows, conRows, vehRows, agentRows, cfg] = await Promise.all([
        erpService.lrs.list(),
        erpService.consigners.list().catch(() => []),
        erpService.vehicles.list().catch(() => []),
        erpService.agents.list().catch(() => []),
        appConfigProp ? Promise.resolve(appConfigProp) : erpService.appConfig.get().catch(() => null),
      ]);
      setLrs(lrRows);
      setActiveConsigners(conRows.filter((c) => c.status === "Active"));
      setVehicles(vehRows);
      setAgents(agentRows);
      if (cfg) setAppConfig(cfg);
    } catch (err) {
      setFeedback({ type: "error", message: err.message });
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  useEffect(() => {
    if (appConfigProp) setAppConfig(appConfigProp);
  }, [appConfigProp]);

  useEffect(() => {
    setForm((prev) => ({
      ...prev,
      packageType: prev.packageType || packageTypes[0] || "",
      billingType: prev.billingType || appConfig?.defaultBilling || billingTypes[0] || "",
    }));
  }, [packageTypes, billingTypes, appConfig]);

  useEffect(() => {
    if (!aiDraft) return;
    setEditingId(null);
    setShowExtras(Boolean(aiDraft.freight));
    setForm((prev) => ({
      ...prev,
      selectedConsignerId: aiDraft.selectedConsignerId || prev.selectedConsignerId,
      consignerName: aiDraft.consignerName || prev.consignerName,
      consignerMobile: aiDraft.consignerMobile || prev.consignerMobile,
      fromCity: aiDraft.fromCity || prev.fromCity,
      toCity: aiDraft.toCity || prev.toCity,
      packages: aiDraft.packages || prev.packages,
      freight: aiDraft.freight || prev.freight,
      vehicleNumber: aiDraft.vehicleNumber || prev.vehicleNumber,
      agentName: aiDraft.agentName || prev.agentName,
      billingType: aiDraft.billingType || prev.billingType,
      description: aiDraft.description || prev.description,
    }));
    setFeedback({
      type: "success",
      message: "Pre-filled from EasyCargo AI. Review details, enter LR Number, and save.",
    });
    onClearAiDraft?.();
  }, [aiDraft, onClearAiDraft]);

  const totals = useMemo(() => {
    const freightNum = Math.max(0, Number.parseFloat(form.freight) || 0);
    const hamaliNum = Math.max(0, Number.parseFloat(form.hamali) || 0);
    const gstPercent = parseGstPercent(appConfig.gstRate);
    const subTotal = freightNum + hamaliNum;
    const gstAmount = Number(((subTotal * gstPercent) / 100).toFixed(2));
    const grandTotal = Number((subTotal + gstAmount).toFixed(2));
    return { freightNum, hamaliNum, gstAmount, grandTotal };
  }, [form.freight, form.hamali, appConfig.gstRate]);

  const filteredLrs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return lrs.filter((item) => {
      const matchesStatus = statusFilter === "All" || item.status === statusFilter;
      if (!matchesStatus) return false;
      if (!q) return true;
      return (
        item.lrNumber.toLowerCase().includes(q) ||
        item.consignerName.toLowerCase().includes(q) ||
        item.consigneeName.toLowerCase().includes(q) ||
        item.fromCity.toLowerCase().includes(q) ||
        item.toCity.toLowerCase().includes(q) ||
        (item.description || "").toLowerCase().includes(q) ||
        (item.vehicleNumber || "").toLowerCase().includes(q) ||
        (item.agentName || "").toLowerCase().includes(q) ||
        (item.ewayBillNumber || "").toLowerCase().includes(q)
      );
    });
  }, [lrs, searchQuery, statusFilter]);

  function updateField(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  function handlePickConsigner(consignerId) {
    if (!consignerId) {
      setForm((prev) => ({ ...prev, selectedConsignerId: "" }));
      return;
    }
    const found = activeConsigners.find((c) => String(c.id) === String(consignerId));
    if (!found) return;

    setForm((prev) => ({
      ...prev,
      selectedConsignerId: consignerId,
      consignerName: found.name,
      consignerMobile: found.mobile,
      fromCity: found.city || prev.fromCity,
      billingType: found.billingType || prev.billingType,
    }));
  }

  function handlePickConsignee(consigneeId) {
    if (!consigneeId) {
      setForm((prev) => ({ ...prev, selectedConsigneeId: "" }));
      return;
    }
    const found = activeConsigners.find((c) => String(c.id) === String(consigneeId));
    if (!found) return;

    setForm((prev) => ({
      ...prev,
      selectedConsigneeId: consigneeId,
      consigneeName: found.name,
      consigneeMobile: found.mobile,
      toCity: found.city || prev.toCity,
    }));
  }

  function handleSelectVehicle(selectedVehicleNumber) {
    if (!selectedVehicleNumber) {
      setForm((prev) => ({ ...prev, vehicleNumber: "", agentName: "" }));
      return;
    }

    const matchedVehicle = vehicles.find((v) => v.vehicleNumber === selectedVehicleNumber);
    let resolvedAgent =
      matchedVehicle?.agentName && matchedVehicle.agentName !== "—"
        ? matchedVehicle.agentName
        : "";

    if (!resolvedAgent) {
      const matchedAgent = agents.find(
        (a) => (a.vehicleNumber || "").toUpperCase() === selectedVehicleNumber.toUpperCase()
      );
      resolvedAgent = matchedAgent?.agentName || "";
    }

    setForm((prev) => ({
      ...prev,
      vehicleNumber: selectedVehicleNumber,
      agentName: resolvedAgent,
    }));
  }

  function handleApplyRoute(route) {
    setForm((prev) => ({ ...prev, fromCity: route.from, toCity: route.to }));
  }

  function resetForm() {
    setForm(buildInitialForm(appConfig, packageTypes[0], billingTypes[0]));
    setEditingId(null);
    setShowExtras(false);
  }

  function handleEditLr(lr) {
    setFeedback(null);
    setEditingId(lr.id);
    const hasExtras = Boolean(
      Number(lr.freight) > 0 ||
        Number(lr.hamali) > 0 ||
        lr.ewayBillNumber ||
        lr.ewayBillValidUpto
    );
    setShowExtras(hasExtras);
    setForm({
      lrNumber: lr.lrNumber,
      selectedConsignerId: "",
      consignerName: lr.consignerName,
      consignerMobile: lr.consignerMobile,
      fromCity: lr.fromCity,
      selectedConsigneeId: "",
      consigneeName: lr.consigneeName,
      consigneeMobile: lr.consigneeMobile,
      toCity: lr.toCity,
      packageType: lr.packageType || packageTypes[0] || "",
      packages: String(lr.packages || 1),
      weightKg: lr.weightKg ? String(lr.weightKg) : "",
      description: lr.description || "",
      ewayBillNumber: lr.ewayBillNumber || "",
      ewayBillValidUpto: lr.ewayBillValidUpto || "",
      vehicleNumber: lr.vehicleNumber === "Unassigned" ? "" : lr.vehicleNumber || "",
      agentName: lr.agentName === "—" ? "" : lr.agentName || "",
      billingType: lr.billingType || "Paid",
      freight: lr.freight ? String(lr.freight) : "",
      hamali: lr.hamali ? String(lr.hamali) : "0",
    });
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setFeedback(null);

    const lrNumber = form.lrNumber.trim().toUpperCase();
    const consignerName = form.consignerName.trim();
    const consignerMobile = form.consignerMobile.replace(/\D/g, "");
    const fromCity = form.fromCity.trim();
    const consigneeName = form.consigneeName.trim();
    const consigneeMobile = form.consigneeMobile.replace(/\D/g, "");
    const toCity = form.toCity.trim();
    const packages = Number.parseInt(form.packages, 10);
    const ewayDigits = form.ewayBillNumber.replace(/\D/g, "");

    if (lrNumber.length < 2) {
      setFeedback({ type: "error", message: "Please enter the LR Number." });
      return;
    }

    if (consignerName.length < 2 || consignerMobile.length !== 10) {
      setFeedback({
        type: "error",
        message: "Step 1: Enter Sender Name and a 10-digit phone number.",
      });
      return;
    }
    if (consigneeName.length < 2 || consigneeMobile.length !== 10) {
      setFeedback({
        type: "error",
        message: "Step 2: Enter Receiver Name and a 10-digit phone number.",
      });
      return;
    }
    if (!fromCity || !toCity) {
      setFeedback({ type: "error", message: "Step 2: Enter both From City and To City." });
      return;
    }
    if (!Number.isFinite(packages) || packages < 1) {
      setFeedback({ type: "error", message: "Step 3: Quantity must be at least 1." });
      return;
    }
    if (ewayDigits && ewayDigits.length !== 12) {
      setFeedback({
        type: "error",
        message: "E-Waybill Number must be 12 digits (or leave blank).",
      });
      return;
    }

    const existing = editingId ? lrs.find((item) => item.id === editingId) : null;
    const payload = {
      lrNumber,
      date: existing?.date || new Date().toISOString().slice(0, 10),
      consignerId: form.selectedConsignerId ? Number(form.selectedConsignerId) : null,
      consignerName,
      consignerMobile,
      fromCity,
      consigneeName,
      consigneeMobile,
      toCity,
      packageType: form.packageType || packageTypes[0] || "Box",
      packages,
      weightKg: Number.parseFloat(form.weightKg) || 0,
      description: form.description.trim() || "General Goods",
      ewayBillNumber: ewayDigits || null,
      ewayBillValidUpto: form.ewayBillValidUpto || null,
      billingType: form.billingType,
      freight: totals.freightNum,
      hamali: totals.hamaliNum,
      gstRate: appConfig.gstRate,
      gstAmount: totals.gstAmount,
      totalAmount: totals.grandTotal,
      vehicleNumber: form.vehicleNumber || null,
      agentName: form.agentName.trim() || null,
      status: existing?.status || lrStatuses[0] || "Booked",
    };

    try {
      let savedLr;
      if (editingId) {
        savedLr = await erpService.lrs.update(editingId, payload);
        setFeedback({ type: "success", message: `Updated ${savedLr.lrNumber}.` });
      } else {
        savedLr = await erpService.lrs.create(payload);
        setFeedback({ type: "success", message: `Booked ${savedLr.lrNumber}! Slip ready on the right.` });
      }

      setPreviewLr(savedLr);
      resetForm();
      await loadAll();
    } catch (err) {
      setFeedback({ type: "error", message: err.message });
    }
  }

  async function handleCycleStatus(lr) {
    if (lrStatuses.length === 0) return;
    const idx = lrStatuses.indexOf(lr.status);
    const nextStatus = lrStatuses[(idx + 1) % lrStatuses.length];
    try {
      await erpService.lrs.setStatus(lr.id, nextStatus);
      setLrs((prev) =>
        prev.map((item) => (item.id === lr.id ? { ...item, status: nextStatus } : item))
      );
      if (previewLr?.id === lr.id) {
        setPreviewLr((prev) => (prev ? { ...prev, status: nextStatus } : null));
      }
    } catch (err) {
      setFeedback({ type: "error", message: err.message });
    }
  }

  async function handleDelete(lr) {
    try {
      await erpService.lrs.remove(lr.id);
      if (previewLr?.id === lr.id) setPreviewLr(null);
      if (editingId === lr.id) resetForm();
      setFeedback({ type: "success", message: `Deleted ${lr.lrNumber}.` });
      await loadAll();
    } catch (err) {
      setFeedback({ type: "error", message: err.message });
    }
  }

  function getStatusClass(status) {
    if (status === "Delivered") return "badge-active";
    if (status === "In Transit") return "badge-transit";
    return "badge-maint";
  }

  return (
    <section className="workspace-container" aria-label="LR booking screen">
      <header className="section-header no-print">
        <div>
          <span className="eyebrow">Step 1 • Booking</span>
          <h1>{editingId ? "Edit Parcel (LR)" : "Book Parcel (LR)"}</h1>
          <p className="muted">Enter LR number and fill 3 quick parts below to create a slip.</p>
        </div>
        {editingId && (
          <button type="button" className="secondary-btn compact-btn" onClick={resetForm}>
            Cancel Edit
          </button>
        )}
      </header>

      <div className="lr-grid no-print">
        {/* Left: Guided Booking Form */}
        <section className="panel-card" aria-label="Book new LR">
          <form onSubmit={handleSubmit} noValidate>
            {/* LR Number Field */}
            <div className="field-group">
              <label htmlFor="lr-number">LR Number *</label>
              <input
                id="lr-number"
                type="text"
                placeholder={`e.g. ${appConfig.lrPrefix}${appConfig.nextLrNumber}`}
                value={form.lrNumber}
                onChange={(e) => updateField("lrNumber", e.target.value.toUpperCase())}
              />
            </div>

            {/* Part 1: Sender */}
            <div className="form-step-block">
              <div className="step-title-row">
                <span className="step-badge">1</span>
                <strong>Who is sending? (Consigner)</strong>
              </div>

              <div className="field-group">
                <label htmlFor="quick-consigner">Pick Saved Sender (Optional)</label>
                <select
                  id="quick-consigner"
                  value={form.selectedConsignerId}
                  onChange={(e) => handlePickConsigner(e.target.value)}
                >
                  <option value="">Type a new sender below...</option>
                  {activeConsigners.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.city} • {c.billingType})
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-two-col">
                <div className="field-group">
                  <label htmlFor="lr-consigner-name">Sender Name *</label>
                  <input
                    id="lr-consigner-name"
                    type="text"
                    placeholder="Person or shop name"
                    value={form.consignerName}
                    onChange={(e) => updateField("consignerName", e.target.value)}
                  />
                </div>
                <div className="field-group">
                  <label htmlFor="lr-consigner-mobile">Sender Phone *</label>
                  <input
                    id="lr-consigner-mobile"
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    placeholder="10-digit mobile"
                    value={form.consignerMobile}
                    onChange={(e) => updateField("consignerMobile", e.target.value.replace(/\D/g, ""))}
                  />
                </div>
              </div>
            </div>

            {/* Part 2: Receiver & Route */}
            <div className="form-step-block">
              <div className="step-title-row">
                <span className="step-badge">2</span>
                <strong>Where is it going? (Receiver)</strong>
              </div>

              <div className="field-group">
                <label htmlFor="quick-consignee">Pick Saved Receiver (Optional)</label>
                <select
                  id="quick-consignee"
                  value={form.selectedConsigneeId}
                  onChange={(e) => handlePickConsignee(e.target.value)}
                >
                  <option value="">Type a new receiver below...</option>
                  {activeConsigners.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.city || "—"} • {c.mobile})
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-two-col">
                <div className="field-group">
                  <label htmlFor="lr-consignee-name">Receiver Name *</label>
                  <input
                    id="lr-consignee-name"
                    type="text"
                    placeholder="Receiver name"
                    value={form.consigneeName}
                    onChange={(e) => updateField("consigneeName", e.target.value)}
                  />
                </div>
                <div className="field-group">
                  <label htmlFor="lr-consignee-mobile">Receiver Phone *</label>
                  <input
                    id="lr-consignee-mobile"
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    placeholder="10-digit mobile"
                    value={form.consigneeMobile}
                    onChange={(e) => updateField("consigneeMobile", e.target.value.replace(/\D/g, ""))}
                  />
                </div>
              </div>

              {quickRoutes.length > 0 && (
                <div className="quick-lr-chips" style={{ marginBottom: 10 }}>
                  <span className="sub-text">Quick route:</span>
                  {quickRoutes.map((route) => (
                    <button
                      key={route.id}
                      type="button"
                      className="master-pill chip-sm"
                      onClick={() => handleApplyRoute(route)}
                    >
                      {route.from} → {route.to}
                    </button>
                  ))}
                </div>
              )}

              <div className="form-two-col">
                <div className="field-group">
                  <label htmlFor="lr-from">From City *</label>
                  <input
                    id="lr-from"
                    type="text"
                    placeholder="e.g. Bengaluru"
                    value={form.fromCity}
                    onChange={(e) => updateField("fromCity", e.target.value)}
                  />
                </div>
                <div className="field-group">
                  <label htmlFor="lr-to">To City *</label>
                  <input
                    id="lr-to"
                    type="text"
                    placeholder="e.g. Mumbai"
                    value={form.toCity}
                    onChange={(e) => updateField("toCity", e.target.value)}
                  />
                </div>
              </div>
            </div>

            {/* Part 3: Package Type, Contents, Weight, Vehicle & Payment */}
            <div className="form-step-block">
              <div className="step-title-row">
                <span className="step-badge">3</span>
                <strong>Package, Vehicle &amp; Payment</strong>
              </div>

              <div className="form-three-col">
                <div className="field-group">
                  <label htmlFor="lr-package-type">Package Type</label>
                  <select
                    id="lr-package-type"
                    value={form.packageType}
                    onChange={(e) => updateField("packageType", e.target.value)}
                  >
                    {packageTypes.map((type) => (
                      <option key={type} value={type}>
                        {type}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="field-group">
                  <label htmlFor="lr-packages">Qty *</label>
                  <input
                    id="lr-packages"
                    type="number"
                    min={1}
                    value={form.packages}
                    onChange={(e) => updateField("packages", e.target.value)}
                  />
                </div>

                <div className="field-group">
                  <label htmlFor="lr-weight">Weight (kg)</label>
                  <input
                    id="lr-weight"
                    type="number"
                    min={0}
                    placeholder="Optional"
                    value={form.weightKg}
                    onChange={(e) => updateField("weightKg", e.target.value)}
                  />
                </div>
              </div>

              <div className="field-group">
                <label htmlFor="lr-desc">What&apos;s inside the {form.packageType.toLowerCase()}?</label>
                <input
                  id="lr-desc"
                  type="text"
                  placeholder="e.g. Hardware parts, Garments, Medicines"
                  value={form.description}
                  onChange={(e) => updateField("description", e.target.value)}
                />
              </div>

              <div className="form-two-col">
                <div className="field-group">
                  <label htmlFor="lr-vehicle">Vehicle Number</label>
                  <select
                    id="lr-vehicle"
                    value={form.vehicleNumber}
                    onChange={(e) => handleSelectVehicle(e.target.value)}
                  >
                    <option value="">Select vehicle</option>
                    {vehicles.map((v) => (
                      <option key={v.id} value={v.vehicleNumber}>
                        {v.vehicleNumber}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="field-group">
                  <label htmlFor="lr-agent-name">Agent Name</label>
                  <input
                    id="lr-agent-name"
                    type="text"
                    placeholder="Auto-fills on vehicle select"
                    value={form.agentName}
                    onChange={(e) => updateField("agentName", e.target.value)}
                  />
                </div>
              </div>

              <div className="field-group">
                <label>Who pays?</label>
                <div className="choice-pills">
                  {billingTypes.map((type) => (
                    <button
                      key={type}
                      type="button"
                      className={`choice-pill ${form.billingType === type ? "active" : ""}`}
                      onClick={() => updateField("billingType", type)}
                    >
                      {type === "Paid"
                        ? "Paid Now"
                        : type === "To-Pay"
                          ? "To-Pay (At Delivery)"
                          : type === "TBB"
                            ? "TBB (Monthly Credit)"
                            : type}
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="button"
                className="text-link"
                style={{ marginBottom: showExtras ? 12 : 14 }}
                onClick={() => setShowExtras((prev) => !prev)}
              >
                {showExtras
                  ? "− Hide optional details"
                  : "+ Add Freight, Hamali, or E-Waybill"}
              </button>

              {showExtras && (
                <div className="extras-box">
                  <div className="form-two-col" style={{ marginBottom: 10 }}>
                    <div className="field-group" style={{ marginBottom: 0 }}>
                      <label htmlFor="lr-freight">Freight Charge (₹)</label>
                      <input
                        id="lr-freight"
                        type="number"
                        min={0}
                        placeholder="e.g. 1200"
                        value={form.freight}
                        onChange={(e) => updateField("freight", e.target.value)}
                      />
                    </div>
                    <div className="field-group" style={{ marginBottom: 0 }}>
                      <label htmlFor="lr-hamali">Hamali / Loading (₹)</label>
                      <input
                        id="lr-hamali"
                        type="number"
                        min={0}
                        value={form.hamali}
                        onChange={(e) => updateField("hamali", e.target.value)}
                      />
                    </div>
                  </div>
                  <div className="form-two-col">
                    <div className="field-group" style={{ marginBottom: 0 }}>
                      <label htmlFor="lr-ewb">E-Waybill No. (12-digit)</label>
                      <input
                        id="lr-ewb"
                        type="text"
                        inputMode="numeric"
                        maxLength={12}
                        placeholder="Optional (over ₹50,000)"
                        value={form.ewayBillNumber}
                        onChange={(e) =>
                          updateField("ewayBillNumber", e.target.value.replace(/\D/g, ""))
                        }
                      />
                    </div>
                    <div className="field-group" style={{ marginBottom: 0 }}>
                      <label htmlFor="lr-ewb-valid">E-Waybill Valid Upto</label>
                      <input
                        id="lr-ewb-valid"
                        type="date"
                        value={form.ewayBillValidUpto}
                        onChange={(e) => updateField("ewayBillValidUpto", e.target.value)}
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="fare-summary">
              <span>
                GST ({appConfig.gstRate}): <strong>{formatMoney(totals.gstAmount)}</strong>
              </span>
              <span className="fare-total">
                Total: <strong>{formatMoney(totals.grandTotal)}</strong>
              </span>
            </div>

            {feedback && (
              <div className={`feedback ${feedback.type}`} role="alert">
                {feedback.message}
              </div>
            )}

            <button type="submit" className="primary-btn">
              {editingId ? "Update LR" : "Book LR & Create Slip"}
            </button>
          </form>
        </section>

        {/* Right: Slip Preview + Recent LRs */}
        <div className="lr-right-col">
          {previewLr && (
            <section className="panel-card slip-card" aria-label="LR slip preview">
              <div className="slip-header">
                <div className="slip-org-row">
                  {activeOrg.logoDataUrl ? (
                    <img src={activeOrg.logoDataUrl} alt="" className="logo-thumb-sm" />
                  ) : (
                    <span className="org-logo-mini">{activeOrg.shortCode || "EC"}</span>
                  )}
                  <div>
                    <span className="eyebrow">{activeOrg.orgName}</span>
                    <h3>{previewLr.lrNumber}</h3>
                    <p className="muted">
                      {activeOrg.gstin ? `GSTIN: ${activeOrg.gstin} • ` : ""}
                      {activeOrg.mobile ? `Ph: ${activeOrg.mobile}` : ""}
                      {activeOrg.email ? ` • ${activeOrg.email}` : ""}
                    </p>
                    <p className="sub-text">{activeOrg.address}</p>
                    <p className="muted" style={{ marginTop: 4 }}>
                      Date: {previewLr.date} • Vehicle: {previewLr.vehicleNumber}
                      {previewLr.agentName && previewLr.agentName !== "—"
                        ? ` • Agent: ${previewLr.agentName}`
                        : ""}
                    </p>
                  </div>
                </div>
                <div className="slip-actions">
                  {appConfig.enableQr && (
                    <div className="qr-box" title="Parcel QR">
                      QR
                    </div>
                  )}
                  <button
                    type="button"
                    className="secondary-btn compact-btn"
                    onClick={() => setPrintLr(previewLr)}
                  >
                    Print 2 Copies
                  </button>
                  <button
                    type="button"
                    className="mini-btn"
                    onClick={() => setPreviewLr(null)}
                  >
                    Close
                  </button>
                </div>
              </div>

              <div className="slip-grid">
                <div>
                  <span className="sub-text">From (Sender)</span>
                  <strong>{previewLr.consignerName}</strong>
                  <span className="sub-text">
                    {previewLr.fromCity} • +91 {previewLr.consignerMobile}
                  </span>
                </div>
                <div>
                  <span className="sub-text">To (Receiver)</span>
                  <strong>{previewLr.consigneeName}</strong>
                  <span className="sub-text">
                    {previewLr.toCity} • +91 {previewLr.consigneeMobile}
                  </span>
                </div>
                <div>
                  <span className="sub-text">Cargo</span>
                  <strong>
                    {previewLr.packages} {previewLr.packageType || "Box"} ({previewLr.weightKg || "—"} kg)
                  </strong>
                  <span className="sub-text">
                    Inside: {previewLr.description}
                    {previewLr.ewayBillNumber ? ` • EWB: ${previewLr.ewayBillNumber}` : ""}
                  </span>
                </div>
                <div>
                  <span className="sub-text">Total ({previewLr.billingType})</span>
                  <strong className="text-info">{formatMoney(previewLr.totalAmount)}</strong>
                  <span className="sub-text">
                    Incl. GST {previewLr.gstRate} ({formatMoney(previewLr.gstAmount)})
                  </span>
                </div>
              </div>
            </section>
          )}

          <section className="panel-card" aria-label="LR register">
            <div className="panel-head" style={{ marginBottom: 12 }}>
              <div>
                <h3>Booked LRs ({filteredLrs.length})</h3>
                <p>Tap any status pill to update progress, or open Actions ▾ to edit/print.</p>
              </div>
            </div>

            <div className="list-toolbar">
              <input
                type="search"
                className="search-input"
                placeholder="Search LR no., item, E-Waybill, sender, or vehicle..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
              <select
                aria-label="Filter by status"
                className="filter-select"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <option value="All">All Status</option>
                {lrStatuses.map((status) => (
                  <option key={status} value={status}>
                    {status}
                  </option>
                ))}
              </select>
            </div>

            {filteredLrs.length === 0 ? (
              <div className="empty-state">
                <p>No LRs match your search.</p>
              </div>
            ) : (
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>LR &amp; Route</th>
                      <th>Sender → Receiver</th>
                      <th>Package &amp; Vehicle</th>
                      <th>Total</th>
                      <th>Status</th>
                      <th className="align-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredLrs.map((lr) => (
                      <tr key={lr.id}>
                        <td>
                          <strong className="veh-plate">{lr.lrNumber}</strong>
                          <span className="sub-text">
                            {lr.fromCity} → {lr.toCity}
                          </span>
                          {lr.ewayBillNumber && (
                            <span className="sub-text">EWB: {lr.ewayBillNumber}</span>
                          )}
                        </td>
                        <td>
                          <span>{lr.consignerName}</span>
                          <span className="sub-text">To: {lr.consigneeName}</span>
                        </td>
                        <td>
                          <span>
                            {lr.packages} {lr.packageType || "Box"} • {lr.description}
                          </span>
                          <span className="sub-text">
                            {lr.vehicleNumber || "Unassigned"}
                            {lr.agentName && lr.agentName !== "—" ? ` (${lr.agentName})` : ""}
                          </span>
                        </td>
                        <td>
                          <strong>{formatMoney(lr.totalAmount)}</strong>
                          <span className="sub-text">{lr.billingType}</span>
                        </td>
                        <td>
                          <button
                            type="button"
                            className={`badge-btn ${getStatusClass(lr.status)}`}
                            title="Tap to change status"
                            onClick={() => handleCycleStatus(lr)}
                          >
                            {lr.status}
                          </button>
                        </td>
                        <td className="align-right">
                          <ActionMenu
                            items={[
                              { label: "View Slip", onClick: () => setPreviewLr(lr) },
                              { label: "Print 2 Copies", onClick: () => setPrintLr(lr) },
                              { label: "Edit LR", onClick: () => handleEditLr(lr) },
                              { label: "Next Status", onClick: () => handleCycleStatus(lr) },
                              { label: "Delete", danger: true, onClick: () => handleDelete(lr) },
                            ]}
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      </div>

      {printLr && (
        <LrSlipPrint lr={printLr} activeOrg={activeOrg} onClose={() => setPrintLr(null)} />
      )}
    </section>
  );
}
