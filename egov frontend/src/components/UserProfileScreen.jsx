import { useEffect, useMemo, useState } from "react";
import ActionMenu from "./ActionMenu.jsx";
import { erpService, getStoredOrgId } from "../services/erpService";

function getInitials(name) {
  return String(name || "U")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || "")
    .join("");
}

export default function UserProfileScreen({ session, appCodes = {}, onUpdateSession }) {
  const branchOptions = useMemo(
    () => (appCodes.BRANCH || []).map((c) => c.label),
    [appCodes]
  );
  const statusOptions = useMemo(
    () => (appCodes.USER_STATUS || []).map((c) => c.label),
    [appCodes]
  );

  const [organisations, setOrganisations] = useState([]);
  const [roles, setRoles] = useState([]);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [orgFilter, setOrgFilter] = useState(() => getStoredOrgId() || "All");
  const [editingId, setEditingId] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState("All");
  const [feedback, setFeedback] = useState(null);

  const [form, setForm] = useState({
    orgId: getStoredOrgId() || "",
    roleId: "",
    fullName: "",
    staffId: "",
    mobile: "",
    branch: "",
    password: "",
    status: "Active",
  });

  async function loadAll() {
    try {
      setLoading(true);
      const [orgsList, rolesList, usersList] = await Promise.all([
        erpService.organisations.list(),
        erpService.users.roles(),
        erpService.users.list(),
      ]);
      setOrganisations(orgsList);
      setRoles(rolesList);
      setUsers(usersList);
    } catch (err) {
      setFeedback({ type: "error", message: err.message });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  const orgById = useMemo(() => {
    const map = new Map();
    organisations.forEach((o) => map.set(String(o.id), o));
    return map;
  }, [organisations]);

  const roleById = useMemo(() => {
    const map = new Map();
    roles.forEach((r) => map.set(String(r.id), r));
    return map;
  }, [roles]);

  const selectedRolePermissions = useMemo(() => {
    const r = roleById.get(String(form.roleId));
    return r?.permissions || [];
  }, [roleById, form.roleId]);

  const currentProfile = useMemo(
    () =>
      users.find((u) => Number(u.id) === Number(session?.id)) || null,
    [users, session]
  );

  const filteredUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return users.filter((u) => {
      const matchesOrg = orgFilter === "All" || String(u.orgId) === String(orgFilter);
      if (!matchesOrg) return false;
      const matchesRole = roleFilter === "All" || String(u.roleId) === String(roleFilter);
      if (!matchesRole) return false;
      if (!q) return true;
      const orgName = orgById.get(String(u.orgId))?.orgName || "";
      return (
        u.fullName.toLowerCase().includes(q) ||
        u.staffId.toLowerCase().includes(q) ||
        (u.mobile || "").includes(q) ||
        (u.branch || "").toLowerCase().includes(q) ||
        orgName.toLowerCase().includes(q)
      );
    });
  }, [users, searchQuery, roleFilter, orgFilter, orgById]);

  function buildEmptyForm() {
    const defaultOrgId =
      orgFilter !== "All" ? orgFilter : getStoredOrgId() || organisations[0]?.id || "";
    return {
      orgId: String(defaultOrgId),
      roleId: String(roles[0]?.id || ""),
      fullName: "",
      staffId: "",
      mobile: "",
      branch: branchOptions[0] || "",
      password: "",
      status: statusOptions[0] || "Active",
    };
  }

  function updateField(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  function closeForm() {
    setForm(buildEmptyForm());
    setEditingId(null);
    setShowForm(false);
    setShowPassword(false);
  }

  function openNewForm() {
    setFeedback(null);
    setForm(buildEmptyForm());
    setEditingId(null);
    setShowForm(true);
    setShowPassword(false);
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setFeedback(null);

    const fullName = form.fullName.trim();
    const staffId = form.staffId.trim();
    const mobile = form.mobile.replace(/\D/g, "");

    if (!form.orgId) {
      setFeedback({ type: "error", message: "Please select an Organisation to link this user." });
      return;
    }
    if (!form.roleId) {
      setFeedback({ type: "error", message: "Please select an RBAC Role." });
      return;
    }
    if (fullName.length < 2) {
      setFeedback({ type: "error", message: "Please enter the user's Full Name." });
      return;
    }
    if (staffId.length < 3) {
      setFeedback({ type: "error", message: "Staff ID or Email must be at least 3 characters." });
      return;
    }
    if (mobile && mobile.length !== 10) {
      setFeedback({ type: "error", message: "Mobile number must be 10 digits." });
      return;
    }
    if (!editingId && form.password.length < 4) {
      setFeedback({ type: "error", message: "Password must be at least 4 characters." });
      return;
    }
    if (editingId && form.password && form.password.length < 4) {
      setFeedback({ type: "error", message: "New password must be at least 4 characters." });
      return;
    }

    const payload = {
      orgId: Number(form.orgId),
      roleId: Number(form.roleId),
      fullName,
      staffId,
      mobile: mobile || "0000000000",
      branch: form.branch || branchOptions[0] || "Main Hub",
      ...(form.password ? { password: form.password } : {}),
      status: form.status || "Active",
    };

    try {
      if (editingId) {
        await erpService.users.update(editingId, payload);
        if (Number(currentProfile?.id) === Number(editingId) && onUpdateSession) {
          const refreshed = await erpService.auth.me();
          await onUpdateSession(refreshed.user);
        }
        setFeedback({ type: "success", message: `Updated profile for ${fullName}.` });
      } else {
        await erpService.users.create(payload);
        setFeedback({ type: "success", message: `Created user account for ${fullName}.` });
      }
      closeForm();
      await loadAll();
    } catch (err) {
      setFeedback({ type: "error", message: err.message });
    }
  }

  function handleEdit(user) {
    setFeedback(null);
    setEditingId(user.id);
    setShowForm(true);
    setForm({
      orgId: String(user.orgId || organisations[0]?.id || ""),
      roleId: String(user.roleId || roles[0]?.id || ""),
      fullName: user.fullName,
      staffId: user.staffId,
      mobile: user.mobile || "",
      branch: user.branch || branchOptions[0] || "",
      password: "",
      status: user.status || "Active",
    });
  }

  async function handleDelete(user) {
    if (Number(currentProfile?.id) === Number(user.id)) {
      setFeedback({ type: "error", message: "You cannot delete the signed-in user." });
      return;
    }
    try {
      await erpService.users.remove(user.id);
      if (editingId === user.id) closeForm();
      setFeedback({ type: "success", message: `Removed ${user.fullName}.` });
      await loadAll();
    } catch (err) {
      setFeedback({ type: "error", message: err.message });
    }
  }

  async function handleToggleStatus(user) {
    if (Number(currentProfile?.id) === Number(user.id) && user.status === "Active") {
      setFeedback({ type: "error", message: "You cannot deactivate your own active session." });
      return;
    }
    const nextStatus = user.status === "Active" ? "Inactive" : "Active";
    try {
      await erpService.users.setStatus(user.id, nextStatus);
      await loadAll();
    } catch (err) {
      setFeedback({ type: "error", message: err.message });
    }
  }

  return (
    <section className="workspace-container" aria-label="User creation and profile">
      <header className="section-header">
        <div>
          <span className="eyebrow">Staff &amp; Access (DB RBAC)</span>
          <h1>Users &amp; Profile</h1>
          <p className="muted">
            Roles, permissions, branches, and organisations are loaded live from MySQL.
          </p>
        </div>
        {!showForm && (
          <button type="button" className="primary-btn inline-primary" onClick={openNewForm}>
            + Create New User
          </button>
        )}
      </header>

      <div className="master-content">
        {currentProfile && (
          <section className="panel-card profile-banner" aria-label="My profile">
            <div className="profile-banner-left">
              <div className="avatar-circle" aria-hidden="true">
                {getInitials(currentProfile.fullName)}
              </div>
              <div>
                <span className="status-pill">My Profile</span>
                <h3>{currentProfile.fullName}</h3>
                <p className="sub-text">
                  {currentProfile.staffId} • {currentProfile.role} •{" "}
                  {orgById.get(String(currentProfile.orgId))?.orgName || currentProfile.orgName} (
                  {currentProfile.branch})
                </p>
              </div>
            </div>
            <button
              type="button"
              className="secondary-btn compact-btn"
              onClick={() => handleEdit(currentProfile)}
            >
              Edit My Profile
            </button>
          </section>
        )}

        {feedback && !showForm && (
          <div className={`feedback ${feedback.type}`} role="alert">
            {feedback.message}
          </div>
        )}

        {showForm && (
          <section className="panel-card focus-form-card" aria-label="User profile form">
            <div className="panel-head">
              <div>
                <h3>{editingId ? "Edit User Profile" : "Create New Staff Login"}</h3>
                <p>Select Organisation, RBAC Role, and Branch from Masters.</p>
              </div>
              <button type="button" className="secondary-btn compact-btn" onClick={closeForm}>
                Cancel
              </button>
            </div>

            <form onSubmit={handleSubmit} noValidate>
              <div className="field-group">
                <label htmlFor="usr-org">Linked Organisation *</label>
                <select
                  id="usr-org"
                  value={form.orgId}
                  onChange={(e) => updateField("orgId", e.target.value)}
                >
                  <option value="">Select Organisation</option>
                  {organisations.map((org) => (
                    <option key={org.id} value={org.id}>
                      {org.shortCode} — {org.orgName}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-three-col">
                <div className="field-group">
                  <label htmlFor="usr-fullname">Full Name *</label>
                  <input
                    id="usr-fullname"
                    type="text"
                    placeholder="Enter staff name"
                    value={form.fullName}
                    onChange={(e) => updateField("fullName", e.target.value)}
                  />
                </div>

                <div className="field-group">
                  <label htmlFor="usr-id">Staff ID / Email *</label>
                  <input
                    id="usr-id"
                    type="text"
                    placeholder="Login Staff ID"
                    value={form.staffId}
                    onChange={(e) => updateField("staffId", e.target.value)}
                  />
                </div>

                <div className="field-group">
                  <label htmlFor="usr-mobile">Mobile Number</label>
                  <input
                    id="usr-mobile"
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    placeholder="10-digit mobile"
                    value={form.mobile}
                    onChange={(e) => updateField("mobile", e.target.value.replace(/\D/g, ""))}
                  />
                </div>
              </div>

              <div className="form-three-col">
                <div className="field-group">
                  <label htmlFor="usr-role">RBAC Role *</label>
                  <select
                    id="usr-role"
                    value={form.roleId}
                    onChange={(e) => updateField("roleId", e.target.value)}
                  >
                    <option value="">Select Role</option>
                    {roles.map((role) => (
                      <option key={role.id} value={role.id}>
                        {role.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="field-group">
                  <label htmlFor="usr-branch">Assigned Branch</label>
                  <select
                    id="usr-branch"
                    value={form.branch}
                    onChange={(e) => updateField("branch", e.target.value)}
                  >
                    {branchOptions.length === 0 && (
                      <option value="">Configure BRANCH codes in App Master</option>
                    )}
                    {branchOptions.map((branch) => (
                      <option key={branch} value={branch}>
                        {branch}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="field-group">
                  <label htmlFor="usr-password">
                    {editingId ? "New Password (Optional)" : "Password *"}
                  </label>
                  <div className="password-wrap">
                    <input
                      id="usr-password"
                      type={showPassword ? "text" : "password"}
                      placeholder={editingId ? "Leave blank to keep" : "Min 4 characters"}
                      value={form.password}
                      onChange={(e) => updateField("password", e.target.value)}
                    />
                    <button
                      type="button"
                      className="icon-btn"
                      onClick={() => setShowPassword((prev) => !prev)}
                    >
                      {showPassword ? "Hide" : "Show"}
                    </button>
                  </div>
                </div>
              </div>

              <div className="form-two-col">
                <div className="field-group">
                  <label>Granted Role Permissions</label>
                  <div className="choice-pills">
                    {selectedRolePermissions.length === 0 ? (
                      <span className="sub-text">Select a role to view DB permissions.</span>
                    ) : (
                      selectedRolePermissions.map((code) => (
                        <span key={code} className="choice-pill active">
                          {code}
                        </span>
                      ))
                    )}
                  </div>
                </div>

                <div className="field-group">
                  <label htmlFor="usr-status">Account Status</label>
                  <select
                    id="usr-status"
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
              </div>

              {feedback && (
                <div className={`feedback ${feedback.type}`} role="alert">
                  {feedback.message}
                </div>
              )}

              <button type="submit" className="primary-btn inline-primary">
                {editingId ? "Save Profile Changes" : "Create User Account"}
              </button>
            </form>
          </section>
        )}

        <section className="panel-card" aria-label="Users directory">
          <div className="list-toolbar">
            <select
              aria-label="Select organisation"
              className="filter-select"
              style={{ minWidth: 230 }}
              value={orgFilter}
              onChange={(e) => setOrgFilter(e.target.value)}
            >
              <option value="All">All Organisations</option>
              {organisations.map((org) => (
                <option key={org.id} value={org.id}>
                  {org.shortCode} — {org.orgName}
                </option>
              ))}
            </select>

            <input
              type="search"
              className="search-input"
              placeholder="Search staff name, ID, mobile, or branch..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />

            <select
              aria-label="Filter by role"
              className="filter-select"
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
            >
              <option value="All">All Roles</option>
              {roles.map((role) => (
                <option key={role.id} value={role.id}>
                  {role.name}
                </option>
              ))}
            </select>
          </div>

          {loading ? (
            <div className="empty-state">
              <p>Loading users...</p>
            </div>
          ) : filteredUsers.length === 0 ? (
            <div className="empty-state">
              <p>No users linked to this organisation yet.</p>
            </div>
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Staff Member</th>
                    <th>Linked Organisation</th>
                    <th>Role &amp; Branch</th>
                    <th>Status</th>
                    <th className="align-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredUsers.map((user) => {
                    const org = orgById.get(String(user.orgId));
                    return (
                      <tr key={user.id}>
                        <td>
                          <strong className="veh-plate">{user.fullName}</strong>
                          <span className="sub-text">
                            {user.staffId} • +91 {user.mobile}
                          </span>
                        </td>
                        <td>
                          <strong>{org?.orgName || user.orgName || "—"}</strong>
                          <span className="sub-text">{org?.shortCode || user.shortCode || ""}</span>
                        </td>
                        <td>
                          <span className="billing-pill">{user.role}</span>
                          <span className="sub-text">{user.branch}</span>
                        </td>
                        <td>
                          <button
                            type="button"
                            className={`badge-btn ${
                              user.status === "Active" ? "badge-active" : "badge-maint"
                            }`}
                            title="Tap to switch status"
                            onClick={() => handleToggleStatus(user)}
                          >
                            {user.status}
                          </button>
                        </td>
                        <td className="align-right">
                          <ActionMenu
                            items={[
                              { label: "Edit", onClick: () => handleEdit(user) },
                              {
                                label: user.status === "Active" ? "Mark Inactive" : "Mark Active",
                                onClick: () => handleToggleStatus(user),
                              },
                              { label: "Delete", danger: true, onClick: () => handleDelete(user) },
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
    </section>
  );
}
