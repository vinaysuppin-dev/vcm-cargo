import { useEffect, useState } from "react";
import { erpService } from "../services/erpService";

export default function LoginScreen({ onLogin }) {
  const [branding, setBranding] = useState(null);
  const [staffId, setStaffId] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState(null);

  useEffect(() => {
    let cancelled = false;
    erpService.auth
      .getBranding()
      .then((org) => {
        if (!cancelled && org) setBranding(org);
      })
      .catch(() => {
        // Ignore when API is offline; UI displays neutral portal title.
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
        </div>
      </div>
    </section>
  );
}
