import { useEffect, useMemo, useState } from "react";
import ActionMenu from "./ActionMenu.jsx";
import { erpService } from "../services/erpService";

export default function VehicleMaster({ appCodes = {} }) {
  const ownershipOptions = useMemo(
    () => (appCodes.VEHICLE_OWNERSHIP || []).map((c) => c.label),
    [appCodes]
  );

  const emptyForm = useMemo(
    () => ({
      vehicleNumber: "",
      agentName: "",
      ownership: ownershipOptions[0] || "",
      capacity: "",
      driverName: "",
      driverPhone: "",
    }),
    [ownershipOptions]
  );

  const [vehicles, setVehicles] = useState([]);
  const [agents, setAgents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [ownershipFilter, setOwnershipFilter] = useState("All");
  const [feedback, setFeedback] = useState(null);

  async function loadAll() {
    try {
      setLoading(true);
      const [vehRows, agentRows] = await Promise.all([
        erpService.vehicles.list(),
        erpService.agents.list(),
      ]);
      setVehicles(vehRows);
      setAgents(agentRows);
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
    if (!form.ownership && ownershipOptions.length > 0) {
      setForm((prev) => ({ ...prev, ownership: ownershipOptions[0] }));
    }
  }, [ownershipOptions, form.ownership]);

  const stats = useMemo(() => {
    const primaryOwner = ownershipOptions[0] || "Own Fleet";
    const ownFleet = vehicles.filter((v) => v.ownership === primaryOwner).length;
    return {
      total: vehicles.length,
      ownFleet,
      attached: vehicles.length - ownFleet,
    };
  }, [vehicles, ownershipOptions]);

  const filteredVehicles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return vehicles.filter((vehicle) => {
      const matchesOwnership =
        ownershipFilter === "All" || vehicle.ownership === ownershipFilter;
      if (!matchesOwnership) return false;
      if (!q) return true;
      return (
        vehicle.vehicleNumber.toLowerCase().includes(q) ||
        (vehicle.agentName || "").toLowerCase().includes(q) ||
        (vehicle.driverName || "").toLowerCase().includes(q)
      );
    });
  }, [vehicles, searchQuery, ownershipFilter]);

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

    const normalizedNumber = form.vehicleNumber.trim().toUpperCase();
    if (normalizedNumber.length < 4) {
      setFeedback({ type: "error", message: "Enter a valid Vehicle Number (e.g. KA-01-AB-1234)." });
      return;
    }

    const phone = form.driverPhone.replace(/\D/g, "");
    if (phone && phone.length !== 10) {
      setFeedback({ type: "error", message: "Driver mobile number must be 10 digits (or leave blank)." });
      return;
    }

    const matchedAgent = agents.find(
      (a) => a.agentName.trim().toLowerCase() === form.agentName.trim().toLowerCase()
    );

    const payload = {
      vehicleNumber: normalizedNumber,
      agentId: matchedAgent?.id || null,
      agentName: form.agentName.trim() || null,
      ownership: form.ownership || ownershipOptions[0] || "",
      capacity: form.capacity.trim() || null,
      driverName: form.driverName.trim() || null,
      driverPhone: phone || null,
    };

    try {
      if (editingId) {
        await erpService.vehicles.update(editingId, payload);
        setFeedback({ type: "success", message: `Updated ${normalizedNumber}.` });
      } else {
        await erpService.vehicles.create(payload);
        setFeedback({ type: "success", message: `Added ${normalizedNumber}.` });
      }
      closeForm();
      await loadAll();
    } catch (err) {
      setFeedback({ type: "error", message: err.message });
    }
  }

  function handleEdit(vehicle) {
    setFeedback(null);
    setEditingId(vehicle.id);
    setShowForm(true);
    setForm({
      vehicleNumber: vehicle.vehicleNumber,
      agentName: vehicle.agentName || "",
      ownership: vehicle.ownership || ownershipOptions[0] || "",
      capacity: vehicle.capacity || "",
      driverName: vehicle.driverName || "",
      driverPhone: vehicle.driverPhone || "",
    });
  }

  async function handleDelete(vehicle) {
    try {
      await erpService.vehicles.remove(vehicle.id);
      if (editingId === vehicle.id) closeForm();
      setFeedback({ type: "success", message: `Removed ${vehicle.vehicleNumber}.` });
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
        <section className="panel-card focus-form-card" aria-label="Vehicle form">
          <div className="panel-head">
            <div>
              <h3>{editingId ? "Edit Vehicle" : "Add New Vehicle"}</h3>
              <p>Enter vehicle number, agent name, ownership, and driver details.</p>
            </div>
            <button type="button" className="secondary-btn compact-btn" onClick={closeForm}>
              Cancel
            </button>
          </div>

          <form onSubmit={handleSubmit} noValidate>
            <div className="form-three-col">
              <div className="field-group">
                <label htmlFor="veh-number">Vehicle Number *</label>
                <input
                  id="veh-number"
                  type="text"
                  placeholder="Enter vehicle registration number"
                  value={form.vehicleNumber}
                  onChange={(e) => updateField("vehicleNumber", e.target.value.toUpperCase())}
                />
              </div>

              <div className="field-group">
                <label htmlFor="veh-agent">Agent Name</label>
                <input
                  id="veh-agent"
                  list="agent-master-options"
                  type="text"
                  placeholder="Pick from Agent Master"
                  value={form.agentName}
                  onChange={(e) => updateField("agentName", e.target.value)}
                />
                <datalist id="agent-master-options">
                  {agents.map((a) => (
                    <option key={a.id} value={a.agentName} />
                  ))}
                </datalist>
              </div>

              <div className="field-group">
                <label htmlFor="veh-ownership">Ownership</label>
                <select
                  id="veh-ownership"
                  value={form.ownership}
                  onChange={(e) => updateField("ownership", e.target.value)}
                >
                  {ownershipOptions.length === 0 && (
                    <option value="">Configure VEHICLE_OWNERSHIP in App Master</option>
                  )}
                  {ownershipOptions.map((owner) => (
                    <option key={owner} value={owner}>
                      {owner}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="form-three-col">
              <div className="field-group">
                <label htmlFor="veh-capacity">Capacity</label>
                <input
                  id="veh-capacity"
                  type="text"
                  placeholder="e.g. 5 Tons"
                  value={form.capacity}
                  onChange={(e) => updateField("capacity", e.target.value)}
                />
              </div>

              <div className="field-group">
                <label htmlFor="driver-name">Driver Name</label>
                <input
                  id="driver-name"
                  type="text"
                  placeholder="Optional"
                  value={form.driverName}
                  onChange={(e) => updateField("driverName", e.target.value)}
                />
              </div>

              <div className="field-group">
                <label htmlFor="driver-phone">Driver Mobile</label>
                <input
                  id="driver-phone"
                  type="tel"
                  inputMode="numeric"
                  maxLength={10}
                  placeholder="10-digit mobile"
                  value={form.driverPhone}
                  onChange={(e) => updateField("driverPhone", e.target.value.replace(/\D/g, ""))}
                />
              </div>
            </div>

            {feedback && (
              <div className={`feedback ${feedback.type}`} role="alert">
                {feedback.message}
              </div>
            )}

            <button type="submit" className="primary-btn inline-primary">
              {editingId ? "Save Changes" : "Save Vehicle"}
            </button>
          </form>
        </section>
      )}

      <section className="panel-card" aria-label="Vehicle list">
        <div className="list-toolbar">
          <input
            type="search"
            className="search-input"
            placeholder="Search vehicle no., agent name, or driver..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
          <select
            aria-label="Filter by ownership"
            className="filter-select"
            value={ownershipFilter}
            onChange={(e) => setOwnershipFilter(e.target.value)}
          >
            <option value="All">All Ownership</option>
            {ownershipOptions.map((owner) => (
              <option key={owner} value={owner}>
                {owner}
              </option>
            ))}
          </select>
          {!showForm && (
            <button type="button" className="primary-btn inline-primary" onClick={openNewForm}>
              + Add Vehicle
            </button>
          )}
        </div>

        {loading ? (
          <div className="empty-state">
            <p>Loading vehicles...</p>
          </div>
        ) : filteredVehicles.length === 0 ? (
          <div className="empty-state">
            <p>No vehicles found in Master.</p>
          </div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Vehicle Number</th>
                  <th>Agent Name</th>
                  <th>Ownership &amp; Capacity</th>
                  <th>Driver</th>
                  <th className="align-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredVehicles.map((vehicle) => (
                  <tr key={vehicle.id}>
                    <td>
                      <strong className="veh-plate">{vehicle.vehicleNumber}</strong>
                    </td>
                    <td>
                      <span>{vehicle.agentName || "—"}</span>
                    </td>
                    <td>
                      <span>{vehicle.ownership}</span>
                      <span className="sub-text">{vehicle.capacity || "—"}</span>
                    </td>
                    <td>
                      <span>{vehicle.driverName || "Unassigned"}</span>
                      {vehicle.driverPhone && (
                        <span className="sub-text">+91 {vehicle.driverPhone}</span>
                      )}
                    </td>
                    <td className="align-right">
                      <ActionMenu
                        items={[
                          { label: "Edit", onClick: () => handleEdit(vehicle) },
                          { label: "Delete", danger: true, onClick: () => handleDelete(vehicle) },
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
