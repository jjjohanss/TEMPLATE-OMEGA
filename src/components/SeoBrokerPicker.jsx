import React from "react";
import { SEO_BROKERS } from "@/lib/generateSeoPageHtml";

export default function SeoBrokerPicker({ selectedEmails, onToggle }) {
  return (
    <div className="bg-white border border-gray-200 rounded-lg p-5">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-xs font-bold uppercase tracking-widest text-gray-500">Exclusive Investment Advisors</h2>
        <span className="text-xs font-semibold text-gray-400">{selectedEmails.length} selected</span>
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        {SEO_BROKERS.map((broker) => {
          const checked = selectedEmails.includes(broker.email);
          return (
            <label
              key={broker.email}
              className={`flex items-start gap-2 px-3 py-2 rounded-md border cursor-pointer transition-colors ${
                checked ? "border-red-600 bg-red-50" : "border-gray-200 hover:bg-gray-50"
              }`}
            >
              <input
                type="checkbox"
                checked={checked}
                onChange={() => onToggle(broker.email)}
                className="mt-0.5 accent-red-600"
              />
              <span className="text-sm">
                <span className="font-semibold text-gray-900">{broker.name}</span>
                <span className="block text-xs text-gray-500">{broker.title}</span>
                <span className="block text-xs text-gray-500">
                  {broker.phone} | Lic. {broker.license}
                </span>
              </span>
            </label>
          );
        })}
      </div>
    </div>
  );
}