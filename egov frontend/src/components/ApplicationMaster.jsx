import { useEffect, useMemo, useState } from "react";
import ActionMenu from "./ActionMenu.jsx";
import { erpService } from "../services/erpService";

const CODE_CATEGORIES = [
  "PACKAGE_TYPE",
  "BILLING_TYPE",
  "GST_RATE",
  "LR_STATUS",
  "BRANCH",
  "VEHICLE_OWNERSHIP",
  "MODULE_CATEGORY",
  "POPULAR_ROUTE",
  "USER_STATUS",
  "VOUCHER_TYPE",
  "PAYMENT_MODE",
  "VOUCHER_CATEGORY",
];

const EMPTY_CODE_FORM = {
  category: "PACKAGE_TYPE",
  code: "",
  label: "",
  extraValue: "",
  sortOrder: 1,
  isActive: true,
};

const EMPTY_MODULE = {
  code: "",
  name: "",
  category: "",
  route: "",
  status: "Active",
};

export default function ApplicationMaster({ activeOrg, appCodes = {}, onRefreshWorkspace }) {
  const [subTab, setSubTab] = useState("settings");
  const [config, setConfig] = useState({
    appCode: "",
    lrPrefix: "",
    nextLrNumber: "1001",
    billPrefix: "",
    nextBillNumber: "1001",
    voucherPrefix: "",
    nextVoucherNumber: "101",
    defaultBilling: "",
    gstRate: "5%",
    enableQr: true,
    enableWhatsapp: true,
  });
  const [configFeedback, setConfigFeedback] = useState(null);

  const [codesList, setCodesList] = useState([]);
  const [codeForm, setCodeForm] = useState(EMPTY_CODE_FORM);
  const [editingCodeId, setEditingCodeId] = useState(null);
  const [showCodeForm, setShowCodeForm] = useState(false);
  const [codeCatFilter, setCodeCatFilter] = useState("ALL");
  const [codeSearch, setCodeSearch] = useState("");
  const [codeFeedback, setCodeFeedback] = useState(null);

  const [modules, setModules] = useState([]);
  const [moduleForm, setModuleForm] = useState(EMPTY_MODULE);
  const [editingModuleId, setEditingModuleId] = useState(null);
  const [showModuleForm, setShowModuleForm] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [moduleFeedback, setModuleFeedback] = useState(null);

  const billingOptions = useMemo(
    () => (appCodes.BILLING_TYPE || []).map((c) => c.label),
    [appCodes]
  );
  const gstOptions = useMemo(
    () => (appCodes.GST_RATE || []).map((c) => c.label),
    [appCodes]
  );
  const moduleCategories = useMemo(
    () => (appCodes.MODULE_CATEGORY || []).map((c) => c.label),
    [appCodes]
  );

  async function loadAll() {
    const [cfg, codes, mods] = await Promise.all([
      erpService.appConfig.get().catch(() => null),
      erpService.appCodes.list().catch(() => []),
      erpService.appModules.list().catch(() => []),
    ]);
    if (cfg) setConfig(cfg);
    setCodesList(codes);
    setModules(mods);
  }

  useEffect(() => {
    loadAll();
  }, [activeOrg?.id]);

  useEffect(() => {
    if (!moduleForm.category && moduleCategories.length > 0) {
      setModuleForm((prev) => ({ ...prev, category: moduleCategories[0] }));
    }
  }, [moduleCategories, moduleForm.category]);

  const availableCategories = useMemo(() => {
    const set = new Set([...CODE_CATEGORIES, ...codesList.map((c) => c.category)]);
    return [...set];
  }, [codesList]);

  const filteredCodes = useMemo(() => {
    const q = codeSearch.trim().toLowerCase();
    return codesList.filter((item) => {
      if (codeCatFilter !== "ALL" && item.category !== codeCatFilter) return false;
      if (!q) return true;
      return (
        item.category.toLowerCase().includes(q) ||
        item.code.toLowerCase().includes(q) ||
        item.label.toLowerCase().includes(q)
      );
    });
  }, [codesList, codeCatFilter, codeSearch]);

  const filteredModules = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return modules.filter((item) => {
      const matchesCategory = categoryFilter === "All" || item.category === categoryFilter;
      if (!matchesCategory) return false;
      if (!q) return true;
      return (
        item.code.toLowerCase().includes(q) ||
        item.name.toLowerCase().includes(q) ||
        item.route.toLowerCase().includes(q)
      );
    });
  }, [modules, searchQuery, categoryFilter]);

  function updateConfig(field, value) {
    setConfig((prev) => ({ ...prev, [field]: value }));
  }

  async function handleSaveConfig(event) {
    event.preventDefault();
    setConfigFeedback(null);

    if (!config.appCode.trim()) {
      setConfigFeedback({ type: "error", message: "App Code is required." });
      return;
    }
    if (!/^\d+$/.test(String(config.nextLrNumber).trim())) {
      setConfigFeedback({ type: "error", message: "Next LR Number must be digits only." });
      return;
    }
    if (!/^\d+$/.test(String(config.nextBillNumber).trim())) {
      setConfigFeedback({ type: "error", message: "Next Bill Number must be digits only." });
      return;
    }

    try {
      const saved = await erpService.appConfig.save({
        ...config,
        appCode: config.appCode.trim().toUpperCase(),
        lrPrefix: config.lrPrefix.trim().toUpperCase(),
        billPrefix: config.billPrefix.trim().toUpperCase(),
        voucherPrefix: (config.voucherPrefix || "VCH/").trim().toUpperCase(),
      });
      setConfig(saved);
      setConfigFeedback({ type: "success", message: "Application settings saved to database." });
      onRefreshWorkspace?.();
    } catch (err) {
      setConfigFeedback({ type: "error", message: err.message });
    }
  }

  // ---- Application Codes CRUD ----
  function openNewCodeForm() {
    setCodeFeedback(null);
    setEditingCodeId(null);
    setCodeForm({
      ...EMPTY_CODE_FORM,
      category: codeCatFilter !== "ALL" ? codeCatFilter : "PACKAGE_TYPE",
    });
    setShowCodeForm(true);
  }

  function closeCodeForm() {
    setCodeForm(EMPTY_CODE_FORM);
    setEditingCodeId(null);
    setShowCodeForm(false);
  }

  async function handleCodeSubmit(event) {
    event.preventDefault();
    setCodeFeedback(null);
    if (!codeForm.category.trim() || !codeForm.code.trim() || !codeForm.label.trim()) {
      setCodeFeedback({ type: "error", message: "Category, Code, and Label are required." });
      return;
    }

    try {
      if (editingCodeId) {
        await erpService.appCodes.update(editingCodeId, codeForm);
        setCodeFeedback({ type: "success", message: `Updated ${codeForm.label}.` });
      } else {
        await erpService.appCodes.create(codeForm);
        setCodeFeedback({ type: "success", message: `Added ${codeForm.label}.` });
      }
      closeCodeForm();
      await loadAll();
      onRefreshWorkspace?.();
    } catch (err) {
      setCodeFeedback({ type: "error", message: err.message });
    }
  }

  function handleEditCode(item) {
    setCodeFeedback(null);
    setEditingCodeId(item.id);
    setCodeForm({
      category: item.category,
      code: item.code,
      label: item.label,
      extraValue: item.extraValue || "",
      sortOrder: item.sortOrder,
      isActive: item.isActive,
    });
    setShowCodeForm(true);
  }

  async function handleToggleCodeActive(item) {
    try {
      await erpService.appCodes.update(item.id, { ...item, isActive: !item.isActive });
      await loadAll();
      onRefreshWorkspace?.();
    } catch (err) {
      setCodeFeedback({ type: "error", message: err.message });
    }
  }

  async function handleDeleteCode(item) {
    try {
      await erpService.appCodes.remove(item.id);
      if (editingCodeId === item.id) closeCodeForm();
      setCodeFeedback({ type: "success", message: `Removed ${item.label}.` });
      await loadAll();
      onRefreshWorkspace?.();
    } catch (err) {
      setCodeFeedback({ type: "error", message: err.message });
    }
  }

  // ---- Application Modules CRUD ----
  function openNewModuleForm() {
    setModuleFeedback(null);
    setEditingModuleId(null);
    setModuleForm({ ...EMPTY_MODULE, category: moduleCategories[0] || "Master" });
    setShowModuleForm(true);
  }

  function closeModuleForm() {
    setModuleForm({ ...EMPTY_MODULE, category: moduleCategories[0] || "Master" });
    setEditingModuleId(null);
    setShowModuleForm(false);
  }

  async function handleModuleSubmit(event) {
    event.preventDefault();
    setModuleFeedback(null);
    const code = moduleForm.code.trim().toUpperCase();
    const name = moduleForm.name.trim();
    if (!code || name.length < 2) {
      setModuleFeedback({
        type: "error",
        message: "Please enter both Module Code (e.g. APP-05) and Module Name.",
      });
      return;
    }

    try {
      if (editingModuleId) {
        await erpService.appModules.update(editingModuleId, { ...moduleForm, code, name });
        setModuleFeedback({ type: "success", message: `Updated ${name}.` });
      } else {
        await erpService.appModules.create({ ...moduleForm, code, name });
        setModuleFeedback({ type: "success", message: `Added ${name} (${code}).` });
      }
      closeModuleForm();
      await loadAll();
    } catch (err) {
      setModuleFeedback({ type: "error", message: err.message });
    }
  }

  function handleEditModule(item) {
    setModuleFeedback(null);
    setEditingModuleId(item.id);
    setModuleForm({
      code: item.code,
      name: item.name,
      category: item.category,
      route: item.route,
      status: item.status,
    });
    setShowModuleForm(true);
  }

  async function handleDeleteModule(item) {
    try {
      await erpService.appModules.remove(item.id);
      if (editingModuleId === item.id) closeModuleForm();
      setModuleFeedback({ type: "success", message: `Removed ${item.name}.` });
      await loadAll();
    } catch (err) {
      setModuleFeedback({ type: "error", message: err.message });
    }
  }

  async function handleToggleModuleStatus(item) {
    const nextStatus = item.status === "Active" ? "Inactive" : "Active";
    try {
      await erpService.appModules.update(item.id, { ...item, status: nextStatus });
      await loadAll();
    } catch (err) {
      setModuleFeedback({ type: "error", message: err.message });
    }
  }

  return (
    <div className="master-content">
      {/* Sub-navigation inside App & Codes */}
      <div className="master-pills">
        <button
          type="button"
          className={`master-pill ${subTab === "settings" ? "active" : ""}`}
          onClick={() => setSubTab("settings")}
        >
          Settings &amp; Prefixes
        </button>
        <button
          type="button"
          className={`master-pill ${subTab === "codes" ? "active" : ""}`}
          onClick={() => setSubTab("codes")}
        >
          Dropdown Codes ({codesList.length})
        </button>
        <button
          type="button"
          className={`master-pill ${subTab === "modules" ? "active" : ""}`}
          onClick={() => setSubTab("modules")}
        >
          Modules ({modules.length})
        </button>
      </div>

      {/* 1. Settings & Prefixes */}
      {subTab === "settings" && (
        <section className="panel-card" aria-label="Application configuration">
          <div className="panel-head">
            <div>
              <h3>Settings &amp; Auto-Numbering</h3>
              <p>Prefixes, GST, and numbering for {activeOrg?.orgName || "active organisation"}.</p>
            </div>
          </div>

          <form onSubmit={handleSaveConfig} noValidate>
            <div className="form-three-col">
              <div className="field-group">
                <label htmlFor="app-code">App Code *</label>
                <input
                  id="app-code"
                  type="text"
                  value={config.appCode}
                  onChange={(e) => updateConfig("appCode", e.target.value.toUpperCase())}
                />
              </div>

              <div className="field-group">
                <label htmlFor="app-billing">Default Billing</label>
                <select
                  id="app-billing"
                  value={config.defaultBilling}
                  onChange={(e) => updateConfig("defaultBilling", e.target.value)}
                >
                  {billingOptions.length === 0 && <option value="">Configure BILLING_TYPE</option>}
                  {billingOptions.map((type) => (
                    <option key={type} value={type}>
                      {type}
                    </option>
                  ))}
                </select>
              </div>

              <div className="field-group">
                <label htmlFor="app-gst">Default GST Rate</label>
                <select
                  id="app-gst"
                  value={config.gstRate}
                  onChange={(e) => updateConfig("gstRate", e.target.value)}
                >
                  {gstOptions.length === 0 && <option value="">Configure GST_RATE</option>}
                  {gstOptions.map((rate) => (
                    <option key={rate} value={rate}>
                      {rate}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="form-three-col">
              <div className="field-group">
                <label htmlFor="lr-prefix">LR Prefix</label>
                <input
                  id="lr-prefix"
                  type="text"
                  value={config.lrPrefix}
                  onChange={(e) => updateConfig("lrPrefix", e.target.value.toUpperCase())}
                />
              </div>
              <div className="field-group">
                <label htmlFor="bill-prefix">Bill Prefix</label>
                <input
                  id="bill-prefix"
                  type="text"
                  value={config.billPrefix}
                  onChange={(e) => updateConfig("billPrefix", e.target.value.toUpperCase())}
                />
              </div>
              <div className="field-group">
                <label htmlFor="voucher-prefix">Voucher Prefix</label>
                <input
                  id="voucher-prefix"
                  type="text"
                  value={config.voucherPrefix || ""}
                  onChange={(e) => updateConfig("voucherPrefix", e.target.value.toUpperCase())}
                />
              </div>
            </div>

            <div className="form-three-col">
              <div className="field-group">
                <label htmlFor="lr-seq">Next LR Number</label>
                <input
                  id="lr-seq"
                  type="text"
                  inputMode="numeric"
                  value={config.nextLrNumber}
                  onChange={(e) => updateConfig("nextLrNumber", e.target.value.replace(/\D/g, ""))}
                />
              </div>
              <div className="field-group">
                <label htmlFor="bill-seq">Next Bill Number</label>
                <input
                  id="bill-seq"
                  type="text"
                  inputMode="numeric"
                  value={config.nextBillNumber}
                  onChange={(e) => updateConfig("nextBillNumber", e.target.value.replace(/\D/g, ""))}
                />
              </div>
              <div className="field-group">
                <label htmlFor="voucher-seq">Next Voucher Number</label>
                <input
                  id="voucher-seq"
                  type="text"
                  inputMode="numeric"
                  value={config.nextVoucherNumber || ""}
                  onChange={(e) =>
                    updateConfig("nextVoucherNumber", e.target.value.replace(/\D/g, ""))
                  }
                />
              </div>
            </div>

            <div className="toggle-list">
              <label className="checkbox-row compact-check">
                <input
                  type="checkbox"
                  checked={config.enableQr}
                  onChange={(e) => updateConfig("enableQr", e.target.checked)}
                />
                <span>Auto-generate QR code on LR</span>
              </label>

              <label className="checkbox-row compact-check">
                <input
                  type="checkbox"
                  checked={config.enableWhatsapp}
                  onChange={(e) => updateConfig("enableWhatsapp", e.target.checked)}
                />
                <span>Send WhatsApp / SMS tracking alerts</span>
              </label>
            </div>

            {configFeedback && (
              <div className={`feedback ${configFeedback.type}`} role="alert">
                {configFeedback.message}
              </div>
            )}

            <button type="submit" className="primary-btn inline-primary">
              Save Application Settings
            </button>
          </form>
        </section>
      )}

      {/* 2. Dropdown Codes */}
      {subTab === "codes" && (
        <>
          {codeFeedback && !showCodeForm && (
            <div className={`feedback ${codeFeedback.type}`} role="alert">
              {codeFeedback.message}
            </div>
          )}

          {showCodeForm && (
            <section className="panel-card focus-form-card" aria-label="Application code form">
              <div className="panel-head">
                <div>
                  <h3>{editingCodeId ? "Edit Dropdown Code" : "Add Dropdown Code"}</h3>
                  <p>Used dynamically across LR, Challan, Vouchers, Masters, and Users.</p>
                </div>
                <button type="button" className="secondary-btn compact-btn" onClick={closeCodeForm}>
                  Cancel
                </button>
              </div>

              <form onSubmit={handleCodeSubmit} noValidate>
                <div className="form-three-col">
                  <div className="field-group">
                    <label htmlFor="code-cat">Category *</label>
                    <select
                      id="code-cat"
                      value={codeForm.category}
                      onChange={(e) => setCodeForm((p) => ({ ...p, category: e.target.value }))}
                    >
                      {availableCategories.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="field-group">
                    <label htmlFor="code-key">Code Key *</label>
                    <input
                      id="code-key"
                      type="text"
                      placeholder="e.g. BOX"
                      value={codeForm.code}
                      onChange={(e) =>
                        setCodeForm((p) => ({ ...p, code: e.target.value.toUpperCase() }))
                      }
                    />
                  </div>

                  <div className="field-group">
                    <label htmlFor="code-label">Display Label *</label>
                    <input
                      id="code-label"
                      type="text"
                      placeholder="e.g. Box"
                      value={codeForm.label}
                      onChange={(e) => setCodeForm((p) => ({ ...p, label: e.target.value }))}
                    />
                  </div>
                </div>

                <div className="form-two-col">
                  <div className="field-group">
                    <label htmlFor="code-extra">Extra Value (Optional)</label>
                    <input
                      id="code-extra"
                      type="text"
                      placeholder="e.g. Bangalore|Mumbai or Payment/Receipt"
                      value={codeForm.extraValue}
                      onChange={(e) => setCodeForm((p) => ({ ...p, extraValue: e.target.value }))}
                    />
                  </div>

                  <div className="field-group" style={{ display: "flex", alignItems: "flex-end" }}>
                    <button type="submit" className="primary-btn">
                      {editingCodeId ? "Save Changes" : "Save Code"}
                    </button>
                  </div>
                </div>

                {codeFeedback && (
                  <div className={`feedback ${codeFeedback.type}`} role="alert">
                    {codeFeedback.message}
                  </div>
                )}
              </form>
            </section>
          )}

          <section className="panel-card" aria-label="Application codes list">
            <div className="list-toolbar">
              <input
                type="search"
                className="search-input"
                placeholder="Search category, code, or label..."
                value={codeSearch}
                onChange={(e) => setCodeSearch(e.target.value)}
              />
              <select
                aria-label="Filter codes by category"
                className="filter-select"
                value={codeCatFilter}
                onChange={(e) => setCodeCatFilter(e.target.value)}
              >
                <option value="ALL">All Categories</option>
                {availableCategories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
              {!showCodeForm && (
                <button
                  type="button"
                  className="primary-btn inline-primary"
                  onClick={openNewCodeForm}
                >
                  + Add Code
                </button>
              )}
            </div>

            {filteredCodes.length === 0 ? (
              <div className="empty-state">
                <p>No application codes match your filter.</p>
              </div>
            ) : (
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Category</th>
                      <th>Display Label &amp; Code</th>
                      <th>Extra Value</th>
                      <th>Status</th>
                      <th className="align-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredCodes.map((item) => (
                      <tr key={item.id}>
                        <td>
                          <span className="billing-pill">{item.category}</span>
                        </td>
                        <td>
                          <strong className="veh-plate">{item.label}</strong>
                          <span className="sub-text">{item.code}</span>
                        </td>
                        <td>
                          <span className="sub-text">{item.extraValue || "—"}</span>
                        </td>
                        <td>
                          <button
                            type="button"
                            className={`badge-btn ${item.isActive ? "badge-active" : "badge-maint"}`}
                            onClick={() => handleToggleCodeActive(item)}
                          >
                            {item.isActive ? "Active" : "Inactive"}
                          </button>
                        </td>
                        <td className="align-right">
                          <ActionMenu
                            items={[
                              { label: "Edit", onClick: () => handleEditCode(item) },
                              {
                                label: item.isActive ? "Disable" : "Enable",
                                onClick: () => handleToggleCodeActive(item),
                              },
                              {
                                label: "Delete",
                                danger: true,
                                onClick: () => handleDeleteCode(item),
                              },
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
        </>
      )}

      {/* 3. Modules Registry */}
      {subTab === "modules" && (
        <>
          {moduleFeedback && !showModuleForm && (
            <div className={`feedback ${moduleFeedback.type}`} role="alert">
              {moduleFeedback.message}
            </div>
          )}

          {showModuleForm && (
            <section className="panel-card focus-form-card" aria-label="Module form">
              <div className="panel-head">
                <div>
                  <h3>{editingModuleId ? "Edit Module" : "Add Application Module"}</h3>
                </div>
                <button
                  type="button"
                  className="secondary-btn compact-btn"
                  onClick={closeModuleForm}
                >
                  Cancel
                </button>
              </div>

              <form onSubmit={handleModuleSubmit} noValidate>
                <div className="form-two-col">
                  <div className="field-group">
                    <label htmlFor="mod-code">Module Code *</label>
                    <input
                      id="mod-code"
                      type="text"
                      placeholder="e.g. APP-05"
                      value={moduleForm.code}
                      onChange={(e) =>
                        setModuleForm((p) => ({ ...p, code: e.target.value.toUpperCase() }))
                      }
                    />
                  </div>
                  <div className="field-group">
                    <label htmlFor="mod-name">Module Name *</label>
                    <input
                      id="mod-name"
                      type="text"
                      placeholder="e.g. Reports"
                      value={moduleForm.name}
                      onChange={(e) => setModuleForm((p) => ({ ...p, name: e.target.value }))}
                    />
                  </div>
                </div>

                <div className="form-two-col">
                  <div className="field-group">
                    <label htmlFor="mod-cat">Category</label>
                    <select
                      id="mod-cat"
                      value={moduleForm.category}
                      onChange={(e) => setModuleForm((p) => ({ ...p, category: e.target.value }))}
                    >
                      {moduleCategories.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="field-group">
                    <label htmlFor="mod-route">Route</label>
                    <input
                      id="mod-route"
                      type="text"
                      placeholder="e.g. /reports"
                      value={moduleForm.route}
                      onChange={(e) => setModuleForm((p) => ({ ...p, route: e.target.value }))}
                    />
                  </div>
                </div>

                {moduleFeedback && (
                  <div className={`feedback ${moduleFeedback.type}`} role="alert">
                    {moduleFeedback.message}
                  </div>
                )}

                <button type="submit" className="primary-btn inline-primary">
                  {editingModuleId ? "Save Module" : "Add Module"}
                </button>
              </form>
            </section>
          )}

          <section className="panel-card" aria-label="Modules list">
            <div className="list-toolbar">
              <input
                type="search"
                className="search-input"
                placeholder="Search code, module name, or route..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
              <select
                aria-label="Filter by category"
                className="filter-select"
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
              >
                <option value="All">All Categories</option>
                {moduleCategories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
              {!showModuleForm && (
                <button
                  type="button"
                  className="primary-btn inline-primary"
                  onClick={openNewModuleForm}
                >
                  + Add Module
                </button>
              )}
            </div>

            {filteredModules.length === 0 ? (
              <div className="empty-state">
                <p>No application modules match your search.</p>
              </div>
            ) : (
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Module</th>
                      <th>Category &amp; Route</th>
                      <th>Status</th>
                      <th className="align-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredModules.map((item) => (
                      <tr key={item.id}>
                        <td>
                          <strong className="veh-plate">{item.name}</strong>
                          <span className="sub-text">{item.code}</span>
                        </td>
                        <td>
                          <span className="billing-pill">{item.category}</span>
                          <span className="sub-text">{item.route}</span>
                        </td>
                        <td>
                          <button
                            type="button"
                            className={`badge-btn ${
                              item.status === "Active" ? "badge-active" : "badge-maint"
                            }`}
                            onClick={() => handleToggleModuleStatus(item)}
                          >
                            {item.status}
                          </button>
                        </td>
                        <td className="align-right">
                          <ActionMenu
                            items={[
                              { label: "Edit", onClick: () => handleEditModule(item) },
                              {
                                label: item.status === "Active" ? "Mark Inactive" : "Mark Active",
                                onClick: () => handleToggleModuleStatus(item),
                              },
                              {
                                label: "Delete",
                                danger: true,
                                onClick: () => handleDeleteModule(item),
                              },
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
        </>
      )}
    </div>
  );
}
