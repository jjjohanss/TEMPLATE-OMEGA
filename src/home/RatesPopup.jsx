import React, { useEffect, useState } from "react";
import { X, ArrowUp, ArrowDown, LineChart } from "lucide-react";
import { useMarketRates, TIMEFRAMES, RATES_SOURCE_URL } from "@/lib/marketRates";

// "Rates" in the main menu: Today's Market Rates, the U.S. Treasury yields from 1 to 30
// years (theFinancials.com, see src/lib/marketRates.js). Tap a rate for its chart.
// `initialChart`: open straight to that rate's chart (its id, e.g. "10-Year").

export default function RatesPopup({ onClose, initialChart = null }) {
  const { status, asOf, rates } = useMarketRates();
  const [chartId, setChartId] = useState(initialChart);
  const [timeframe, setTimeframe] = useState(2); // Year
  const chart = rates.find((r) => r.id === chartId && r.charts.length) || null;

  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== "Escape") return;
      if (chart) setChartId(null); else onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, chart]);

  const trendCls = { up: "text-emerald-700", down: "text-red-700", flat: "text-gray-400" };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby="rates-title">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-md max-h-[90vh] overflow-y-auto">
        <div className="px-6 py-5 bg-[#F5F5F7] flex items-start justify-between gap-4">
          <div>
            <p className="text-brand text-xs tracking-[0.25em] uppercase font-semibold">Today's</p>
            <h2 id="rates-title" className="text-neutral-900 text-2xl font-medium mt-1">Market Rates</h2>
            <p className="text-gray-500 text-xs mt-1">U.S. Treasury yields{asOf ? ` · ${asOf}` : ""}</p>
          </div>
          <button onClick={onClose} aria-label="Close" className="w-8 h-8 rounded-lg hover:bg-black/5 flex items-center justify-center transition-colors">
            <X size={18} className="text-gray-500" />
          </button>
        </div>

        <div className="px-6 py-5">
          {status === "loading" && (
            <div className="flex justify-center py-10">
              <div className="w-8 h-8 border-2 border-brand border-t-transparent rounded-full animate-spin" />
            </div>
          )}
          {status === "error" && (
            <div className="text-center py-8">
              <p className="text-gray-700 text-sm">Market rates couldn't be loaded right now.</p>
              <p className="text-gray-500 text-xs mt-2">Please try again in a moment.</p>
            </div>
          )}

          {status === "ready" && !chart && (
            <>
              <div className="divide-y divide-gray-100 border-y border-gray-100">
                {rates.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    disabled={!r.charts.length}
                    onClick={() => setChartId(r.id)}
                    className="w-full flex items-center justify-between gap-4 py-3 px-1 text-left hover:bg-gray-50 transition-colors disabled:cursor-default"
                  >
                    <span className="flex items-center gap-2 text-neutral-900 text-sm font-semibold">
                      {r.name}
                      {r.trend === "up" && <ArrowUp size={13} className={trendCls.up} aria-label="up today" />}
                      {r.trend === "down" && <ArrowDown size={13} className={trendCls.down} aria-label="down today" />}
                    </span>
                    <span className="flex items-center gap-3">
                      <span className="text-neutral-900 text-2xl font-medium lining-nums tabular-nums" style={{ fontFamily: "'Cormorant Garamond', Georgia, serif" }}>
                        {r.value}
                      </span>
                      {r.charts.length > 0 && <LineChart size={15} className="text-gray-400" aria-hidden="true" />}
                    </span>
                  </button>
                ))}
              </div>
              <p className="text-gray-500 text-xs text-center mt-4">
                Tap a rate to see its chart. Data:{" "}
                <a href={RATES_SOURCE_URL} target="_blank" rel="noopener noreferrer" className="underline hover:text-brand">© theFinancials.com</a>
              </p>
            </>
          )}

          {status === "ready" && chart && (
            <div>
              <button type="button" onClick={() => setChartId(null)} className="text-brand text-sm font-semibold mb-3">
                ← All rates
              </button>
              <div className="flex items-baseline justify-between mb-2">
                <p className="text-neutral-900 text-sm font-semibold">{chart.name}</p>
                <p className="text-neutral-900 text-xl font-medium lining-nums" style={{ fontFamily: "'Cormorant Garamond', Georgia, serif" }}>{chart.value}</p>
              </div>
              <div className="grid grid-cols-4 gap-1 mb-3">
                {TIMEFRAMES.slice(0, chart.charts.length).map((t, i) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setTimeframe(i)}
                    className={`py-1.5 text-xs font-semibold rounded-md transition-colors ${timeframe === i ? "bg-brand text-white" : "bg-gray-100 text-gray-600 hover:bg-gray-200"}`}
                  >
                    {t}
                  </button>
                ))}
              </div>
              <img
                src={chart.charts[Math.min(timeframe, chart.charts.length - 1)]}
                alt={`${chart.name} chart, past ${TIMEFRAMES[timeframe].toLowerCase()}`}
                className="w-full h-auto border border-gray-100"
              />
              <p className="text-gray-400 text-[11px] text-center mt-2">
                Chart: <a href={RATES_SOURCE_URL} target="_blank" rel="noopener noreferrer" className="underline">© theFinancials.com</a>
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
