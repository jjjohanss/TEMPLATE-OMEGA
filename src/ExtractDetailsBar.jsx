import React, { useState } from "react";
import { db } from "@/api/db";
import { extractPropertyDetails } from "@/lib/parsePropertyHtml";
import { Loader2, Sparkles } from "lucide-react";

const BATCH_SIZE = 4;

export default function ExtractDetailsBar({ properties, onDone }) {
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState({ current: 0, total: 0, name: "" });
  const [error, setError] = useState("");

  const pending = properties.filter(
    (p) => p.file_url && (!(p.bullets?.length) || !(p.brokers?.length))
  );

  if (!running && !pending.length) return null;

  const run = async () => {
    setRunning(true);
    setError("");
    let failed = 0;
    let done = 0;
    const readOne = async (property) => {
      try {
        const details = await extractPropertyDetails(property.file_url);
        await db.Property.update(property.id, details);
      } catch {
        failed++;
      }
      done++;
      setProgress({ current: done, total: pending.length, name: property.title || property.filename });
    };
    for (let i = 0; i < pending.length; i += BATCH_SIZE) {
      setProgress({ current: done, total: pending.length, name: pending[i].title || pending[i].filename });
      await Promise.all(pending.slice(i, i + BATCH_SIZE).map(readOne));
    }
    setProgress({ current: 0, total: 0, name: "" });
    setRunning(false);
    if (failed) setError(`${failed} listing${failed === 1 ? "" : "s"} could not be read.`);
    onDone && onDone();
  };

  return (
    <div className="mt-4 bg-white border border-gray-200 rounded-lg p-4 flex flex-wrap items-center justify-between gap-3">
      {running ? (
        <div className="flex items-center gap-3 text-sm">
          <Loader2 className="w-5 h-5 text-red-600 animate-spin flex-shrink-0" />
          <span className="font-semibold text-gray-800">
            Extracting details {progress.current} of {progress.total}
          </span>
          <span className="text-gray-500">{progress.name}</span>
        </div>
      ) : (
        <>
          <div className="text-sm">
            <span className="font-semibold text-gray-800">
              {pending.length} {pending.length === 1 ? "listing has" : "listings have"} no highlights or brokers saved yet
            </span>
            <span className="text-gray-500 block mt-0.5">
              Pull them out of the saved listing files so they can be used in emails.
            </span>
            {error && <span className="text-red-600 block mt-1">{error}</span>}
          </div>
          <button
            type="button"
            onClick={run}
            className="flex items-center gap-2 bg-gray-900 text-white px-5 py-2.5 rounded-lg font-semibold text-sm hover:bg-gray-800 transition-colors"
          >
            <Sparkles className="w-4 h-4" />
            Extract listing details
          </button>
        </>
      )}
    </div>
  );
}