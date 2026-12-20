import React from "react";
import { Plus, Trash2 } from "lucide-react";

const inputClass =
  "w-full border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:border-red-500";

const BLANK_BROKER = { name: "", title: "", email: "", phone: "", license: "" };

export function cleanEmailDetails(form) {
  const text = (v) => String(v == null ? "" : v).trim();
  return {
    bullets: (Array.isArray(form.bullets) ? form.bullets : []).map(text).filter(Boolean),
    noi: text(form.noi),
    year_built: text(form.year_built),
    broker_record: text(form.broker_record),
    brokers: (Array.isArray(form.brokers) ? form.brokers : [])
      .map((b) => ({
        name: text(b.name),
        title: text(b.title),
        email: text(b.email),
        phone: text(b.phone),
        license: text(b.license),
      }))
      .filter((b) => b.name || b.email),
  };
}

export default function PropertyEmailDetails({ form, onChange }) {
  const bullets = Array.isArray(form.bullets) ? form.bullets : [];
  const brokers = Array.isArray(form.brokers) ? form.brokers : [];

  const updateBroker = (index, key, value) =>
    onChange({ brokers: brokers.map((b, i) => (i === index ? { ...b, [key]: value } : b)) });

  return (
    <div className="sm:col-span-2 border-t border-gray-200 pt-4">
      <h3 className="text-sm font-bold text-gray-900 mb-3">Email Details</h3>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="text-sm sm:col-span-2">
          <span className="block font-semibold text-gray-700 mb-1">Investment Highlights (one per line)</span>
          <textarea
            rows={6}
            value={bullets.join("\n")}
            onChange={(e) => onChange({ bullets: e.target.value.split("\n") })}
            placeholder={"Absolute NNN lease with zero landlord responsibilities.\nInvestment grade tenant"}
            className={inputClass}
          />
        </label>
        <label className="text-sm">
          <span className="block font-semibold text-gray-700 mb-1">NOI</span>
          <input value={form.noi || ""} onChange={(e) => onChange({ noi: e.target.value })} placeholder="$128,183" className={inputClass} />
        </label>
        <label className="text-sm">
          <span className="block font-semibold text-gray-700 mb-1">Year Built</span>
          <input
            value={form.year_built || ""}
            onChange={(e) => onChange({ year_built: e.target.value })}
            placeholder="1987"
            className={inputClass}
          />
        </label>
        <label className="text-sm sm:col-span-2">
          <span className="block font-semibold text-gray-700 mb-1">Broker of Record</span>
          <input
            value={form.broker_record || ""}
            onChange={(e) => onChange({ broker_record: e.target.value })}
            placeholder="e.g. Florida Broker of Record Scott DeYoung FL BK 3421401"
            className={inputClass}
          />
        </label>

        <div className="sm:col-span-2">
          <div className="flex items-center justify-between mb-2">
            <span className="font-semibold text-gray-700 text-sm">Brokers</span>
            <button
              type="button"
              onClick={() => onChange({ brokers: [...brokers, { ...BLANK_BROKER }] })}
              className="flex items-center gap-1 text-xs font-semibold text-red-600 hover:text-red-700"
            >
              <Plus className="w-3.5 h-3.5" />
              Add broker
            </button>
          </div>
          {brokers.map((broker, index) => (
            <div key={index} className="border border-gray-200 rounded-md p-3 mb-2 bg-gray-50">
              <div className="grid gap-2 sm:grid-cols-2">
                <input
                  value={broker.name || ""}
                  onChange={(e) => updateBroker(index, "name", e.target.value)}
                  placeholder="Name"
                  className={inputClass}
                />
                <input
                  value={broker.title || ""}
                  onChange={(e) => updateBroker(index, "title", e.target.value)}
                  placeholder="Title"
                  className={inputClass}
                />
                <input
                  value={broker.email || ""}
                  onChange={(e) => updateBroker(index, "email", e.target.value)}
                  placeholder="email@farislee.com"
                  className={inputClass}
                />
                <input
                  value={broker.phone || ""}
                  onChange={(e) => updateBroker(index, "phone", e.target.value)}
                  placeholder="(949) 221-1872"
                  className={inputClass}
                />
                <input
                  value={broker.license || ""}
                  onChange={(e) => updateBroker(index, "license", e.target.value)}
                  placeholder="Lic. 02059923"
                  className={inputClass}
                />
                <button
                  type="button"
                  onClick={() => onChange({ brokers: brokers.filter((_, i) => i !== index) })}
                  className="flex items-center gap-1 text-xs font-semibold text-gray-500 hover:text-red-600 self-center"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Remove
                </button>
              </div>
            </div>
          ))}
          {!brokers.length && (
            <p className="text-xs text-gray-500">No brokers saved yet — extraction or “Add broker” fills this in.</p>
          )}
        </div>
      </div>
    </div>
  );
}