import React, { useState } from "react";
import { Search } from "lucide-react";
import { formatPrice, priceValue } from "@/lib/formatPrice";

const inputClass =
  "w-full border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:border-red-500";

const smallInputClass =
  "w-full border border-gray-300 rounded-md px-2 py-1.5 text-xs focus:outline-none focus:border-red-500";

const searchMatch = (p, query) => {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  return [p.title, p.street, p.city, p.state, p.category]
    .filter(Boolean)
    .join(" ")
    .toLowerCase()
    .includes(q);
};

export default function PressReleaseRelatedPicker({
  properties,
  selectedIds,
  max = 12,
  onToggle,
  leaseTypes,
  onLeaseChange,
}) {
  const [query, setQuery] = useState("");
  const list = properties
    .filter((p) => searchMatch(p, query))
    .sort((a, b) => priceValue(b.price) - priceValue(a.price));
  const selected = selectedIds.map((id) => properties.find((p) => p.id === id)).filter(Boolean);

  return (
    <div>
      <div className="flex items-center justify-between mb-2">
        <span className="text-sm font-semibold text-gray-700">Related Properties</span>
        <span className="text-xs font-semibold text-gray-400">
          {selected.length} of {max} selected
        </span>
      </div>

      <div className="relative mb-2">
        <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search properties…"
          className={`${inputClass} pl-9`}
        />
      </div>

      <div className="border border-gray-200 rounded-md max-h-72 overflow-y-auto divide-y divide-gray-100">
        {list.map((p) => {
          const checked = selectedIds.includes(p.id);
          const atMax = !checked && selected.length >= max;
          return (
            <label
              key={p.id}
              className={`block w-full text-left px-3 py-2 rounded-md border transition-colors ${
                checked ? "border-red-600 bg-red-50" : "border-gray-200 hover:bg-gray-50"
              } ${atMax ? "opacity-50" : "cursor-pointer"}`}
            >
              <input
                type="checkbox"
                checked={checked}
                disabled={atMax}
                onChange={() => onToggle(p)}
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
        {!list.length && <div className="px-3 py-6 text-sm text-gray-500 text-center">No matches.</div>}
      </div>

      {selected.length > 0 && (
        <div className="mt-3">
          <p className="text-xs font-semibold uppercase tracking-wide text-gray-500 mb-2">
            Lease Type per property (optional)
          </p>
          <div className="grid gap-2 sm:grid-cols-2">
            {selected.map((p) => (
              <label key={p.id} className="block">
                <span className="block text-xs font-semibold text-gray-700 truncate">{p.title}</span>
                <input
                  value={leaseTypes[p.id] || ""}
                  onChange={(e) => onLeaseChange(p.id, e.target.value)}
                  placeholder="15 Yr. Absolute NNN"
                  className={smallInputClass}
                />
              </label>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}