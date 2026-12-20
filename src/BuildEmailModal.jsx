import React, { useState } from "react";
import { Download, X, AlertTriangle, Search } from "lucide-react";
import { generatePropertyEmailHtml } from "@/lib/generatePropertyEmailHtml";
import { formatPrice } from "@/lib/formatPrice";

const MIN_RELATED = 2;
const MAX_RELATED = 6;

const searchMatch = (p, query) => {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  return [p.title, p.street, p.city, p.state, p.category]
    .filter(Boolean)
    .join(" ")
    .toLowerCase()
    .includes(q);
};

export default function BuildEmailModal({ properties, onClose, onGenerated }) {
  const [mainId, setMainId] = useState("");
  const [relatedIds, setRelatedIds] = useState([]);
  const [mainQuery, setMainQuery] = useState("");
  const [relatedQuery, setRelatedQuery] = useState("");
  const [error, setError] = useState("");

  const main = properties.find((p) => p.id === mainId) || null;
  const related = relatedIds.map((id) => properties.find((p) => p.id === id)).filter(Boolean);
  const mainList = properties.filter((p) => searchMatch(p, mainQuery));
  const relatedList = properties.filter((p) => p.id !== mainId && searchMatch(p, relatedQuery));
  const canBuild = !!main && related.length >= MIN_RELATED;
  const missing = !main
    ? []
    : [!main.bullets?.length && "highlights", !main.brokers?.length && "brokers"].filter(Boolean);

  const pickMain = (p) => {
    setMainId(p.id);
    setRelatedIds((prev) => prev.filter((id) => id !== p.id));
  };

  const toggleRelated = (p) => {
    setError("");
    setRelatedIds((prev) => {
      if (prev.includes(p.id)) return prev.filter((id) => id !== p.id);
      if (prev.length >= MAX_RELATED) return prev;
      return [...prev, p.id];
    });
  };

  const handleDownload = () => {
    try {
      const html = generatePropertyEmailHtml(main, related);
      const filename = `${(main.title || "property").replace(/[^a-z0-9]+/gi, "-").toLowerCase()}-email.html`;
      onGenerated(html, filename);
      onClose();
    } catch (e) {
      setError(e?.message || "Could not build the email.");
    }
  };

  const rowClass = (active) =>
    `w-full text-left px-3 py-2 rounded-md border transition-colors ${
      active ? "border-red-600 bg-red-50" : "border-gray-200 hover:bg-gray-50"
    }`;

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-start justify-center p-4 overflow-y-auto" onClick={onClose}>
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white border border-gray-200 rounded-lg w-full max-w-4xl my-6 shadow-xl"
      >
        <div className="flex items-start justify-between gap-4 border-b border-gray-200 px-5 py-4">
          <div>
            <h2 className="text-base font-bold text-gray-900">Build Email</h2>
            <p className="text-xs text-gray-500 mt-1">
              Pick the featured property, then attach {MIN_RELATED}–{MAX_RELATED} related properties.
            </p>
          </div>
          <button type="button" onClick={onClose} className="text-gray-400 hover:text-gray-600">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid gap-5 p-5 md:grid-cols-2">
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-gray-500 mb-2">Featured Property</h3>
            <div className="relative mb-2">
              <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={mainQuery}
                onChange={(e) => setMainQuery(e.target.value)}
                placeholder="Search properties…"
                className="w-full border border-gray-300 rounded-md pl-9 pr-3 py-2 text-sm focus:outline-none focus:border-red-500"
              />
            </div>
            <div className="border border-gray-200 rounded-md max-h-72 overflow-y-auto divide-y divide-gray-100">
              {mainList.map((p) => (
                <label key={p.id} className={rowClass(p.id === mainId)}>
                  <input
                    type="radio"
                    name="main-property"
                    checked={p.id === mainId}
                    onChange={() => pickMain(p)}
                    className="mr-2 accent-red-600"
                  />
                  <span className="text-sm font-semibold text-gray-900">{p.title}</span>
                  <span className="block text-xs text-gray-500 ml-5">
                    {[p.city, p.state].filter(Boolean).join(", ")}
                    {p.price ? ` · ${formatPrice(p.price)}` : ""}
                  </span>
                </label>
              ))}
              {!mainList.length && <div className="px-3 py-6 text-sm text-gray-500 text-center">No matches.</div>}
            </div>
            {missing.length > 0 && (
              <div className="mt-2 flex items-start gap-2 text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-md px-3 py-2">
                <AlertTriangle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                No {missing.join(" or ")} saved for this property yet — the email will go out without that section. Use “Extract listing details” on the index page to pull them in.
              </div>
            )}
          </div>

          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-gray-500 mb-2">
              Related Properties
              <span className="ml-2 font-semibold normal-case tracking-normal text-gray-400">
                {related.length} of {MAX_RELATED} selected
              </span>
            </h3>
            <div className="relative mb-2">
              <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={relatedQuery}
                onChange={(e) => setRelatedQuery(e.target.value)}
                placeholder="Search properties…"
                className="w-full border border-gray-300 rounded-md pl-9 pr-3 py-2 text-sm focus:outline-none focus:border-red-500"
              />
            </div>
            <div className="border border-gray-200 rounded-md max-h-72 overflow-y-auto divide-y divide-gray-100">
              {relatedList.map((p) => {
                const checked = relatedIds.includes(p.id);
                const atMax = !checked && related.length >= MAX_RELATED;
                return (
                  <label key={p.id} className={`${rowClass(checked)} ${atMax ? "opacity-50" : ""}`}>
                    <input
                      type="checkbox"
                      checked={checked}
                      disabled={atMax}
                      onChange={() => toggleRelated(p)}
                      className="mr-2 accent-red-600"
                    />
                    <span className="text-sm font-semibold text-gray-900">{p.title}</span>
                    <span className="block text-xs text-gray-500 ml-5">
                      {[p.city, p.state].filter(Boolean).join(", ")}
                      {p.price ? ` · ${formatPrice(p.price)}` : ""}
                    </span>
                  </label>
                );
              })}
              {!relatedList.length && (
                <div className="px-3 py-6 text-sm text-gray-500 text-center">
                  {mainId ? "No matches." : "Choose the featured property first."}
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-gray-200 px-5 py-4">
          <p className="text-sm text-gray-600">
            {!main
              ? "Select the featured property to continue."
              : related.length < MIN_RELATED
              ? `Attach at least ${MIN_RELATED} related properties (${related.length} selected).`
              : `Featured: ${main.title} · ${related.length} related`}
          </p>
          <div className="flex items-center gap-2">
            {error && <span className="text-sm text-red-600">{error}</span>}
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 rounded-lg font-semibold text-sm text-gray-600 border border-gray-300 hover:bg-gray-100 transition-colors"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleDownload}
              disabled={!canBuild}
              className="flex items-center gap-2 bg-red-600 text-white px-5 py-2.5 rounded-lg font-semibold text-sm hover:bg-red-700 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <Download className="w-4 h-4" />
              Build Email
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}