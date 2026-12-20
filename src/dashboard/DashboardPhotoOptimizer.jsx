import React, { useEffect, useMemo, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { ImageDown, X, CheckCircle2, AlertTriangle, Loader2 } from "lucide-react";
import { api } from "@/api/client";
import { listingKeys } from "@/lib/queries";
import { createVariants, photosNeedingVariants } from "@/lib/imageOptimizer";

// Dashboard → Listings → "Optimize Photos": makes resized WebP copies (plus a JPEG for older
// browsers) of every listing photo that doesn't have them yet, in this browser, and uploads them.
// New uploads are optimized automatically; this is for photos added before that.
export default function DashboardPhotoOptimizer({ listings = [] }) {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [supported, setSupported] = useState(null);
  const [includeSold, setIncludeSold] = useState(false);
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState({ done: 0, total: 0, current: "" });
  const [failures, setFailures] = useState([]);
  const [finished, setFinished] = useState(false);
  const stopRef = useRef(false);

  useEffect(() => {
    if (open && supported === null) api.entities.Listing.supportsImageVariants().then(setSupported);
  }, [open, supported]);

  const todo = useMemo(
    () => listings
      .filter((l) => includeSold || l.status !== "sold")
      .map((l) => ({ listing: l, photos: photosNeedingVariants(l) }))
      .filter((t) => t.photos.length),
    [listings, includeSold]
  );
  const totalPhotos = todo.reduce((n, t) => n + t.photos.length, 0);
  const pendingAll = listings.reduce((n, l) => n + photosNeedingVariants(l).length, 0);

  const run = async () => {
    stopRef.current = false;
    setRunning(true);
    setFinished(false);
    setFailures([]);
    let done = 0;
    const fails = [];
    setProgress({ done, total: totalPhotos, current: "" });
    try {
      for (const { listing, photos } of todo) {
        if (stopRef.current) break;
        const name = listing.title || listing.address;
        const added = {};
        for (const url of photos) {
          if (stopRef.current) break;
          setProgress({ done, total: totalPhotos, current: name });
          try {
            added[url] = await createVariants(url);
          } catch (err) {
            fails.push({ name, url, reason: err?.message || String(err) });
            setFailures([...fails]);
          }
          done += 1;
          setProgress({ done, total: totalPhotos, current: name });
        }
        // Save after each listing, so stopping (or closing the tab) keeps the work done so far.
        if (Object.keys(added).length) {
          try {
            await api.entities.Listing.update(listing.id, { image_variants: { ...(listing.image_variants || {}), ...added } });
          } catch (err) {
            fails.push({ name, url: "", reason: "couldn't save: " + (err?.message || err) });
            setFailures([...fails]);
          }
        }
      }
    } finally {
      setRunning(false);
      setFinished(true);
      qc.invalidateQueries({ queryKey: listingKeys.all });
    }
  };

  const pct = progress.total ? Math.round((progress.done / progress.total) * 100) : 0;

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        title="Make fast-loading copies of listing photos"
        className="flex items-center gap-2 px-3 py-2 bg-white border border-slate-200 text-slate-600 text-sm font-medium rounded-lg hover:bg-slate-50 transition-colors"
      >
        <ImageDown size={15} />
        Optimize Photos
        {pendingAll > 0 && <span className="ml-0.5 px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-700 text-[11px] font-semibold">{pendingAll}</span>}
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
              <h2 className="text-slate-800 font-semibold text-base">Optimize Listing Photos</h2>
              <button onClick={() => !running && setOpen(false)} disabled={running} className="p-1.5 rounded-lg hover:bg-slate-100 disabled:opacity-40">
                <X size={18} className="text-slate-500" />
              </button>
            </div>

            <div className="px-6 py-5 space-y-4 text-sm text-slate-600">
              {supported === null && <p className="flex items-center gap-2"><Loader2 size={14} className="animate-spin" /> Checking…</p>}

              {supported === false && (
                <p className="text-red-600">
                  The database isn't ready for this yet. In Supabase, open SQL Editor and run
                  <code className="mx-1 px-1 bg-slate-100 rounded">007_image_variants.sql</code>, then reload this page.
                </p>
              )}

              {supported && !running && !finished && (
                <>
                  <p>
                    Makes smaller, faster-loading copies (WebP, plus a JPEG for older browsers) of each photo, sized for
                    listing cards and property pages. Originals are kept. Photos you upload from now on are done automatically.
                  </p>
                  <label className="flex items-center gap-2">
                    <input type="checkbox" checked={includeSold} onChange={(e) => setIncludeSold(e.target.checked)} />
                    Include sold listings (only the first photo of these is shown publicly)
                  </label>
                  <p className="font-medium text-slate-800">
                    {totalPhotos === 0
                      ? "All photos are already optimized."
                      : `${totalPhotos} photo${totalPhotos === 1 ? "" : "s"} across ${todo.length} listing${todo.length === 1 ? "" : "s"} to optimize.`}
                  </p>
                  {totalPhotos > 0 && (
                    <p className="text-xs text-slate-500">
                      Takes about 1–3 seconds per photo. Keep this tab open; you can stop at any time and pick up where you left off.
                    </p>
                  )}
                </>
              )}

              {(running || finished) && (
                <div className="space-y-2">
                  <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div className="h-full bg-blue-600 transition-all" style={{ width: `${pct}%` }} />
                  </div>
                  <p className="tabular-nums">
                    {progress.done} of {progress.total} photos{running && progress.current ? ` · ${progress.current}` : ""}
                  </p>
                  {finished && (
                    <p className={`flex items-center gap-2 font-medium ${failures.length ? "text-amber-700" : "text-emerald-700"}`}>
                      {failures.length ? <AlertTriangle size={15} /> : <CheckCircle2 size={15} />}
                      {stopRef.current ? "Stopped. " : "Done. "}
                      {failures.length ? `${failures.length} photo${failures.length === 1 ? "" : "s"} couldn't be optimized; the site shows the original for those.` : "The site now serves the optimized photos."}
                    </p>
                  )}
                </div>
              )}

              {failures.length > 0 && (
                <ul className="max-h-40 overflow-y-auto text-xs bg-amber-50 border border-amber-100 rounded-lg p-3 space-y-1">
                  {failures.map((f, i) => (
                    <li key={i}><span className="font-medium">{f.name}</span>: {f.reason}</li>
                  ))}
                </ul>
              )}
            </div>

            <div className="flex justify-end gap-3 px-6 py-4 border-t border-slate-100">
              {running ? (
                <button onClick={() => { stopRef.current = true; }} className="px-4 py-2 text-sm text-slate-600 border border-slate-200 rounded-lg hover:bg-slate-50">
                  Stop
                </button>
              ) : (
                <>
                  <button onClick={() => { setOpen(false); setFinished(false); }} className="px-4 py-2 text-sm text-slate-600 border border-slate-200 rounded-lg hover:bg-slate-50">
                    Close
                  </button>
                  {supported && !finished && totalPhotos > 0 && (
                    <button onClick={run} className="px-5 py-2 text-sm font-medium bg-blue-600 text-white rounded-lg hover:bg-blue-700">
                      Optimize {totalPhotos} Photo{totalPhotos === 1 ? "" : "s"}
                    </button>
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
