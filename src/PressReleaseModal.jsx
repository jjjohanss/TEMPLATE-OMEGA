import React, { useState } from "react";
import { Download, X } from "lucide-react";
import { generatePressReleaseHtml } from "@/lib/generatePressReleaseHtml";
import PressReleaseMainFields from "@/components/PressReleaseMainFields";
import PressReleaseRelatedPicker from "@/components/PressReleaseRelatedPicker";

const MAX_RELATED = 12;

const EMPTY_MAIN = {
  title: "",
  subheader: "",
  image_url: "",
  article_url: "",
  bullets: ["", "", ""],
};

export default function PressReleaseModal({ properties, onClose, onGenerated }) {
  const [main, setMain] = useState(EMPTY_MAIN);
  const [selectedIds, setSelectedIds] = useState([]);
  const [leaseTypes, setLeaseTypes] = useState({});
  const [error, setError] = useState("");

  const selected = selectedIds.map((id) => properties.find((p) => p.id === id)).filter(Boolean);
  const related = selected.map((p) => ({ property: p, lease_type: leaseTypes[p.id] || "" }));

  const toggle = (p) => {
    setError("");
    setSelectedIds((prev) => {
      if (prev.includes(p.id)) return prev.filter((id) => id !== p.id);
      if (prev.length >= MAX_RELATED) return prev;
      return [...prev, p.id];
    });
  };

  const handleBuild = () => {
    try {
      const html = generatePressReleaseHtml({ main, related });
      const slug = (main.title || "press-release")
        .replace(/[^a-z0-9]+/gi, "-")
        .toLowerCase()
        .replace(/^-+|-+$/g, "");
      onGenerated(html, `${slug || "press-release"}-press-release.html`);
      onClose();
    } catch (e) {
      setError(e?.message || "Could not build the email.");
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-start justify-center p-4 overflow-y-auto" onClick={onClose}>
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white border border-gray-200 rounded-lg w-full max-w-4xl my-6 shadow-xl"
      >
        <div className="flex items-start justify-between gap-4 border-b border-gray-200 px-5 py-4">
          <div>
            <h2 className="text-base font-bold text-gray-900">Press Release</h2>
            <p className="text-xs text-gray-500 mt-1">
              Build the featured article — headline, subheadline and bullets — then add up to {MAX_RELATED} related properties.
            </p>
          </div>
          <button type="button" onClick={onClose} className="text-gray-400 hover:text-gray-600">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-6">
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-gray-500 mb-3">Featured Article</h3>
            <PressReleaseMainFields
              main={main}
              onChange={(patch) => setMain((prev) => ({ ...prev, ...patch }))}
            />
          </div>

          <div className="border-t border-gray-200 pt-5">
            <PressReleaseRelatedPicker
              properties={properties}
              selectedIds={selectedIds}
              max={MAX_RELATED}
              onToggle={toggle}
              leaseTypes={leaseTypes}
              onLeaseChange={(id, text) => setLeaseTypes((prev) => ({ ...prev, [id]: text }))}
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-gray-200 px-5 py-4">
          <p className="text-sm text-gray-600">
            {selected.length
              ? `${selected.length} ${selected.length === 1 ? "property" : "properties"} selected`
              : "Select at least one related property to continue."}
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
              onClick={handleBuild}
              disabled={!selected.length}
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