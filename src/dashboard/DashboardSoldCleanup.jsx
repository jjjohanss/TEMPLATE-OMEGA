import React, { useEffect, useMemo, useState } from "react";
import { Eraser, X } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { api } from "@/api/client";
import { listingKeys } from "@/lib/queries";

// Sold listings keep only their main photo and no OM. Listings marked Sold from now on
// are cleaned up automatically (migration 012 + the "buildout" Edge Function). This
// button cleans up sold listings that still have files: ones that were already sold
// before the clean-up was set up, or whose automatic clean-up didn't run.

// Whether a sold listing still has files the clean-up would delete.
export function hasSoldFiles(l) {
  const photos = (Array.isArray(l.images) ? l.images.filter(Boolean) : []).length;
  return l.status === "sold" && l.sold_cleanup !== "done" && (!!l.nda_om_path || !!l.om_url || photos > 1);
}

export async function cleanUpSold(ids) {
  return api.buildout.call("cleanup-sold", { ids });
}

export default function DashboardSoldCleanup({ listings }) {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");

  const waiting = useMemo(() => listings.filter(hasSoldFiles), [listings]);
  const due = listings.some((l) => l.status === "sold" && l.sold_cleanup === "due");

  // A listing that was just marked Sold is cleaned up a few seconds after saving;
  // refresh the list once so the dashboard shows the result.
  useEffect(() => {
    if (!due) return undefined;
    const t = setTimeout(() => qc.invalidateQueries({ queryKey: listingKeys.all }), 8000);
    return () => clearTimeout(t);
  }, [due, qc]);

  if (!waiting.length && !open) return null;

  const run = async () => {
    setBusy(true);
    setError("");
    try {
      setResult(await cleanUpSold(waiting.map((l) => l.id)));
      qc.invalidateQueries({ queryKey: listingKeys.all });
    } catch (e) {
      setError(e?.message || "The clean-up didn't finish. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const close = () => {
    if (busy) return;
    setOpen(false);
    setResult(null);
    setError("");
  };

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="flex items-center gap-2 px-3 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors"
      >
        <Eraser size={15} />
        Clean up sold listings ({waiting.length})
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
              <h2 className="text-slate-800 font-semibold text-base">Clean up sold listings</h2>
              <button onClick={close} disabled={busy} className="p-1.5 rounded-lg hover:bg-slate-100 disabled:opacity-40">
                <X size={18} className="text-slate-500" />
              </button>
            </div>

            <div className="p-6 space-y-4 text-sm text-slate-700">
              {!result && (
                <>
                  <p>
                    For the {waiting.length} sold listing{waiting.length === 1 ? "" : "s"} below, this permanently deletes the
                    OM and every photo except the main one. <strong>This can't be undone.</strong>
                  </p>
                  <p className="text-slate-500">
                    The listings stay, with their main photo, so their &ldquo;has sold&rdquo; pages, OM download history and NDA
                    requests keep working. Files another listing also uses are kept.
                  </p>
                  <ul className="max-h-48 overflow-y-auto border border-slate-100 rounded-lg divide-y divide-slate-100">
                    {waiting.map((l) => (
                      <li key={l.id} className="px-3 py-2 flex justify-between gap-3">
                        <span className="truncate">{l.title || l.address}</span>
                        <span className="text-xs text-slate-400 flex-shrink-0">
                          {[l.nda_om_path || l.om_url ? "OM" : null,
                            (l.images || []).filter(Boolean).length > 1 ? `${(l.images || []).filter(Boolean).length - 1} photos` : null]
                            .filter(Boolean).join(" + ")}
                        </span>
                      </li>
                    ))}
                  </ul>
                </>
              )}

              {result && (
                <div className="space-y-2">
                  <p className="font-medium text-slate-800">
                    Cleaned up {result.listings} listing{result.listings === 1 ? "" : "s"}: {result.photos} photo file
                    {result.photos === 1 ? "" : "s"} and {result.oms} OM{result.oms === 1 ? "" : "s"} deleted.
                  </p>
                  {result.errors?.length > 0 && (
                    <div className="text-red-600">
                      <p>These couldn't be cleaned up (try again later):</p>
                      <ul className="list-disc pl-5">{result.errors.map((e) => <li key={e}>{e}</li>)}</ul>
                    </div>
                  )}
                </div>
              )}

              {error && <p className="text-red-600">{error}</p>}
            </div>

            <div className="flex justify-end gap-3 px-6 py-4 border-t border-slate-100">
              <button onClick={close} disabled={busy} className="px-4 py-2 text-sm text-slate-600 border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-50">
                {result ? "Close" : "Cancel"}
              </button>
              {!result && (
                <button onClick={run} disabled={busy || !waiting.length} className="px-5 py-2 text-sm font-medium bg-red-600 text-white rounded-lg hover:bg-red-700 disabled:opacity-50">
                  {busy ? "Deleting…" : `Delete files for ${waiting.length} listing${waiting.length === 1 ? "" : "s"}`}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
