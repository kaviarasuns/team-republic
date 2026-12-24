export interface EciListingEntry {
  readonly name: string;
  readonly party: string | null;
  readonly status: string;
  readonly constituency: string;
  readonly profileUrl: string;
  readonly photoUrl: string | null;
}

export interface EciListingPage {
  readonly entries: ReadonlyArray<EciListingEntry>;
  readonly lastPage: number;
  readonly skipped: ReadonlyArray<string>;
  readonly contestingCount: number | null;
}

export const AFFIDAVIT_ORIGIN = "https://affidavit.eci.gov.in";
const PROFILE_PREFIX = `${AFFIDAVIT_ORIGIN}/show-profile/`;
const PHOTO_ORIGINS = [
  "https://suvidha.eci.gov.in/",
  "https://suvidhaac.eci.gov.in/",
  "https://suvidhapc.eci.gov.in/",
];

export const listingPageUrl = (eciElection: string, stateCode: string, page: number): string => {
  const url = new URL("/CandidateCustomFilter", AFFIDAVIT_ORIGIN);
  url.searchParams.set("election", eciElection);
  url.searchParams.set("electionType", eciElection);
  url.searchParams.set("states", stateCode);
  url.searchParams.set("submitName", "100");
  url.searchParams.set("page", String(page));
  return url.toString();
};

const ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
};

export const decodeHtml = (text: string): string =>
  text.replace(/&(#x[0-9a-f]+|#[0-9]+|[a-z]+);/gi, (whole, code: string) => {
    if (code.startsWith("#x") || code.startsWith("#X")) {
      return String.fromCodePoint(Number.parseInt(code.slice(2), 16));
    }
    if (code.startsWith("#")) return String.fromCodePoint(Number.parseInt(code.slice(1), 10));
    return ENTITIES[code.toLowerCase()] ?? whole;
  });

const clean = (text: string): string => decodeHtml(text).replace(/\s+/g, " ").trim();

const field = (row: string, label: string): string | null => {
  const match = new RegExp(`<strong>\\s*${label}\\s*:\\s*</strong>([\\s\\S]*?)</p>`, "i").exec(row);
  if (match === null) return null;
  return clean(match[1]!.replace(/<[^>]*>/g, " "));
};

export const parseProfileAge = (html: string): number | null => {
  const match = /<p>\s*Age:\s*<\/p>\s*<\/label>\s*<div[^>]*>\s*<p>\s*(\d{2,3})\s*<\/p>/i.exec(html);
  return match === null ? null : Number(match[1]);
};

const isSafeUrl = (value: string, prefix: string): boolean => {
  if (!value.startsWith(prefix)) return false;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password;
  } catch {
    return false;
  }
};

export const parseListingPage = (html: string): EciListingPage => {
  const entries: EciListingEntry[] = [];
  const skipped: string[] = [];
  const rows = html.split(/<tr[\s>]/i).slice(1);
  for (const row of rows) {
    const profile = /<div class="img-bx">\s*<a href="([^"]+)"/i.exec(row);
    if (profile === null) continue;
    const profileUrl = decodeHtml(profile[1]!);
    const name = /<h4 class="bg-blu">([\s\S]*?)<\/h4>/i.exec(row);
    const party = field(row, "Party");
    const status = field(row, "Status");
    const constituency = field(row, "Constituency");
    if (!isSafeUrl(profileUrl, PROFILE_PREFIX)) {
      skipped.push(`unexpected profile link ${profileUrl.slice(0, 80)}`);
      continue;
    }
    if (name === null || party === null || status === null || constituency === null) {
      skipped.push(`row without name, party, status or constituency (${profileUrl.slice(0, 80)})`);
      continue;
    }
    const image = /<div class="img-bx">[\s\S]*?<img src="([^"]*)"/i.exec(row);
    const rawPhoto = image === null ? "" : decodeHtml(image[1]!).trim();
    const photoUrl =
      PHOTO_ORIGINS.some((origin) => isSafeUrl(rawPhoto, origin)) &&
      /\/candprofile\//i.test(rawPhoto)
        ? rawPhoto
        : null;
    const cleanName = clean(name[1]!.replace(/<[^>]*>/g, " "));
    if (cleanName === "" || constituency === "") {
      skipped.push(`row with an empty name or constituency (${profileUrl.slice(0, 80)})`);
      continue;
    }
    entries.push({
      name: cleanName,
      party: party === "" || /^independent$/i.test(party) ? null : party,
      status,
      constituency,
      profileUrl,
      photoUrl,
    });
  }
  const pages = [...html.matchAll(/[?&](?:amp;)?page=(\d+)/g)].map((match) => Number(match[1]));
  const count = /<span>\s*(\d+)\s*<\/span>\s*<\/p>\s*<h4>\s*Contesting\s*<\/h4>/i.exec(html);
  return {
    entries,
    lastPage: Math.max(1, ...pages),
    skipped,
    contestingCount: count === null ? null : Number(count[1]),
  };
};
