import { useEffect, useMemo, useState } from "react";
import ActionMenu from "./ActionMenu.jsx";
import VoucherPrint from "./VoucherPrint.jsx";
import { erpService } from "../services/erpService";

function formatMoney(amount) {
  return `₹${Number(amount || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })}`;
}

export default function VouchersScreen({
  activeOrg,
  appCodes = {},
  aiDraft = null,
  onClearAiDraft,
}) {
  const voucherTypes = useMemo(() => {
    const list = (appCodes.VOUCHER_TYPE || []).map((c) => c.label);
    return list.length > 0 ? list : ["Payment", "Receipt"];
  }, [appCodes]);

  const paymentModes = useMemo(
    () => (appCodes.PAYMENT_MODE || []).map((c) => c.label),
    [appCodes]
  );

  const categoryItems = useMemo(
    () => appCodes.VOUCHER_CATEGORY || [],
    [appCodes]
  );

  const [vouchers, setVouchers] = useState([]);
  const [summary, setSummary] = useState({
    voucher_count: 0,
    total_receipts: 0,
    total_payments: 0,
    net_cash: 0,
  });
  const [suggestions, setSuggestions] = useState({
    pendingChallans: [],
    pendingBills: [],
    uncollectedToPayLrs: [],
  });
  const [nextVoucherPreview, setNextVoucherPreview] = useState("");
  const [vehicles, setVehicles] = useState([]);
  const [partyNames, setPartyNames] = useState([]);
  const [loading, setLoading] = useState(true);

  const [form, setForm] = useState({
    voucherType: "Payment",
    category: "",
    paymentMode: "Cash",
    amount: "",
    date: new Date().toISOString().slice(0, 10),
    partyName: "",
    vehicleNumber: "",
    lrId: null,
    challanId: null,
    billId: null,
    linkedLabel: "",
    narration: "",
  });

  const [typeFilter, setTypeFilter] = useState("All");
  const [searchQuery, setSearchQuery] = useState("");
  const [feedback, setFeedback] = useState(null);
  const [printVoucher, setPrintVoucher] = useState(null);

  async function loadAll() {
    try {
      setLoading(true);
      const [voucherData, vehRows, agentRows, conRows] = await Promise.all([
        erpService.vouchers.list(),
        erpService.vehicles.list().catch(() => []),
        erpService.agents.list().catch(() => []),
        erpService.consigners.list().catch(() => []),
      ]);
      setVouchers(voucherData.vouchers);
      setSummary(voucherData.summary);
      setSuggestions(voucherData.pendingSuggestions);
      setNextVoucherPreview(voucherData.nextVoucherPreview);
      setVehicles(vehRows);
      setPartyNames(
        Array.from(
          new Set([
            ...agentRows.map((a) => a.agentName),
            ...conRows.map((c) => c.name),
          ].filter(Boolean))
        )
      );
    } catch (err) {
      setFeedback({ type: "error", message: err.message });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  useEffect(() => {
    if (!aiDraft) return;
    setForm((prev) => ({
      ...prev,
      voucherType: aiDraft.voucherType || prev.voucherType,
      category: aiDraft.category || prev.category,
      paymentMode: aiDraft.paymentMode || prev.paymentMode,
      amount: aiDraft.amount || prev.amount,
      partyName: aiDraft.partyName || prev.partyName,
      vehicleNumber: aiDraft.vehicleNumber || prev.vehicleNumber,
      lrId: aiDraft.lrId || null,
      challanId: aiDraft.challanId || null,
      billId: aiDraft.billId || null,
      linkedLabel: aiDraft.linkedLabel || "",
      narration: aiDraft.narration || "",
    }));
    setFeedback({
      type: "success",
      message: "Pre-filled from EasyCargo AI. Review and tap Save & Print Voucher.",
    });
    onClearAiDraft?.();
  }, [aiDraft, onClearAiDraft]);

  const filteredCategories = useMemo(() => {
    const matching = categoryItems.filter(
      (c) => !c.extraValue || c.extraValue === form.voucherType
    );
    return (matching.length > 0 ? matching : categoryItems).map((c) => c.label);
  }, [categoryItems, form.voucherType]);

  useEffect(() => {
    setForm((prev) => ({
      ...prev,
      paymentMode: prev.paymentMode || paymentModes[0] || "Cash",
      category:
        prev.category && filteredCategories.includes(prev.category)
          ? prev.category
          : filteredCategories[0] || "",
    }));
  }, [paymentModes, filteredCategories]);

  const filteredVouchers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return vouchers.filter((v) => {
      if (typeFilter !== "All" && v.voucherType !== typeFilter) return false;
      if (!q) return true;
      return (
        v.voucherNumber.toLowerCase().includes(q) ||
        v.partyName.toLowerCase().includes(q) ||
        v.category.toLowerCase().includes(q) ||
        (v.vehicleNumber || "").toLowerCase().includes(q) ||
        (v.challanNumber || "").toLowerCase().includes(q) ||
        (v.billNumber || "").toLowerCase().includes(q) ||
        (v.lrNumber || "").toLowerCase().includes(q)
      );
    });
  }, [vouchers, typeFilter, searchQuery]);

  function resetForm(keepType = form.voucherType) {
    setForm({
      voucherType: keepType,
      category: "",
      paymentMode: paymentModes[0] || "Cash",
      amount: "",
      date: new Date().toISOString().slice(0, 10),
      partyName: "",
      vehicleNumber: "",
      lrId: null,
      challanId: null,
      billId: null,
      linkedLabel: "",
      narration: "",
    });
  }

  // 1-Click Auto-Fill Handlers (No manual typing!)
  function handlePickPendingChallan(ch) {
    setFeedback(null);
    setForm((prev) => ({
      ...prev,
      voucherType: "Payment",
      category:
        categoryItems.find((c) => c.code === "LORRY_BAL")?.label ||
        "Lorry Hire Balance (BLHPV)",
      amount: String(ch.balance),
      partyName: ch.owner_agent_name || ch.driver_name || "Lorry Owner",
      vehicleNumber: ch.vehicle_number || "",
      lrId: null,
      challanId: ch.id,
      billId: null,
      linkedLabel: `Challan ${ch.challan_number} (${ch.from_city} → ${ch.to_city})`,
      narration: `Final lorry hire balance paid for Challan ${ch.challan_number} (${ch.vehicle_number})`,
    }));
  }

  function handlePickPendingBill(bill) {
    setFeedback(null);
    setForm((prev) => ({
      ...prev,
      voucherType: "Receipt",
      category:
        categoryItems.find((c) => c.code === "BILL_RCPT")?.label || "Freight Bill Receipt",
      amount: String(bill.total_amount),
      partyName: bill.party_name,
      vehicleNumber: "",
      lrId: null,
      challanId: null,
      billId: bill.id,
      linkedLabel: `Bill ${bill.bill_number}`,
      narration: `Received against Freight Bill ${bill.bill_number}`,
    }));
  }

  function handlePickToPayLr(lr) {
    setFeedback(null);
    setForm((prev) => ({
      ...prev,
      voucherType: "Receipt",
      category:
        categoryItems.find((c) => c.code === "TOPAY_RCPT")?.label || "To-Pay Collection",
      amount: String(lr.total_amount),
      partyName: lr.consignee_name || lr.consigner_name,
      vehicleNumber: lr.vehicle_number || "",
      lrId: lr.id,
      challanId: null,
      billId: null,
      linkedLabel: `To-Pay LR ${lr.lr_number}`,
      narration: `To-Pay freight collected for LR ${lr.lr_number} (${lr.from_city} → ${lr.to_city})`,
    }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setFeedback(null);

    const amountNum = Number.parseFloat(form.amount);
    if (!form.category) {
      setFeedback({ type: "error", message: "Please pick a Voucher Category." });
      return;
    }
    if (!form.partyName.trim()) {
      setFeedback({ type: "error", message: "Please enter or pick Paid To / Received From." });
      return;
    }
    if (!Number.isFinite(amountNum) || amountNum <= 0) {
      setFeedback({ type: "error", message: "Please enter a valid Amount." });
      return;
    }

    try {
      const created = await erpService.vouchers.create({
        ...form,
        amount: amountNum,
      });
      setPrintVoucher(created);
      setFeedback({
        type: "success",
        message: `Saved ${created.voucherType} Voucher ${created.voucherNumber} (${formatMoney(created.amount)}).`,
      });
      resetForm(form.voucherType);
      await loadAll();
    } catch (err) {
      setFeedback({ type: "error", message: err.message });
    }
  }

  async function handleDelete(v) {
    try {
      await erpService.vouchers.remove(v.id);
      if (printVoucher?.id === v.id) setPrintVoucher(null);
      setFeedback({ type: "success", message: `Removed Voucher ${v.voucherNumber}.` });
      await loadAll();
    } catch (err) {
      setFeedback({ type: "error", message: err.message });
    }
  }

  const totalPendingSuggestions =
    suggestions.pendingChallans.length +
    suggestions.pendingBills.length +
    suggestions.uncollectedToPayLrs.length;

  return (
    <section className="workspace-container" aria-label="Vouchers and daily cashbook">
      <header className="section-header no-print">
        <div>
          <span className="eyebrow">Cashbook &amp; Vouchers • {activeOrg?.orgName || ""}</span>
          <h1>Vouchers &amp; Daily Cashbook</h1>
          <p className="muted">
            Click any pending Challan, Bill, or To-Pay LR below to auto-fill in 1 click, or log a quick expense.
          </p>
        </div>
      </header>

      {/* Daily Cashbook Summary */}
      <div className="stats-strip billing-stats no-print">
        <div className="stat-box">
          <span className="stat-label">Total Receipts (IN)</span>
          <strong className="stat-value text-success">{formatMoney(summary.total_receipts)}</strong>
        </div>
        <div className="stat-box">
          <span className="stat-label">Total Payments (OUT)</span>
          <strong className="stat-value text-warn">{formatMoney(summary.total_payments)}</strong>
        </div>
        <div className="stat-box">
          <span className="stat-label">Net Cashbook Balance</span>
          <strong className="stat-value text-info">{formatMoney(summary.net_cash)}</strong>
        </div>
        <div className="stat-box">
          <span className="stat-label">Next Voucher No.</span>
          <strong className="stat-value">{nextVoucherPreview || "Auto"}</strong>
        </div>
      </div>

      {/* 1-Click Use Existing Data Strip */}
      {totalPendingSuggestions > 0 && (
        <section className="panel-card no-print" style={{ marginBottom: 20 }} aria-label="Quick fill from pending records">
          <div className="panel-head" style={{ marginBottom: 10 }}>
            <div>
              <h3>1-Click Auto-Fill from Existing Records</h3>
              <p>Tap any pending item to fill the voucher and auto-settle it on save.</p>
            </div>
          </div>

          <div className="quick-lr-chips">
            {suggestions.pendingChallans.map((ch) => (
              <button
                key={`ch-${ch.id}`}
                type="button"
                className={`master-pill chip-sm ${form.challanId === ch.id ? "active" : ""}`}
                onClick={() => handlePickPendingChallan(ch)}
              >
                Pay Challan {ch.challan_number} ({ch.vehicle_number}) • {formatMoney(ch.balance)}
              </button>
            ))}

            {suggestions.pendingBills.map((bill) => (
              <button
                key={`bill-${bill.id}`}
                type="button"
                className={`master-pill chip-sm ${form.billId === bill.id ? "active" : ""}`}
                onClick={() => handlePickPendingBill(bill)}
              >
                Receive Bill {bill.bill_number} ({bill.party_name}) • {formatMoney(bill.total_amount)}
              </button>
            ))}

            {suggestions.uncollectedToPayLrs.map((lr) => (
              <button
                key={`lr-${lr.id}`}
                type="button"
                className={`master-pill chip-sm ${form.lrId === lr.id ? "active" : ""}`}
                onClick={() => handlePickToPayLr(lr)}
              >
                Collect To-Pay {lr.lr_number} ({lr.consignee_name}) • {formatMoney(lr.total_amount)}
              </button>
            ))}
          </div>
        </section>
      )}

      <div className="lr-grid no-print">
        {/* Left: Quick Voucher Entry */}
        <section className="panel-card" aria-label="Create voucher">
          <div className="panel-head">
            <div>
              <h3>New Voucher</h3>
              <p>Voucher No. ({nextVoucherPreview || "Auto"}) generates from Application Master.</p>
            </div>
            {form.linkedLabel && (
              <button type="button" className="text-link" onClick={() => resetForm()}>
                Clear Link
              </button>
            )}
          </div>

          {form.linkedLabel && (
            <div className="feedback success" style={{ marginBottom: 12 }}>
              Linked to: <strong>{form.linkedLabel}</strong> (will mark Settled on save)
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate>
            <div className="field-group">
              <label>Voucher Type</label>
              <div className="choice-pills">
                {voucherTypes.map((type) => (
                  <button
                    key={type}
                    type="button"
                    className={`choice-pill ${form.voucherType === type ? "active" : ""}`}
                    onClick={() =>
                      setForm((prev) => ({
                        ...prev,
                        voucherType: type,
                        lrId: null,
                        challanId: null,
                        billId: null,
                        linkedLabel: "",
                      }))
                    }
                  >
                    {type === "Payment" ? "Payment (Cash Out)" : "Receipt (Cash In)"}
                  </button>
                ))}
              </div>
            </div>

            <div className="form-two-col">
              <div className="field-group">
                <label htmlFor="vch-category">Category / Head *</label>
                <select
                  id="vch-category"
                  value={form.category}
                  onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))}
                >
                  {filteredCategories.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div className="field-group">
                <label htmlFor="vch-amount">Amount (₹) *</label>
                <input
                  id="vch-amount"
                  type="number"
                  min={1}
                  placeholder="Enter amount"
                  value={form.amount}
                  onChange={(e) => setForm((p) => ({ ...p, amount: e.target.value }))}
                />
              </div>
            </div>

            <div className="field-group">
              <label htmlFor="vch-party">
                {form.voucherType === "Receipt" ? "Received From *" : "Paid To *"}
              </label>
              <input
                id="vch-party"
                list="voucher-party-list"
                type="text"
                placeholder="Pick Agent / Party or type name"
                value={form.partyName}
                onChange={(e) => setForm((p) => ({ ...p, partyName: e.target.value }))}
              />
              <datalist id="voucher-party-list">
                {partyNames.map((name) => (
                  <option key={name} value={name} />
                ))}
              </datalist>
            </div>

            <div className="form-two-col">
              <div className="field-group">
                <label>Payment Mode</label>
                <select
                  aria-label="Payment mode"
                  value={form.paymentMode}
                  onChange={(e) => setForm((p) => ({ ...p, paymentMode: e.target.value }))}
                >
                  {paymentModes.map((mode) => (
                    <option key={mode} value={mode}>
                      {mode}
                    </option>
                  ))}
                </select>
              </div>

              <div className="field-group">
                <label htmlFor="vch-vehicle">Vehicle No. (Optional)</label>
                <input
                  id="vch-vehicle"
                  list="voucher-vehicle-list"
                  type="text"
                  placeholder="Optional"
                  value={form.vehicleNumber}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, vehicleNumber: e.target.value.toUpperCase() }))
                  }
                />
                <datalist id="voucher-vehicle-list">
                  {vehicles.map((v) => (
                    <option key={v.id} value={v.vehicleNumber} />
                  ))}
                </datalist>
              </div>
            </div>

            <div className="form-two-col">
              <div className="field-group">
                <label htmlFor="vch-date">Voucher Date</label>
                <input
                  id="vch-date"
                  type="date"
                  value={form.date}
                  onChange={(e) => setForm((p) => ({ ...p, date: e.target.value }))}
                />
              </div>
              <div className="field-group">
                <label htmlFor="vch-narration">Remark (Optional)</label>
                <input
                  id="vch-narration"
                  type="text"
                  placeholder="Short note"
                  value={form.narration}
                  onChange={(e) => setForm((p) => ({ ...p, narration: e.target.value }))}
                />
              </div>
            </div>

            {feedback && (
              <div className={`feedback ${feedback.type}`} role="alert">
                {feedback.message}
              </div>
            )}

            <button type="submit" className="primary-btn">
              Save &amp; Print Voucher
            </button>
          </form>
        </section>

        {/* Right: Voucher Register */}
        <section className="panel-card" aria-label="Voucher register">
          <div className="list-toolbar">
            <input
              type="search"
              className="search-input"
              placeholder="Search voucher no., party, category, vehicle, bill..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            <select
              aria-label="Filter by voucher type"
              className="filter-select"
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
            >
              <option value="All">All Vouchers</option>
              {voucherTypes.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </select>
          </div>

          {loading ? (
            <div className="empty-state">
              <p>Loading vouchers...</p>
            </div>
          ) : filteredVouchers.length === 0 ? (
            <div className="empty-state">
              <p>No vouchers recorded yet.</p>
            </div>
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Voucher &amp; Date</th>
                    <th>Party &amp; Category</th>
                    <th>Mode &amp; Link</th>
                    <th>Amount</th>
                    <th className="align-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredVouchers.map((v) => (
                    <tr key={v.id}>
                      <td>
                        <strong className="veh-plate">{v.voucherNumber}</strong>
                        <span className="sub-text">{v.date}</span>
                      </td>
                      <td>
                        <strong>{v.partyName}</strong>
                        <span className="sub-text">{v.category}</span>
                      </td>
                      <td>
                        <span
                          className={`badge-btn ${
                            v.voucherType === "Receipt" ? "badge-active" : "badge-maint"
                          }`}
                        >
                          {v.voucherType} • {v.paymentMode}
                        </span>
                        <span className="sub-text">
                          {v.challanNumber
                            ? `Challan ${v.challanNumber}`
                            : v.billNumber
                              ? `Bill ${v.billNumber}`
                              : v.lrNumber
                                ? `LR ${v.lrNumber}`
                                : v.vehicleNumber || "—"}
                        </span>
                      </td>
                      <td>
                        <strong>{formatMoney(v.amount)}</strong>
                      </td>
                      <td className="align-right">
                        <ActionMenu
                          items={[
                            { label: "Print Voucher", onClick: () => setPrintVoucher(v) },
                            { label: "Delete", danger: true, onClick: () => handleDelete(v) },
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

      {printVoucher && (
        <VoucherPrint
          voucher={printVoucher}
          activeOrg={activeOrg}
          onClose={() => setPrintVoucher(null)}
        />
      )}
    </section>
  );
}
