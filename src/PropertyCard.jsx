import React, { useState } from "react";
import { Download, Trash2, DollarSign, Pencil } from "lucide-react";
import EditPropertyModal from "@/components/EditPropertyModal";
import { formatPrice } from "@/lib/formatPrice";

export default function PropertyCard({ property, onDelete, onDownload, onMarkSold, onSaved, selected = false, onToggleSelect }) {
  const [editing, setEditing] = useState(false);
  return (
    <div className={`bg-white border rounded-lg overflow-hidden flex flex-col justify-between shadow-sm hover:shadow-md hover:border-red-400 transition-all relative ${selected ? "border-red-600 ring-2 ring-red-200" : "border-gray-200"}`}>
      {onToggleSelect && (
        <label className="absolute top-3 right-3 z-10 cursor-pointer" title="Select for Custom index">
          <input
            type="checkbox"
            checked={selected}
            onChange={() => onToggleSelect(property)}
            className="w-5 h-5 accent-red-600 cursor-pointer"
          />
        </label>
      )}
      <div className="p-5">
        <span className="inline-block text-[10px] font-bold uppercase tracking-wider bg-red-50 text-red-600 px-2 py-1 rounded mb-3">
          {property.category || property.tag}
        </span>
        <h3 className="text-base font-semibold text-gray-900 mb-2">
          {property.title}
        </h3>
        <p className="text-sm text-gray-500">
          {property.street}
          {property.street && <br />}
          {[property.city, property.state, property.zip]
            .filter(Boolean)
            .join(" ")}
        </p>
        {property.price && (
          <p className="text-sm font-semibold text-red-700 mt-2">
            {formatPrice(property.price)}
          </p>
        )}
      </div>
      <div className="flex gap-2 px-5 pb-5">
        <button
          onClick={() => setEditing(true)}
          className="flex items-center justify-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-blue-600 border border-blue-600 rounded py-2.5 px-3 hover:bg-blue-600 hover:text-white transition-colors"
          title="Edit property"
        >
          <Pencil className="w-3.5 h-3.5" />
        </button>
        <button
          onClick={() => onDownload(property)}
          className="flex-1 flex items-center justify-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-red-600 border border-red-600 rounded py-2.5 hover:bg-red-600 hover:text-white transition-colors"
        >
          <Download className="w-3.5 h-3.5" />
          HTML
        </button>
        {onMarkSold && (
          <button
            onClick={() => onMarkSold(property)}
            className="flex items-center justify-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-green-700 border border-green-600 rounded py-2.5 px-3 hover:bg-green-600 hover:text-white transition-colors"
          >
            <DollarSign className="w-3.5 h-3.5" />
          </button>
        )}
        <button
          onClick={() => onDelete(property)}
          className="flex items-center justify-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-gray-500 border border-gray-300 rounded py-2.5 px-3 hover:bg-gray-100 hover:text-gray-700 transition-colors"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>
      {editing && (
        <EditPropertyModal
          property={property}
          onClose={() => setEditing(false)}
          onSaved={onSaved}
        />
      )}
    </div>
  );
}