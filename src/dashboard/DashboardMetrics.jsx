import React from "react";
import { Building2, Clock, DollarSign, MessageSquare, TrendingUp } from "lucide-react";

const TZ = "America/Los_Angeles";

// "YYYY-MM-DD" of a date (or timestamp) in Pacific time.
const pacificDay = (v) => {
  if (!v) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(v)) return v;
  const d = new Date(v);
  return Number.isNaN(d.getTime())
    ? null
    : new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
};

// Calendar quarter of a "YYYY-MM-DD", e.g. "2026-Q4".
const quarterOf = (day) => `${day.slice(0, 4)}-Q${Math.floor((Number(day.slice(5, 7)) - 1) / 3) + 1}`;
const previousQuarter = (q) => {
  const y = Number(q.slice(0, 4)), n = Number(q.slice(6));
  return n === 1 ? `${y - 1}-Q4` : `${y}-Q${n - 1}`;
};

// $76,000,000 -> "$76.0M", $850,000 -> "$850K"
const money = (n) =>
  n >= 1e9 ? `$${(n / 1e9).toFixed(2)}B` : n >= 1e6 ? `$${(n / 1e6).toFixed(1)}M` : n >= 1e3 ? `$${Math.round(n / 1e3)}K` : `$${Math.round(n)}`;

// When a sold listing closed: its Closing Date, or else the day it was marked Sold
// (recorded by the sold-listing clean-up, migration 012).
const closedDay = (l) => pacificDay(l.closing_date) || pacificDay(l.sold_cleaned_at);

export default function DashboardMetrics({ listings }) {
  const active = listings.filter((l) => l.status === "active").length;
  const pending = listings.filter((l) => l.status === "pending").length;
  const sold = listings.filter((l) => l.status === "sold");

  // Quarterly Closed Deals: total price of listings sold this calendar quarter (Pacific time).
  const thisQuarter = quarterOf(pacificDay(new Date()));
  const lastQuarter = previousQuarter(thisQuarter);
  const inQuarter = (q) => sold.filter((l) => { const d = closedDay(l); return d && quarterOf(d) === q; });
  const closedNow = inQuarter(thisQuarter);
  const closedBefore = inQuarter(lastQuarter);
  const total = (list) => list.reduce((sum, l) => sum + (Number(l.price) || 0), 0);
  const quarterTotal = total(closedNow);
  const lastQuarterTotal = total(closedBefore);
  const undisclosed = closedNow.filter((l) => !(Number(l.price) > 0)).length;
  const quarterName = thisQuarter.replace(/^(\d{4})-(Q\d)$/, "$2 $1");
  const quarterTrend = !lastQuarterTotal
    ? (quarterTotal ? `${money(lastQuarterTotal)} last quarter` : "No closings yet this quarter")
    : `${quarterTotal >= lastQuarterTotal ? "+" : ""}${Math.round(((quarterTotal - lastQuarterTotal) / lastQuarterTotal) * 100)}% vs last quarter (${money(lastQuarterTotal)})`;

  const recentInquiries = listings.filter((l) => {
    const created = new Date(l.created_date);
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    return created > sevenDaysAgo;
  }).length;

  const metrics = [
    {
      label: "Active Listings",
      value: active,
      icon: Building2,
      iconBg: "bg-blue-50",
      iconColor: "text-blue-600",
      sub: `${listings.length} total properties`,
      trend: "+2 this week",
      trendUp: true,
    },
    {
      label: "Pending Sales",
      value: pending,
      icon: Clock,
      iconBg: "bg-amber-50",
      iconColor: "text-amber-600",
      sub: "Awaiting close",
      trend: `${pending > 0 ? pending : "0"} in escrow`,
      trendUp: false,
    },
    {
      label: "Quarterly Closed Deals",
      value: money(quarterTotal),
      icon: DollarSign,
      iconBg: "bg-emerald-50",
      iconColor: "text-emerald-600",
      sub: `${quarterName}: ${closedNow.length} propert${closedNow.length === 1 ? "y" : "ies"} sold${undisclosed ? ` (${undisclosed} without a price)` : ""}`,
      trend: quarterTrend,
      trendUp: quarterTotal >= lastQuarterTotal,
    },
    {
      label: "Recent Inquiries",
      value: recentInquiries,
      icon: MessageSquare,
      iconBg: "bg-violet-50",
      iconColor: "text-violet-600",
      sub: "Last 7 days",
      trend: "New leads",
      trendUp: true,
    },
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
      {metrics.map((m, i) => (
        <div
          key={i}
          className="bg-white rounded-xl shadow-sm border border-slate-100 p-5 flex flex-col gap-3 hover:shadow-md transition-shadow duration-200"
        >
          <div className="flex items-center justify-between">
            <p className="text-slate-500 text-sm font-medium">{m.label}</p>
            <div className={`w-9 h-9 rounded-lg ${m.iconBg} flex items-center justify-center`}>
              <m.icon className={`w-4.5 h-4.5 ${m.iconColor}`} size={18} />
            </div>
          </div>
          <div>
            <p className="text-slate-900 text-3xl font-bold tracking-tight">{m.value}</p>
            <p className="text-slate-400 text-xs mt-1">{m.sub}</p>
          </div>
          <div className={`flex items-center gap-1 text-xs font-medium ${m.trendUp ? "text-emerald-600" : "text-amber-600"}`}>
            <TrendingUp size={12} />
            {m.trend}
          </div>
        </div>
      ))}
    </div>
  );
}