import type { MergedPlayer } from "@/types/player";

export interface PlayerLinks {
  handcuff: MergedPlayer | null;
  stackPartners: MergedPlayer[];
  stackQb: MergedPlayer | null;
}

export function buildPlayerLinks(pool: MergedPlayer[]): Map<number, PlayerLinks> {
  const byTeamPosition = new Map<string, MergedPlayer[]>();
  for (const player of pool) {
    const key = `${player.proTeam}|${player.position}`;
    const list = byTeamPosition.get(key) ?? [];
    list.push(player);
    byTeamPosition.set(key, list);
  }
  for (const list of byTeamPosition.values()) {
    list.sort((a, b) => a.espnRankPPR - b.espnRankPPR);
  }

  const links = new Map<number, PlayerLinks>();
  for (const player of pool) {
    if (player.proTeam === "FA") {
      links.set(player.espnId, { handcuff: null, stackPartners: [], stackQb: null });
      continue;
    }

    const teamRBs = byTeamPosition.get(`${player.proTeam}|RB`) ?? [];
    const teamWRs = byTeamPosition.get(`${player.proTeam}|WR`) ?? [];
    const teamTEs = byTeamPosition.get(`${player.proTeam}|TE`) ?? [];
    const teamQBs = byTeamPosition.get(`${player.proTeam}|QB`) ?? [];

    const handcuff = player.position === "RB"
      ? teamRBs.find((rb) => rb.espnId !== player.espnId) ?? null
      : null;
    const stackPartners = player.position === "QB"
      ? [...teamWRs, ...teamTEs].sort((a, b) => a.espnRankPPR - b.espnRankPPR).slice(0, 2)
      : [];
    const stackQb = player.position === "WR" || player.position === "TE"
      ? teamQBs[0] ?? null
      : null;

    links.set(player.espnId, { handcuff, stackPartners, stackQb });
  }
  return links;
}
