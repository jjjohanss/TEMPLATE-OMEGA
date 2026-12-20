import React, { useState } from "react";
import { Download, X, Search } from "lucide-react";
import { generateLongFormEmailHtml } from "@/lib/generateLongFormEmailHtml";
import { formatPrice } from "@/lib/formatPrice";
import EmailBrokerPicker, { useEmailBrokers } from "@/components/EmailBrokerPicker";

const MAX_SELECTED = 12;

const searchMatch = (p, query) => {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  return [p.title, p.street, p.city, p.state, p.category]
    .filter(Boolean)
    .join(" ")
    .toLowerCase()
    .includes(q);
};

export default function LongFormEmailModal({ properties, onClose, onGenerated }) {
  const [selectedIds, setSelectedIds] = useState([]);
  const [query, setQuery] = useState("");
  const [error, setError] = useState("");

  const selected = selectedIds.map((id) => properties.find((p) => p.id === id)).filter(Boolean);
  const list = properties.filter((p) => searchMatch(p, query));
  const brokerPicker = useEmailBrokers(selected);

  const toggle = (p) => {
    setError("");
    setSelectedIds((prev) => {
      if (prev.includes(p.id)) return prev.filter((id) => id !== p.id);
      if (prev.length >= MAX_SELECTED) return prev;
      return [...prev, p.id];
    });
  };

  const handleDownload = () => {
    try {
      const html = generateLongFormEmailHtml(selected, brokerPicker.listedBrokers);
      onGenerated(html, "long-form-group-email.html");
      onClose();
    } catch (e) {
      setError(e?.message || "Could not build the email.");
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-start justify-center p-4 overflow-y-auto" onClick={onClose}>
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white border border-gray-200 rounded-lg w-full max-w-3xl my-6 shadow-xl"
      >
        <div className="flex items-start justify-between gap-4 border-b border-gray-200 px-5 py-4">
          <div>
            <h2 className="text-base font-bold text-gray-900">Long Form Group Email</h2>
            <p className="text-xs text-gray-500 mt-1">
              Choose 1–{MAX_SELECTED} properties — each gets its own full listing block in the long-form template, in the order you select them, with the brokers you choose listed underneath.
            </p>
          </div>
          <button type="button" onClick={onClose} className="text-gray-400 hover:text-gray-600">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-gray-500">Properties</h3>
            <span className="text-xs font-semibold text-gray-400">
              {selected.length} of {MAX_SELECTED} selected
            </span>
          </div>
          <div className="relative mb-2">
            <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search properties…"
              className="w-full border border-gray-300 rounded-md pl-9 pr-3 py-2 text-sm focus:outline-none focus:border-red-500"
            />
          </div>
          <div className="border border-gray-200 rounded-md max-h-[26rem] overflow-y-auto divide-y divide-gray-100">
            {list.map((p) => {
              const checked = selectedIds.includes(p.id);
              const atMax = !checked && selected.length >= MAX_SELECTED;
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
                    onChange={() => toggle(p)}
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

          <EmailBrokerPicker {...brokerPicker} />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-gray-200 px-5 py-4">
          <p className="text-sm text-gray-600">
            {selected.length
              ? `${selected.length} ${selected.length === 1 ? "property" : "properties"} selected`
              : "Select at least one property to continue."}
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