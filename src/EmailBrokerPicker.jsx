import React, { useState } from "react";
import { BROKERS } from "@/lib/brokers";

const brokerKey = (value) => String(value || "").trim().toLowerCase();

// Tracks which roster brokers are listed in an email. Brokers on the selected
// properties start checked; manual toggles override that default.
export function useEmailBrokers(selectedProperties) {
  const [overrides, setOverrides] = useState({});

  const rosters = BROKERS.map((b) => ({ ...b, key: brokerKey(b.email || b.name) }));
  const onSelected = new Set();
  selectedProperties.forEach((p) => {
    (Array.isArray(p.brokers) ? p.brokers : []).forEach((b) => {
      const key = brokerKey(b?.email);
      if (key) onSelected.add(key);
    });
    if (p.broker_email) onSelected.add(brokerKey(p.broker_email));
  });

  const isChecked = (b) => (b.key in overrides ? overrides[b.key] : onSelected.has(b.key));
  const toggle = (key) => {
    setOverrides((prev) => {
      const base = key in prev ? prev[key] : onSelected.has(key);
      return { ...prev, [key]: !base };
    });
  };

  return { rosters, isChecked, toggle, listedBrokers: rosters.filter(isChecked) };
}

export default function EmailBrokerPicker({ rosters, isChecked, toggle, listedBrokers }) {
  return (
    <div className="mt-4">
      <div className="flex items-center justify-between mb-2">
        <p className="text-xs font-semibold text-gray-700 uppercase tracking-wide">Contact brokers</p>
        <span className="text-xs text-gray-500">
          {listedBrokers.length} of {rosters.length} listed
        </span>
      </div>
      <div className="border border-gray-200 rounded-md max-h-52 overflow-y-auto divide-y divide-gray-100">
        {rosters.map((b) => {
          const checked = isChecked(b);
          return (
            <label
              key={b.key}
              className={`flex items-start gap-2 px-3 py-2 cursor-pointer ${checked ? "bg-white" : "bg-gray-50"}`}
            >
              <input type="checkbox" checked={checked} onChange={() => toggle(b.key)} className="mt-0.5 accent-red-600" />
              <span className="text-sm">
                <span className="font-semibold text-gray-900">{b.name}</span>
                {b.title ? <span className="text-gray-500"> · {b.title}</span> : null}
                <span className="block text-xs text-gray-500">
                  {b.email}
                  {b.phone ? ` · ${b.phone}` : ""}
                </span>
              </span>
            </label>
          );
        })}
      </div>
      <p className="text-xs text-gray-500 mt-1">
        Brokers on the selected properties start checked. Broker of record lines are added automatically.
      </p>
    </div>
  );
}
