import type { ConstituencySummary, LocalizedName, Party } from "@team-republic/contracts";

export type Locale = "en" | "ta";

export const labels = {
  en: {
    appName: "Team Republic",
    constituencies: "Constituencies",
    constituency: "Constituency",
    results: "Results",
    candidate: "Candidate",
    party: "Party",
    independent: "Independent",
    votes: "Votes",
    voteShare: "Vote share",
    winner: "Winner",
    symbol: "Symbol",
    byeElection: "Bye-election",
    restOfTermMember: "Member for the rest of the term",
    replacedByByeElection:
      "A later bye-election filled this seat in the same Assembly term. Its winner replaced the winner below.",
    byeElectionNoWinner: "No winner recorded",
    margin: "Margin",
    nota: "None of the above (NOTA)",
    totalVotes: "Total votes",
    source: "Source",
    reserved: { GEN: "General", SC: "Reserved (SC)", ST: "Reserved (ST)" },
    affidavitNotAvailable: "Affidavit details are not available yet.",
    nameNotInSource: "Not in source file",
    loading: "Loading…",
    notFound: "Not found",
    loadFailed: "Could not load data. Please try again.",
    dataUnavailable: "No election results have been loaded yet.",
    noSearchResults: "No constituency matches your search.",
    search: "Search constituencies",
    electionYear: "Election year",
    map: "Map",
    colourBy: "Colour by",
    layerParty: "Winning party",
    layerMargin: "Winning margin",
    otherParties: "Other parties and independents",
    noResult: "No result recorded",
    seatsWon: "Seats won",
    mapUnavailable:
      "The map covers elections from 2011 onward, drawn on the 2008 constituency boundaries.",
    mapByeElection: "A bye-election covers one constituency, so it does not colour the map.",
    fullResult: "Full result",
    pickSeat: "Pick a constituency on the map, or search for one.",
    boundaries: "Boundaries",
    rank: "Rank",
    candidacies: "Elections contested",
    affidavit: "Affidavit",
    assets: "Assets",
    liabilities: "Liabilities",
    education: "Education",
    criminalCases: "Criminal cases (as declared)",
    notReadYet: "Not read from the affidavit yet. Open the PDF to see it.",
    noCasesDeclared: "None declared",
    affidavitUnreviewed:
      "Read automatically from the affidavit and not yet checked by our staff. The affidavit PDF is the authority.",
    affidavitPdf: "Affidavit PDF (ECI)",
    page: (n: number) => `page ${n}`,
    language: "தமிழ்",
    photo: "Photo",
    photoOf: (name: string) => `Photo of ${name}`,
    noLicensedPhoto: "No licensed photo yet.",
    sendPhoto: "Candidates: send a photo",
    viewOnEci: "View on ECI",
    linkFailed: "Could not open this link.",
    reportPhoto: "Report this photo",
    reportWho: "Who are you?",
    reporterRole: {
      candidate: "The candidate",
      agent: "The candidate's agent",
      photographer: "The photographer",
      other: "Someone else",
    },
    reportReason: "Why?",
    reason: {
      copyright: "Copyright",
      wrong_person: "Wrong person",
      out_of_date: "Out of date",
      privacy: "Privacy",
      other: "Something else",
    },
    reportDetails: "Details",
    reportContact: "How can we reach you? (optional)",
    send: "Send",
    cancel: "Cancel",
    sending: "Sending…",
    reportThanks: "Thank you. The photo is hidden while we check your report.",
    reportFailed: "Your report could not be sent. Please try again.",
    photosTitle: "Candidate photos",
    photoCredits: "Photo credits",
    photosIntro:
      "A photo helps you recognise a candidate on the ballot. We show a photo only when its licence allows us to, and we credit every photo. When some candidates in a constituency have no photo, the list shows initials for all of them, so no candidate looks better placed than another.",
    photoSources:
      "Photos come from candidates and parties who send us one with written permission, from the Tamil Nadu Legislative Assembly with its permission, from Wikimedia Commons under a free licence, and from the Press Information Bureau.",
    sendPhotoHelp:
      "Candidates and parties can send a recent head-and-shoulders photo with written permission to show it. We are setting up the address for this and will publish it here.",
    reportHelp:
      'To have a photo removed or corrected, use "Report this photo" on the candidate\'s page. The photo is hidden as soon as you send the report.',
    eciPhotoCredit: (count: string) =>
      `${count} photos were submitted by the candidates to the Election Commission of India (affidavit.eci.gov.in).`,
    noCredits: "No photos are shown yet.",
    licence: "Licence",
    openProfile: "Opens the candidate's profile",
    seatCount: (count: string, total: number) => (total === 1 ? `${count} seat` : `${count} seats`),
    all: "All",
    reservationFilter: "Reservation",
    jumpToDistrict: "Jump to district",
    jumpToLetter: "Jump to letter",
    matching: (count: string) => `${count} matching`,
    close: "Close",
    previousConstituency: "Previous constituency",
    nextConstituency: "Next constituency",
    openAsPage: "Open as a page",
    stepHint: "Use ↑ and ↓ to move between constituencies",
    positionOf: (index: string, total: string) => `${index} of ${total}`,
    independentShort: "IND",
  },
  ta: {
    appName: "டீம் ரிபப்ளிக்",
    constituencies: "தொகுதிகள்",
    constituency: "தொகுதி",
    results: "முடிவுகள்",
    candidate: "வேட்பாளர்",
    party: "கட்சி",
    independent: "சுயேச்சை",
    votes: "வாக்குகள்",
    voteShare: "வாக்கு சதவீதம்",
    winner: "வெற்றியாளர்",
    symbol: "சின்னம்",
    byeElection: "இடைத்தேர்தல்",
    restOfTermMember: "பதவிக்காலத்தின் எஞ்சிய காலத்துக்கான உறுப்பினர்",
    replacedByByeElection:
      "இதே சட்டமன்றப் பதவிக்காலத்தில் பின்னர் நடந்த இடைத்தேர்தல் இந்தத் தொகுதியை நிரப்பியது. அதன் வெற்றியாளர் கீழே உள்ள வெற்றியாளருக்குப் பதிலானார்.",
    byeElectionNoWinner: "வெற்றியாளர் பதிவு இல்லை",
    margin: "வாக்கு வித்தியாசம்",
    nota: "மேற்கண்ட யாருமில்லை (நோட்டா)",
    totalVotes: "மொத்த வாக்குகள்",
    source: "ஆதாரம்",
    reserved: { GEN: "பொது", SC: "தனி (பட்டியல் சாதி)", ST: "தனி (பழங்குடியினர்)" },
    affidavitNotAvailable: "பிரமாணப் பத்திர விவரங்கள் இன்னும் கிடைக்கவில்லை.",
    nameNotInSource: "ஆதாரக் கோப்பில் இல்லை",
    loading: "ஏற்றுகிறது…",
    notFound: "கிடைக்கவில்லை",
    loadFailed: "தரவை ஏற்ற முடியவில்லை. மீண்டும் முயலவும்.",
    dataUnavailable: "தேர்தல் முடிவுகள் இன்னும் ஏற்றப்படவில்லை.",
    noSearchResults: "உங்கள் தேடலுக்குப் பொருந்தும் தொகுதி இல்லை.",
    search: "தொகுதிகளைத் தேடுக",
    electionYear: "தேர்தல் ஆண்டு",
    map: "வரைபடம்",
    colourBy: "நிறம் காட்டுவது",
    layerParty: "வென்ற கட்சி",
    layerMargin: "வெற்றி வித்தியாசம்",
    otherParties: "பிற கட்சிகள், சுயேச்சைகள்",
    noResult: "முடிவு பதிவாகவில்லை",
    seatsWon: "வென்ற இடங்கள்",
    mapUnavailable: "2008 தொகுதி எல்லைகளின்படி, 2011 முதலான தேர்தல்களுக்கே வரைபடம் உள்ளது.",
    mapByeElection: "இடைத்தேர்தல் ஒரு தொகுதிக்கு மட்டுமே என்பதால், வரைபடத்தில் வண்ணமிடப்படாது.",
    fullResult: "முழு முடிவு",
    pickSeat: "வரைபடத்தில் ஒரு தொகுதியைத் தொடவும், அல்லது தேடவும்.",
    boundaries: "எல்லைகள்",
    rank: "இடம்",
    candidacies: "போட்டியிட்ட தேர்தல்கள்",
    affidavit: "பிரமாணப் பத்திரம்",
    assets: "சொத்துகள்",
    liabilities: "கடன்கள்",
    education: "கல்வித் தகுதி",
    criminalCases: "குற்ற வழக்குகள் (அறிவித்தபடி)",
    notReadYet: "பிரமாணப் பத்திரத்திலிருந்து இன்னும் படிக்கப்படவில்லை. PDF-ஐத் திறந்து பார்க்கவும்.",
    noCasesDeclared: "எதுவும் அறிவிக்கப்படவில்லை",
    affidavitUnreviewed:
      "பிரமாணப் பத்திரத்திலிருந்து தானாகப் படிக்கப்பட்டது; எங்கள் குழு இன்னும் சரிபார்க்கவில்லை. பிரமாணப் பத்திர PDF-தான் இறுதியானது.",
    affidavitPdf: "பிரமாணப் பத்திர PDF (தேர்தல் ஆணையம்)",
    page: (n: number) => `பக்கம் ${n}`,
    language: "English",
    photo: "புகைப்படம்",
    photoOf: (name: string) => `${name} அவர்களின் புகைப்படம்`,
    noLicensedPhoto: "உரிமம் பெற்ற புகைப்படம் இன்னும் இல்லை.",
    sendPhoto: "வேட்பாளர்கள்: புகைப்படம் அனுப்ப",
    viewOnEci: "தேர்தல் ஆணையத் தளத்தில் பார்க்க",
    linkFailed: "இந்த இணைப்பைத் திறக்க முடியவில்லை.",
    reportPhoto: "இந்தப் புகைப்படம் குறித்துப் புகார் செய்ய",
    reportWho: "நீங்கள் யார்?",
    reporterRole: {
      candidate: "வேட்பாளர்",
      agent: "வேட்பாளரின் முகவர்",
      photographer: "புகைப்படக் கலைஞர்",
      other: "வேறு ஒருவர்",
    },
    reportReason: "காரணம் என்ன?",
    reason: {
      copyright: "பதிப்புரிமை",
      wrong_person: "தவறான நபர்",
      out_of_date: "பழைய புகைப்படம்",
      privacy: "தனியுரிமை",
      other: "வேறு காரணம்",
    },
    reportDetails: "விவரங்கள்",
    reportContact: "உங்களை எப்படித் தொடர்புகொள்வது? (விருப்பத்தேர்வு)",
    send: "அனுப்பு",
    cancel: "ரத்து செய்",
    sending: "அனுப்புகிறது…",
    reportThanks: "நன்றி. உங்கள் புகாரைச் சரிபார்க்கும் வரை இந்தப் புகைப்படம் மறைக்கப்பட்டுள்ளது.",
    reportFailed: "உங்கள் புகாரை அனுப்ப முடியவில்லை. மீண்டும் முயலவும்.",
    photosTitle: "வேட்பாளர் புகைப்படங்கள்",
    photoCredits: "புகைப்பட நன்றி",
    photosIntro:
      "வாக்குச்சீட்டில் உள்ள வேட்பாளரை அடையாளம் காண புகைப்படம் உதவுகிறது. உரிமம் அனுமதிக்கும் புகைப்படங்களை மட்டுமே காட்டுகிறோம்; ஒவ்வொரு புகைப்படத்துக்கும் நன்றி குறிப்பிடுகிறோம். ஒரு தொகுதியில் சில வேட்பாளர்களுக்குப் புகைப்படம் இல்லையெனில், அனைவருக்கும் முதலெழுத்துகளையே காட்டுகிறோம்; எந்த வேட்பாளரும் மற்றவரைவிட முன்னிலைப்படுத்தப்படுவதில்லை.",
    photoSources:
      "எழுத்துப்பூர்வ அனுமதியுடன் வேட்பாளர்களும் கட்சிகளும் அனுப்பும் புகைப்படங்கள், அனுமதியுடன் தமிழ்நாடு சட்டமன்றப் புகைப்படங்கள், கட்டற்ற உரிமத்தில் உள்ள விக்கிமீடியா காமன்ஸ் புகைப்படங்கள், பத்திரிகை தகவல் அலுவலகப் புகைப்படங்கள் ஆகியவற்றைப் பயன்படுத்துகிறோம்.",
    sendPhotoHelp:
      "வேட்பாளர்களும் கட்சிகளும் அண்மைய புகைப்படத்தை, அதைக் காட்டுவதற்கான எழுத்துப்பூர்வ அனுமதியுடன் அனுப்பலாம். இதற்கான முகவரியை அமைத்து வருகிறோம்; விரைவில் இங்கே வெளியிடுவோம்.",
    reportHelp:
      'ஒரு புகைப்படத்தை நீக்க அல்லது திருத்த, வேட்பாளர் பக்கத்தில் உள்ள "இந்தப் புகைப்படம் குறித்துப் புகார் செய்ய" என்பதைப் பயன்படுத்தவும். புகார் அனுப்பியவுடன் புகைப்படம் மறைக்கப்படும்.',
    eciPhotoCredit: (count: string) =>
      `${count} புகைப்படங்களை வேட்பாளர்கள் இந்தியத் தேர்தல் ஆணையத்திடம் சமர்ப்பித்தனர் (affidavit.eci.gov.in).`,
    noCredits: "இன்னும் புகைப்படங்கள் எதுவும் காட்டப்படவில்லை.",
    licence: "உரிமம்",
    openProfile: "வேட்பாளரின் விவரப் பக்கத்தைத் திறக்கும்",
    seatCount: (count: string, total: number) =>
      total === 1 ? `${count} தொகுதி` : `${count} தொகுதிகள்`,
    all: "அனைத்தும்",
    reservationFilter: "ஒதுக்கீடு",
    jumpToDistrict: "மாவட்டத்துக்குச் செல்ல",
    jumpToLetter: "எழுத்துக்குச் செல்ல",
    matching: (count: string) => `${count} பொருந்துகின்றன`,
    close: "மூடு",
    previousConstituency: "முந்தைய தொகுதி",
    nextConstituency: "அடுத்த தொகுதி",
    openAsPage: "தனிப் பக்கமாகத் திறக்க",
    stepHint: "↑ ↓ விசைகளால் தொகுதிகளுக்கு இடையே நகரலாம்",
    positionOf: (index: string, total: string) => `${total} இல் ${index}`,
    independentShort: "சுயே",
  },
} as const;

export type Labels = (typeof labels)[Locale];

const INTL_LOCALE = { en: "en-IN", ta: "ta-IN" } as const satisfies Record<Locale, string>;

export const intlLocale = (locale: Locale): string => INTL_LOCALE[locale];

export const localizedName = (name: LocalizedName, locale: Locale): string | null =>
  (locale === "ta" ? (name.ta ?? name.en) : (name.en ?? name.ta)) ?? null;

export const displayName = (name: LocalizedName, locale: Locale): string =>
  localizedName(name, locale) ?? labels[locale].nameNotInSource;

export const partyText = (party: Party, locale: Locale): string => {
  const name = displayName(party.name, locale);
  return party.abbreviation === null ? name : `${party.abbreviation} · ${name}`;
};

const NUMBER = {
  en: new Intl.NumberFormat(INTL_LOCALE.en),
  ta: new Intl.NumberFormat(INTL_LOCALE.ta),
};

const PERCENT_OPTIONS = { minimumFractionDigits: 2, maximumFractionDigits: 2 };

const PERCENT = {
  en: new Intl.NumberFormat(INTL_LOCALE.en, PERCENT_OPTIONS),
  ta: new Intl.NumberFormat(INTL_LOCALE.ta, PERCENT_OPTIONS),
};

export const formatNumber = (value: number, locale: Locale): string => NUMBER[locale].format(value);

export const formatPercent = (value: number, locale: Locale): string =>
  `${PERCENT[locale].format(value)}%`;

const segmenter =
  typeof Intl !== "undefined" && "Segmenter" in Intl
    ? new Intl.Segmenter(undefined, { granularity: "grapheme" })
    : null;

const firstGrapheme = (text: string): string => {
  if (segmenter === null) return Array.from(text)[0] ?? "";
  for (const part of segmenter.segment(text)) return part.segment;
  return "";
};

export const initials = (name: LocalizedName, locale: Locale): string => {
  const text = localizedName(name, locale) ?? "";
  const words = text
    .split(/[\s.,]+/u)
    .map((word) => word.trim())
    .filter((word) => /\p{L}/u.test(word));
  return words.slice(0, 2).map(firstGrapheme).join("").toLocaleUpperCase(INTL_LOCALE[locale]);
};

const NOT_FOUND_TAGS = new Set(["ConstituencyNotFound", "CandidateNotFound", "ElectionNotFound"]);

export type ErrorKind = "unavailable" | "notFound" | "failed";

export const errorKind = (error: unknown): ErrorKind => {
  const tag =
    typeof error === "object" && error !== null && "_tag" in error ? error._tag : undefined;
  if (tag === "DataUnavailable") return "unavailable";
  if (typeof tag === "string" && NOT_FOUND_TAGS.has(tag)) return "notFound";
  return "failed";
};

export const errorLabel = (error: unknown, locale: Locale): string => {
  const L = labels[locale];
  const kind = errorKind(error);
  return kind === "unavailable"
    ? L.dataUnavailable
    : kind === "notFound"
      ? L.notFound
      : L.loadFailed;
};

export const matchesQuery = (
  constituency: ConstituencySummary,
  query: string,
  locale: Locale,
): boolean => {
  const normalized = query.trim().toLowerCase();
  if (normalized === "") return true;
  if (/^\d+$/.test(normalized)) return String(constituency.number).startsWith(normalized);
  const names = [
    constituency.name.en,
    constituency.name.ta,
    localizedName(constituency.name, locale),
    constituency.district?.en ?? null,
    constituency.district?.ta ?? null,
  ];
  return names.some((name) => name !== null && name.toLowerCase().includes(normalized));
};
