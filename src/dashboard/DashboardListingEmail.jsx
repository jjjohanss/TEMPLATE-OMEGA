import React, { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { X, Download, Copy, Check, AlertTriangle } from "lucide-react";
import { brokersQuery } from "@/lib/queries";
import { slugify } from "@/lib/slug";
import {
  buildListingEmail, relatedCandidates, brokerOfRecordFrom, downloadHtml, listingTitle, formatPrice, formatCap,
} from "@/lib/listingEmail";

// Dashboard → Listings → envelope icon: the listing email template filled in with this
// property, two related properties chosen from listings with the same brokers, a live
// preview, and Download / Copy of the finished HTML.
export default function DashboardListingEmail({ listing, listings = [], onClose }) {
  const { data: brokers = [], isLoading: brokersLoading } = useQuery(brokersQuery);
  const candidates = useMemo(() => relatedCandidates(listing, listings), [listing, listings]);
  const [related1, setRelated1] = useState(candidates[0]?.id || "");
  const [related2, setRelated2] = useState(candidates[1]?.id || "");
  const [brokerOfRecord, setBrokerOfRecord] = useState(() => brokerOfRecordFrom(listing.description));
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const byId = useMemo(() => new Map(candidates.map((l) => [l.id, l])), [candidates]);
  const related = useMemo(() => [byId.get(related1), byId.get(related2)].filter(Boolean), [byId, related1, related2]);

  const { html, warnings } = useMemo(
    () => (brokersLoading ? { html: "", warnings: [] } : buildListingEmail(listing, { brokers, related, brokerOfRecord })),
    [listing, brokers, brokersLoading, related, brokerOfRecord]
  );

  const brokerNames = (listing.brokers || [])
    .map((s) => brokers.find((b) => b.slug === s)?.name || s)
    .join(" & ");
  const fileName = `${slugify(listingTitle(listing), 60) || "listing"}-email.html`;
  const option = (l) => `${listingTitle(l)}${l.city ? ` · ${l.city}, ${l.state || ""}` : ""} · ${formatPrice(l.price)} · ${formatCap(l.cap_rate)}`;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(html);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.alert("Couldn't copy. Use Download HTML instead.");
    }
  };

  const selectCls = "w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500";
  const labelCls = "block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-6xl h-[92vh] flex flex-col">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
          <div>
            <h2 className="text-slate-800 font-semibold text-base">Listing Email</h2>
            <p className="text-slate-400 text-xs mt-0.5">{listingTitle(listing)}</p>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-slate-100" title="Close">
            <X size={18} className="text-slate-500" />
          </button>
        </div>

        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-[340px_1fr]">
          {/* Options */}
          <div className="p-6 space-y-5 overflow-y-auto border-b lg:border-b-0 lg:border-r border-slate-100 text-sm text-slate-600">
            <div>
              <p className={labelCls}>Related properties</p>
              <p className="text-xs text-slate-500 mb-3">
                Active listings with the same broker{(listing.brokers || []).length === 1 ? "" : "s"}
                {brokerNames ? `: ${brokerNames}` : ""}.
              </p>
              {candidates.length === 0 ? (
                <p className="text-xs text-amber-700 bg-amber-50 border border-amber-100 rounded-lg p-3">
                  {(listing.brokers || []).length
                    ? "No other active listing has exactly the same brokers, so the Related Properties section is left out."
                    : "This listing has no brokers assigned, so there are no related properties to choose from."}
                </p>
              ) : (
                <div className="space-y-3">
                  {[[related1, setRelated1, related2, 1], [related2, setRelated2, related1, 2]].map(([value, set, other, n]) => (
                    <div key={n}>
                      <label className="block text-xs text-slate-500 mb-1">Related property {n}</label>
                      <select className={selectCls} value={value} onChange={(e) => set(e.target.value)}>
                        <option value="">— None —</option>
                        {candidates.map((l) => (
                          <option key={l.id} value={l.id} disabled={l.id === other}>{option(l)}</option>
                        ))}
                      </select>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <label className={labelCls}>Broker of record line</label>
              <textarea
                className={`${selectCls} h-20 resize-y`}
                value={brokerOfRecord}
                onChange={(e) => setBrokerOfRecord(e.target.value)}
                placeholder="e.g. BROKER OF RECORD - NAME License No. 000000. Leave empty to leave it out."
              />
              <p className="text-[11px] text-slate-400 mt-1">Filled in from the description when it has a "Broker of Record" line.</p>
            </div>

            {warnings.length > 0 && (
              <ul className="text-xs text-amber-800 bg-amber-50 border border-amber-100 rounded-lg p-3 space-y-1">
                {warnings.map((w, i) => (
                  <li key={i} className="flex gap-1.5"><AlertTriangle size={13} className="mt-0.5 flex-shrink-0" />{w}</li>
                ))}
              </ul>
            )}

            <p className="text-[11px] text-slate-400">
              Constant Contact tags like [[trackingimage]] and [[viewAsWebpage]] are kept as they are.
            </p>
          </div>

          {/* Preview */}
          <div className="min-h-0 bg-slate-100 p-4 flex flex-col">
            {brokersLoading ? (
              <p className="text-slate-400 text-sm">Loading…</p>
            ) : (
              <iframe title="Email preview" srcDoc={html} sandbox="" className="flex-1 w-full bg-white rounded-lg border border-slate-200" />
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-3 px-6 py-4 border-t border-slate-100">
          <span className="text-xs text-slate-400 mr-auto">{fileName}</span>
          <button onClick={onClose} className="px-4 py-2 text-sm text-slate-600 border border-slate-200 rounded-lg hover:bg-slate-50">Close</button>
          <button onClick={copy} disabled={!html} className="flex items-center gap-2 px-4 py-2 text-sm text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-50">
            {copied ? <Check size={14} className="text-emerald-600" /> : <Copy size={14} />} {copied ? "Copied" : "Copy HTML"}
          </button>
          <button onClick={() => downloadHtml(html, fileName)} disabled={!html} className="flex items-center gap-2 px-5 py-2 text-sm font-medium bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50">
            <Download size={14} /> Download HTML
          </button>
        </div>
      </div>
    </div>
  );
}
