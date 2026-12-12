export interface AssemblyMember {
  readonly constituencyNumber: number;
  readonly memberTitle: string;
}

const NUMBER_CELL = /^\|\s*(\d{1,3})\s*$/;
const CONSTITUENCY_CELL = /^\|\s*\[\[[^\]|]*Assembly constituency[^\]]*\]\]/i;
const MEMBER_CELL = /^\|\s*(?:[a-z]+\s*=\s*"?[^|]*"?\s*\|\s*)?\[\[([^\]|#]+)(?:\|[^\]]*)?\]\]/i;

export const parseAssemblyMembers = (
  wikitext: string,
  constituencyCount: number,
): {
  readonly members: ReadonlyArray<AssemblyMember>;
  readonly repeats: ReadonlyArray<AssemblyMember>;
} => {
  const lines = wikitext.split("\n").map((line) => line.trim());
  const members: AssemblyMember[] = [];
  const repeats: AssemblyMember[] = [];
  const seen = new Set<number>();
  for (let i = 0; i + 2 < lines.length; i += 1) {
    const number = NUMBER_CELL.exec(lines[i]!);
    if (number === null) continue;
    if (!CONSTITUENCY_CELL.test(lines[i + 1]!)) continue;
    const member = MEMBER_CELL.exec(lines[i + 2]!);
    if (member === null) continue;
    const constituencyNumber = Number(number[1]);
    if (constituencyNumber < 1 || constituencyNumber > constituencyCount) continue;
    const entry = { constituencyNumber, memberTitle: member[1]!.trim().replace(/_/g, " ") };
    if (seen.has(constituencyNumber)) {
      repeats.push(entry);
      continue;
    }
    seen.add(constituencyNumber);
    members.push(entry);
  }
  return { members, repeats };
};
