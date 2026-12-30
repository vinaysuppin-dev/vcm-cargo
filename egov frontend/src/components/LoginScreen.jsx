import { useEffect, useState } from "react";
import { erpService, isDemoModeActive } from "../services/erpService";

const DEMO_ACCOUNTS = [
  { label: "Admin (KTC)", staffId: "admin@easycargo.in", password: "admin1234" },
  { label: "Clerk (KTC)", staffId: "clerk@easycargo.in", password: "demo1234" },
  { label: "Hub Manager (EC)", staffId: "EMP104", password: "hub1234" },
];

export default function LoginScreen({ onLogin }) {
  const [branding, setBranding] = useState(null);
  const [staffId, setStaffId] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [demoMode, setDemoMode] = useState(() => isDemoModeActive());

  useEffect(() => {
    let cancelled = false;
    erpService.auth
      .getBranding()
      .then((org) => {
        if (!cancelled) {
          if (org) setBranding(org);
          if (isDemoModeActive()) setDemoMode(true);
        }
      })
      .catch(() => {
        if (!cancelled && isDemoModeActive()) setDemoMode(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  async function handleSubmit(event) {
    event.preventDefault();
    setFeedback(null);

    const trimmedId = staffId.trim();
    if (!trimmedId) {
      setFeedback({ type: "error", message: "Please enter your Staff ID or Email." });
      return;
    }
    if (password.length < 4) {
      setFeedback({ type: "error", message: "Password must be at least 4 characters." });
      return;
    }

    try {
      setSubmitting(true);
      const data = await erpService.auth.login(trimmedId, password);
      onLogin(data, rememberMe);
    } catch (err) {
      setFeedback({
        type: "error",
        message: err.message || "Unable to sign in. Check your credentials or server connection.",
      });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="login-center-wrap" aria-label="Login screen">
      <div className="login-brand-strip">
        <div className="login-emblem" aria-hidden="true">
          {branding?.logoDataUrl ? (
            <img src={branding.logoDataUrl} alt="" className="sidebar-logo-img" />
          ) : (
            <svg
              width="24"
              height="24"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M10 17h4V5H2v12h3" />
              <path d="M20 17h2v-3.34a4 4 0 0 0-1.17-2.83L19 9h-5" />
              <circle cx="7.5" cy="17.5" r="2.5" />
              <circle cx="17.5" cy="17.5" r="2.5" />
            </svg>
          )}
        </div>
        <div>
          <strong className="login-brand-title">
            {branding?.orgName || "Transport Operations ERP"}
          </strong>
          <span className="login-brand-sub">Parcel, Challan &amp; Billing Portal</span>
        </div>
      </div>

      <div className="login-card-modern">
        <div className="login-accent-bar" aria-hidden="true" />

        <div className="login-card-body">
          <header className="card-header">
            <h2>Welcome back</h2>
            <p>Sign in with your Staff ID and password configured by your administrator.</p>
          </header>

          <form onSubmit={handleSubmit} noValidate>
            <div className="field-group">
              <label htmlFor="staff-id">Staff ID or Email</label>
              <input
                id="staff-id"
                name="staffId"
                type="text"
                autoComplete="username"
                placeholder="Enter your Staff ID"
                value={staffId}
                onChange={(e) => setStaffId(e.target.value)}
              />
            </div>

            <div className="field-group">
              <div className="label-row">
                <label htmlFor="staff-password">Password</label>
                <button
                  type="button"
                  className="text-link"
                  onClick={() =>
                    setFeedback({
                      type: "success",
                      message: "Contact your organisation administrator to reset your password.",
                    })
                  }
                >
                  Need help?
                </button>
              </div>
              <div className="password-wrap">
                <input
                  id="staff-password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  placeholder="Enter password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                <button
                  type="button"
                  className="icon-btn"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  aria-pressed={showPassword}
                  onClick={() => setShowPassword((prev) => !prev)}
                >
                  {showPassword ? "Hide" : "Show"}
                </button>
              </div>
            </div>

            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
              />
              <span>Keep me signed in on this computer</span>
            </label>

            {feedback && (
              <div className={`feedback ${feedback.type}`} role="alert" aria-live="polite">
                {feedback.message}
              </div>
            )}

            <button type="submit" className="primary-btn" disabled={submitting}>
              {submitting ? "Signing in..." : "Sign In"}
            </button>
          </form>

          {demoMode && (
            <div style={{ marginTop: "14px", padding: "10px 12px", borderRadius: "8px", background: "#f1f5f9", border: "1px solid #cbd5e1", fontSize: "12px", color: "#334155" }}>
              <div style={{ fontWeight: 600, marginBottom: "6px" }}>Browser Demo Mode (Seeded Local Data)</div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
                {DEMO_ACCOUNTS.map((acc) => (
                  <button
                    key={acc.staffId}
                    type="button"
                    onClick={() => {
                      setStaffId(acc.staffId);
                      setPassword(acc.password);
                      setFeedback(null);
                    }}
                    style={{ padding: "4px 8px", borderRadius: "6px", border: "1px solid #94a3b8", background: "#fff", cursor: "pointer", fontSize: "11px", color: "#0f172a" }}
                  >
                    {acc.label}: {acc.staffId}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
