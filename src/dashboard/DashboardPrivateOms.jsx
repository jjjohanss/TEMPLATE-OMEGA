import React, { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { FileLock2, X, CheckCircle2, AlertTriangle, Loader2 } from "lucide-react";
import { api } from "@/api/client";
import { listingKeys } from "@/lib/queries";

// Dashboard → Listings → "Make OMs private": shown while any listing still has an old
// public OM link. Copies each linked PDF into the private OM storage, removes the public
// link and deletes the public copy stored on this site.
export default function DashboardPrivateOms({ listings = [] }) {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const publicOms = listings.filter((l) => (l.om_url || "").trim());
  if (!publicOms.length && !open) return null;

  const run = async () => {
    setRunning(true);
    setError("");
    try {
      setResult(await api.buildout.call("privatize-oms"));
    } catch (e) {
      setError(e.message);
    } finally {
      setRunning(false);
      qc.invalidateQueries({ queryKey: listingKeys.all });
    }
  };

  return (
    <>
      <button
        onClick={() => { setOpen(true); setResult(null); setError(""); }}
        title="Move public OM links into private storage"
        className="flex items-center gap-2 px-3 py-2 bg-white border border-amber-300 text-amber-800 text-sm font-medium rounded-lg hover:bg-amber-50 transition-colors"
      >
        <FileLock2 size={15} />
        Make OMs Private
        <span className="ml-0.5 px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-700 text-[11px] font-semibold">{publicOms.length}</span>
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
              <h2 className="text-slate-800 font-semibold text-base">Make OMs Private</h2>
              <button onClick={() => !running && setOpen(false)} disabled={running} className="p-1.5 rounded-lg hover:bg-slate-100 disabled:opacity-40">
                <X size={18} className="text-slate-500" />
              </button>
            </div>
            <div className="px-6 py-5 space-y-4 text-sm text-slate-600">
              {!result && (
                <>
                  <p>
                    {publicOms.length} listing{publicOms.length === 1 ? " has" : "s have"} an OM saved as a public link. The website
                    no longer shows these links. This copies each PDF into private storage, so visitors who sign up get a
                    download link that expires after 5 minutes, and deletes the public copy stored on this site.
                  </p>
                  <ul className="max-h-32 overflow-y-auto text-xs bg-slate-50 border border-slate-100 rounded-lg p-2 space-y-0.5">
                    {publicOms.map((l) => <li key={l.id}>{l.title || l.address}</li>)}
                  </ul>
                  <p className="text-xs text-slate-400">
                    Links to files on other websites (for example Buildout or Dropbox) are copied too, but the original
                    file stays wherever it's hosted; remove it there if it should no longer be public.
                  </p>
                </>
              )}
              {running && <p className="flex items-center gap-2"><Loader2 size={14} className="animate-spin" /> Moving OMs…</p>}
              {error && <p className="text-red-600">{error}</p>}
              {result && (
                <div className="space-y-2">
                  <p className={`flex items-center gap-2 font-medium ${result.failed?.length ? "text-amber-700" : "text-emerald-700"}`}>
                    {result.failed?.length ? <AlertTriangle size={15} /> : <CheckCircle2 size={15} />}
                    {(result.moved?.length || 0) + (result.cleared?.length || 0)} OM{(result.moved?.length || 0) + (result.cleared?.length || 0) === 1 ? " is" : "s are"} now private.
                  </p>
                  {result.failed?.length > 0 && (
                    <>
                      <p className="text-xs">These couldn't be copied. Open the listing and upload the PDF under "Offering Memorandum (private)":</p>
                      <ul className="max-h-32 overflow-y-auto text-xs bg-amber-50 border border-amber-100 rounded-lg p-2 space-y-0.5">
                        {result.failed.map((f, i) => <li key={i}><span className="font-medium">{f.name}</span>: {f.reason}</li>)}
                      </ul>
                    </>
                  )}
                </div>
              )}
            </div>
            <div className="flex justify-end gap-3 px-6 py-4 border-t border-slate-100">
              {!running && (
                <button onClick={() => setOpen(false)} className="px-4 py-2 text-sm text-slate-600 border border-slate-200 rounded-lg hover:bg-slate-50">
                  Close
                </button>
              )}
              {!running && !result && (
                <button onClick={run} className="px-5 py-2 text-sm font-medium bg-blue-600 text-white rounded-lg hover:bg-blue-700">
                  Make {publicOms.length} OM{publicOms.length === 1 ? "" : "s"} Private
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
