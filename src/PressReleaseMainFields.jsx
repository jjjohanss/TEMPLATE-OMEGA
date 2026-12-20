import React from "react";
import { Plus, Trash2 } from "lucide-react";

const inputClass =
  "w-full border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:border-red-500";

export default function PressReleaseMainFields({ main, onChange }) {
  const bullets = Array.isArray(main.bullets) ? main.bullets : [];

  const updateBullet = (index, text) =>
    onChange({ bullets: bullets.map((b, i) => (i === index ? text : b)) });

  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block text-sm">
          <span className="block font-semibold text-gray-700 mb-1">Headline</span>
          <input
            value={main.title || ""}
            onChange={(e) => onChange({ title: e.target.value })}
            placeholder="Faris Lee Investments Arranges Sale of…"
            className={inputClass}
          />
        </label>
        <label className="block text-sm">
          <span className="block font-semibold text-gray-700 mb-1">Subheadline</span>
          <input
            value={main.subheader || ""}
            onChange={(e) => onChange({ subheader: e.target.value })}
            placeholder="7 Brew Coffee · Austin, Texas MSA"
            className={inputClass}
          />
        </label>
        <label className="block text-sm">
          <span className="block font-semibold text-gray-700 mb-1">Article Image URL</span>
          <input
            value={main.image_url || ""}
            onChange={(e) => onChange({ image_url: e.target.value })}
            placeholder="https://…"
            className={inputClass}
          />
        </label>
        <label className="block text-sm">
          <span className="block font-semibold text-gray-700 mb-1">Article Link</span>
          <input
            value={main.article_url || ""}
            onChange={(e) => onChange({ article_url: e.target.value })}
            placeholder="https://farislee.com/…"
            className={inputClass}
          />
        </label>
      </div>

      <div>
        <div className="flex items-center justify-between mb-2">
          <span className="text-sm font-semibold text-gray-700">Article Bullets</span>
          <button
            type="button"
            onClick={() => onChange({ bullets: [...bullets, ""] })}
            className="flex items-center gap-1 text-xs font-semibold uppercase tracking-wide text-red-600 border border-red-600 rounded py-1.5 px-2.5 hover:bg-red-600 hover:text-white transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Bullet
          </button>
        </div>
        <div className="space-y-2">
          {bullets.map((b, i) => (
            <div key={i} className="flex items-center gap-2">
              <input
                value={b || ""}
                onChange={(e) => updateBullet(i, e.target.value)}
                placeholder={`Bullet ${i + 1}`}
                className={inputClass}
              />
              <button
                type="button"
                onClick={() => onChange({ bullets: bullets.filter((_, idx) => idx !== i) })}
                className="text-gray-400 hover:text-red-600 flex-shrink-0"
                title="Remove bullet"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
          {!bullets.length && <p className="text-xs text-gray-500">No bullets yet — add as many as you need.</p>}
        </div>
      </div>
    </div>
  );
}