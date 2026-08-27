import { espnFetch } from "./client";
import type { CurrentMember } from "@/lib/history/managerProfile";

interface EspnMembersResponse {
  teams?: Array<{ id?: number; primaryOwner?: string }>;
  members?: Array<{
    id?: string;
    firstName?: string;
    lastName?: string;
    displayName?: string;
  }>;
}

/**
 * This season's managers, keyed by the owner GUID that also appears in prior
 * seasons' draft picks. That GUID is the only identity stable across seasons —
 * team ids and team names both churn.
 */
export async function getCurrentMembers(
  leagueId: string,
  seasonId: number,
): Promise<CurrentMember[]> {
  const data = (await espnFetch(leagueId, seasonId, {
    view: ["mTeam"],
  })) as EspnMembersResponse;

  const teamIdByOwner = new Map<string, number>();
  for (const team of data.teams ?? []) {
    if (team.primaryOwner && team.id !== undefined) {
      teamIdByOwner.set(team.primaryOwner, team.id);
    }
  }

  return (data.members ?? [])
    .filter((member): member is { id: string } & typeof member => Boolean(member.id))
    .map((member) => {
      const realName = `${member.firstName ?? ""} ${member.lastName ?? ""}`.trim();
      return {
        memberId: member.id,
        displayName: realName || member.displayName || "Unknown manager",
        teamId: teamIdByOwner.get(member.id) ?? null,
      };
    })
    // ESPN keeps stale member records — leavers, second accounts, co-owners —
    // so the members list can outnumber the teams. Only someone who owns a
    // team this season is actually drafting against you.
    .filter((member) => member.teamId !== null);
}
