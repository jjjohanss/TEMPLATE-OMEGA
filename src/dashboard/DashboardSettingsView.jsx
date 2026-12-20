import React, { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, AlertTriangle, Loader2, RefreshCw, Link2, Unlink } from "lucide-react";
import { api } from "@/api/client";
import { formatPST } from "@/lib/format";

// Dashboard → Settings → Constant Contact: connect the account, choose the list(s)
// website sign-ups are added to, and see what's been sent.
export default function DashboardSettingsView() {
  const qc = useQueryClient();
  const { data: s, isLoading, error, refetch, isFetching } = useQuery({
    queryKey: ["constant-contact"],
    queryFn: () => api.constantContact.call("status"),
    retry: 0,
  });
  const [picked, setPicked] = useState(null);
  const [busy, setBusy] = useState("");
  const [message, setMessage] = useState(null);

  // Coming back from Constant Contact after approving (or declining) the connection.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const result = params.get("cc");
    if (!result) return;
    setMessage(result === "connected"
      ? { ok: true, text: "Constant Contact is connected. Now choose the list website sign-ups should go to." }
      : { ok: false, text: params.get("cc_message") || "The connection didn't complete. Please try again." });
    params.delete("cc");
    params.delete("cc_message");
    const qs = params.toString();
    window.history.replaceState({}, "", window.location.pathname + (qs ? `?${qs}` : ""));
  }, []);

  const selected = useMemo(() => new Set(picked ?? s?.list_ids ?? []), [picked, s]);
  const dirty = picked !== null && JSON.stringify([...selected].sort()) !== JSON.stringify([...(s?.list_ids || [])].sort());

  const run = async (label, action, extra, after) => {
    setBusy(label);
    setMessage(null);
    try {
      const out = await api.constantContact.call(action, extra);
      if (after) after(out);
      await qc.invalidateQueries({ queryKey: ["constant-contact"] });
    } catch (err) {
      setMessage({ ok: false, text: err.message });
    } finally {
      setBusy("");
    }
  };

  const connect = () => run("connect", "start", {}, (out) => { window.location.href = out.url; });
  const save = () => run("save", "save", { list_ids: [...selected] }, () => {
    setPicked(null);
    setMessage({ ok: true, text: "Saved. New website sign-ups will be added to the chosen list." });
  });
  const disconnect = () => {
    if (window.confirm("Disconnect Constant Contact? New sign-ups will wait here until you connect again.")) {
      run("disconnect", "disconnect", {}, () => { setPicked(null); setMessage({ ok: true, text: "Disconnected." }); });
    }
  };
  const retry = () => run("retry", "retry", {}, (out) => setMessage({ ok: true, text: `Retried. ${out.sent || 0} sent.` }));

  const card = "bg-white rounded-xl border border-slate-200 shadow-sm";
  const btn = "inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-lg transition-colors disabled:opacity-50";

  return (
    <div className="space-y-6 max-w-3xl">
      <div className={`${card} p-6`}>
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-slate-900 font-semibold text-lg">Constant Contact</h2>
            <p className="text-slate-500 text-sm mt-1">
              People who sign up on the website ("Stay Informed" and Download OM) are added to Constant Contact
              automatically: new emails become new contacts, existing ones are updated. NDA requests aren't sent.
            </p>
          </div>
          <button onClick={() => refetch()} title="Refresh" className="p-2 rounded-lg hover:bg-slate-100 text-slate-400">
            <RefreshCw size={16} className={isFetching ? "animate-spin" : ""} />
          </button>
        </div>

        {message && (
          <p className={`mt-4 text-sm flex items-start gap-2 ${message.ok ? "text-emerald-700" : "text-red-600"}`}>
            {message.ok ? <CheckCircle2 size={16} className="mt-0.5 flex-shrink-0" /> : <AlertTriangle size={16} className="mt-0.5 flex-shrink-0" />}
            {message.text}
          </p>
        )}

        {isLoading && <p className="mt-6 text-sm text-slate-500 flex items-center gap-2"><Loader2 size={14} className="animate-spin" /> Checking…</p>}
        {error && <p className="mt-6 text-sm text-red-600">{error.message}</p>}

        {s && !s.configured && (
          <div className="mt-6 text-sm text-slate-600 bg-amber-50 border border-amber-100 rounded-lg p-4 space-y-2">
            <p className="font-medium text-amber-800">One-time setup needed</p>
            <p>In Supabase → Edge Functions → Secrets, add <code className="px-1 bg-white rounded">CC_CLIENT_ID</code> and <code className="px-1 bg-white rounded">CC_CLIENT_SECRET</code> from your Constant Contact application.</p>
            <p>Use this as the application's Redirect URI: <code className="px-1 bg-white rounded break-all">{s.redirect_uri}</code></p>
          </div>
        )}

        {s && s.configured && !s.connected && (
          <div className="mt-6">
            <button onClick={connect} disabled={!!busy} className={`${btn} bg-blue-600 text-white hover:bg-blue-700`}>
              {busy === "connect" ? <Loader2 size={15} className="animate-spin" /> : <Link2 size={15} />}
              Connect Constant Contact
            </button>
            <p className="text-xs text-slate-400 mt-2">You'll sign in to Constant Contact and approve access, then come back here.</p>
          </div>
        )}

        {s && s.connected && (
          <div className="mt-6 space-y-5">
            <div className="flex items-center justify-between gap-4 flex-wrap">
              <p className="text-sm text-slate-700 flex items-center gap-2">
                <CheckCircle2 size={16} className="text-emerald-600" />
                Connected{ s.account ? <> to <span className="font-medium">{s.account}</span></> : null }
              </p>
              <button onClick={disconnect} disabled={!!busy} className={`${btn} text-slate-500 border border-slate-200 hover:bg-slate-50 !py-1.5`}>
                <Unlink size={14} /> Disconnect
              </button>
            </div>

            <div>
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">Add website sign-ups to</p>
              {s.lists_error && <p className="text-sm text-red-600">{s.lists_error}</p>}
              {!s.lists_error && s.lists.length === 0 && <p className="text-sm text-slate-500">No lists found in Constant Contact. Create one there, then refresh.</p>}
              <div className="max-h-64 overflow-y-auto border border-slate-100 rounded-lg divide-y divide-slate-50">
                {s.lists.map((l) => (
                  <label key={l.list_id} className="flex items-center gap-3 px-3 py-2 text-sm hover:bg-slate-50 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={selected.has(l.list_id)}
                      onChange={(e) => {
                        const next = new Set(selected);
                        if (e.target.checked) next.add(l.list_id); else next.delete(l.list_id);
                        setPicked([...next]);
                      }}
                    />
                    <span className="text-slate-800 flex-1">{l.name}</span>
                    {l.count != null && <span className="text-slate-400 text-xs">{Number(l.count).toLocaleString()} contacts</span>}
                  </label>
                ))}
              </div>
              {selected.size === 0 && s.lists.length > 0 && (
                <p className="text-xs text-amber-700 mt-2">Choose at least one list. Until then, sign-ups wait here and are sent once a list is chosen.</p>
              )}
              <button onClick={save} disabled={!dirty || !!busy || selected.size === 0} className={`${btn} mt-3 bg-blue-600 text-white hover:bg-blue-700`}>
                {busy === "save" && <Loader2 size={15} className="animate-spin" />} Save
              </button>
            </div>
          </div>
        )}
      </div>

      {s && (s.connected || s.counts.pending + s.counts.sent + s.counts.failed > 0) && (
        <div className={`${card} p-6`}>
          <div className="flex items-center justify-between gap-4 flex-wrap">
            <h3 className="text-slate-900 font-semibold">Recent sign-ups sent</h3>
            <div className="flex items-center gap-4 text-sm">
              <span className="text-emerald-700">{s.counts.sent} sent</span>
              <span className="text-slate-500">{s.counts.pending + s.counts.processing} waiting</span>
              <span className={s.counts.failed ? "text-red-600" : "text-slate-400"}>{s.counts.failed} failed</span>
              {s.counts.failed > 0 && (
                <button onClick={retry} disabled={!!busy} className={`${btn} border border-slate-200 text-slate-600 hover:bg-slate-50 !py-1.5`}>
                  {busy === "retry" ? <Loader2 size={14} className="animate-spin" /> : <RefreshCw size={14} />} Retry failed
                </button>
              )}
            </div>
          </div>
          {s.recent.length === 0 ? (
            <p className="text-sm text-slate-400 mt-4">Nothing yet. New website sign-ups will appear here.</p>
          ) : (
            <table className="w-full mt-4 text-sm">
              <tbody className="divide-y divide-slate-50">
                {s.recent.map((r, i) => (
                  <tr key={i}>
                    <td className="py-2 pr-3 text-slate-800 break-all">{r.email}</td>
                    <td className="py-2 pr-3 whitespace-nowrap">
                      {r.status === "sent" ? (
                        <span className="text-emerald-700">{r.cc_action === "updated" ? "Updated" : "Added"}</span>
                      ) : r.status === "failed" ? (
                        <span className="text-red-600" title={r.last_error || ""}>Failed</span>
                      ) : (
                        <span className="text-slate-500" title={r.last_error || ""}>Waiting</span>
                      )}
                    </td>
                    <td className="py-2 text-slate-400 text-xs whitespace-nowrap text-right">{formatPST(r.sent_at || r.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {s.recent.some((r) => r.status === "failed" && r.last_error) && (
            <p className="text-xs text-slate-500 mt-3">Hover over "Failed" to see why. Contacts with invalid email addresses can't be added.</p>
          )}
        </div>
      )}
    </div>
  );
}
