import type {
  ConstituencyResult,
  Election,
  LocalizedName,
  LokSabhaSeat,
} from "@team-republic/contracts";
import {
  formatDate,
  formatNumber,
  formatPercent,
  labels,
  type Locale,
  localizedName,
  partyText,
} from "./i18n.ts";

const CANDIDATES_SHOWN = 4;

export interface ShareCardRow {
  readonly rank: string;
  readonly name: string;
  readonly party: string;
  readonly votes: string;
  readonly share: string;
  readonly barPercent: number;
  readonly winnerTag: string | null;
}

export interface ShareCardNotice {
  readonly text: string;
  readonly source: string | null;
}

export interface ShareCard {
  readonly election: string;
  readonly seatNumber: string;
  readonly seatName: string;
  readonly notices: ReadonlyArray<ShareCardNotice>;
  readonly shown: string | null;
  readonly votesLabel: string;
  readonly shareLabel: string;
  readonly rows: ReadonlyArray<ShareCardRow>;
  readonly marginLabel: string;
  readonly margin: string | null;
  readonly source: string;
  readonly appName: string;
}

export type SeatMember = Pick<LokSabhaSeat, "mp" | "check" | "unpublishedByeElection">;

const seatNotices = (
  { election, laterByeElections, vacancy }: ConstituencyResult,
  member: SeatMember | null,
  locale: Locale,
): ReadonlyArray<ShareCardNotice> => {
  const L = labels[locale];
  const notices: ShareCardNotice[] = [];
  if (vacancy !== null) {
    notices.push({
      text: L.seatIsVacant(vacancy.member, vacancy.reason),
      source: L.vacancyChecked(formatDate(vacancy.check.checkedAt, locale)),
    });
  }
  if (laterByeElections.length > 0) {
    notices.push({
      text:
        election.house === "lok_sabha" ? L.replacedByLokSabhaByeElection : L.replacedByByeElection,
      source: null,
    });
  }
  const unpublished = member?.unpublishedByeElection ?? null;
  if (unpublished !== null) {
    notices.push({
      text: L.unpublishedByeElection(unpublished.member),
      source: L.parliamentMemberList,
    });
  }
  const mp = member?.mp ?? null;
  if (mp === null) return notices;
  const check = member?.check ?? null;
  const source = check === null ? null : L.mpListChecked(formatDate(check.checkedAt, locale));
  if (mp.status === "vacant") {
    notices.push({ text: L.seatVacant, source });
  } else if (mp.status === "sitting" && mp.candidateId === null) {
    const name = localizedName(mp.name, locale) ?? L.nameNotInSource;
    notices.push({ text: `${L.mp}: ${name}`, source });
  }
  return notices;
};

export const reportName = (election: Election, title: string, locale: Locale): string => {
  const name = localizedName(election.name, locale);
  if (name === null) return title;
  return name.includes(title) ? name : `${name}, ${title}`;
};

export const buildShareCard = (
  result: ConstituencyResult,
  locale: Locale,
  member: SeatMember | null = null,
): ShareCard => {
  const L = labels[locale];
  const { election, constituency, candidates, margin, source } = result;
  const text = (name: LocalizedName) => localizedName(name, locale) ?? L.nameNotInSource;
  const byRank = [...candidates].sort((a, b) => a.rank - b.rank);
  const fewestVotesShown = byRank[CANDIDATES_SHOWN - 1]?.totalVotes ?? 0;
  const rows = byRank.filter((row) => row.totalVotes >= fewestVotesShown);
  return {
    election: L.electionTitle[election.house][election.kind](election.year),
    seatNumber: formatNumber(constituency.number, locale),
    seatName: text(constituency.name),
    notices: seatNotices(result, member, locale),
    shown:
      rows.length === candidates.length
        ? null
        : L.topCandidates(
            formatNumber(rows.length, locale),
            formatNumber(candidates.length, locale),
          ),
    votesLabel: L.votes,
    shareLabel: L.voteShare,
    rows: rows.map((row) => ({
      rank: formatNumber(row.rank, locale),
      name: text(row.name),
      party: row.party === null ? L.independent : partyText(row.party, locale),
      votes: formatNumber(row.totalVotes, locale),
      share: formatPercent(row.voteShare, locale),
      barPercent: Math.min(100, Math.max(0, row.voteShare)),
      winnerTag: row.isWinner ? L.winner : null,
    })),
    marginLabel: L.margin,
    margin: margin === null ? null : formatNumber(margin, locale),
    source: L.eciSource(reportName(election, source.title, locale)),
    appName: L.appName,
  };
};

export const shareCardLines = (card: ShareCard): ReadonlyArray<string> => [
  card.election,
  `${card.seatNumber} ${card.seatName}`,
  ...card.notices.flatMap(({ text, source }) => (source === null ? [text] : [text, source])),
  ...(card.shown === null ? [] : [card.shown]),
  ...card.rows.map((row) =>
    [
      `${row.rank}. ${row.name}`,
      row.party,
      ...(row.winnerTag === null ? [] : [row.winnerTag]),
      `${card.votesLabel}: ${row.votes}`,
      `${card.shareLabel}: ${row.share}`,
    ].join(", "),
  ),
  ...(card.margin === null ? [] : [`${card.marginLabel}: ${card.margin}`]),
  card.source,
  card.appName,
];

export const shareCardFileName = ({ election, constituency }: ConstituencyResult): string => {
  const seat = (constituency.name.en ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return [
    "team-republic",
    ...(election.house === "lok_sabha" ? ["lok-sabha"] : []),
    constituency.number,
    ...(seat === "" ? [] : [seat]),
    ...(election.kind === "bye" ? ["bye-election"] : []),
    `${election.year}.png`,
  ].join("-");
};
