import React from "react";

export default function SeoFieldGroup({ group, values, onChange }) {
  return (
    <div className="bg-white border border-gray-200 rounded-lg p-5">
      <h2 className="text-xs font-bold uppercase tracking-widest text-gray-500 mb-4">{group.title}</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        {group.fields.map((field) => (
          <label key={field.key} className={field.multiline ? "sm:col-span-2" : ""}>
            <span className="block text-xs font-semibold text-gray-700 mb-1">
              {field.label}
              <span className="ml-2 font-normal text-gray-400">{`{{${field.key}}}`}</span>
            </span>
            {field.multiline ? (
              <textarea
                rows={4}
                value={values[field.key] || ""}
                onChange={(e) => onChange(field.key, e.target.value)}
                className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:border-red-500"
              />
            ) : (
              <input
                value={values[field.key] || ""}
                onChange={(e) => onChange(field.key, e.target.value)}
                className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:border-red-500"
              />
            )}
          </label>
        ))}
      </div>
    </div>
  );
}