import React from "react";
import { Eye, EyeOff } from "lucide-react";
import PropertyCard from "@/components/PropertyCard";

export default function PropertySection({ state, properties, onDelete, onDownload, onMarkSold, onSaved, included = true, onToggleIncluded, selectedIds, onToggleSelect }) {
  const count = properties.length;
  return (
    <div className="mb-10">
      <h2 className="text-lg font-bold uppercase tracking-wider text-gray-900 border-l-4 border-red-600 pl-3 mb-5 flex items-center justify-between gap-3">
        <span>{state}</span>
        <span className="flex items-center gap-2">
          {onToggleIncluded && (
            <button
              type="button"
              onClick={onToggleIncluded}
              className={`inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide px-3 py-1 rounded-full border transition-colors ${
                included
                  ? "bg-green-50 text-green-700 border-green-300 hover:bg-green-100"
                  : "bg-gray-100 text-gray-400 border-gray-200 hover:bg-gray-200"
              }`}
            >
              {included ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
              {included ? "In Index" : "Excluded"}
            </button>
          )}
          <span className="text-xs font-medium text-gray-500 bg-gray-100 px-2.5 py-0.5 rounded-full">
            {count} {count === 1 ? "Property" : "Properties"}
          </span>
        </span>
      </h2>
      <div className="grid gap-5" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(320px, 1fr))" }}>
        {properties.map((p) => (
          <PropertyCard
            key={p.id}
            property={p}
            onDelete={onDelete}
            onDownload={onDownload}
            onMarkSold={onMarkSold}
            onSaved={onSaved}
            selected={selectedIds?.has(p.id)}
            onToggleSelect={onToggleSelect}
          />
        ))}
      </div>
    </div>
  );
}