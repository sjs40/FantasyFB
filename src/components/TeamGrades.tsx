"use client";

import type { TeamGrade } from "@/lib/valuation/teamGrades";

export function TeamGrades({ grades, myTeamId }: { grades: TeamGrade[]; myTeamId: number }) {
  return (
    <section className="rounded-xl border border-slate-800 bg-slate-900/80 p-5">
      <h2 className="mb-1 text-lg font-semibold">Draft grades (live)</h2>
      <p className="mb-4 text-sm text-slate-400">Total VORP drafted per team so far.</p>
      <ol className="space-y-2">
        {grades.map((grade, index) => (
          <li key={grade.teamId} className={grade.teamId === myTeamId ? "flex items-center justify-between rounded-lg border border-cyan-700/60 bg-cyan-950/30 p-3 text-sm" : "flex items-center justify-between rounded-lg border border-slate-800 bg-slate-950/60 p-3 text-sm"}>
            <span className="flex items-center gap-3"><span className="font-mono text-slate-500">#{index + 1}</span><span className="font-medium text-slate-100">{grade.teamName}</span><span className="text-xs text-slate-500">{grade.pickCount} picks</span></span>
            <span className="font-mono text-cyan-300">{grade.totalVorp.toFixed(1)} VORP</span>
          </li>
        ))}
      </ol>
    </section>
  );
}
