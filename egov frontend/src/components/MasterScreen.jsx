import { useState } from "react";
import AgentMaster from "./AgentMaster.jsx";
import ApplicationMaster from "./ApplicationMaster.jsx";
import ConsignerMaster from "./ConsignerMaster.jsx";
import OrganisationMaster from "./OrganisationMaster.jsx";
import VehicleMaster from "./VehicleMaster.jsx";

const MASTER_TABS = [
  { id: "organisation", label: "Organisations", adminOnly: true },
  { id: "vehicle", label: "Vehicles" },
  { id: "agent", label: "Agents" },
  { id: "consigner", label: "Consigners" },
  { id: "application", label: "App & Codes" },
];

export default function MasterScreen({
  initialMaster = "vehicle",
  isAdmin = false,
  activeOrg = null,
  appCodes = {},
  onOrgChange,
}) {
  const visibleTabs = MASTER_TABS.filter((tab) => !tab.adminOnly || isAdmin);
  const safeInitial = visibleTabs.some((t) => t.id === initialMaster)
    ? initialMaster
    : visibleTabs[0]?.id || "vehicle";
  const [activeMaster, setActiveMaster] = useState(safeInitial);

  return (
    <section className="workspace-container" aria-label="MasterHub screen">
      <header className="master-topbar">
        <div>
          <span className="eyebrow">Setup &amp; Configuration</span>
          <h1>MasterHub</h1>
        </div>

        <nav className="master-tabs" aria-label="Master categories">
          {visibleTabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              className={`master-tab ${activeMaster === tab.id ? "active" : ""}`}
              onClick={() => setActiveMaster(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </nav>
      </header>

      {activeMaster === "organisation" && isAdmin && (
        <OrganisationMaster activeOrg={activeOrg} onOrgChange={onOrgChange} />
      )}
      {activeMaster === "vehicle" && <VehicleMaster appCodes={appCodes} />}
      {activeMaster === "agent" && <AgentMaster />}
      {activeMaster === "consigner" && <ConsignerMaster appCodes={appCodes} />}
      {activeMaster === "application" && (
        <ApplicationMaster
          activeOrg={activeOrg}
          appCodes={appCodes}
          onRefreshWorkspace={() => onOrgChange?.(activeOrg?.id)}
        />
      )}
    </section>
  );
}
