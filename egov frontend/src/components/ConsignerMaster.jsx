import { useEffect, useMemo, useState } from "react";
import ActionMenu from "./ActionMenu.jsx";
import { erpService } from "../services/erpService";

export default function ConsignerMaster({ appCodes = {} }) {
  const billingOptions = useMemo(
    () => (appCodes.BILLING_TYPE || []).map((c) => c.label),
    [appCodes]
  );
  const statusOptions = useMemo(
    () => (appCodes.USER_STATUS || []).map((c) => c.label),
    [appCodes]
  );

  const emptyForm = useMemo(
    () => ({
      name: "",
      mobile: "",
      billingType: billingOptions[0] || "",
      gstin: "",
      city: "",
      address: "",
      status: statusOptions[0] || "Active",
    }),
    [billingOptions, statusOptions]
  );

  const [consigners, setConsigners] = useState([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [billingFilter, setBillingFilter] = useState("All");
  const [feedback, setFeedback] = useState(null);

  async function loadAll() {
    try {
      setLoading(true);
      setConsigners(await erpService.consigners.list());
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
    if (!form.billingType && billingOptions.length > 0) {
      setForm((prev) => ({ ...prev, billingType: billingOptions[0] }));
    }
  }, [billingOptions, form.billingType]);

  const stats = useMemo(() => {
    const active = consigners.filter((c) => c.status === "Active").length;
    const tbb = consigners.filter((c) => c.billingType === "TBB").length;
    return { total: consigners.length, active, tbb };
  }, [consigners]);

  const filteredConsigners = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return consigners.filter((item) => {
      const matchesBilling = billingFilter === "All" || item.billingType === billingFilter;
      if (!matchesBilling) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        (item.mobile || "").includes(q) ||
        (item.city || "").toLowerCase().includes(q) ||
        (item.gstin || "").toLowerCase().includes(q)
      );
    });
  }, [consigners, searchQuery, billingFilter]);

  function updateField(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  function closeForm() {
    setForm(emptyForm);
    setEditingId(null);
    setShowForm(false);
  }

  function openNewForm() {
    setFeedback(null);
    setForm(emptyForm);
    setEditingId(null);
    setShowForm(true);
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setFeedback(null);

    const trimmedName = form.name.trim();
    if (trimmedName.length < 2) {
      setFeedback({ type: "error", message: "Please enter a valid Sender / Consigner Name." });
      return;
    }

    const mobile = form.mobile.replace(/\D/g, "");
    if (mobile.length !== 10) {
      setFeedback({ type: "error", message: "Please enter a valid 10-digit Mobile Number." });
      return;
    }

    const gstin = form.gstin.trim().toUpperCase();
    if (gstin && !/^[0-9A-Z]{15}$/.test(gstin)) {
      setFeedback({ type: "error", message: "GSTIN must be 15 characters (or leave blank)." });
      return;
    }

    const payload = {
      name: trimmedName,
      mobile,
      billingType: form.billingType || billingOptions[0] || "",
      gstin: gstin || null,
      city: form.city.trim() || null,
      address: form.address.trim() || null,
      status: form.status || statusOptions[0] || "Active",
    };

    try {
      if (editingId) {
        await erpService.consigners.update(editingId, payload);
        setFeedback({ type: "success", message: `Updated ${trimmedName}.` });
      } else {
        await erpService.consigners.create(payload);
        setFeedback({ type: "success", message: `Added ${trimmedName}.` });
      }
      closeForm();
      await loadAll();
    } catch (err) {
      setFeedback({ type: "error", message: err.message });
    }
  }

  function handleEdit(consigner) {
    setFeedback(null);
    setEditingId(consigner.id);
    setShowForm(true);
    setForm({
      name: consigner.name,
      mobile: consigner.mobile || "",
      billingType: consigner.billingType || billingOptions[0] || "",
      gstin: consigner.gstin || "",
      city: consigner.city || "",
      address: consigner.address || "",
      status: consigner.status || "Active",
    });
  }

  async function handleDelete(consigner) {
    try {
      await erpService.consigners.remove(consigner.id);
      if (editingId === consigner.id) closeForm();
      setFeedback({ type: "success", message: `Removed ${consigner.name}.` });
      await loadAll();
    } catch (err) {
      setFeedback({ type: "error", message: err.message });
    }
  }

  async function handleToggleStatus(consigner) {
    const nextStatus = consigner.status === "Active" ? "Inactive" : "Active";
    try {
      await erpService.consigners.update(consigner.id, { ...consigner, status: nextStatus });
      await loadAll();
    } catch (err) {
      setFeedback({ type: "error", message: err.message });
    }
  }

  return (
    <div className="master-content">
      {feedback && !showForm && (
        <div className={`feedback ${feedback.type}`} role="alert">
          {feedback.message}
        </div>
      )}

      {showForm && (
        <section className="panel-card focus-form-card" aria-label="Consigner form">
          <div className="panel-head">
            <div>
              <h3>{editingId ? "Edit Sender (Consigner)" : "Add New Sender (Consigner)"}</h3>
              <p>Saved senders auto-fill during LR booking in 1 click.</p>
            </div>
            <button type="button" className="secondary-btn compact-btn" onClick={closeForm}>
              Cancel
            </button>
          </div>

          <form onSubmit={handleSubmit} noValidate>
            <div className="form-three-col">
              <div className="field-group">
                <label htmlFor="con-name">Sender / Company Name *</label>
                <input
                  id="con-name"
                  type="text"
                  placeholder="Enter sender company name"
                  value={form.name}
                  onChange={(e) => updateField("name", e.target.value)}
                />
              </div>

              <div className="field-group">
                <label htmlFor="con-mobile">Mobile Number *</label>
                <input
                  id="con-mobile"
                  type="tel"
                  inputMode="numeric"
                  maxLength={10}
                  placeholder="10-digit mobile"
                  value={form.mobile}
                  onChange={(e) => updateField("mobile", e.target.value.replace(/\D/g, ""))}
                />
              </div>

              <div className="field-group">
                <label htmlFor="con-billing">Default Payment</label>
                <select
                  id="con-billing"
                  value={form.billingType}
                  onChange={(e) => updateField("billingType", e.target.value)}
                >
                  {billingOptions.length === 0 && (
                    <option value="">Configure BILLING_TYPE in App Master</option>
                  )}
                  {billingOptions.map((type) => (
                    <option key={type} value={type}>
                      {type}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="form-three-col">
              <div className="field-group">
                <label htmlFor="con-city">City / Hub</label>
                <input
                  id="con-city"
                  type="text"
                  placeholder="City or hub"
                  value={form.city}
                  onChange={(e) => updateField("city", e.target.value)}
                />
              </div>

              <div className="field-group">
                <label htmlFor="con-gstin">GSTIN (Optional)</label>
                <input
                  id="con-gstin"
                  type="text"
                  maxLength={15}
                  placeholder="15-char GSTIN"
                  value={form.gstin}
                  onChange={(e) => updateField("gstin", e.target.value.toUpperCase())}
                />
              </div>

              <div className="field-group">
                <label htmlFor="con-address">Pickup Address (Optional)</label>
                <input
                  id="con-address"
                  type="text"
                  placeholder="Area / Street"
                  value={form.address}
                  onChange={(e) => updateField("address", e.target.value)}
                />
              </div>
            </div>

            <div className="form-two-col">
              <div className="field-group">
                <label htmlFor="con-status">Status</label>
                <select
                  id="con-status"
                  value={form.status}
                  onChange={(e) => updateField("status", e.target.value)}
                >
                  {statusOptions.map((status) => (
                    <option key={status} value={status}>
                      {status}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field-group" style={{ display: "flex", alignItems: "flex-end" }}>
                <button type="submit" className="primary-btn">
                  {editingId ? "Save Changes" : "Save Sender"}
                </button>
              </div>
            </div>

            {feedback && (
              <div className={`feedback ${feedback.type}`} role="alert">
                {feedback.message}
              </div>
            )}
          </form>
        </section>
      )}

      <section className="panel-card" aria-label="Consigner list">
        <div className="list-toolbar">
          <input
            type="search"
            className="search-input"
            placeholder="Search sender name, mobile, city, or GSTIN..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
          <select
            aria-label="Filter by billing type"
            className="filter-select"
            value={billingFilter}
            onChange={(e) => setBillingFilter(e.target.value)}
          >
            <option value="All">All Payment Modes</option>
            {billingOptions.map((type) => (
              <option key={type} value={type}>
                {type}
              </option>
            ))}
          </select>
          {!showForm && (
            <button type="button" className="primary-btn inline-primary" onClick={openNewForm}>
              + Add Sender
            </button>
          )}
        </div>

        {loading ? (
          <div className="empty-state">
            <p>Loading consigners...</p>
          </div>
        ) : filteredConsigners.length === 0 ? (
          <div className="empty-state">
            <p>No senders found in Master.</p>
          </div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Sender (Consigner)</th>
                  <th>City &amp; GSTIN</th>
                  <th>Payment</th>
                  <th>Status</th>
                  <th className="align-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredConsigners.map((consigner) => (
                  <tr key={consigner.id}>
                    <td>
                      <strong className="veh-plate">{consigner.name}</strong>
                      <span className="sub-text">+91 {consigner.mobile}</span>
                    </td>
                    <td>
                      <span>{consigner.city || "—"}</span>
                      <span className="sub-text">
                        {consigner.gstin || consigner.address || "No GSTIN"}
                      </span>
                    </td>
                    <td>
                      <span className="billing-pill">{consigner.billingType}</span>
                    </td>
                    <td>
                      <button
                        type="button"
                        className={`badge-btn ${
                          consigner.status === "Active" ? "badge-active" : "badge-maint"
                        }`}
                        title="Tap to switch status"
                        onClick={() => handleToggleStatus(consigner)}
                      >
                        {consigner.status}
                      </button>
                    </td>
                    <td className="align-right">
                      <ActionMenu
                        items={[
                          { label: "Edit", onClick: () => handleEdit(consigner) },
                          {
                            label: consigner.status === "Active" ? "Mark Inactive" : "Mark Active",
                            onClick: () => handleToggleStatus(consigner),
                          },
                          { label: "Delete", danger: true, onClick: () => handleDelete(consigner) },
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
  );
}
