"use client";

const TIER_COLORS = ["#22d3ee", "#34d399", "#facc15", "#fb923c", "#f87171", "#a78bfa"];

export function ScarcityChart({
  remainingByPosition,
}: {
  remainingByPosition: Record<string, { tier: number }[]>;
}) {
  const positions = Object.keys(remainingByPosition).sort();
  const maxCount = Math.max(1, ...positions.map((position) => remainingByPosition[position].length));

  return (
    <section className="rounded-xl border border-slate-800 bg-slate-900/80 p-5">
      <h2 className="mb-4 text-lg font-semibold text-white">Positional scarcity</h2>
      <div className="space-y-3">
        {positions.map((position) => {
          const players = remainingByPosition[position];
          const tierCounts = new Map<number, number>();
          for (const player of players) tierCounts.set(player.tier, (tierCounts.get(player.tier) ?? 0) + 1);
          const sortedTiers = [...tierCounts.entries()].sort((a, b) => a[0] - b[0]);

          return (
            <div key={position}>
              <div className="mb-1 flex items-baseline justify-between text-xs text-slate-400">
                <span className="font-semibold text-slate-200">{position}</span>
                <span>{players.length} left</span>
              </div>
              <div className="flex h-4 w-full overflow-hidden rounded bg-slate-950">
                {sortedTiers.map(([tier, count]) => (
                  <div
                    key={tier}
                    title={`Tier ${tier}: ${count} left`}
                    style={{ width: `${(count / maxCount) * 100}%`, backgroundColor: TIER_COLORS[(tier - 1) % TIER_COLORS.length] }}
                  />
                ))}
              </div>
            </div>
          );
        })}
      </div>
      <div className="mt-4 flex flex-wrap gap-3 text-xs text-slate-500">
        {TIER_COLORS.slice(0, 4).map((color, index) => (
          <span key={color} className="flex items-center gap-1">
            <span className="inline-block h-2 w-2 rounded-full" style={{ backgroundColor: color }} />
            Tier {index + 1}
          </span>
        ))}
      </div>
    </section>
  );
}
