import React, { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { RefreshCw, X, CheckCircle2, AlertTriangle, Loader2, ChevronDown, ChevronRight } from "lucide-react";
import { api } from "@/api/client";
import { listingKeys } from "@/lib/queries";
import { createVariants, photosNeedingVariants } from "@/lib/imageOptimizer";
import { formatPST } from "@/lib/format";

// Dashboard → Listings → "Buildout": copies sale listings from Buildout into the website
// and keeps them up to date. The work happens in the "buildout" Edge Function (the API key
// stays on the server); this panel starts it, shows what changed, and then makes the
// fast-loading copies of new photos in this browser, like "Optimize Photos" does.
export default function DashboardBuildoutSync() {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [phase, setPhase] = useState("");        // "" | "sync" | "media" | "photos"
  const [progress, setProgress] = useState("");
  const [result, setResult] = useState(null);
  const [runError, setRunError] = useState("");
  const [preview, setPreview] = useState(null);
  const [previewing, setPreviewing] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const stopRef = useRef(false);
  const running = !!phase;

  const loadStatus = async () => {
    setLoadError("");
    try {
      setStatus(await api.buildout.call("status"));
    } catch (e) {
      setLoadError(e.message);
    }
  };
  useEffect(() => { if (open) loadStatus(); }, [open]);

  const toggleDaily = async (on) => {
    try { setStatus(await api.buildout.call("settings", { auto_sync: on })); } catch (e) { setRunError(e.message); }
  };

  const checkConnection = async () => {
    setPreviewing(true);
    setRunError("");
    try {
      setPreview(await api.buildout.call("preview"));
      setShowPreview(true);
    } catch (e) {
      setRunError(e.message);
    } finally {
      setPreviewing(false);
    }
  };

  // Fast-loading copies of the photos the sync just brought in.
  const optimizePhotos = async () => {
    if (!(await api.entities.Listing.supportsImageVariants())) return { done: 0, failed: 0 };
    const all = await api.entities.Listing.list("-created_date", 1000);
    const todo = all
      .filter((l) => l.buildout_id && l.status !== "sold")
      .map((l) => ({ l, photos: photosNeedingVariants(l) }))
      .filter((t) => t.photos.length);
    const total = todo.reduce((n, t) => n + t.photos.length, 0);
    let done = 0, failed = 0;
    for (const { l, photos } of todo) {
      if (stopRef.current) break;
      const added = {};
      for (const url of photos) {
        if (stopRef.current) break;
        setProgress(`Optimizing photos: ${done + 1} of ${total} · ${l.title || l.address}`);
        try { added[url] = await createVariants(url); } catch { failed++; }
        done++;
      }
      if (Object.keys(added).length) {
        await api.entities.Listing.update(l.id, { image_variants: { ...(l.image_variants || {}), ...added } }).catch(() => { failed++; });
      }
    }
    return { done, failed };
  };

  const runSync = async () => {
    stopRef.current = false;
    setRunError("");
    setResult(null);
    try {
      setPhase("sync");
      setProgress("Reading listings from Buildout…");
      // If Supabase stops a run (time limit), try again: every step picks up where it stopped.
      const call = async (action) => {
        for (let attempt = 1; ; attempt++) {
          try {
            return await api.buildout.call(action);
          } catch (e) {
            if (!e.temporary || attempt >= 4 || stopRef.current) throw e;
            setProgress(`Supabase paused the sync; continuing (try ${attempt + 1} of 4)…`);
            await new Promise((res) => setTimeout(res, 5000));
          }
        }
      };
      const r = await call("sync");
      if (r.busy) throw new Error("A sync is already running (probably the daily one). Try again in 3 minutes.");
      if (r.error) throw new Error(r.error);
      let media = r.media || { photos: 0, oms: 0, errors: [], more: false };
      const totals = { photos: media.photos, oms: media.oms, errors: [...(media.errors || [])] };
      setPhase("media");
      while (media.more && !stopRef.current) {
        setProgress(`Copying photos and OMs… ${totals.photos} photo${totals.photos === 1 ? "" : "s"}, ${totals.oms} OM${totals.oms === 1 ? "" : "s"} so far`);
        media = (await call("media")).media;
        totals.photos += media.photos; totals.oms += media.oms; totals.errors.push(...(media.errors || []));
      }
      qc.invalidateQueries({ queryKey: listingKeys.all });
      setPhase("photos");
      const opt = await optimizePhotos();
      setResult({ ...r, media: totals, optimized: opt, stopped: stopRef.current });
    } catch (e) {
      setRunError(e.message);
    } finally {
      setPhase("");
      setProgress("");
      qc.invalidateQueries({ queryKey: listingKeys.all });
      loadStatus();
    }
  };

  const last = result || status?.last_result;
  const notReady = status && !status.configured;

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        title="Copy and update listings from Buildout"
        className="flex items-center gap-2 px-3 py-2 bg-white border border-slate-200 text-slate-600 text-sm font-medium rounded-lg hover:bg-slate-50 transition-colors"
      >
        <RefreshCw size={15} />
        Buildout
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-xl max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
              <h2 className="text-slate-800 font-semibold text-base">Sync Listings from Buildout</h2>
              <button onClick={() => !running && setOpen(false)} disabled={running} className="p-1.5 rounded-lg hover:bg-slate-100 disabled:opacity-40">
                <X size={18} className="text-slate-500" />
              </button>
            </div>

            <div className="px-6 py-5 space-y-4 text-sm text-slate-600 overflow-y-auto">
              {!status && !loadError && <p className="flex items-center gap-2"><Loader2 size={14} className="animate-spin" /> Checking…</p>}
              {loadError && <p className="text-red-600">{loadError}</p>}

              {notReady && (
                <div className="bg-amber-50 border border-amber-100 rounded-lg p-3 text-amber-800">
                  Add your Buildout API key in Supabase: <strong>Edge Functions → Secrets</strong>, name
                  <code className="mx-1 px-1 bg-white rounded">BUILDOUT_API_KEY</code>. Then reopen this window.
                </div>
              )}

              {status && !notReady && (
                <>
                  <p>
                    Copies your Buildout sale listings into the website and keeps them up to date: new listings are added,
                    details, prices, brokers and photos are updated, under contract listings are hidden and closed ones
                    are marked sold. Photos are saved on this site; OMs are stored privately. Listings already on the
                    site are matched by address, so nothing is duplicated.
                  </p>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="bg-slate-50 rounded-lg p-3">
                      <p className="text-xs text-slate-400 uppercase tracking-wide">Linked to Buildout</p>
                      <p className="text-slate-800 font-semibold text-lg">{status.linked} listing{status.linked === 1 ? "" : "s"}</p>
                    </div>
                    <div className="bg-slate-50 rounded-lg p-3">
                      <p className="text-xs text-slate-400 uppercase tracking-wide">Last sync</p>
                      <p className="text-slate-800 font-semibold">{status.last_sync_at ? formatPST(status.last_sync_at) : "Never"}</p>
                    </div>
                  </div>
                  <label className="flex items-center gap-2">
                    <input type="checkbox" checked={!!status.auto_sync} disabled={running} onChange={(e) => toggleDaily(e.target.checked)} />
                    Sync automatically every day (early morning)
                  </label>
                  {status.media_pending > 0 && !running && (
                    <p className="text-xs text-amber-700">{status.media_pending} listing{status.media_pending === 1 ? " is" : "s are"} still waiting for photos or an OM to be copied. Sync now to finish.</p>
                  )}
                </>
              )}

              {running && (
                <p className="flex items-center gap-2 text-slate-800"><Loader2 size={14} className="animate-spin" /> {progress || "Working…"}</p>
              )}
              {running && <p className="text-xs text-slate-400">Keep this window open. The first sync copies every photo and can take several minutes.</p>}

              {runError && (
                <p className="text-red-600 flex items-start gap-2">
                  <AlertTriangle size={15} className="mt-0.5 flex-shrink-0" />
                  <span>{runError} Click Sync Now again; it continues where it stopped and won't create duplicates.</span>
                </p>
              )}

              {!running && last && <SyncResult r={last} fresh={!!result} />}

              {preview && (
                <div className="border border-slate-200 rounded-lg">
                  <button onClick={() => setShowPreview((v) => !v)} className="w-full flex items-center gap-1.5 px-3 py-2 text-left text-xs font-medium text-slate-700">
                    {showPreview ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                    Connection OK: {preview.count_on_market} listing{preview.count_on_market === 1 ? "" : "s"} on the market in Buildout
                  </button>
                  {showPreview && preview.sample && (
                    <div className="px-3 pb-3 text-xs space-y-1">
                      <p>Example: <strong>{preview.sample.mapped?.title}</strong>, {preview.sample.mapped?.address}, {preview.sample.mapped?.city} {preview.sample.mapped?.state}</p>
                      <p>{preview.sample.photos_found} photo{preview.sample.photos_found === 1 ? "" : "s"} found · OM {preview.sample.om_found ? "found" : "not found"}</p>
                      <details>
                        <summary className="cursor-pointer text-slate-400">Technical details (what Buildout sends)</summary>
                        <pre className="mt-2 max-h-56 overflow-auto bg-slate-50 p-2 rounded text-[11px] whitespace-pre-wrap break-all">
                          {JSON.stringify({ fields: preview.sample.fields, first_photo: preview.sample.first_photo, first_document: preview.sample.first_document, mapped: preview.sample.mapped }, null, 2)}
                        </pre>
                      </details>
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="flex flex-wrap justify-end gap-3 px-6 py-4 border-t border-slate-100">
              {running ? (
                phase === "sync" ? null : (
                  <button onClick={() => { stopRef.current = true; }} className="px-4 py-2 text-sm text-slate-600 border border-slate-200 rounded-lg hover:bg-slate-50">
                    Stop
                  </button>
                )
              ) : (
                <>
                  <button onClick={() => setOpen(false)} className="px-4 py-2 text-sm text-slate-600 border border-slate-200 rounded-lg hover:bg-slate-50">
                    Close
                  </button>
                  {status && !notReady && (
                    <>
                      <button onClick={checkConnection} disabled={previewing} className="px-4 py-2 text-sm text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-50">
                        {previewing ? "Checking…" : "Check Connection"}
                      </button>
                      <button onClick={runSync} className="flex items-center gap-2 px-5 py-2 text-sm font-medium bg-blue-600 text-white rounded-lg hover:bg-blue-700">
                        <RefreshCw size={14} /> Sync Now
                      </button>
                    </>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function List({ title, items, tone = "slate" }) {
  if (!items?.length) return null;
  const cls = tone === "amber" ? "bg-amber-50 border-amber-100" : "bg-slate-50 border-slate-100";
  return (
    <div>
      <p className="text-xs font-semibold text-slate-700 mb-1">{title} ({items.length})</p>
      <ul className={`max-h-32 overflow-y-auto text-xs border rounded-lg p-2 space-y-0.5 ${cls}`}>
        {items.map((x, i) => <li key={i}>{x}</li>)}
      </ul>
    </div>
  );
}

function SyncResult({ r, fresh }) {
  if (r.error) {
    return <p className="text-red-600 flex items-start gap-2"><AlertTriangle size={15} className="mt-0.5 flex-shrink-0" /> Last sync failed: {r.error}</p>;
  }
  const problems = [...(r.errors || []), ...(r.media?.errors || [])];
  return (
    <div className="space-y-3 border-t border-slate-100 pt-4">
      <p className={`flex items-center gap-2 font-medium ${problems.length ? "text-amber-700" : "text-emerald-700"}`}>
        {problems.length ? <AlertTriangle size={15} /> : <CheckCircle2 size={15} />}
        {fresh ? (r.stopped ? "Stopped." : "Sync finished.") : "Last sync:"} {r.created?.length || 0} added, {r.updated || 0} updated
        {r.media ? `, ${r.media.photos || 0} photo${r.media.photos === 1 ? "" : "s"} and ${r.media.oms || 0} OM${r.media.oms === 1 ? "" : "s"} copied` : ""}.
      </p>
      {r.optimized?.done > 0 && <p className="text-xs">{r.optimized.done} photo{r.optimized.done === 1 ? "" : "s"} optimized for fast loading{r.optimized.failed ? ` (${r.optimized.failed} failed; use Optimize Photos to retry)` : ""}.</p>}
      <List title="Added" items={r.created} />
      <List title="Matched to listings already on the site" items={r.matched} />
      <List title="Marked sold" items={r.sold} />
      <List title="Hidden (no longer on the market in Buildout)" items={r.off_market} />
      {r.locked > 0 && <p className="text-xs">{r.locked} listing{r.locked === 1 ? "" : "s"} skipped because "Keep my edits" is ticked.</p>}
      <List
        title="Brokers in Buildout not found on the Brokers page (add them there with the same email to link them)"
        items={r.unmatched_brokers}
        tone="amber"
      />
      <List title="Problems" items={problems} tone="amber" />
    </div>
  );
}
