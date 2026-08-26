"use client";

import type { RunAlert } from "@/lib/suggestions/runAlerts";

export function RunAlerts({ alerts }: { alerts: RunAlert[] }) {
  if (alerts.length === 0) return null;

  return (
    <div className="mb-5 rounded-lg border border-amber-700/60 bg-amber-950/40 p-3">
      {alerts.map((alert, index) => (
        <p key={`${alert.type}-${index}`} className="text-sm text-amber-200">
          ⚠ {alert.message}
        </p>
      ))}
    </div>
  );
}
