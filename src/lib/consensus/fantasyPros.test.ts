import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { getConsensusRankings } from "./fantasyPros";

const samplePage = readFileSync(
  join(__dirname, "../../../tests/fixtures/fantasypros/sample-page.html"),
  "utf-8",
);

describe("getConsensusRankings", () => {
  it("parses the embedded ecrData JSON into normalized rankings", async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      text: async () => samplePage,
    }) as unknown as typeof fetch;

    const rankings = await getConsensusRankings();

    expect(rankings).toHaveLength(3);
    expect(rankings.find((ranking) => ranking.key === "jamarr chase|wr")).toMatchObject({
      consensusRank: 1,
    });
    expect(rankings.find((ranking) => ranking.key === "san francisco|dst")).toMatchObject({
      consensusRank: 140,
    });
  });

  it("throws a clear error if the page shape has changed and no data is found", async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      text: async () => "<html><body>no data here</body></html>",
    }) as unknown as typeof fetch;

    await expect(getConsensusRankings()).rejects.toThrow("Could not find ecrData");
  });
});
