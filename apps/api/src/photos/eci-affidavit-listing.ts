/**
 * Reads one page of the ECI affidavit portal's candidate listing
 * (`CandidateCustomFilter?…&submitName=100&page=N`, the "Contesting" filter).
 * Each row has the candidate's name, party, constituency, photo and profile
 * link. The page is HTML written for people, so anything that does not look
 * exactly as expected is reported, not guessed.
 */

export interface EciListingEntry {
  readonly name: string;
  /** Null when the portal prints "Independent". */
  readonly party: string | null;
  readonly status: string;
  readonly constituency: string;
  readonly profileUrl: string;
  /** Null when the row has no candidate photo. */
  readonly photoUrl: string | null;
}

export interface EciListingPage {
  readonly entries: ReadonlyArray<EciListingEntry>;
  /** The highest page number the pager links to (at least 1). */
  readonly lastPage: number;
  /** Rows that had a profile link but could not be read, with the reason. */
  readonly skipped: ReadonlyArray<string>;
  /** The "Contesting" total the page prints above the list, or null when absent. */
  readonly contestingCount: number | null;
}

export const AFFIDAVIT_ORIGIN = "https://affidavit.eci.gov.in";
const PROFILE_PREFIX = `${AFFIDAVIT_ORIGIN}/show-profile/`;
const PHOTO_ORIGIN = "https://suvidha.eci.gov.in/";

/** The "Contesting" listing for one state in one ECI affidavit election. */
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
      rawPhoto !== "" && isSafeUrl(rawPhoto, PHOTO_ORIGIN) && /\/candprofile\//i.test(rawPhoto)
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
