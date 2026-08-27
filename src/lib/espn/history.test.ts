import { describe, expect, it } from "vitest";
import { parseHistoricalDraft } from "./history";

const RAW = [
  {
    seasonId: 2025,
    settings: { size: 11 },
    draftDetail: {
      drafted: true,
      picks: [
        {
          overallPickNumber: 1, roundId: 1, teamId: 11, playerId: 3929630,
          memberId: "{A}", autoDraftTypeId: 0, keeper: false,
        },
        {
          overallPickNumber: 2, roundId: 1, teamId: 2, playerId: 4241389,
          memberId: "{B}", autoDraftTypeId: 1, keeper: false,
        },
      ],
    },
    teams: [
      { id: 11, primaryOwner: "{A}" },
      { id: 2, primaryOwner: "{B}" },
    ],
    members: [
      { id: "{A}", firstName: "Ada", lastName: "L" },
      { id: "{B}", displayName: "ESPNFAN1" },
    ],
  },
];

describe("parseHistoricalDraft", () => {
  it("extracts picks with owner identity and autodraft flags", () => {
    const draft = parseHistoricalDraft(RAW, 2025)!;
    expect(draft.seasonId).toBe(2025);
    expect(draft.teamCount).toBe(11);
    expect(draft.totalPicks).toBe(2);
    expect(draft.picks[0]).toMatchObject({
      memberId: "{A}", autoDrafted: false, playerId: 3929630,
    });
    expect(draft.picks[1].autoDrafted).toBe(true);
  });

  it("builds display names, preferring real names over ESPN handles", () => {
    const draft = parseHistoricalDraft(RAW, 2025)!;
    expect(draft.memberNames["{A}"]).toBe("Ada L");
    expect(draft.memberNames["{B}"]).toBe("ESPNFAN1");
  });

  it("maps member ids to team ids", () => {
    expect(parseHistoricalDraft(RAW, 2025)!.teamIdByMemberId["{A}"]).toBe(11);
  });

  it("derives round count from the highest round id", () => {
    expect(parseHistoricalDraft(RAW, 2025)!.rounds).toBe(1);
  });

  it("skips picks with no player", () => {
    const raw = [
      {
        ...RAW[0],
        draftDetail: {
          picks: [
            { overallPickNumber: 1, roundId: 1, teamId: 1, playerId: 0, memberId: "{A}", autoDraftTypeId: 0, keeper: false },
          ],
        },
      },
    ];
    expect(parseHistoricalDraft(raw, 2025)!.picks).toHaveLength(0);
  });

  it("keeps team defenses, which ESPN encodes as negative player ids", () => {
    const raw = [
      {
        ...RAW[0],
        draftDetail: {
          picks: [
            { overallPickNumber: 67, roundId: 7, teamId: 11, playerId: -16021, memberId: "{A}", autoDraftTypeId: 0, keeper: false },
          ],
        },
      },
    ];
    const draft = parseHistoricalDraft(raw, 2025)!;
    expect(draft.picks).toHaveLength(1);
    expect(draft.picks[0].playerId).toBe(-16021);
  });

  it("attributes an autodrafted pick by team when ESPN omits the member id", () => {
    const raw = [
      {
        ...RAW[0],
        draftDetail: {
          picks: [
            { overallPickNumber: 93, roundId: 9, teamId: 2, playerId: 3116365, autoDraftTypeId: 2, keeper: false },
          ],
        },
      },
    ];
    const draft = parseHistoricalDraft(raw, 2025)!;
    expect(draft.picks).toHaveLength(1);
    expect(draft.picks[0].memberId).toBe("{B}");
    expect(draft.picks[0].autoDrafted).toBe(true);
  });

  it("drops a pick that can be attributed to neither a member nor a known team", () => {
    const raw = [
      {
        ...RAW[0],
        draftDetail: {
          picks: [
            { overallPickNumber: 5, roundId: 1, teamId: 999, playerId: 123, autoDraftTypeId: 0, keeper: false },
          ],
        },
      },
    ];
    expect(parseHistoricalDraft(raw, 2025)!.picks).toHaveLength(0);
  });

  it("returns null when there is no draft detail", () => {
    expect(parseHistoricalDraft([{ seasonId: 2023 }], 2023)).toBeNull();
  });

  it("returns null for an empty, null, or non-array payload", () => {
    expect(parseHistoricalDraft([], 2023)).toBeNull();
    expect(parseHistoricalDraft(null, 2023)).toBeNull();
    expect(parseHistoricalDraft({ nope: true }, 2023)).toBeNull();
  });

  it("accepts a bare object payload as well as an array", () => {
    const draft = parseHistoricalDraft(RAW[0], 2025);
    expect(draft?.totalPicks).toBe(2);
  });

  it("falls back to the requested season when the payload omits it", () => {
    const raw = [{ ...RAW[0], seasonId: undefined }];
    expect(parseHistoricalDraft(raw, 2025)!.seasonId).toBe(2025);
  });
});
