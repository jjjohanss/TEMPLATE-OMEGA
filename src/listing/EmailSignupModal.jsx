import React, { useState, useEffect, useRef } from "react";
import { X, CheckCircle2 } from "lucide-react";
import { api } from "@/api/client";
import { whenRecaptchaReady } from "@/lib/recaptcha";
import { openPendingTab } from "@/lib/openInNewTab";

// listingId: the property the OM was asked for (the confirmation email links back to it).
// initialEmail + startAtCheck: reopen at "check your email" (e.g. after an OM request
// from someone who hasn't confirmed yet).
export default function EmailSignupModal({ onClose, onRegistered, listingId = null, initialEmail = "", startAtCheck = false }) {
  const [form, setForm] = useState({ first_name: "", last_name: "", email: initialEmail, phone: "", company: "", job_title: "" });
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [recaptchaError, setRecaptchaError] = useState(false);
  const [isReturning, setIsReturning] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [recaptchaUnavailable, setRecaptchaUnavailable] = useState(false);
  const recaptchaRef = useRef(null);
  // With onRegistered (the listing page's Download OM button) the form unlocks an OM;
  // without it (homepage, "Sign Up for Updates") it's a general newsletter sign-up.
  const forOm = typeof onRegistered === "function";
  const widgetIdRef = useRef(null);
  // OM requests start with just the email: people already on the list (including the
  // leads imported from Buildout) get the OM straight away; everyone else then sees the
  // full sign-up form. The newsletter sign-up always shows the full form.
  // "check" = new sign-up: confirm the email from the link we sent (migration 016).
  const [step, setStep] = useState(startAtCheck ? "check" : forOm ? "email" : "form");
  const [checking, setChecking] = useState(false);
  const [resent, setResent] = useState(false);
  const known = useRef({ email: "", status: "none" }); // last email checked, and its status

  useEffect(() => {
    const renderWidget = () => {
      // (Rendered again if the form was taken off the page, e.g. after "Use a different email".)
      if (recaptchaRef.current && window.grecaptcha?.render && !recaptchaRef.current.hasChildNodes()) {
        widgetIdRef.current = window.grecaptcha.render(recaptchaRef.current, {
          sitekey: '6LfDo_IsAAAAAH6woYYtampdTTiOjHMC-ELWPvE5'
        });
        setRecaptchaUnavailable(false);
      }
    };
    const cancel = whenRecaptchaReady(renderWidget);
    // If Google's script is blocked (ad blocker, network), say so instead of a blank space.
    const timer = setTimeout(() => {
      if (widgetIdRef.current === null) setRecaptchaUnavailable(true);
    }, 10000);
    return () => { cancel(); clearTimeout(timer); };
  }, [step]);

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  // "verified" | "unverified" | "none"
  const checkEmail = async (email) => {
    email = (email || "").trim();
    if (!email || !emailRe.test(email)) return "none";
    try {
      const status = (await api.entities.Subscriber.status(email)) || "none";
      known.current = { email: email.toLowerCase(), status };
      setIsReturning(status === "verified");
      return status;
    } catch {
      return "none";
    }
  };

  // Check the email shortly after typing stops, so "Continue" usually knows the answer
  // already and can open the OM's tab during the click (browsers block it later).
  useEffect(() => {
    if (step !== "email") return undefined;
    const email = form.email.trim();
    if (!emailRe.test(email) || known.current.email === email.toLowerCase()) return undefined;
    const t = setTimeout(() => checkEmail(email), 400);
    return () => clearTimeout(t);
  }, [form.email, step]); // eslint-disable-line react-hooks/exhaustive-deps

  const remember = (email) => {
    const expires = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toUTCString();
    document.cookie = `fli_subscriber=${encodeURIComponent(email)}; expires=${expires}; path=/`;
  };

  const handleContinue = async (e) => {
    e.preventDefault();
    setSubmitError("");
    const email = form.email.trim();
    if (!emailRe.test(email)) {
      setSubmitError("Please enter a valid email address.");
      return;
    }
    // Already checked and confirmed: open the tab now, while this still counts as the click.
    if (known.current.email === email.toLowerCase() && known.current.status === "verified") {
      remember(email);
      onRegistered(email, openPendingTab());
      return;
    }
    setChecking(true);
    const status = known.current.email === email.toLowerCase() ? known.current.status : await checkEmail(email);
    setChecking(false);
    set("email", email);
    if (status === "verified") {
      remember(email);
      onRegistered(email, null);
    } else if (status === "unverified") {
      setStep("check"); // signed up before but hasn't clicked "Confirm" yet
    } else {
      setStep("form");
    }
  };

  const handleResend = async () => {
    setResent(false);
    try { await api.nda.resendVerification(form.email.trim()); } catch { /* same answer either way */ }
    setResent(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setRecaptchaError(false);
    setSubmitError("");

    const token = window.grecaptcha ? window.grecaptcha.getResponse(widgetIdRef.current) : null;
    if (!token) {
      setRecaptchaError(true);
      return;
    }

    setSubmitting(true);
    // The "nda" Edge Function checks the reCAPTCHA, saves the sign-up (and sends it to
    // Constant Contact) and, for a new email, sends the "Confirm" link.
    let result;
    try {
      result = await api.nda.register(form, listingId, token);
    } catch (err) {
      console.error("Signup failed:", err);
      if (err?.status === "recaptcha") setRecaptchaError(true);
      else setSubmitError(err?.message || "Sorry, we couldn't complete your sign-up. Please try again, or call us at (949) 221-1800.");
      setSubmitting(false);
      // A reCAPTCHA answer can only be used once, so ask for a fresh one.
      window.grecaptcha?.reset(widgetIdRef.current);
      return;
    }
    setSubmitting(false);

    if (result?.status !== "verified") {
      setStep("check");
      return;
    }
    // Confirmed already (returning subscriber): remember them so we don't ask again.
    setIsReturning(true);
    remember(form.email);
    setSubmitted(true);
    if (onRegistered) onRegistered(form.email);
  };

  const inputCls = "w-full px-3 py-2 text-sm bg-white border border-gray-200 rounded-lg text-neutral-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-brand/30 focus:border-brand transition";
  const labelCls = "block text-xs font-semibold text-neutral-900 uppercase tracking-wide mb-1";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-md max-h-[90vh] overflow-y-auto">

        {/* Header */}
        <div className="px-6 py-4 bg-[#7e7c7c]">
          <div className="flex items-center justify-between">
            <div>
              <div>
                <h2 className="text-white font-bold text-2xl leading-tight" style={{ fontFamily: "'Playfair Display', serif" }}>
                  Stay Informed
                </h2>
                <p className="text-white/80 text-sm mt-1">{step === "check" ? "One more step" : forOm
                  ? (step === "email"
                    ? "Enter your email to view the Offering Memorandum"
                    : isReturning ? "Welcome back! Confirm your details to continue." : "Sign up to be able to download Offering Memorandums")
                  : (isReturning ? "Welcome back! Confirm your details to stay subscribed." : "Get new listings and investment opportunities by email")}</p>
              </div>
            </div>
            <button onClick={onClose} aria-label="Close" className="w-8 h-8 rounded-lg hover:bg-white/10 flex items-center justify-center transition-colors flex-shrink-0">
              <X size={16} className="text-white/70" />
            </button>
          </div>
        </div>

        {step === "check" ? (
          <div className="px-6 py-8 text-center">
            <h3 className="text-neutral-900 font-bold text-lg mb-2" style={{ fontFamily: "'Playfair Display', serif" }}>
              Confirm your email
            </h3>
            <p className="text-gray-700 text-sm leading-relaxed">
              We need to verify this email belongs to you. Check your email and click &quot;confirm&quot; to finish creating your account.
            </p>
            {form.email && <p className="text-neutral-900 text-sm font-semibold mt-3 break-all">{form.email.trim()}</p>}
            <p className="text-gray-500 text-xs mt-3">Don&apos;t see it? Check your spam or junk folder.</p>
            <div className="mt-5 flex flex-col items-center gap-2">
              <button
                type="button" onClick={handleResend}
                className="text-brand text-sm font-semibold hover:underline"
              >
                Resend the email
              </button>
              {resent && <p className="text-emerald-700 text-xs">If this email needs confirming, a new link is on its way.</p>}
              <button
                type="button"
                onClick={() => { setStep(forOm ? "email" : "form"); setResent(false); known.current = { email: "", status: "none" }; }}
                className="text-gray-500 text-xs hover:text-gray-700"
              >
                Use a different email
              </button>
            </div>
            <button
              onClick={onClose}
              className="mt-6 px-8 py-2.5 bg-brand text-white text-sm font-semibold tracking-widest uppercase rounded-lg hover:bg-brand-dark transition-colors"
            >
              Close
            </button>
          </div>
        ) : submitted ?
        <div className="px-6 py-12 text-center">
            <div className="w-14 h-14 bg-green-50 rounded-full flex items-center justify-center mx-auto mb-4">
              <CheckCircle2 size={28} className="text-green-500" />
            </div>
            <h3 className="text-neutral-900 font-bold text-lg mb-2" style={{ fontFamily: "'Playfair Display', serif" }}>
              {isReturning ? "Welcome Back!" : "You're on the list!"}
            </h3>
            <p className="text-gray-700 text-sm leading-relaxed">
              {isReturning
                ? (forOm
                  ? "Your information has been updated. Your Offering Memorandum will open in a new tab."
                  : "Your information has been updated. You'll keep receiving property updates and investment opportunities.")
                : "Thank you for signing up. You'll receive exclusive property updates and investment opportunities directly to your inbox."}
            </p>
            <button
            onClick={onClose}
            className="mt-6 px-8 py-2.5 bg-brand text-white text-sm font-semibold tracking-widest uppercase rounded-lg hover:bg-brand-dark transition-colors">
            
              Close
            </button>
          </div> :

        <>
        {step === "email" && (
          <form onSubmit={handleContinue} className="px-6 py-5 space-y-3">
            <div>
              <label className={labelCls}>Email Address *</label>
              <input
                className={inputCls} type="email" autoFocus autoComplete="email" placeholder="jane@company.com"
                value={form.email} onChange={(e) => { set("email", e.target.value); setIsReturning(false); }} required
              />
              <p className="text-xs text-gray-600 mt-1">
                Already registered with Faris Lee Investments? Your OM opens right away. New here? We&apos;ll ask for a few details next.
              </p>
            </div>
            {submitError && <p role="alert" className="text-red-600 text-sm bg-red-50 border border-red-100 rounded-lg px-3 py-2">{submitError}</p>}
            <button
              type="submit"
              disabled={checking}
              className="w-full py-2.5 bg-brand text-white text-sm font-semibold tracking-widest uppercase rounded-lg hover:bg-brand-dark transition-colors disabled:opacity-60 flex items-center justify-center gap-2"
            >
              {checking ? <><div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> Checking...</> : "Continue"}
            </button>
          </form>
        )}
        {/* Kept on the page (hidden) during the email step so the reCAPTCHA box is ready. */}
        <form onSubmit={handleSubmit} className={step !== "form" ? "hidden" : "px-6 py-4 space-y-2.5"}>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className={labelCls}>First Name {isReturning ? "" : "*"}</label>
                <input className={inputCls} placeholder="Jane" value={form.first_name} onChange={(e) => set("first_name", e.target.value)} required={!isReturning} />
              </div>
              <div>
                <label className={labelCls}>Last Name {isReturning ? "" : "*"}</label>
                <input className={inputCls} placeholder="Smith" value={form.last_name} onChange={(e) => set("last_name", e.target.value)} required={!isReturning} />
              </div>
            </div>
            <div>
              <label className={labelCls}>Email Address *</label>
              <input className={inputCls} type="email" placeholder="jane@company.com" value={form.email} onChange={(e) => { set("email", e.target.value); setIsReturning(false); }} onBlur={(e) => checkEmail(e.target.value)} required />
              <p className="text-xs text-gray-600 mt-1">If you are a returning user, simply enter your email to continue.</p>
            </div>
            <div>
              <label className={labelCls}>Phone</label>
              <input className={inputCls} type="tel" placeholder="+1 (555) 000-0000" value={form.phone} onChange={(e) => set("phone", e.target.value)} />
            </div>
            <div>
              <label className={labelCls}>Company</label>
              <input className={inputCls} placeholder="Acme Investments" value={form.company} onChange={(e) => set("company", e.target.value)} />
            </div>
            <div>
              <label className={labelCls}>Job Title</label>
              <input className={inputCls} placeholder="Investment Manager" value={form.job_title} onChange={(e) => set("job_title", e.target.value)} />
            </div>

            {/* reCAPTCHA */}
            <div>
              <div ref={recaptchaRef}></div>
              {recaptchaError &&
            <p className="text-red-500 text-xs mt-1">Please complete the reCAPTCHA verification.</p>
            }
              {recaptchaUnavailable &&
            <p className="text-red-500 text-xs mt-1">The security check didn't load. Please refresh the page, or turn off any ad blocker for this site.</p>
            }
            </div>

            {/* Opt-in language */}
            <div className="bg-[#F7F8FA] rounded-xl px-3 py-2.5 text-xs text-gray-500 leading-snug border border-gray-100">
              By submitting this form, you consent to receive property listings, investment opportunities, and market updates from Faris Lee Investments. You may unsubscribe at any time. We respect your privacy and do not sell your information to third parties. You can revoke your consent to receive emails at any time by using the Safe Unsubscribe® link, found at the bottom of every email.
            </div>

            {submitError &&
            <p role="alert" className="text-red-600 text-sm bg-red-50 border border-red-100 rounded-lg px-3 py-2">{submitError}</p>
            }

            <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 bg-brand text-white text-sm font-semibold tracking-widest uppercase rounded-lg hover:bg-brand-dark transition-colors disabled:opacity-60 flex items-center justify-center gap-2">
            
              {submitting ?
              <><div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> Submitting...</> :

              (isReturning ? (forOm ? "Download OM" : "Update My Details") : "Sign Up for Property Updates")
              }
            </button>
          </form>
        </>
        }
      </div>
    </div>);

}