import type {
  CandidateId,
  ConstituencyId,
  ConstituencyResult,
  Election,
  ElectionId,
  LaterByeElection,
  PartyId,
  ResultRow,
  SeatVacancy,
  SourceDocumentId,
} from "@team-republic/contracts";
import { describe, expect, it } from "vitest";
import { labels } from "../src/i18n.ts";
import {
  buildShareCard,
  type SeatMember,
  shareCardFileName,
  shareCardLines,
} from "../src/share-card.ts";

const source = {
  sourceDocumentId: "doc" as SourceDocumentId,
  publisher: "Election Commission of India",
  title: "10-Detailed Results",
  url: "https://example.test/fixture",
  sheet: null,
  row: null,
  page: null,
};
const election: Election = {
  id: "e" as ElectionId,
  house: "assembly",
  kind: "general",
  year: 2026,
  name: { en: "Sample General Election 2026", ta: null },
};
const byeElection: Election = {
  ...election,
  kind: "bye",
  year: 2025,
  name: { en: "Bye-Elections in Several States: 13-SAMPLE NAGAR", ta: null },
};
const row = (rank: number, changes: Partial<ResultRow> = {}): ResultRow => ({
  candidateId: `cand-${rank}` as CandidateId,
  name: { en: `Candidate ${rank}`, ta: null },
  party: {
    id: "p" as PartyId,
    abbreviation: "SPA",
    name: { en: "Sample Party", ta: "மாதிரிக் கட்சி" },
  },
  generalVotes: null,
  postalVotes: null,
  totalVotes: 123456 - rank,
  voteShare: 40.5 - rank,
  rank,
  isWinner: rank === 1,
  source,
  photo: {
    id: "photo" as never,
    path: "/api/photos/secret-photo",
    width: 1,
    height: 1,
    source: "eci",
    credit: "Secret credit",
    sourcePageUrl: "https://photo.example.test",
    licence: { code: "none", url: null },
  },
  declared: {
    assets: { rupees: 987654321, source },
    liabilities: { rupees: 555444333, source },
    reviewed: false,
    document: source,
  },
  ...changes,
});
const result = (changes: Partial<ConstituencyResult> = {}): ConstituencyResult => ({
  election,
  constituency: {
    id: "seat" as ConstituencyId,
    number: 13,
    name: { en: "Sample Nagar (East)", ta: "மாதிரி நகர்" },
    reservation: "GEN",
    district: null,
  },
  candidates: [1, 2, 3, 4, 5, 6].map((rank) => row(rank)),
  notaVotes: 10,
  totalVotes: 500000,
  margin: 1234,
  source,
  laterByeElections: [],
  vacancy: null,
  ...changes,
});
const vacancy: SeatVacancy = {
  member: "A. Sample",
  reason: "resigned",
  check: { checkedAt: "2026-12-22T06:00:00.000Z", source },
};
const later: LaterByeElection = {
  election: byeElection,
  constituencyId: "later" as ConstituencyId,
  winner: null,
};
const member = (mp: SeatMember["mp"]): SeatMember => ({
  unpublishedByeElection: null,
  mp,
  check: { checkedAt: "2026-12-22T06:00:00.000Z", source },
});

describe("buildShareCard", () => {
  it("shows the seat, the election, the top four, the winner, the margin and the source", () => {
    const card = buildShareCard(result(), "en");
    expect(card.election).toBe("Tamil Nadu Assembly election 2026");
    expect([card.seatNumber, card.seatName]).toEqual(["13", "Sample Nagar (East)"]);
    expect(card.shown).toBe("Top 4 of 6 candidates");
    expect(card.rows.map((entry) => entry.rank)).toEqual(["1", "2", "3", "4"]);
    expect(card.rows.map((entry) => entry.winnerTag)).toEqual(["Winner", null, null, null]);
    expect(card.rows[0]).toMatchObject({
      name: "Candidate 1",
      party: "SPA · Sample Party",
      votes: "1,23,455",
      share: "39.50%",
    });
    expect(card.margin).toBe("1,234");
    expect(card.source).toBe(
      "Source: Election Commission of India, Sample General Election 2026, 10-Detailed Results",
    );
    expect(card.appName).toBe("Team Republic");
    expect(card.notices).toEqual([]);
  });

  it("leaves out photos, affidavit figures and every web address", () => {
    const seat = result({ vacancy, laterByeElections: [later] });
    for (const locale of ["en", "ta"] as const) {
      const text = JSON.stringify(buildShareCard(seat, locale));
      expect(text).not.toMatch(/photo|credit|987654321|98,76|555444333|55,54|https?:|\.test/i);
    }
  });

  it("speaks Tamil and falls back to the English name when there is no Tamil one", () => {
    const card = buildShareCard(result(), "ta");
    expect(card.election).toBe("தமிழ்நாடு சட்டமன்றத் தேர்தல் 2026");
    expect(card.seatName).toBe("மாதிரி நகர்");
    expect(card.rows[0]).toMatchObject({
      name: "Candidate 1",
      party: "SPA · மாதிரிக் கட்சி",
      winnerTag: "வெற்றியாளர்",
    });
    expect(card.source).toContain("இந்தியத் தேர்தல் ஆணையம்");
  });

  it("does not name the report twice when its title is only the year", () => {
    const old = { ...election, year: 1967, name: { en: "Tamil Nadu 1967", ta: null } };
    const card = buildShareCard(
      result({ election: old, source: { ...source, title: "1967" } }),
      "en",
    );
    expect(card.source).toBe("Source: Election Commission of India, Tamil Nadu 1967");
  });

  it("says nothing about today's MP on a past Lok Sabha result", () => {
    const card = buildShareCard(result(), "en", {
      mp: null,
      check: null,
      unpublishedByeElection: null,
    });
    expect(card.notices).toEqual([]);
  });

  it("keeps every candidate tied for fourth place", () => {
    const tied = [row(1), row(2), row(3), row(4), row(4), row(6)];
    const card = buildShareCard(result({ candidates: tied }), "en");
    expect(card.rows).toHaveLength(5);
    expect(card.shown).toBe("Top 5 of 6 candidates");
  });

  it("keeps a tied candidate whom ECI ranked fifth", () => {
    const tied = [
      row(1),
      row(2),
      row(3),
      row(4),
      row(5, { totalVotes: row(4).totalVotes }),
      row(6),
    ];
    const card = buildShareCard(result({ candidates: tied }), "en");
    expect(card.rows.map((entry) => entry.rank)).toEqual(["1", "2", "3", "4", "5"]);
  });

  it("does not say top when everyone is shown, and copes without a party or a margin", () => {
    const card = buildShareCard(
      result({ candidates: [row(1, { party: null })], margin: null }),
      "en",
    );
    expect(card.shown).toBeNull();
    expect(card.margin).toBeNull();
    expect(card.rows[0]?.party).toBe("Independent");
  });
});

describe("who holds the seat now", () => {
  it("says a bye-election is one", () => {
    expect(buildShareCard(result({ election: byeElection }), "en").election).toBe(
      "Tamil Nadu Assembly bye-election 2025",
    );
    expect(buildShareCard(result({ election: byeElection }), "ta").election).toContain("இடைத்தேர்தல்");
  });

  it("says a later bye-election replaced this winner", () => {
    const { notices } = buildShareCard(result({ laterByeElections: [later] }), "en");
    expect(notices).toEqual([{ text: labels.en.replacedByByeElection, source: null }]);
  });

  it("says a later bye-election to the Lok Sabha replaced this winner, with or without a result", () => {
    const lokSabha = result({ election: { ...election, house: "lok_sabha", year: 1999 } });
    const stored = buildShareCard({ ...lokSabha, laterByeElections: [later] }, "en").notices;
    expect(stored).toEqual([{ text: labels.en.replacedByLokSabhaByeElection, source: null }]);
    const unpublishedByeElection = {
      termElectionId: lokSabha.election.id,
      constituencyNumber: 1,
      member: "A. Sample",
      sourceUrl: "https://example.test",
    };
    const { notices } = buildShareCard(lokSabha, "en", {
      mp: null,
      check: null,
      unpublishedByeElection,
    });
    expect(notices).toEqual([
      {
        text: labels.en.unpublishedByeElection("A. Sample"),
        source: labels.en.parliamentMemberList,
      },
    ]);
  });

  it("says the seat is vacant, and when and where that was checked", () => {
    const { notices } = buildShareCard(result({ vacancy }), "en");
    expect(notices).toEqual([
      {
        text: "This seat is vacant. A. Sample resigned.",
        source: expect.stringMatching(/members page, checked on 22 December 2026$/),
      },
    ]);
  });

  it("says so when Parliament lists no MP, or someone other than the 2024 winner", () => {
    const lokSabha = result({ election: { ...election, house: "lok_sabha", year: 2024 } });
    const notices = (mp: SeatMember["mp"]) => buildShareCard(lokSabha, "en", member(mp)).notices;
    const sitting = {
      status: "sitting" as const,
      name: { en: "B. Example", ta: null },
      party: null,
      electedIn: null,
      candidateId: null,
    };
    expect(notices({ status: "vacant" })[0]?.text).toBe(labels.en.seatVacant);
    expect(notices(sitting)[0]?.text).toBe("MP: B. Example");
    expect(notices({ ...sitting, candidateId: "cand-1" as CandidateId })).toEqual([]);
    expect(notices({ status: "not_checked" })).toEqual([]);
  });
});

describe("shareCardLines", () => {
  it("carries every fact that is on the card", () => {
    const card = buildShareCard(result({ vacancy, laterByeElections: [later] }), "en");
    const text = shareCardLines(card).join("\n");
    const facts = [
      card.election,
      card.seatName,
      card.shown,
      card.margin,
      card.source,
      card.appName,
      ...card.notices.flatMap((notice) => [notice.text, notice.source]),
      ...card.rows.flatMap((entry) => [entry.name, entry.party, entry.votes, entry.share]),
    ].filter((fact) => fact !== null);
    for (const fact of facts) expect(text).toContain(fact);
    expect(text).toContain("1. Candidate 1, SPA · Sample Party, Winner, Votes: 1,23,455");
  });
});

describe("shareCardFileName", () => {
  it("names the seat and the election in plain letters", () => {
    expect(shareCardFileName(result())).toBe("team-republic-13-sample-nagar-east-2026.png");
    expect(shareCardFileName(result({ election: byeElection }))).toBe(
      "team-republic-13-sample-nagar-east-bye-election-2025.png",
    );
  });

  it("uses the number alone when the seat has no English name", () => {
    const { constituency } = result();
    const unnamed = { ...constituency, name: { en: null, ta: "மாதிரி" } };
    expect(shareCardFileName(result({ constituency: unnamed }))).toBe("team-republic-13-2026.png");
  });
});
