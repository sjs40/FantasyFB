"use client";

import type { PickClock } from "@/lib/draft/pickClock";
import type { Recommendation } from "@/lib/draft/recommend";
import type { UrgencyLabel } from "@/lib/draft/waitValue";

const URGENCY: Record<
  UrgencyLabel,
  { label: string; chip: string; rail: string; meter: string }
> = {
  "take-now": {
    label: "Take now",
    chip: "bg-[var(--signal-now)] text-[#1a0600] font-semibold",
    rail: "bg-[var(--signal-now)]",
    meter: "bg-[var(--signal-now)]",
  },
  "toss-up": {
    label: "Toss-up",
    chip: "text-[var(--signal-maybe)] ring-1 ring-[var(--signal-maybe)]/50",
    rail: "bg-[var(--signal-maybe)]/60",
    meter: "bg-[var(--signal-maybe)]",
  },
  "safe-to-wait": {
    label: "Safe to wait",
    chip: "text-[var(--signal-wait)]/80 ring-1 ring-[var(--signal-wait)]/25",
    rail: "bg-[var(--signal-wait)]/35",
    meter: "bg-[var(--signal-wait)]",
  },
};

const VISIBLE_ALTERNATIVES = 11;

const POSITION_TINT: Record<string, string> = {
  QB: "text-rose-300",
  RB: "text-emerald-300",
  WR: "text-sky-300",
  TE: "text-amber-300",
  DST: "text-violet-300",
  K: "text-slate-400",
};

/**
 * Probability rendered as a bar, because a bar is read faster than a number
 * when you have 60 seconds. Threshold ticks sit at the take-now (35%) and
 * safe-to-wait (70%) boundaries so the label is visibly earned.
 */
function SurvivalMeter({ value, tone }: { value: number; tone: string }) {
  const pct = Math.round(value * 100);
  return (
    <div className="flex items-center gap-2">
      <div className="relative h-1.5 w-16 overflow-hidden rounded-full bg-white/8">
        <div
          className={`h-full rounded-full ${tone}`}
          style={{ width: `${Math.max(pct, 2)}%` }}
        />
        <span className="absolute inset-y-0 left-[35%] w-px bg-black/40" />
        <span className="absolute inset-y-0 left-[70%] w-px bg-black/40" />
      </div>
      <span className="w-9 text-right font-mono text-xs text-slate-300">{pct}%</span>
    </div>
  );
}

/**
 * Wait cost per position, shown once.
 *
 * "Take now or wait" is a question about a position, not about each player —
 * you only get one pick. Rendered per-row it degenerates into a wall of
 * identical alarms whenever your next turn is far away.
 */
function PositionWaitStrip({ recommendations }: { recommendations: Recommendation[] }) {
  const byPosition = recommendations.filter((entry) => entry.isTopAtPosition);
  if (byPosition.length === 0) return null;

  const worst = Math.max(...byPosition.map((entry) => entry.positionWaitCost), 1);

  return (
    <div className="flex flex-wrap gap-2 border-b border-slate-800 bg-slate-900/30 px-5 py-3">
      <span className="mr-1 self-center font-mono text-[10px] tracking-[0.14em] text-slate-500 uppercase">
        Cost of waiting
      </span>
      {[...byPosition]
        .sort((a, b) => b.positionWaitCost - a.positionWaitCost)
        .map((entry) => {
          const cost = Math.max(0, entry.positionWaitCost);
          const intensity = cost / worst;
          return (
            <span
              key={entry.player.position}
              title={`Best ${entry.player.position} now vs. expected best at your next turn`}
              className="flex items-center gap-1.5 rounded-sm border border-slate-800 bg-slate-950/60 px-2 py-1"
            >
              <span
                className={`font-mono text-[11px] ${POSITION_TINT[entry.player.position] ?? "text-slate-300"}`}
              >
                {entry.player.position}
              </span>
              <span className="relative h-1 w-8 overflow-hidden rounded-full bg-white/8">
                <span
                  className="absolute inset-y-0 left-0 rounded-full bg-[var(--signal-now)]"
                  style={{ width: `${Math.max(intensity * 100, 3)}%` }}
                />
              </span>
              <span className="font-mono text-[11px] text-slate-300">
                {cost < 1 ? "0" : `−${cost.toFixed(0)}`}
              </span>
            </span>
          );
        })}
    </div>
  );
}

function Stat({
  label,
  value,
  tone = "text-slate-200",
}: {
  label: string;
  value: string;
  tone?: string;
}) {
  return (
    <div className="text-right">
      <p className={`font-mono text-sm leading-none ${tone}`}>{value}</p>
      <p className="mt-1 text-[10px] leading-none tracking-[0.12em] text-slate-500 uppercase">
        {label}
      </p>
    </div>
  );
}

export function RecommendationPanel({
  clock,
  recommendations,
  waitPickNumber,
}: {
  clock: PickClock;
  recommendations: Recommendation[];
  waitPickNumber: number | null;
}) {
  if (clock.mySlot === null) {
    return (
      <section className="rounded-lg border border-slate-800 bg-slate-900/50 p-6">
        <h2 className="text-xl">Turn-aware board</h2>
        <p className="mt-2 text-sm text-slate-400">
          Pick your team below to unlock survival odds, live value, and wait-cost
          guidance.
        </p>
      </section>
    );
  }

  const [top, ...rest] = recommendations;
  const visible = rest.slice(0, VISIBLE_ALTERNATIVES);
  const onClock = clock.isMyPick;

  return (
    <section
      className={`overflow-hidden rounded-lg border bg-slate-950/70 ${
        onClock ? "border-[var(--signal-now)]/60" : "border-slate-800"
      }`}
    >
      <header
        className={`flex flex-wrap items-center justify-between gap-4 border-b px-5 py-4 ${
          onClock
            ? "border-[var(--signal-now)]/40 bg-[var(--signal-now)]/8"
            : "border-slate-800 bg-slate-900/40"
        }`}
      >
        <div className="flex items-baseline gap-3">
          {onClock ? (
            <>
              <span className="relative flex h-2.5 w-2.5">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[var(--signal-now)] opacity-70" />
                <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-[var(--signal-now)]" />
              </span>
              <h2 className="text-2xl tracking-wide text-[var(--signal-now)] uppercase">
                You&rsquo;re on the clock
              </h2>
            </>
          ) : (
            <h2 className="text-2xl tracking-wide uppercase">
              <span className="font-mono text-[var(--accent)]">
                {clock.picksUntilNextTurn}
              </span>{" "}
              {clock.picksUntilNextTurn === 1 ? "pick" : "picks"} until you
            </h2>
          )}
        </div>

        <dl className="flex gap-5 font-mono text-xs text-slate-400">
          <div>
            <dt className="inline tracking-[0.12em] uppercase">Pick</dt>{" "}
            <dd className="inline text-slate-200">{clock.currentOverallPick}</dd>
          </div>
          <div>
            <dt className="inline tracking-[0.12em] uppercase">Rd</dt>{" "}
            <dd className="inline text-slate-200">{clock.currentRound}</dd>
          </div>
          <div>
            <dt className="inline tracking-[0.12em] uppercase">Slot</dt>{" "}
            <dd
              className={`inline ${clock.slotSource === "observed" ? "text-slate-200" : "text-[var(--signal-maybe)]"}`}
              title={
                clock.slotSource === "observed"
                  ? "Confirmed from round-one picks"
                  : "Provisional — from ESPN's published order, which can change before the draft"
              }
            >
              {clock.mySlot}
              {clock.slotSource === "settings" && "?"}
            </dd>
          </div>
          {waitPickNumber !== null && (
            <div>
              <dt className="inline tracking-[0.12em] uppercase">Next</dt>{" "}
              <dd className="inline text-slate-200">{waitPickNumber}</dd>
            </div>
          )}
        </dl>
      </header>

      {recommendations.length === 0 ? (
        <p className="px-5 py-6 text-sm text-slate-400">
          No players left to evaluate.
        </p>
      ) : (
        <>
          {/* The top pick gets hero treatment: under a clock you want one
              obvious answer, with the alternatives underneath it. */}
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-800 bg-gradient-to-r from-slate-900/80 to-transparent px-5 py-4">
            <div className="min-w-0">
              <p className="text-[10px] tracking-[0.18em] text-slate-500 uppercase">
                Best pick now
              </p>
              <p className="mt-1 flex flex-wrap items-baseline gap-2.5">
                <span className="font-display text-3xl leading-none">
                  {top.player.fullName}
                </span>
                <span
                  className={`font-mono text-sm ${POSITION_TINT[top.player.position] ?? "text-slate-300"}`}
                >
                  {top.player.position}
                </span>
                <span className="font-mono text-xs text-slate-500">
                  {top.player.proTeam} &middot; Tier {top.player.tier}
                </span>
                {top.isLastInTier && (
                  <span className="rounded-sm bg-fuchsia-400/15 px-1.5 py-0.5 font-mono text-[10px] tracking-[0.1em] text-fuchsia-300 uppercase">
                    Tier cliff
                  </span>
                )}
              </p>
              <p className="mt-2 text-xs text-slate-400">
                {top.urgencyLabel === "take-now"
                  ? `Unlikely to last to pick ${waitPickNumber ?? "your next turn"} — and the fallback at ${top.player.position} is ${top.positionWaitCost.toFixed(0)} pts worse.`
                  : top.urgencyLabel === "safe-to-wait"
                    ? `Good odds he lasts to pick ${waitPickNumber ?? "your next turn"}; waiting on ${top.player.position} costs about ${top.positionWaitCost.toFixed(0)} pts.`
                    : `Coin flip on lasting to pick ${waitPickNumber ?? "your next turn"}; waiting on ${top.player.position} costs about ${top.positionWaitCost.toFixed(0)} pts.`}
              </p>
            </div>
            {/* The top pick is the one most likely to be acted on, so it
                carries the same auditable numbers as every row below it. */}
            <div className="flex items-end gap-5">
              <Stat label="VORP" value={top.liveVorp.toFixed(0)} />
              <Stat
                label="Survives"
                value={`${Math.round(top.survivalToNextTurn * 100)}%`}
              />
              <Stat
                label="If you wait"
                value={
                  top.evLostByWaiting > 0.5
                    ? `−${top.evLostByWaiting.toFixed(0)}`
                    : "—"
                }
                tone={
                  top.evLostByWaiting > 0.5
                    ? "text-[var(--signal-now)]"
                    : "text-slate-600"
                }
              />
              <div className="text-right">
                <p className="font-mono text-4xl leading-none text-[var(--accent)]">
                  {top.pickScore.toFixed(0)}
                </p>
                <p className="mt-1 text-[10px] tracking-[0.12em] text-slate-500 uppercase">
                  Score
                </p>
              </div>
              <span
                className={`rounded-sm px-2.5 py-1 font-mono text-[11px] tracking-[0.08em] uppercase ${URGENCY[top.urgencyLabel].chip}`}
              >
                {URGENCY[top.urgencyLabel].label}
              </span>
            </div>
          </div>

          <PositionWaitStrip recommendations={recommendations} />

          <ol className="divide-y divide-slate-800/70">
            {visible.map((entry, index) => {
              const tone = URGENCY[entry.urgencyLabel];
              return (
                <li
                  key={entry.player.espnId}
                  className="flex flex-wrap items-center gap-x-5 gap-y-2 px-5 py-2.5 transition-colors hover:bg-white/[0.025]"
                >
                  <span
                    aria-hidden
                    className={`h-8 w-0.5 shrink-0 rounded-full ${tone.rail}`}
                  />
                  <span className="w-4 shrink-0 font-mono text-xs text-slate-600">
                    {index + 2}
                  </span>

                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-baseline gap-2">
                      <span className="truncate text-[15px] font-medium">
                        {entry.player.fullName}
                      </span>
                      <span
                        className={`font-mono text-xs ${POSITION_TINT[entry.player.position] ?? "text-slate-400"}`}
                      >
                        {entry.player.position}
                      </span>
                      <span className="font-mono text-[11px] text-slate-600">
                        T{entry.player.tier}
                      </span>
                      {entry.isLastInTier && (
                        <span className="font-mono text-[10px] tracking-[0.1em] text-fuchsia-300/90 uppercase">
                          cliff
                        </span>
                      )}
                    </span>
                  </span>

                  <SurvivalMeter value={entry.survivalToNextTurn} tone={tone.meter} />

                  <Stat
                    label="VORP"
                    value={entry.liveVorp.toFixed(0)}
                    tone="text-slate-200"
                  />
                  <Stat
                    label="Wait cost"
                    value={
                      entry.evLostByWaiting > 0.5
                        ? `−${entry.evLostByWaiting.toFixed(0)}`
                        : "—"
                    }
                    tone={
                      entry.evLostByWaiting > 0.5
                        ? "text-[var(--signal-now)]"
                        : "text-slate-600"
                    }
                  />
                  <Stat
                    label="Score"
                    value={entry.pickScore.toFixed(0)}
                    tone="text-[var(--accent)]"
                  />

                  {/* Only the player you would actually take at this position
                      carries the label; on everyone else it is noise. */}
                  <span className="w-24 shrink-0 text-center">
                    {entry.isTopAtPosition ? (
                      <span
                        className={`inline-block rounded-sm px-2 py-0.5 font-mono text-[10px] tracking-[0.06em] uppercase ${tone.chip}`}
                      >
                        {tone.label}
                      </span>
                    ) : (
                      <span className="font-mono text-[10px] text-slate-700">
                        {entry.player.position} depth
                      </span>
                    )}
                  </span>
                </li>
              );
            })}
          </ol>

          <footer className="border-t border-slate-800 px-5 py-2.5 font-mono text-[11px] text-slate-600">
            {clock.slotSource === "settings" && (
              <span className="mr-1 text-[var(--signal-maybe)]/80">
                Slot {clock.mySlot} is provisional (ESPN publishes the real order
                shortly before the draft); it self-corrects from round-one picks.
              </span>
            )}
            Score = live VORP × roster need + urgency. Survival odds are calibrated
            from this league&rsquo;s 2024&ndash;2025 drafts.
          </footer>
        </>
      )}
    </section>
  );
}
