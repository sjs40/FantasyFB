"use client";

import type { RosterSlotAssignment } from "@/lib/draftSlots/assignRosterSlots";

export function MyRosterPanel({ assignments }: { assignments: RosterSlotAssignment[] }) {
  return (
    <section className="rounded-xl border border-slate-800 bg-slate-900/80 p-5">
      <h2 className="mb-4 text-lg font-semibold text-white">My roster so far</h2>
      <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
        {assignments.map((slot, index) => (
          <li
            key={`${slot.slot}-${index}`}
            className={
              slot.player
                ? "rounded-lg border border-slate-800 bg-slate-950/60 p-3"
                : "rounded-lg border border-dashed border-slate-800 bg-slate-950/20 p-3"
            }
          >
            <p className="text-xs font-semibold tracking-wider text-cyan-300 uppercase">{slot.slot}</p>
            {slot.player ? (
              <>
                <p className="truncate text-sm font-medium text-slate-100">{slot.player.fullName}</p>
                <p className="text-xs text-slate-400">{slot.player.position} · {slot.player.proTeam}</p>
              </>
            ) : (
              <p className="text-sm italic text-slate-600">Open</p>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
