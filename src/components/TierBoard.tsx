"use client";

import { useMemo, useState } from "react";
import type { MergedPlayer, Position } from "@/types/player";
import type { PlayerLinks } from "@/lib/relationships/playerLinks";
import { PlayerTable } from "./PlayerTable";

const POSITIONS: Position[] = ["QB", "RB", "WR", "TE", "DST", "K"];

export function TierBoard({
  players,
  starredIds,
  onToggleStar,
  doNotDraftIds,
  onToggleDoNotDraft,
  linksByEspnId,
}: {
  players: MergedPlayer[];
  starredIds: Set<number>;
  onToggleStar: (espnId: number) => void;
  doNotDraftIds: Set<number>;
  onToggleDoNotDraft: (espnId: number) => void;
  linksByEspnId?: Map<number, PlayerLinks>;
}) {
  const [activePosition, setActivePosition] = useState<Position>("RB");
  const filteredPlayers = useMemo(
    () =>
      players
        .filter((player) => player.position === activePosition)
        .toSorted((a, b) => a.espnRankPPR - b.espnRankPPR),
    [activePosition, players],
  );

  return (
    <section>
      <div className="mb-5 flex flex-wrap gap-2">
        {POSITIONS.map((position) => (
          <button
            key={position}
            type="button"
            onClick={() => setActivePosition(position)}
            className={
              position === activePosition
                ? "rounded-lg bg-cyan-400 px-4 py-2 text-sm font-bold text-slate-950"
                : "rounded-lg border border-slate-700 bg-slate-900 px-4 py-2 text-sm font-semibold text-slate-300 transition-colors hover:border-slate-500 hover:text-white"
            }
          >
            {position}
          </button>
        ))}
      </div>

      <div className="mb-3 flex items-baseline justify-between">
        <h2 className="text-lg font-semibold text-white">{activePosition} rankings</h2>
        <p className="text-sm text-slate-400">{filteredPlayers.length} players</p>
      </div>
      <PlayerTable
        players={filteredPlayers}
        starredIds={starredIds}
        onToggleStar={onToggleStar}
        doNotDraftIds={doNotDraftIds}
        onToggleDoNotDraft={onToggleDoNotDraft}
        linksByEspnId={linksByEspnId}
      />
    </section>
  );
}
