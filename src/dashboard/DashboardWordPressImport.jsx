import React, { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Download, X, CheckCircle2, AlertTriangle, Loader2 } from "lucide-react";
import { api } from "@/api/client";
import { fetchPosts, importPost, normTitle, storySlug, decodeText } from "@/lib/wordpressImport";

const DEFAULT_SITE = "https://farislee.com";
const PARALLEL = 2; // posts imported at the same time (the old site limits how fast it can be read)

// Dashboard → News → "Import from WordPress".
// Copies the newest posts from a WordPress site into News: text, dates, categories,
// featured and inline images (resized and stored in Supabase). Safe to run again:
// posts already imported, or already here with the same title, are skipped.
export default function DashboardWordPressImport() {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [ready, setReady] = useState(null); // null = checking, true, or an error message
  const [site, setSite] = useState(DEFAULT_SITE);
  const [count, setCount] = useState(500);
  const [publish, setPublish] = useState(true);
  const [phase, setPhase] = useState("setup"); // setup | fetching | importing | done
  const [fetched, setFetched] = useState({ got: 0, total: null });
  const [progress, setProgress] = useState({ done: 0, total: 0, imported: 0, skipped: 0, linked: 0 });
  const [failures, setFailures] = useState([]);
  const [notes, setNotes] = useState([]);
  const stopRef = useRef(false);

  useEffect(() => {
    if (!open || ready !== null) return;
    api.news.importIndex().then(() => setReady(true)).catch(() => setReady("not-migrated"));
  }, [open, ready]);

  const run = async () => {
    stopRef.current = false;
    setFailures([]);
    setNotes([]);
    setPhase("fetching");
    let siteHost;
    try {
      siteHost = new URL(site).hostname.replace(/^www\./, "");
    } catch {
      setFailures([{ title: "Setup", reason: "That isn't a valid web address." }]);
      setPhase("setup");
      return;
    }

    let posts;
    try {
      posts = await fetchPosts(site, Math.max(1, Math.min(2000, Number(count) || 0)), (got, total) => setFetched({ got, total }));
    } catch (err) {
      setFailures([{ title: "Couldn't read the WordPress site", reason: err?.message || String(err) }]);
      setPhase("setup");
      return;
    }

    // What's already here: by WordPress ID, or (for stories entered by hand) by title.
    const existing = await api.news.importIndex();
    const byWpId = new Set(existing.filter((s) => s.wordpress_id).map((s) => Number(s.wordpress_id)));
    const byTitle = new Map(existing.map((s) => [normTitle(s.title), s]));

    // Old address → new slug, so links between posts point at their new pages.
    const slugsByPath = new Map();
    for (const p of posts) {
      const path = new URL(p.link).pathname.replace(/\/?$/, "/");
      const same = byTitle.get(normTitle(p.title?.rendered));
      slugsByPath.set(path, same?.slug || storySlug(p));
    }

    const counts = { done: 0, total: posts.length, imported: 0, skipped: 0, linked: 0 };
    const fails = [];
    const allNotes = [];
    setPhase("importing");
    setProgress({ ...counts });

    const queue = [...posts];
    const worker = async () => {
      while (queue.length && !stopRef.current) {
        const post = queue.shift();
        const title = decodeText(post.title?.rendered);
        try {
          const same = byTitle.get(normTitle(post.title?.rendered));
          if (byWpId.has(post.id)) {
            counts.skipped++;
          } else if (same) {
            // Already on the site (entered by hand): just remember where it came from.
            await api.entities.NewsStory.update(same.id, { wordpress_id: post.id, wordpress_path: new URL(post.link).pathname });
            counts.linked++;
          } else {
            const n = await importPost(post, { siteHost, slugsByPath, publish });
            if (n.length) allNotes.push(...n.map((x) => `${title}: ${x}`));
            counts.imported++;
          }
        } catch (err) {
          fails.push({ title, reason: err?.message || String(err) });
          setFailures([...fails]);
        }
        counts.done++;
        setProgress({ ...counts });
        setNotes([...allNotes]);
      }
    };
    try {
      await Promise.all(Array.from({ length: PARALLEL }, worker));
    } finally {
      setPhase("done");
      qc.invalidateQueries({ queryKey: ["news-stories"] });
      qc.invalidateQueries({ queryKey: ["news"] });
    }
  };

  const busy = phase === "fetching" || phase === "importing";
  const pct = progress.total ? Math.round((progress.done / progress.total) * 100) : 0;
  const close = () => { if (!busy) { setOpen(false); setPhase("setup"); } };

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="flex items-center gap-2 px-3 py-2 bg-white border border-slate-200 text-slate-600 text-sm font-medium rounded-lg hover:bg-slate-50 transition-colors flex-shrink-0"
      >
        <Download size={15} />
        Import from WordPress
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
              <h2 className="text-slate-800 font-semibold text-base">Import from WordPress</h2>
              <button onClick={close} disabled={busy} className="p-1.5 rounded-lg hover:bg-slate-100 disabled:opacity-40">
                <X size={18} className="text-slate-500" />
              </button>
            </div>

            <div className="px-6 py-5 space-y-4 text-sm text-slate-600">
              {ready === null && <p className="flex items-center gap-2"><Loader2 size={14} className="animate-spin" /> Checking…</p>}
              {ready === "not-migrated" && (
                <p className="text-red-600">
                  The database isn't ready for this yet. In Supabase, open SQL Editor and run
                  <code className="mx-1 px-1 bg-slate-100 rounded">008_wordpress_import.sql</code>, then reload this page.
                </p>
              )}

              {ready === true && phase === "setup" && (
                <>
                  <p>
                    Copies the newest posts into News, with their dates, categories and images. Images are resized and
                    stored here, so nothing depends on the old site. Posts already imported, or already here with the
                    same title, are skipped, so you can run this again later to pick up new posts.
                  </p>
                  <label className="block">
                    <span className="block text-xs font-medium text-slate-500 mb-1">WordPress site</span>
                    <input value={site} onChange={(e) => setSite(e.target.value)} className="w-full px-3 py-2 border border-slate-200 rounded-lg" />
                  </label>
                  <label className="block">
                    <span className="block text-xs font-medium text-slate-500 mb-1">How many posts (newest first)</span>
                    <input type="number" min={1} max={2000} value={count} onChange={(e) => setCount(e.target.value)} className="w-32 px-3 py-2 border border-slate-200 rounded-lg" />
                  </label>
                  <label className="flex items-center gap-2">
                    <input type="checkbox" checked={publish} onChange={(e) => setPublish(e.target.checked)} />
                    Publish imported stories right away (untick to review them first)
                  </label>
                  <p className="text-xs text-slate-500">Takes roughly 10–20 minutes for 500 posts. Keep this tab open; you can stop and run it again later.</p>
                </>
              )}

              {phase === "fetching" && (
                <p className="flex items-center gap-2">
                  <Loader2 size={14} className="animate-spin" /> Reading posts… {fetched.got}{fetched.total ? ` (site has ${fetched.total})` : ""}
                </p>
              )}

              {(phase === "importing" || phase === "done") && (
                <div className="space-y-2">
                  <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div className="h-full bg-blue-600 transition-all" style={{ width: `${pct}%` }} />
                  </div>
                  <p className="tabular-nums">
                    {progress.done} of {progress.total} posts · {progress.imported} imported
                    {progress.linked ? ` · ${progress.linked} already here` : ""}
                    {progress.skipped ? ` · ${progress.skipped} imported before` : ""}
                  </p>
                  {phase === "done" && (
                    <p className={`flex items-center gap-2 font-medium ${failures.length ? "text-amber-700" : "text-emerald-700"}`}>
                      {failures.length ? <AlertTriangle size={15} /> : <CheckCircle2 size={15} />}
                      {stopRef.current ? "Stopped. Run it again to continue." : "Done."}
                      {failures.length ? ` ${failures.length} post${failures.length === 1 ? "" : "s"} couldn't be imported.` : ""}
                    </p>
                  )}
                </div>
              )}

              {failures.length > 0 && (
                <ul className="max-h-36 overflow-y-auto text-xs bg-amber-50 border border-amber-100 rounded-lg p-3 space-y-1">
                  {failures.map((f, i) => <li key={i}><span className="font-medium">{f.title}</span>: {f.reason}</li>)}
                </ul>
              )}
              {phase === "done" && notes.length > 0 && (
                <details className="text-xs">
                  <summary className="cursor-pointer text-slate-500">{notes.length} image note{notes.length === 1 ? "" : "s"}</summary>
                  <ul className="max-h-36 overflow-y-auto mt-2 space-y-1 break-all">{notes.map((n, i) => <li key={i}>{n}</li>)}</ul>
                </details>
              )}
            </div>

            <div className="flex justify-end gap-3 px-6 py-4 border-t border-slate-100">
              {busy ? (
                <button onClick={() => { stopRef.current = true; }} disabled={phase === "fetching"} className="px-4 py-2 text-sm text-slate-600 border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-40">
                  Stop
                </button>
              ) : (
                <>
                  <button onClick={close} className="px-4 py-2 text-sm text-slate-600 border border-slate-200 rounded-lg hover:bg-slate-50">Close</button>
                  {ready === true && phase === "setup" && (
                    <button onClick={run} className="px-5 py-2 text-sm font-medium bg-blue-600 text-white rounded-lg hover:bg-blue-700">
                      Import {Number(count) || 0} Posts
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
