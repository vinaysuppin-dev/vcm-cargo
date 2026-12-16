import { useCallback, useEffect, useState } from "react";
import BillingScreen from "./components/BillingScreen.jsx";
import ChatWidget from "./components/ChatWidget.jsx";
import CounterHome from "./components/CounterHome.jsx";
import DispatchScreen from "./components/DispatchScreen.jsx";
import LoginScreen from "./components/LoginScreen.jsx";
import LrScreen from "./components/LrScreen.jsx";
import MasterScreen from "./components/MasterScreen.jsx";
import ReportsScreen from "./components/ReportsScreen.jsx";
import TrackScreen from "./components/TrackScreen.jsx";
import UserProfileScreen from "./components/UserProfileScreen.jsx";
import VouchersScreen from "./components/VouchersScreen.jsx";
import {
  clearAuthStorage,
  erpService,
  getAuthToken,
  getStoredOrgId,
  groupAppCodes,
  setAuthExpiredHandler,
  setStoredOrgId,
} from "./services/erpService.js";

const SESSION_STORAGE_KEY = "easycargo_session_v1";

const NAV_GROUPS = [
  {
    group: "Workspace",
    items: [
      { id: "home", label: "Dashboard", icon: "grid" },
      { id: "track", label: "Track Parcel", icon: "compass" },
    ],
  },
  {
    group: "Operations",
    items: [
      { id: "lr", label: "LR Booking", icon: "file" },
      { id: "dispatch", label: "Challan / Dispatch", icon: "truck" },
      { id: "billing", label: "Billing & CSV", icon: "receipt" },
      { id: "vouchers", label: "Vouchers & Cashbook", icon: "wallet" },
      { id: "reports", label: "Reports", icon: "chart" },
    ],
  },
  {
    group: "Setup",
    items: [
      { id: "master", label: "MasterHub", icon: "layers" },
      { id: "users", label: "Users & Profile", icon: "users" },
    ],
  },
];

const PAGE_TITLES = {
  home: "Dashboard",
  lr: "LR Booking & Register",
  dispatch: "Challan & Dispatch",
  billing: "Billing & Daily Summary",
  vouchers: "Vouchers & Daily Cashbook",
  reports: "Reports & Exports",
  track: "Track Parcel",
  master: "MasterHub",
  users: "Users & Profile",
};

function canAccessPage(session, pageId) {
  if (!session) return false;
  if (session.roleCode === "ADMIN") return true;
  const perms = new Set(Array.isArray(session.permissions) ? session.permissions : []);
  switch (pageId) {
    case "home":
      return true;
    case "track":
    case "lr":
      return perms.has("lr.view");
    case "dispatch":
      return perms.has("challan.view");
    case "billing":
      return perms.has("billing.view");
    case "vouchers":
      return perms.has("voucher.view");
    case "reports":
      return perms.has("reports.view");
    case "master":
      return perms.has("master.view") || perms.has("org.manage");
    case "users":
      return perms.has("users.manage");
    default:
      return false;
  }
}

function NavIcon({ name }) {
  const props = {
    width: 18,
    height: 18,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 2,
    strokeLinecap: "round",
    strokeLinejoin: "round",
    "aria-hidden": true,
  };

  switch (name) {
    case "grid":
      return (
        <svg {...props}>
          <rect x="3" y="3" width="7" height="7" rx="1.5" />
          <rect x="14" y="3" width="7" height="7" rx="1.5" />
          <rect x="3" y="14" width="7" height="7" rx="1.5" />
          <rect x="14" y="14" width="7" height="7" rx="1.5" />
        </svg>
      );
    case "compass":
      return (
        <svg {...props}>
          <circle cx="12" cy="12" r="9" />
          <polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76" />
        </svg>
      );
    case "file":
      return (
        <svg {...props}>
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
          <polyline points="14 2 14 8 20 8" />
          <line x1="8" y1="13" x2="16" y2="13" />
          <line x1="8" y1="17" x2="13" y2="17" />
        </svg>
      );
    case "truck":
      return (
        <svg {...props}>
          <path d="M10 17h4V5H2v12h3" />
          <path d="M20 17h2v-3.34a4 4 0 0 0-1.17-2.83L19 9h-5" />
          <circle cx="7.5" cy="17.5" r="2.5" />
          <circle cx="17.5" cy="17.5" r="2.5" />
        </svg>
      );
    case "receipt":
      return (
        <svg {...props}>
          <path d="M4 2v20l3-2 3 2 2-2 2 2 3-2 3 2V2l-3 2-3-2-2 2-2-2-3 2-3-2z" />
          <line x1="8" y1="9" x2="16" y2="9" />
          <line x1="8" y1="13" x2="14" y2="13" />
        </svg>
      );
    case "wallet":
      return (
        <svg {...props}>
          <rect x="2" y="5" width="20" height="14" rx="2" />
          <line x1="2" y1="10" x2="22" y2="10" />
        </svg>
      );
    case "chart":
      return (
        <svg {...props}>
          <line x1="18" y1="20" x2="18" y2="10" />
          <line x1="12" y1="20" x2="12" y2="4" />
          <line x1="6" y1="20" x2="6" y2="14" />
        </svg>
      );
    case "layers":
      return (
        <svg {...props}>
          <polygon points="12 2 2 7 12 12 22 7 12 2" />
          <polyline points="2 12 12 17 22 12" />
          <polyline points="2 17 12 22 22 17" />
        </svg>
      );
    default:
      return (
        <svg {...props}>
          <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
          <circle cx="9" cy="7" r="4" />
          <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
          <path d="M16 3.13a4 4 0 0 1 0 7.75" />
        </svg>
      );
  }
}

function getInitials(name) {
  return String(name || "U")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || "")
    .join("");
}

export default function App() {
  const [session, setSession] = useState(null);
  const [authReady, setAuthReady] = useState(false);
  const [rememberSession, setRememberSession] = useState(true);
  const [activeOrg, setActiveOrg] = useState(null);
  const [appConfig, setAppConfig] = useState(null);
  const [appCodes, setAppCodes] = useState({});
  const [activePage, setActivePage] = useState("home");
  const [selectedMaster, setSelectedMaster] = useState("vehicle");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [aiDraft, setAiDraft] = useState(null);

  const loadWorkspaceContext = useCallback(async (preferredOrgId = null) => {
    const targetOrgId = preferredOrgId || getStoredOrgId();
    if (targetOrgId) {
      setStoredOrgId(targetOrgId);
    }
    const [orgs, cfg, codes] = await Promise.all([
      erpService.organisations.list(),
      erpService.appConfig.get().catch(() => null),
      erpService.appCodes.list().catch(() => []),
    ]);
    const matched =
      orgs.find((o) => String(o.id) === String(targetOrgId)) || orgs[0] || null;
    if (matched) {
      setStoredOrgId(matched.id);
    }
    setActiveOrg(matched);
    setAppConfig(cfg);
    setAppCodes(groupAppCodes(codes));
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function restoreSession() {
      const token = getAuthToken();
      if (!token) {
        if (!cancelled) setAuthReady(true);
        return;
      }
      try {
        const data = await erpService.auth.me();
        if (cancelled) return;
        setSession(data.user);
        setActiveOrg(data.organisation);
        await loadWorkspaceContext(getStoredOrgId() || data.user.orgId);
      } catch {
        clearAuthStorage();
        localStorage.removeItem(SESSION_STORAGE_KEY);
        if (!cancelled) setSession(null);
      } finally {
        if (!cancelled) setAuthReady(true);
      }
    }
    restoreSession();
    return () => {
      cancelled = true;
    };
  }, [loadWorkspaceContext]);

  async function handleLogin(loginData, rememberMe) {
    setRememberSession(rememberMe);
    setSession(loginData.user);
    setActiveOrg(loginData.organisation);
    if (rememberMe) {
      localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(loginData.user));
    } else {
      localStorage.removeItem(SESSION_STORAGE_KEY);
    }
    await loadWorkspaceContext(loginData.user.orgId);
    setActivePage("home");
  }

  async function handleUpdateSession(updatedUser) {
    if (updatedUser.orgId) {
      setStoredOrgId(updatedUser.orgId);
    }
    setSession(updatedUser);
    if (rememberSession || localStorage.getItem(SESSION_STORAGE_KEY)) {
      localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(updatedUser));
    }
    await loadWorkspaceContext(updatedUser.orgId);
  }

  function handleLogout() {
    erpService.auth.logout();
    localStorage.removeItem(SESSION_STORAGE_KEY);
    setSession(null);
    setActiveOrg(null);
    setAppConfig(null);
    setAppCodes({});
    setMobileMenuOpen(false);
  }

  useEffect(() => {
    setAuthExpiredHandler(() => {
      localStorage.removeItem(SESSION_STORAGE_KEY);
      setSession(null);
      setActiveOrg(null);
      setAppConfig(null);
      setAppCodes({});
    });
    return () => setAuthExpiredHandler(null);
  }, []);

  function handleNavigate(page, master) {
    if (!canAccessPage(session, page)) return;
    if (master) setSelectedMaster(master);
    setActivePage(page);
    setMobileMenuOpen(false);
  }

  function handleNavigateWithDraft(page, prefill = null) {
    if (!canAccessPage(session, page)) return;
    setAiDraft(prefill ? { page, data: prefill } : null);
    setActivePage(page);
    setMobileMenuOpen(false);
  }

  const clearAiDraft = useCallback(() => setAiDraft(null), []);

  if (!authReady) {
    return (
      <main className="login-shell">
        <div className="login-card-modern">
          <div className="login-card-body">
            <p className="muted-note">Loading workspace...</p>
          </div>
        </div>
      </main>
    );
  }

  if (!session) {
    return (
      <main className="login-shell">
        <LoginScreen onLogin={handleLogin} />
      </main>
    );
  }

  const displayName = session.fullName || session.staffId;
  const isAdmin =
    session.roleCode === "ADMIN" ||
    (Array.isArray(session.permissions) && session.permissions.includes("org.manage"));
  const currentPage = canAccessPage(session, activePage) ? activePage : "home";
  const orgKey = activeOrg?.id || session.orgId;

  return (
    <div className="sidebar-layout">
      {mobileMenuOpen && (
        <div
          className="sidebar-backdrop"
          onClick={() => setMobileMenuOpen(false)}
          aria-hidden="true"
        />
      )}

      <aside className={`sidebar ${mobileMenuOpen ? "open" : ""}`} aria-label="Sidebar navigation">
        <div className="sidebar-top">
          <div className="sidebar-brand">
            <span className="sidebar-logo" aria-hidden="true">
              {activeOrg?.logoDataUrl ? (
                <img src={activeOrg.logoDataUrl} alt="" className="sidebar-logo-img" />
              ) : (
                activeOrg?.shortCode || <NavIcon name="truck" />
              )}
            </span>
            <div>
              <strong>{activeOrg?.orgName || "Organisation"}</strong>
              <span>{activeOrg?.shortCode || "ERP"} • {appConfig?.appCode || "Workspace"}</span>
            </div>
          </div>

          <button
            type="button"
            className="sidebar-close-btn"
            aria-label="Close navigation"
            onClick={() => setMobileMenuOpen(false)}
          >
            ✕
          </button>
        </div>

        <nav className="sidebar-nav">
          {NAV_GROUPS.map((section) => {
            const visibleItems = section.items.filter((item) => canAccessPage(session, item.id));
            if (visibleItems.length === 0) return null;
            return (
              <div key={section.group} className="nav-group">
                <span className="nav-group-label">{section.group}</span>
                {visibleItems.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className={`sidebar-link ${currentPage === item.id ? "active" : ""}`}
                    onClick={() => handleNavigate(item.id)}
                  >
                    <NavIcon name={item.icon} />
                    <span>{item.label}</span>
                  </button>
                ))}
              </div>
            );
          })}
        </nav>

        <div className="sidebar-footer">
          <button
            type="button"
            className="sidebar-user-card"
            onClick={() => (canAccessPage(session, "users") ? handleNavigate("users") : null)}
            title={canAccessPage(session, "users") ? "Open Users & Profile" : displayName}
          >
            <span className="sidebar-avatar">{getInitials(displayName)}</span>
            <div className="sidebar-user-meta">
              <strong>{displayName}</strong>
              <span>{session.role || "Staff Counter"}</span>
            </div>
          </button>

          <button type="button" className="sidebar-logout-btn" onClick={handleLogout}>
            Sign Out
          </button>
        </div>
      </aside>

      <div className="main-area">
        <header className="utility-bar">
          <div className="utility-left">
            <button
              type="button"
              className="menu-toggle-btn"
              aria-label="Open menu"
              onClick={() => setMobileMenuOpen(true)}
            >
              ☰
            </button>
            <div>
              <span className="utility-kicker">{activeOrg?.orgName || "Workspace"}</span>
              <strong className="utility-title">{PAGE_TITLES[currentPage]}</strong>
            </div>
          </div>

          <div className="utility-actions">
            {canAccessPage(session, "track") && (
              <button
                type="button"
                className="amber-btn"
                onClick={() => handleNavigate("track")}
              >
                Track LR
              </button>
            )}
            {canAccessPage(session, "lr") && (
              <button
                type="button"
                className="primary-btn inline-primary compact-cta"
                onClick={() => handleNavigate("lr")}
              >
                + Book New LR
              </button>
            )}
          </div>
        </header>

        <main className="workspace-main">
          {currentPage === "home" && (
            <CounterHome
              key={orgKey}
              session={session}
              onNavigate={handleNavigate}
              canAccess={(pageId) => canAccessPage(session, pageId)}
            />
          )}
          {currentPage === "lr" && (
            <LrScreen
              key={orgKey}
              activeOrg={activeOrg}
              appConfig={appConfig}
              appCodes={appCodes}
              aiDraft={aiDraft?.page === "lr" ? aiDraft.data : null}
              onClearAiDraft={clearAiDraft}
            />
          )}
          {currentPage === "dispatch" && (
            <DispatchScreen
              key={orgKey}
              activeOrg={activeOrg}
              appConfig={appConfig}
              appCodes={appCodes}
            />
          )}
          {currentPage === "billing" && (
            <BillingScreen
              key={orgKey}
              activeOrg={activeOrg}
              appCodes={appCodes}
            />
          )}
          {currentPage === "vouchers" && (
            <VouchersScreen
              key={orgKey}
              activeOrg={activeOrg}
              appCodes={appCodes}
              aiDraft={aiDraft?.page === "vouchers" ? aiDraft.data : null}
              onClearAiDraft={clearAiDraft}
            />
          )}
          {currentPage === "reports" && (
            <ReportsScreen
              key={orgKey}
              activeOrg={activeOrg}
              appCodes={appCodes}
            />
          )}
          {currentPage === "track" && (
            <TrackScreen key={orgKey} appCodes={appCodes} />
          )}
          {currentPage === "master" && (
            <MasterScreen
              key={`${orgKey}-${selectedMaster}`}
              initialMaster={selectedMaster}
              isAdmin={isAdmin}
              activeOrg={activeOrg}
              appCodes={appCodes}
              onOrgChange={(nextOrgId) => loadWorkspaceContext(nextOrgId)}
            />
          )}
          {currentPage === "users" && (
            <UserProfileScreen
              key={orgKey}
              session={session}
              appCodes={appCodes}
              onUpdateSession={handleUpdateSession}
            />
          )}
        </main>
      </div>

      <ChatWidget
        canAccess={(pageId) => canAccessPage(session, pageId)}
        onNavigateWithDraft={handleNavigateWithDraft}
      />
    </div>
  );
}
