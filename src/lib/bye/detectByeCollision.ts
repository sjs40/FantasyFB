import type { MergedPlayer } from "@/types/player";

export function findByeCollisions(
  candidate: MergedPlayer,
  rosteredPlayers: MergedPlayer[],
): MergedPlayer[] {
  if (candidate.byeWeek == null) return [];

  return rosteredPlayers.filter(
    (player) =>
      player.espnId !== candidate.espnId &&
      player.position === candidate.position &&
      player.byeWeek === candidate.byeWeek,
  );
}
