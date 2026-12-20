import React, { useState } from "react";
import { Lock } from "lucide-react";
import { useAuth } from "@/lib/AuthContext";

// Dashboard login (Supabase Auth). Admins and brokers sign in here; the database's
// row-level security decides what each of them can see and change (migrations 001, 013).
export default function DashboardPasswordGate({ children }) {
  const { role, isAuthenticated, isLoadingAuth, isRecovery, signIn, logout, sendPasswordLink, setPassword } = useAuth();
  const [mode, setMode] = useState("signin"); // signin | link
  const [email, setEmail] = useState("");
  const [password, setPasswordValue] = useState("");
  const [password2, setPassword2] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  const run = async (fn) => {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await fn();
    } catch (err) {
      setError(err?.message || "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const handleSignIn = (e) => {
    e.preventDefault();
    run(async () => {
      await signIn(email, password);
      setPasswordValue("");
    });
  };

  const handleSendLink = (e) => {
    e.preventDefault();
    run(async () => {
      await sendPasswordLink(email);
      setNotice("If this email has a dashboard account, a link to set your password is on its way. Check your inbox.");
    });
  };

  const handleSetPassword = (e) => {
    e.preventDefault();
    if (password.length < 8) return setError("Use at least 8 characters.");
    if (password !== password2) return setError("The two passwords don't match.");
    run(async () => {
      await setPassword(password);
      setPasswordValue("");
      setPassword2("");
    });
  };

  if (isLoadingAuth) {
    return (
      <div className="fixed inset-0 flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-slate-200 border-t-slate-800 rounded-full animate-spin" />
      </div>
    );
  }

  const inputCls =
    "mt-3 w-full px-4 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 placeholder-slate-400";
  const buttonCls =
    "mt-4 w-full bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-semibold py-2.5 rounded-lg transition-colors";
  const shell = (title, subtitle, body) => (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center px-6" style={{ fontFamily: "'Inter', sans-serif" }}>
      <div className="w-full max-w-sm bg-white rounded-xl border border-slate-200 shadow-sm p-8 text-center">
        <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center mx-auto mb-4">
          <Lock size={20} className="text-slate-500" />
        </div>
        <h1 className="text-slate-900 font-semibold text-lg">{title}</h1>
        <p className="text-slate-400 text-sm mt-1">{subtitle}</p>
        {body}
      </div>
    </div>
  );

  // Opened from a "set your password" email.
  if (isRecovery && isAuthenticated) {
    return shell(
      "Set your password",
      "Choose a password for the dashboard.",
      <form onSubmit={handleSetPassword} className="mt-3">
        <input autoFocus type="password" required value={password} onChange={(e) => setPasswordValue(e.target.value)} placeholder="New password" autoComplete="new-password" className={inputCls} />
        <input type="password" required value={password2} onChange={(e) => setPassword2(e.target.value)} placeholder="New password again" autoComplete="new-password" className={inputCls} />
        {error && <p className="text-red-500 text-xs mt-2">{error}</p>}
        <button type="submit" disabled={busy} className={buttonCls}>{busy ? "Saving…" : "Save password"}</button>
      </form>
    );
  }

  if (role) return children;

  if (mode === "link") {
    return shell(
      "Set or reset your password",
      "We'll email you a link to choose a password.",
      <form onSubmit={handleSendLink} className="mt-3">
        <input autoFocus type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email" className={inputCls} />
        {error && <p className="text-red-500 text-xs mt-2">{error}</p>}
        {notice && <p className="text-emerald-600 text-xs mt-2">{notice}</p>}
        <button type="submit" disabled={busy} className={buttonCls}>{busy ? "Sending…" : "Email me a link"}</button>
        <button type="button" onClick={() => { setMode("signin"); setError(""); setNotice(""); }} className="mt-3 text-xs text-slate-400 hover:text-slate-600">
          Back to sign in
        </button>
      </form>
    );
  }

  return shell(
    "Restricted Area",
    "Sign in with your dashboard account.",
    <form onSubmit={handleSignIn} className="mt-3">
      <input autoFocus type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email" autoComplete="username" className={inputCls} />
      <input type="password" required value={password} onChange={(e) => setPasswordValue(e.target.value)} placeholder="Password" autoComplete="current-password" className={inputCls} />

      {error && <p className="text-red-500 text-xs mt-2">{error}</p>}
      {isAuthenticated && !role && (
        <p className="text-red-500 text-xs mt-2">
          This account doesn&apos;t have dashboard access. Brokers: your email must match the one on your broker profile.
        </p>
      )}

      <button type="submit" disabled={busy} className={buttonCls}>{busy ? "Signing in…" : "Sign in"}</button>
      <button type="button" onClick={() => { setMode("link"); setError(""); }} className="mt-3 block w-full text-xs text-blue-600 hover:underline">
        Set or reset your password
      </button>
      {isAuthenticated && (
        <button type="button" onClick={logout} className="mt-2 text-xs text-slate-400 hover:text-slate-600">
          Sign out
        </button>
      )}
    </form>
  );
}
