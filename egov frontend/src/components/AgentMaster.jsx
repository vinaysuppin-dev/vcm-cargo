import { useEffect, useMemo, useState } from "react";
import ActionMenu from "./ActionMenu.jsx";
import { erpService } from "../services/erpService";

const EMPTY_FORM = {
  agentName: "",
  contactPerson: "",
  mobile: "",
  city: "",
  vehicleNumber: "",
  address: "",
};

export default function AgentMaster() {
  const [agents, setAgents] = useState([]);
  const [vehicles, setVehicles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [cityFilter, setCityFilter] = useState("All");
  const [feedback, setFeedback] = useState(null);

  async function loadAll() {
    try {
      setLoading(true);
      const [agentRows, vehRows] = await Promise.all([
        erpService.agents.list(),
        erpService.vehicles.list(),
      ]);
      setAgents(agentRows);
      setVehicles(vehRows);
    } catch (err) {
      setFeedback({ type: "error", message: err.message });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  const cities = useMemo(() => {
    const unique = new Set(agents.map((a) => a.city).filter((c) => c && c !== "—"));
    return Array.from(unique).sort();
  }, [agents]);

  const stats = useMemo(() => {
    const withVehicle = agents.filter((a) => a.vehicleNumber && a.vehicleNumber !== "—").length;
    return {
      total: agents.length,
      cities: cities.length,
      withVehicle,
    };
  }, [agents, cities.length]);

  const filteredAgents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return agents.filter((agent) => {
      const matchesCity = cityFilter === "All" || agent.city === cityFilter;
      if (!matchesCity) return false;
      if (!q) return true;
      return (
        agent.agentName.toLowerCase().includes(q) ||
        (agent.contactPerson || "").toLowerCase().includes(q) ||
        (agent.mobile || "").includes(q) ||
        (agent.city || "").toLowerCase().includes(q) ||
        (agent.vehicleNumber || "").toLowerCase().includes(q)
      );
    });
  }, [agents, searchQuery, cityFilter]);

  function updateField(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  function closeForm() {
    setForm(EMPTY_FORM);
    setEditingId(null);
    setShowForm(false);
  }

  function openNewForm() {
    setFeedback(null);
    setForm(EMPTY_FORM);
    setEditingId(null);
    setShowForm(true);
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setFeedback(null);

    const agentName = form.agentName.trim();
    if (agentName.length < 2) {
      setFeedback({ type: "error", message: "Please enter a valid Agent / Agency Name." });
      return;
    }

    const mobile = form.mobile.replace(/\D/g, "");
    if (mobile.length !== 10) {
      setFeedback({ type: "error", message: "Please enter a valid 10-digit Mobile Number." });
      return;
    }

    const payload = {
      agentName,
      contactPerson: form.contactPerson.trim() || null,
      mobile,
      city: form.city.trim() || null,
      vehicleNumber: form.vehicleNumber.trim().toUpperCase() || null,
      address: form.address.trim() || null,
    };

    try {
      if (editingId) {
        await erpService.agents.update(editingId, payload);
        setFeedback({ type: "success", message: `Updated ${agentName}.` });
      } else {
        await erpService.agents.create(payload);
        setFeedback({ type: "success", message: `Added ${agentName} to Agent Master.` });
      }
      closeForm();
      await loadAll();
    } catch (err) {
      setFeedback({ type: "error", message: err.message });
    }
  }

  function handleEdit(agent) {
    setFeedback(null);
    setEditingId(agent.id);
    setShowForm(true);
    setForm({
      agentName: agent.agentName,
      contactPerson: agent.contactPerson || "",
      mobile: agent.mobile || "",
      city: agent.city || "",
      vehicleNumber: agent.vehicleNumber || "",
      address: agent.address || "",
    });
  }

  async function handleDelete(agent) {
    try {
      await erpService.agents.remove(agent.id);
      if (editingId === agent.id) closeForm();
      setFeedback({ type: "success", message: `Removed ${agent.agentName}.` });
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
        <section className="panel-card focus-form-card" aria-label="Agent form">
          <div className="panel-head">
            <div>
              <h3>{editingId ? "Edit Agent" : "Add New Agent"}</h3>
              <p>Enter agent contact details and assigned vehicle number.</p>
            </div>
            <button type="button" className="secondary-btn compact-btn" onClick={closeForm}>
              Cancel
            </button>
          </div>

          <form onSubmit={handleSubmit} noValidate>
            <div className="form-three-col">
              <div className="field-group">
                <label htmlFor="agt-name">Agent / Agency Name *</label>
                <input
                  id="agt-name"
                  type="text"
                  placeholder="Enter agent or agency name"
                  value={form.agentName}
                  onChange={(e) => updateField("agentName", e.target.value)}
                />
              </div>

              <div className="field-group">
                <label htmlFor="agt-contact">Contact Person</label>
                <input
                  id="agt-contact"
                  type="text"
                  placeholder="Contact person name"
                  value={form.contactPerson}
                  onChange={(e) => updateField("contactPerson", e.target.value)}
                />
              </div>

              <div className="field-group">
                <label htmlFor="agt-mobile">Mobile Number *</label>
                <input
                  id="agt-mobile"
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
                <label htmlFor="agt-city">City / Hub</label>
                <input
                  id="agt-city"
                  type="text"
                  placeholder="City or hub"
                  value={form.city}
                  onChange={(e) => updateField("city", e.target.value)}
                />
              </div>

              <div className="field-group">
                <label htmlFor="agt-vehicle">Vehicle Number</label>
                <input
                  id="agt-vehicle"
                  list="agent-vehicle-options"
                  type="text"
                  placeholder="Pick from Vehicle Master or type"
                  value={form.vehicleNumber}
                  onChange={(e) => updateField("vehicleNumber", e.target.value.toUpperCase())}
                />
                <datalist id="agent-vehicle-options">
                  {vehicles.map((v) => (
                    <option key={v.id} value={v.vehicleNumber} />
                  ))}
                </datalist>
              </div>

              <div className="field-group">
                <label htmlFor="agt-address">Office / Hub Address</label>
                <input
                  id="agt-address"
                  type="text"
                  placeholder="Optional"
                  value={form.address}
                  onChange={(e) => updateField("address", e.target.value)}
                />
              </div>
            </div>

            {feedback && (
              <div className={`feedback ${feedback.type}`} role="alert">
                {feedback.message}
              </div>
            )}

            <button type="submit" className="primary-btn inline-primary">
              {editingId ? "Save Changes" : "Save Agent"}
            </button>
          </form>
        </section>
      )}

      <section className="panel-card" aria-label="Agent list">
        <div className="list-toolbar">
          <input
            type="search"
            className="search-input"
            placeholder="Search agent name, vehicle no., mobile, or city..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
          <select
            aria-label="Filter by city"
            className="filter-select"
            value={cityFilter}
            onChange={(e) => setCityFilter(e.target.value)}
          >
            <option value="All">All Cities</option>
            {cities.map((city) => (
              <option key={city} value={city}>
                {city}
              </option>
            ))}
          </select>
          {!showForm && (
            <button type="button" className="primary-btn inline-primary" onClick={openNewForm}>
              + Add Agent
            </button>
          )}
        </div>

        {loading ? (
          <div className="empty-state">
            <p>Loading agents...</p>
          </div>
        ) : filteredAgents.length === 0 ? (
          <div className="empty-state">
            <p>No agents found in Master.</p>
          </div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Agent / Agency</th>
                  <th>Contact &amp; Mobile</th>
                  <th>City &amp; Address</th>
                  <th>Vehicle Number</th>
                  <th className="align-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredAgents.map((agent) => (
                  <tr key={agent.id}>
                    <td>
                      <strong className="veh-plate">{agent.agentName}</strong>
                    </td>
                    <td>
                      <span>{agent.contactPerson || "—"}</span>
                      <span className="sub-text">+91 {agent.mobile}</span>
                    </td>
                    <td>
                      <span>{agent.city || "—"}</span>
                      {agent.address && <span className="sub-text">{agent.address}</span>}
                    </td>
                    <td>
                      <span className="billing-pill">{agent.vehicleNumber || "—"}</span>
                    </td>
                    <td className="align-right">
                      <ActionMenu
                        items={[
                          { label: "Edit", onClick: () => handleEdit(agent) },
                          { label: "Delete", danger: true, onClick: () => handleDelete(agent) },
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
