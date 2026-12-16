import { useEffect, useMemo, useState } from "react";
import ActionMenu from "./ActionMenu.jsx";
import { erpService, getStoredOrgId, setStoredOrgId } from "../services/erpService";

const EMPTY_FORM = {
  orgName: "",
  shortCode: "",
  logoDataUrl: "",
  address: "",
  gstin: "",
  panNo: "",
  mobile: "",
  email: "",
  jurisdiction: "",
  accountName: "",
  bankName: "",
  bankAddress: "",
  ifscCode: "",
  accountNo: "",
};

export default function OrganisationMaster({ activeOrg: activeOrgProp, onOrgChange }) {
  const [orgs, setOrgs] = useState([]);
  const [activeOrgId, setActiveOrgId] = useState(() => activeOrgProp?.id || Number(getStoredOrgId()) || null);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [feedback, setFeedback] = useState(null);

  async function loadAll() {
    try {
      setLoading(true);
      const list = await erpService.organisations.list();
      setOrgs(list);
      const current = Number(getStoredOrgId()) || activeOrgProp?.id || list[0]?.id || null;
      setActiveOrgId(current);
    } catch (err) {
      setFeedback({ type: "error", message: err.message });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  const activeOrg = useMemo(
    () => orgs.find((o) => Number(o.id) === Number(activeOrgId)) || orgs[0] || null,
    [orgs, activeOrgId]
  );

  const filteredOrgs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return orgs;
    return orgs.filter(
      (o) =>
        o.orgName.toLowerCase().includes(q) ||
        (o.shortCode || "").toLowerCase().includes(q) ||
        (o.gstin || "").toLowerCase().includes(q) ||
        (o.address || "").toLowerCase().includes(q)
    );
  }, [orgs, searchQuery]);

  function updateField(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  function handleLogoUpload(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    if (file.size > 500 * 1024) {
      setFeedback({ type: "error", message: "Logo image must be under 500 KB." });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        updateField("logoDataUrl", reader.result);
      }
    };
    reader.readAsDataURL(file);
  }

  function openNewForm() {
    setFeedback(null);
    setForm(EMPTY_FORM);
    setEditingId(null);
    setShowForm(true);
  }

  function closeForm() {
    setForm(EMPTY_FORM);
    setEditingId(null);
    setShowForm(false);
  }

  function handleActivate(org) {
    setActiveOrgId(org.id);
    setStoredOrgId(org.id);
    onOrgChange?.(org.id);
    setFeedback({
      type: "success",
      message: `Switched active organisation to "${org.orgName}". All bills, LR slips, and Challans now use this branding.`,
    });
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setFeedback(null);

    const orgName = form.orgName.trim();
    const address = form.address.trim();
    const mobile = form.mobile.trim();
    const gstin = form.gstin.trim().toUpperCase();

    if (orgName.length < 2) {
      setFeedback({ type: "error", message: "Please enter Organisation Name." });
      return;
    }
    if (address.length < 4) {
      setFeedback({ type: "error", message: "Please enter Office Address." });
      return;
    }
    if (mobile.replace(/\D/g, "").length < 8) {
      setFeedback({ type: "error", message: "Please enter a valid Mobile / Phone Number." });
      return;
    }
    if (gstin && !/^[0-9A-Z]{15}$/.test(gstin)) {
      setFeedback({
        type: "error",
        message: "GST Number must be 15 alphanumeric characters (or leave blank).",
      });
      return;
    }

    const derivedCode =
      form.shortCode.trim().toUpperCase() ||
      orgName
        .split(/\s+/)
        .slice(0, 3)
        .map((w) => w[0]?.toUpperCase() || "")
        .join("");

    const derivedPan =
      form.panNo.trim().toUpperCase() ||
      (gstin.length >= 12 ? gstin.slice(2, 12) : "");

    const payload = {
      orgName,
      shortCode: derivedCode,
      logoDataUrl: form.logoDataUrl || "",
      address,
      gstin,
      panNo: derivedPan,
      mobile,
      email: form.email.trim(),
      jurisdiction: form.jurisdiction.trim() || "Local",
      accountName: form.accountName.trim() || orgName.toUpperCase(),
      bankName: form.bankName.trim(),
      bankAddress: form.bankAddress.trim(),
      ifscCode: form.ifscCode.trim().toUpperCase(),
      accountNo: form.accountNo.trim(),
    };

    try {
      if (editingId) {
        const updated = await erpService.organisations.update(editingId, payload);
        setFeedback({ type: "success", message: `Updated "${updated.orgName}".` });
        await loadAll();
        onOrgChange?.(activeOrgId || updated.id);
      } else {
        const created = await erpService.organisations.create(payload);
        setActiveOrgId(created.id);
        setStoredOrgId(created.id);
        setFeedback({
          type: "success",
          message: `Created "${created.orgName}" and set as active organisation.`,
        });
        await loadAll();
        onOrgChange?.(created.id);
      }
      closeForm();
    } catch (err) {
      setFeedback({ type: "error", message: err.message });
    }
  }

  function handleEdit(org) {
    setFeedback(null);
    setEditingId(org.id);
    setShowForm(true);
    setForm({
      orgName: org.orgName,
      shortCode: org.shortCode || "",
      logoDataUrl: org.logoDataUrl || "",
      address: org.address || "",
      gstin: org.gstin || "",
      panNo: org.panNo || "",
      mobile: org.mobile || "",
      email: org.email || "",
      jurisdiction: org.jurisdiction || "",
      accountName: org.accountName || "",
      bankName: org.bankName || "",
      bankAddress: org.bankAddress || "",
      ifscCode: org.ifscCode || "",
      accountNo: org.accountNo || "",
    });
  }

  async function handleDelete(org) {
    if (Number(org.id) === Number(activeOrg?.id)) {
      setFeedback({
        type: "error",
        message: "Switch to another organisation before deleting the active one.",
      });
      return;
    }
    try {
      await erpService.organisations.remove(org.id);
      if (editingId === org.id) closeForm();
      setFeedback({ type: "success", message: `Removed "${org.orgName}".` });
      await loadAll();
    } catch (err) {
      setFeedback({ type: "error", message: err.message });
    }
  }

  return (
    <div className="master-content">
      {activeOrg && (
        <section className="panel-card org-active-banner" aria-label="Active organisation">
          <div className="org-banner-left">
            <div className="org-logo-preview">
              {activeOrg.logoDataUrl ? (
                <img src={activeOrg.logoDataUrl} alt={`${activeOrg.orgName} logo`} />
              ) : (
                <span>{activeOrg.shortCode || "ORG"}</span>
              )}
            </div>
            <div>
              <span className="status-pill">Active on Bills, LR Slips &amp; Challans</span>
              <h2 style={{ margin: "0 0 4px", fontSize: "1.2rem" }}>{activeOrg.orgName}</h2>
              <p className="sub-text">{activeOrg.address}</p>
              <p className="sub-text">
                GSTIN: <strong>{activeOrg.gstin || "N/A"}</strong> • Mobile:{" "}
                <strong>{activeOrg.mobile}</strong>
                {activeOrg.email ? ` • Email: ${activeOrg.email}` : ""}
              </p>
            </div>
          </div>

          <button
            type="button"
            className="secondary-btn compact-btn"
            onClick={() => handleEdit(activeOrg)}
          >
            Edit Active Org
          </button>
        </section>
      )}

      {feedback && !showForm && (
        <div className={`feedback ${feedback.type}`} role="alert">
          {feedback.message}
        </div>
      )}

      {showForm && (
        <section className="panel-card focus-form-card" aria-label="Organisation form">
          <div className="panel-head">
            <div>
              <h3>{editingId ? "Edit Organisation" : "Create New Organisation"}</h3>
              <p>Create company details once — displays on every bill, LR slip, and challan.</p>
            </div>
            <button type="button" className="secondary-btn compact-btn" onClick={closeForm}>
              Cancel
            </button>
          </div>

          <form onSubmit={handleSubmit} noValidate>
            <div className="form-three-col">
              <div className="field-group">
                <label htmlFor="org-name">Organisation Name *</label>
                <input
                  id="org-name"
                  type="text"
                  placeholder="Enter company name"
                  value={form.orgName}
                  onChange={(e) => updateField("orgName", e.target.value)}
                />
              </div>

              <div className="field-group">
                <label htmlFor="org-code">Short Code</label>
                <input
                  id="org-code"
                  type="text"
                  maxLength={8}
                  placeholder="e.g. KTC"
                  value={form.shortCode}
                  onChange={(e) => updateField("shortCode", e.target.value.toUpperCase())}
                />
              </div>

              <div className="field-group">
                <label htmlFor="org-gstin">GST Number</label>
                <input
                  id="org-gstin"
                  type="text"
                  maxLength={15}
                  placeholder="15-char GSTIN"
                  value={form.gstin}
                  onChange={(e) => updateField("gstin", e.target.value.toUpperCase())}
                />
              </div>
            </div>

            <div className="form-three-col">
              <div className="field-group">
                <label htmlFor="org-mobile">Mobile / Phone Number *</label>
                <input
                  id="org-mobile"
                  type="text"
                  placeholder="Phone or mobile number"
                  value={form.mobile}
                  onChange={(e) => updateField("mobile", e.target.value)}
                />
              </div>

              <div className="field-group">
                <label htmlFor="org-email">Email Address</label>
                <input
                  id="org-email"
                  type="email"
                  placeholder="Company email"
                  value={form.email}
                  onChange={(e) => updateField("email", e.target.value)}
                />
              </div>

              <div className="field-group">
                <label htmlFor="org-jurisdiction">Jurisdiction City</label>
                <input
                  id="org-jurisdiction"
                  type="text"
                  placeholder="Jurisdiction city"
                  value={form.jurisdiction}
                  onChange={(e) => updateField("jurisdiction", e.target.value)}
                />
              </div>
            </div>

            <div className="form-two-col">
              <div className="field-group">
                <label htmlFor="org-pan">PAN Number</label>
                <input
                  id="org-pan"
                  type="text"
                  maxLength={10}
                  placeholder="Auto from GSTIN or type PAN"
                  value={form.panNo}
                  onChange={(e) => updateField("panNo", e.target.value.toUpperCase())}
                />
              </div>
              <div className="field-group">
                <label htmlFor="org-address">Office Address *</label>
                <input
                  id="org-address"
                  type="text"
                  placeholder="Full address for bills and challans"
                  value={form.address}
                  onChange={(e) => updateField("address", e.target.value)}
                />
              </div>
            </div>

            <div className="extras-box">
              <div className="field-group" style={{ marginBottom: 10 }}>
                <strong style={{ fontSize: "0.86rem" }}>Bank Account Details (Printed on Bills)</strong>
              </div>
              <div className="form-three-col">
                <div className="field-group">
                  <label htmlFor="org-acc-name">Account Name</label>
                  <input
                    id="org-acc-name"
                    type="text"
                    value={form.accountName}
                    onChange={(e) => updateField("accountName", e.target.value)}
                  />
                </div>
                <div className="field-group">
                  <label htmlFor="org-bank-name">Bank Name</label>
                  <input
                    id="org-bank-name"
                    type="text"
                    value={form.bankName}
                    onChange={(e) => updateField("bankName", e.target.value)}
                  />
                </div>
                <div className="field-group">
                  <label htmlFor="org-acc-no">Account Number</label>
                  <input
                    id="org-acc-no"
                    type="text"
                    value={form.accountNo}
                    onChange={(e) => updateField("accountNo", e.target.value)}
                  />
                </div>
              </div>
              <div className="form-two-col">
                <div className="field-group" style={{ marginBottom: 0 }}>
                  <label htmlFor="org-ifsc">IFSC Code</label>
                  <input
                    id="org-ifsc"
                    type="text"
                    maxLength={11}
                    value={form.ifscCode}
                    onChange={(e) => updateField("ifscCode", e.target.value.toUpperCase())}
                  />
                </div>
                <div className="field-group" style={{ marginBottom: 0 }}>
                  <label htmlFor="org-bank-addr">Bank Branch Address</label>
                  <input
                    id="org-bank-addr"
                    type="text"
                    value={form.bankAddress}
                    onChange={(e) => updateField("bankAddress", e.target.value)}
                  />
                </div>
              </div>
            </div>

            <div className="field-group">
              <label htmlFor="org-logo">Company Logo (Image)</label>
              <div className="logo-upload-row">
                <input
                  id="org-logo"
                  type="file"
                  accept="image/*"
                  className="file-input"
                  onChange={handleLogoUpload}
                />
                {form.logoDataUrl && (
                  <button
                    type="button"
                    className="mini-btn danger"
                    onClick={() => updateField("logoDataUrl", "")}
                  >
                    Remove
                  </button>
                )}
              </div>
            </div>

            {form.logoDataUrl && (
              <div className="logo-preview-strip">
                <span className="sub-text">Logo Preview:</span>
                <img src={form.logoDataUrl} alt="Logo preview" className="logo-thumb-sm" />
              </div>
            )}

            {feedback && (
              <div className={`feedback ${feedback.type}`} role="alert">
                {feedback.message}
              </div>
            )}

            <button type="submit" className="primary-btn inline-primary">
              {editingId ? "Save Organisation" : "Create & Activate Organisation"}
            </button>
          </form>
        </section>
      )}

      <section className="panel-card" aria-label="Organisations list">
        <div className="list-toolbar">
          <input
            type="search"
            className="search-input"
            placeholder="Search organisation name, code, GSTIN, or address..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
          {!showForm && (
            <button type="button" className="primary-btn inline-primary" onClick={openNewForm}>
              + Create Organisation
            </button>
          )}
        </div>

        {loading ? (
          <div className="empty-state">
            <p>Loading organisations...</p>
          </div>
        ) : filteredOrgs.length === 0 ? (
          <div className="empty-state">
            <p>No organisations found.</p>
          </div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Logo &amp; Organisation</th>
                  <th>GST &amp; Contact</th>
                  <th>Address</th>
                  <th>Status</th>
                  <th className="align-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredOrgs.map((org) => {
                  const isActive = Number(org.id) === Number(activeOrg?.id);
                  return (
                    <tr key={org.id}>
                      <td>
                        <div className="org-cell">
                          <div className="org-logo-mini">
                            {org.logoDataUrl ? (
                              <img src={org.logoDataUrl} alt="" />
                            ) : (
                              <span>{org.shortCode}</span>
                            )}
                          </div>
                          <div>
                            <strong className="veh-plate">{org.orgName}</strong>
                            <span className="sub-text">
                              Code: {org.shortCode} • Jurisdiction: {org.jurisdiction || "Local"}
                            </span>
                          </div>
                        </div>
                      </td>
                      <td>
                        <span>{org.gstin || "No GSTIN"}</span>
                        <span className="sub-text">
                          {org.mobile}
                          {org.email ? ` • ${org.email}` : ""}
                        </span>
                      </td>
                      <td>
                        <span className="sub-text" style={{ color: "var(--text)" }}>
                          {org.address}
                        </span>
                      </td>
                      <td>
                        <span className={`badge-btn ${isActive ? "badge-active" : "badge-maint"}`}>
                          {isActive ? "Active" : "Standby"}
                        </span>
                      </td>
                      <td className="align-right">
                        <ActionMenu
                          items={[
                            {
                              label: "Set Active",
                              hidden: isActive,
                              onClick: () => handleActivate(org),
                            },
                            { label: "Edit", onClick: () => handleEdit(org) },
                            { label: "Delete", danger: true, onClick: () => handleDelete(org) },
                          ]}
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
