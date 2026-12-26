import type { LocalizedName, Party, SeatVacancy } from "@team-republic/contracts";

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
    replacedByLokSabhaByeElection:
      "A later bye-election filled this seat in the same Lok Sabha term. Its winner replaced the winner below.",
    unpublishedByeElection: (member: string) =>
      `A later bye-election filled this seat in the same Lok Sabha term. Parliament lists ${member} as the member who followed. We found no result for it in the Election Commission's files.`,
    byeElectionsInTerm: "Bye-elections before the next general election",
    noPublishedResult: "no Election Commission result found",
    parliamentMemberList: "Parliament's list of members",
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
    tryAgain: "Try again",
    dataUnavailable: "No election results have been loaded yet.",
    noSearchResults: "No constituency matches your search.",
    search: "Search constituencies",
    electionYear: "Election year",
    map: "Map",
    mapOf: "Results for",
    houses: { assembly: "Assembly", lok_sabha: "Lok Sabha" },
    seeOnMap: "See this election on the map",
    colourBy: "Colour by",
    layerParty: "Winning party",
    layerMargin: "Winning margin",
    layerChange: "Change in vote share",
    changeUnavailable: (year: number) =>
      `No change in vote share for ${year}: it is the first election on these constituency boundaries, so there is no earlier result to compare.`,
    changeIntro: (previous: number, current: number) =>
      `General election of ${current} compared with ${previous}. Bye-elections are left out.`,
    allianceNote:
      "Parties contest different seats in each election because of alliances, so a change here does not prove that voters switched.",
    changeLegendTitle: "Change (percentage points)",
    seats: "Seats",
    changeUnder: (points: number) => `Less than ${points} up or down`,
    changeOrMore: (points: string) => `${points} or more`,
    changeBetween: (from: string, to: string) => `${from} to ${to}`,
    points: (value: string) => `${value} points`,
    change: "Change",
    didNotContest: (year: number) => `Did not contest in ${year}`,
    didNotContestEither: (previous: number, current: number) =>
      `Did not contest in ${previous} or ${current}`,
    noResultIn: (year: number) => `No result in ${year}`,
    nothingToCompare: (party: string, previous: number, current: number) =>
      `${party} contested no seat in both ${previous} and ${current}, so there is no change to show.`,
    comparedSeats: (party: string, count: string) =>
      `Seats ${party} contested in both elections: ${count}`,
    biggestGains: "Biggest gains",
    biggestLosses: "Biggest losses",
    noGains: "No gain in any seat.",
    noLosses: "No loss in any seat.",
    otherParties: "Other parties and independents",
    noResult: "No result recorded",
    seatsWon: "Seats won",
    mapUnavailable:
      "The map covers elections from 2011 onward, drawn on the 2008 constituency boundaries.",
    lokSabhaMapUnavailable:
      "The map covers Lok Sabha elections from 2009 onward, drawn on the 2008 constituency boundaries.",
    mapByeElection: "A bye-election covers one constituency, so it does not colour the map.",
    fullResult: "Full result",
    pickSeat: "Pick a constituency on the map, or search for one.",
    boundaries: "Boundaries",
    zoomIn: "Zoom in",
    zoomOut: "Zoom out",
    wholeState: "Show the whole state",
    rank: "Rank",
    candidacies: "Elections contested",
    affidavit: "Affidavit",
    assets: "Family assets",
    liabilities: "Family loans",
    education: "Education",
    criminalCases: "Criminal cases (as declared)",
    notReadYet: "Not read from the affidavit yet. Open the PDF to see it.",
    noCasesDeclared: "None declared",
    caseStatus: { pending: "Declared as pending", convicted: "Convicted" },
    affidavitUnreviewed:
      "Read automatically from the affidavit and not yet checked by our staff. The affidavit PDF is the authority.",
    affidavitPdf: "Affidavit PDF (ECI)",
    compareTitle: "Family assets and loans compared",
    compareIntro: (count: string) =>
      `The ${count} candidates with the most votes, as each declared for themselves, their spouse and dependants.`,
    compareLink: "Compare family assets and loans",
    notRead: "Not read yet",
    noAffidavit: "Not available",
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
      "A photo helps you recognise a candidate on the ballot. We credit every photo. When some candidates in a constituency have no photo, the list shows initials for all of them, so no candidate looks better placed than another.",
    photoSources:
      "Photos come from candidates and parties who send us one with written permission, from the Tamil Nadu Legislative Assembly with its permission, from Wikimedia Commons under a free licence, and from the Press Information Bureau.",
    sendPhotoHelp:
      "Candidates and parties can send a recent head-and-shoulders photo with written permission to show it. We are setting up the address for this and will publish it here.",
    reportHelp:
      'To have a photo removed or corrected, use "Report this photo" on the candidate\'s page. The photo is hidden as soon as you send the report.',
    photoLicenceRule: "We show a photo only when its licence allows us to.",
    eciPhotoCredit: (count: string) =>
      `${count} photos were submitted by the candidates to the Election Commission of India (affidavit.eci.gov.in). They carry no licence, so we show them only while this site is closed to the public.`,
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
    vacantTag: "Vacant",
    seatIsVacant: (member: string, reason: SeatVacancy["reason"]) =>
      ({
        resigned: `This seat is vacant. ${member} resigned.`,
        died: `This seat is vacant. ${member} died.`,
        disqualified: `This seat is vacant. ${member} was disqualified.`,
        other: `This seat is vacant. ${member} is no longer the member.`,
      })[reason],
    vacancyChecked: (date: string) =>
      `From the Tamil Nadu Legislative Assembly's members page, checked on ${date}`,
    mps: "MPs",
    mpsIntro:
      "Tamil Nadu elects 39 members to the Lok Sabha. Each Lok Sabha constituency covers several Assembly constituencies.",
    yourMp: "Your MP",
    mp: "MP",
    seatVacant: "No MP at present. This Lok Sabha seat is vacant.",
    mpNotChecked: "Not checked yet",
    mpDeclared: (year: number) => `Declared before the ${year} election`,
    mpFullAffidavit: "See everything in the affidavit",
    electedIn: (year: number, party: string) => `Elected in ${year} for ${party}`,
    mpListChecked: (date: string) => `Checked against Parliament's list of members on ${date}`,
    lokSabhaConstituency: "Lok Sabha constituency",
    searchMps: "Search by MP, party or constituency",
    noMpMatches: "No MP or constituency matches your search.",
    segmentsTitle: "How each Assembly constituency voted",
    segmentsNote:
      "Votes cast on voting machines only. Postal votes are not counted by Assembly constituency, so these do not add up to the full result.",
    aheadBy: (votes: string) => `ahead by ${votes}`,
    ledHere: "Led here",
    second: "Second",
    partyLed: (party: string, count: string) => `${party} led in ${count}`,
    lokSabhaYear: "Lok Sabha election",
    pastWinnersIntro: (year: number) =>
      `Winners of the ${year} Lok Sabha election. They may not be MPs now.`,
    searchWinners: "Search by winner, party or constituency",
    noWinnerMatches: "No winner or constituency matches your search.",
    wonBy: (votes: string) => `won by ${votes} votes`,
    otherLokSabhaElections: "Other Lok Sabha elections in this constituency",
    candidates: "Candidates",
    searchCandidates: "Search candidates by name",
    candidateSearchHelp:
      "Type a name in English letters, as the Election Commission prints it. Add an initial or a constituency to narrow it down.",
    candidatesFound: (count: string, total: number) =>
      total === 1 ? `${count} candidate found` : `${count} candidates found`,
    firstCandidates: (shown: string, total: string) => `First ${shown} of ${total} candidates`,
    oneRowPerElection:
      "Each row is one candidate in one election. Two rows with the same name may be different people.",
    noCandidateMatches: "No candidate matches your search. Try a shorter or different spelling.",
    searchCandidatesFor: (name: string) => `Search candidates for “${name}”`,
    seatHistory: "Past results in this constituency",
    shownAbove: "Shown above",
    noResultInReport: "No result in this election's report",
    seatHistoryNote: (since: number, byeElectionsSince: number) =>
      `Elections since ${since}, when today's boundaries came into use. Bye-elections before ${byeElectionsSince} are not included.`,
    pastResultNote: (year: number) => `This is the ${year} result.`,
    seeCurrentMp: "See the MP today",
    electionTitle: {
      assembly: {
        general: (year: number) => `Tamil Nadu Assembly election ${year}`,
        bye: (year: number) => `Tamil Nadu Assembly bye-election ${year}`,
      },
      lok_sabha: {
        general: (year: number) => `Lok Sabha election ${year}`,
        bye: (year: number) => `Lok Sabha bye-election ${year}`,
      },
    },
    topCandidates: (shown: string, total: string) => `Top ${shown} of ${total} candidates`,
    eciSource: (report: string) => `Source: Election Commission of India, ${report}`,
    shareResult: "Share result",
    savePicture: "Save picture",
    share: "Share",
    makingPicture: "Making the picture…",
    pictureFailed: "The picture could not be made. Please close this and try again.",
    shareFailed: "The picture could not be shared. You can save it instead.",
    pictureOfResult: "Picture of this result. The same facts follow as text.",
    leaderboard: "MLA leaderboard",
    leaderboardMenu: "Leaderboard",
    mla: "MLA",
    mlasElected: (count: string, year: number) => `${count} MLAs elected in ${year}`,
    leaderboardBoards: {
      margin: {
        title: "Largest margins",
        note: "Lead over the runner-up, as a share of all votes",
      },
      share: {
        title: "Highest vote shares",
        note: "Share of all votes in the constituency, NOTA included",
      },
      votes: { title: "Most votes", note: "Bigger constituencies have more votes to win" },
      closest: { title: "Closest wins", note: "Smallest lead over the runner-up" },
    },
    leaderboardMeasure: {
      votes: "Votes",
      share: "Vote share",
      lead: "Margin",
      margin: "Margin %",
    },
    voteCount: (count: string, total: number) => (total === 1 ? `${count} vote` : `${count} votes`),
    shareOfVotes: (percent: string) => `${percent} of all votes`,
    fullRanking: "See the full ranking",
    rankBy: "Rank by",
    highestFirst: (measure: string) => `${measure}, highest first`,
    lowestFirst: (measure: string) => `${measure}, lowest first`,
    searchMlas: "Search by MLA, party or constituency",
    noMlaMatches: "No MLA, party or constituency matches your search.",
    leaderboardNote:
      "This ranks election results, not an MLA's work in office. A person listed here may no longer hold the seat. Bye-elections are not counted.",
    missingSeats: (count: string, total: number) =>
      total === 1
        ? `This election's report has no result for ${count} seat.`
        : `This election's report has no result for ${count} seats.`,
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
    replacedByLokSabhaByeElection:
      "இதே மக்களவைப் பதவிக்காலத்தில் பின்னர் நடந்த இடைத்தேர்தல் இந்தத் தொகுதியை நிரப்பியது. அதன் வெற்றியாளர் கீழே உள்ள வெற்றியாளருக்குப் பதிலானார்.",
    unpublishedByeElection: (member: string) =>
      `இதே மக்களவைப் பதவிக்காலத்தில் பின்னர் நடந்த இடைத்தேர்தல் இந்தத் தொகுதியை நிரப்பியது. அடுத்த உறுப்பினராக ${member} பெயரை நாடாளுமன்றப் பட்டியல் குறிப்பிடுகிறது. தேர்தல் ஆணையத்தின் கோப்புகளில் அதன் முடிவு எங்களுக்குக் கிடைக்கவில்லை.`,
    byeElectionsInTerm: "அடுத்த பொதுத் தேர்தலுக்கு முன் நடந்த இடைத்தேர்தல்கள்",
    noPublishedResult: "தேர்தல் ஆணைய முடிவு கிடைக்கவில்லை",
    parliamentMemberList: "நாடாளுமன்ற உறுப்பினர் பட்டியல்",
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
    tryAgain: "மீண்டும் முயல்க",
    dataUnavailable: "தேர்தல் முடிவுகள் இன்னும் ஏற்றப்படவில்லை.",
    noSearchResults: "உங்கள் தேடலுக்குப் பொருந்தும் தொகுதி இல்லை.",
    search: "தொகுதிகளைத் தேடுக",
    electionYear: "தேர்தல் ஆண்டு",
    map: "வரைபடம்",
    mapOf: "எந்த அவையின் முடிவுகள்",
    houses: { assembly: "சட்டமன்றம்", lok_sabha: "மக்களவை" },
    seeOnMap: "இந்தத் தேர்தலை வரைபடத்தில் பார்க்க",
    colourBy: "நிறம் காட்டுவது",
    layerParty: "வென்ற கட்சி",
    layerMargin: "வெற்றி வித்தியாசம்",
    layerChange: "வாக்கு சதவீத மாற்றம்",
    changeUnavailable: (year: number) =>
      `${year}-க்கு வாக்கு சதவீத மாற்றம் இல்லை: இந்தத் தொகுதி எல்லைகளில் நடந்த முதல் தேர்தல் இதுவே; ஒப்பிட முந்தைய முடிவு இல்லை.`,
    changeIntro: (previous: number, current: number) =>
      `${current} பொதுத் தேர்தல், ${previous} தேர்தலுடன் ஒப்பிடப்படுகிறது. இடைத்தேர்தல்கள் சேர்க்கப்படவில்லை.`,
    allianceNote:
      "கூட்டணிகளால் கட்சிகள் ஒவ்வொரு தேர்தலிலும் வெவ்வேறு தொகுதிகளில் போட்டியிடுகின்றன. எனவே இந்த மாற்றத்தை மட்டும் வைத்து, வாக்காளர்கள் கட்சி மாறிவிட்டனர் என்று சொல்ல முடியாது.",
    changeLegendTitle: "மாற்றம் (சதவீதப் புள்ளிகள்)",
    seats: "தொகுதிகள்",
    changeUnder: (points: number) => `${points} புள்ளிக்கும் குறைவான மாற்றம்`,
    changeOrMore: (points: string) => `${points} அல்லது அதற்கு மேல்`,
    changeBetween: (from: string, to: string) => `${from} முதல் ${to} வரை`,
    points: (value: string) => `${value} புள்ளிகள்`,
    change: "மாற்றம்",
    didNotContest: (year: number) => `${year}-இல் போட்டியிடவில்லை`,
    didNotContestEither: (previous: number, current: number) =>
      `${previous}, ${current} இரண்டிலும் போட்டியிடவில்லை`,
    noResultIn: (year: number) => `${year}-இல் முடிவு இல்லை`,
    nothingToCompare: (party: string, previous: number, current: number) =>
      `${previous}, ${current} ஆகிய இரு தேர்தல்களிலும் ${party} போட்டியிட்ட தொகுதி எதுவும் இல்லை; எனவே காட்ட மாற்றம் இல்லை.`,
    comparedSeats: (party: string, count: string) =>
      `இரு தேர்தல்களிலும் ${party} போட்டியிட்ட தொகுதிகள்: ${count}`,
    biggestGains: "அதிக ஏற்றம்",
    biggestLosses: "அதிக இறக்கம்",
    noGains: "எந்தத் தொகுதியிலும் ஏற்றம் இல்லை.",
    noLosses: "எந்தத் தொகுதியிலும் இறக்கம் இல்லை.",
    otherParties: "பிற கட்சிகள், சுயேச்சைகள்",
    noResult: "முடிவு பதிவாகவில்லை",
    seatsWon: "வென்ற இடங்கள்",
    mapUnavailable: "2008 தொகுதி எல்லைகளின்படி, 2011 முதலான தேர்தல்களுக்கே வரைபடம் உள்ளது.",
    lokSabhaMapUnavailable: "2008 தொகுதி எல்லைகளின்படி, 2009 முதலான மக்களவைத் தேர்தல்களுக்கே வரைபடம் உள்ளது.",
    mapByeElection: "இடைத்தேர்தல் ஒரு தொகுதிக்கு மட்டுமே என்பதால், வரைபடத்தில் வண்ணமிடப்படாது.",
    fullResult: "முழு முடிவு",
    pickSeat: "வரைபடத்தில் ஒரு தொகுதியைத் தொடவும், அல்லது தேடவும்.",
    boundaries: "எல்லைகள்",
    zoomIn: "பெரிதாக்கு",
    zoomOut: "சிறிதாக்கு",
    wholeState: "மாநிலம் முழுவதையும் காட்டு",
    rank: "இடம்",
    candidacies: "போட்டியிட்ட தேர்தல்கள்",
    affidavit: "பிரமாணப் பத்திரம்",
    assets: "குடும்பச் சொத்துகள்",
    liabilities: "குடும்பக் கடன்கள்",
    education: "கல்வித் தகுதி",
    criminalCases: "குற்ற வழக்குகள் (அறிவித்தபடி)",
    notReadYet: "பிரமாணப் பத்திரத்திலிருந்து இன்னும் படிக்கப்படவில்லை. PDF-ஐத் திறந்து பார்க்கவும்.",
    noCasesDeclared: "எதுவும் அறிவிக்கப்படவில்லை",
    caseStatus: { pending: "நிலுவையில் உள்ளதாக அறிவிக்கப்பட்டது", convicted: "தண்டிக்கப்பட்டது" },
    affidavitUnreviewed:
      "பிரமாணப் பத்திரத்திலிருந்து தானாகப் படிக்கப்பட்டது; எங்கள் குழு இன்னும் சரிபார்க்கவில்லை. பிரமாணப் பத்திர PDF-தான் இறுதியானது.",
    affidavitPdf: "பிரமாணப் பத்திர PDF (தேர்தல் ஆணையம்)",
    compareTitle: "குடும்பச் சொத்துகள், கடன்கள்: ஒப்பீடு",
    compareIntro: (count: string) =>
      `அதிக வாக்குகள் பெற்ற ${count} வேட்பாளர்கள்; ஒவ்வொருவரும் தமக்கும் துணைவருக்கும் சார்ந்தோருக்கும் சேர்த்து அறிவித்தபடி.`,
    compareLink: "குடும்பச் சொத்துகள், கடன்களை ஒப்பிடுக",
    notRead: "இன்னும் படிக்கப்படவில்லை",
    noAffidavit: "கிடைக்கவில்லை",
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
      "வாக்குச்சீட்டில் உள்ள வேட்பாளரை அடையாளம் காண புகைப்படம் உதவுகிறது. ஒவ்வொரு புகைப்படத்துக்கும் நன்றி குறிப்பிடுகிறோம். ஒரு தொகுதியில் சில வேட்பாளர்களுக்குப் புகைப்படம் இல்லையெனில், அனைவருக்கும் முதலெழுத்துகளையே காட்டுகிறோம்; எந்த வேட்பாளரும் மற்றவரைவிட முன்னிலைப்படுத்தப்படுவதில்லை.",
    photoSources:
      "எழுத்துப்பூர்வ அனுமதியுடன் வேட்பாளர்களும் கட்சிகளும் அனுப்பும் புகைப்படங்கள், அனுமதியுடன் தமிழ்நாடு சட்டமன்றப் புகைப்படங்கள், கட்டற்ற உரிமத்தில் உள்ள விக்கிமீடியா காமன்ஸ் புகைப்படங்கள், பத்திரிகை தகவல் அலுவலகப் புகைப்படங்கள் ஆகியவற்றைப் பயன்படுத்துகிறோம்.",
    sendPhotoHelp:
      "வேட்பாளர்களும் கட்சிகளும் அண்மைய புகைப்படத்தை, அதைக் காட்டுவதற்கான எழுத்துப்பூர்வ அனுமதியுடன் அனுப்பலாம். இதற்கான முகவரியை அமைத்து வருகிறோம்; விரைவில் இங்கே வெளியிடுவோம்.",
    reportHelp:
      'ஒரு புகைப்படத்தை நீக்க அல்லது திருத்த, வேட்பாளர் பக்கத்தில் உள்ள "இந்தப் புகைப்படம் குறித்துப் புகார் செய்ய" என்பதைப் பயன்படுத்தவும். புகார் அனுப்பியவுடன் புகைப்படம் மறைக்கப்படும்.',
    photoLicenceRule: "உரிமம் அனுமதிக்கும் புகைப்படங்களை மட்டுமே காட்டுகிறோம்.",
    eciPhotoCredit: (count: string) =>
      `${count} புகைப்படங்களை வேட்பாளர்கள் இந்தியத் தேர்தல் ஆணையத்திடம் சமர்ப்பித்தனர் (affidavit.eci.gov.in). அவற்றுக்கு உரிமம் இல்லை; எனவே இந்தத் தளம் பொதுமக்களுக்குத் திறக்கப்படாத வரை மட்டுமே அவற்றைக் காட்டுகிறோம்.`,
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
    vacantTag: "காலி",
    seatIsVacant: (member: string, reason: SeatVacancy["reason"]) =>
      ({
        resigned: `இந்தத் தொகுதி காலியாக உள்ளது. ${member} பதவி விலகினார்.`,
        died: `இந்தத் தொகுதி காலியாக உள்ளது. ${member} காலமானார்.`,
        disqualified: `இந்தத் தொகுதி காலியாக உள்ளது. ${member} தகுதி நீக்கம் செய்யப்பட்டார்.`,
        other: `இந்தத் தொகுதி காலியாக உள்ளது. ${member} இப்போது உறுப்பினர் இல்லை.`,
      })[reason],
    vacancyChecked: (date: string) =>
      `தமிழ்நாடு சட்டமன்றத்தின் உறுப்பினர்கள் பக்கத்திலிருந்து; சரிபார்த்த நாள்: ${date}`,
    mps: "எம்.பி.க்கள்",
    mpsIntro:
      "தமிழ்நாடு மக்களவைக்கு 39 உறுப்பினர்களைத் தேர்ந்தெடுக்கிறது. ஒவ்வொரு மக்களவைத் தொகுதியும் பல சட்டமன்றத் தொகுதிகளைக் கொண்டது.",
    yourMp: "உங்கள் எம்.பி.",
    mp: "எம்.பி.",
    seatVacant: "தற்போது எம்.பி. இல்லை. இந்த மக்களவைத் தொகுதி காலியாக உள்ளது.",
    mpNotChecked: "இன்னும் சரிபார்க்கப்படவில்லை",
    mpDeclared: (year: number) => `${year} தேர்தலுக்கு முன் அறிவித்தவை`,
    mpFullAffidavit: "பிரமாணப் பத்திரத்தில் உள்ள அனைத்தையும் பார்க்க",
    electedIn: (year: number, party: string) => `${year}-இல் ${party} சார்பில் தேர்ந்தெடுக்கப்பட்டார்`,
    mpListChecked: (date: string) => `நாடாளுமன்ற உறுப்பினர் பட்டியலுடன் சரிபார்த்த நாள்: ${date}`,
    lokSabhaConstituency: "மக்களவைத் தொகுதி",
    searchMps: "எம்.பி., கட்சி அல்லது தொகுதியைத் தேடவும்",
    noMpMatches: "உங்கள் தேடலுக்குப் பொருந்தும் எம்.பி. அல்லது தொகுதி இல்லை.",
    segmentsTitle: "ஒவ்வொரு சட்டமன்றத் தொகுதியும் வாக்களித்த விதம்",
    segmentsNote:
      "வாக்குப்பதிவு இயந்திரங்களில் பதிவான வாக்குகள் மட்டும். அஞ்சல் வாக்குகள் சட்டமன்றத் தொகுதி வாரியாக எண்ணப்படுவதில்லை; எனவே இவற்றின் கூட்டுத்தொகை முழு முடிவுடன் பொருந்தாது.",
    aheadBy: (votes: string) => `${votes} வாக்குகள் முன்னிலை`,
    ledHere: "இங்கு முன்னிலை",
    second: "இரண்டாம் இடம்",
    partyLed: (party: string, count: string) => `${party}: ${count} தொகுதிகளில் முன்னிலை`,
    lokSabhaYear: "மக்களவைத் தேர்தல்",
    pastWinnersIntro: (year: number) =>
      `${year} மக்களவைத் தேர்தலில் வென்றவர்கள். இவர்கள் இப்போது எம்.பி.யாக இல்லாமல் இருக்கலாம்.`,
    searchWinners: "வென்றவர், கட்சி அல்லது தொகுதியைத் தேடவும்",
    noWinnerMatches: "உங்கள் தேடலுக்குப் பொருந்தும் வெற்றியாளர் அல்லது தொகுதி இல்லை.",
    wonBy: (votes: string) => `${votes} வாக்குகளில் வெற்றி`,
    otherLokSabhaElections: "இந்தத் தொகுதியின் மற்ற மக்களவைத் தேர்தல்கள்",
    candidates: "வேட்பாளர்கள்",
    searchCandidates: "வேட்பாளரைப் பெயரால் தேடுக",
    candidateSearchHelp:
      "தேர்தல் ஆணையம் அச்சிடுவதுபோல் பெயரை ஆங்கில எழுத்துகளில் தட்டச்சு செய்யவும். தேடலைச் சுருக்க முதலெழுத்தையோ தொகுதியையோ சேர்க்கவும்.",
    candidatesFound: (count: string, _total: number) => `${count} வேட்பாளர்கள் கிடைத்தனர்`,
    firstCandidates: (shown: string, total: string) => `${total} வேட்பாளர்களில் முதல் ${shown} பேர்`,
    oneRowPerElection:
      "ஒவ்வொரு வரியும் ஒரு தேர்தலில் ஒரு வேட்பாளரைக் குறிக்கும். ஒரே பெயருள்ள இரு வரிகள் வெவ்வேறு நபர்களாக இருக்கலாம்.",
    noCandidateMatches:
      "உங்கள் தேடலுக்குப் பொருந்தும் வேட்பாளர் இல்லை. சுருக்கமாகவோ வேறு எழுத்துக்கூட்டலிலோ முயலவும்.",
    searchCandidatesFor: (name: string) => `“${name}” என்ற வேட்பாளரைத் தேடுக`,
    seatHistory: "இந்தத் தொகுதியின் கடந்த கால முடிவுகள்",
    shownAbove: "மேலே உள்ளது",
    noResultInReport: "இந்தத் தேர்தலின் அறிக்கையில் முடிவு இல்லை",
    seatHistoryNote: (since: number, byeElectionsSince: number) =>
      `இன்றைய தொகுதி எல்லைகள் நடைமுறைக்கு வந்த ${since} முதலான தேர்தல்கள். ${byeElectionsSince}-க்கு முந்தைய இடைத்தேர்தல்கள் சேர்க்கப்படவில்லை.`,
    pastResultNote: (year: number) => `இது ${year}-ஆம் ஆண்டின் முடிவு.`,
    seeCurrentMp: "இன்றைய எம்.பி.யைப் பார்க்க",
    electionTitle: {
      assembly: {
        general: (year: number) => `தமிழ்நாடு சட்டமன்றத் தேர்தல் ${year}`,
        bye: (year: number) => `தமிழ்நாடு சட்டமன்ற இடைத்தேர்தல் ${year}`,
      },
      lok_sabha: {
        general: (year: number) => `மக்களவைத் தேர்தல் ${year}`,
        bye: (year: number) => `மக்களவை இடைத்தேர்தல் ${year}`,
      },
    },
    topCandidates: (shown: string, total: string) => `${total} வேட்பாளர்களில் முதல் ${shown} பேர்`,
    eciSource: (report: string) => `ஆதாரம்: இந்தியத் தேர்தல் ஆணையம், ${report}`,
    shareResult: "முடிவைப் பகிர்",
    savePicture: "படத்தைச் சேமி",
    share: "பகிர்",
    makingPicture: "படம் தயாராகிறது…",
    pictureFailed: "படத்தை உருவாக்க முடியவில்லை. இதை மூடிவிட்டு மீண்டும் முயலவும்.",
    shareFailed: "படத்தைப் பகிர முடியவில்லை. அதற்குப் பதிலாகப் படத்தைச் சேமிக்கலாம்.",
    pictureOfResult: "இந்த முடிவின் படம். அதே விவரங்கள் அடுத்து உரையாக உள்ளன.",
    leaderboard: "எம்.எல்.ஏ. தரவரிசை",
    leaderboardMenu: "தரவரிசை",
    mla: "எம்.எல்.ஏ.",
    mlasElected: (count: string, year: number) => `${year}-இல் தேர்ந்தெடுக்கப்பட்ட ${count} எம்.எல்.ஏ.க்கள்`,
    leaderboardBoards: {
      margin: {
        title: "அதிக வித்தியாசத்தில் வெற்றி",
        note: "இரண்டாம் இடத்தைவிட அதிகம் பெற்ற வாக்குகள், மொத்த வாக்குகளின் சதவீதமாக",
      },
      share: {
        title: "அதிக வாக்கு சதவீதம்",
        note: "தொகுதியின் மொத்த வாக்குகளில் பங்கு; நோட்டா உட்பட",
      },
      votes: { title: "அதிக வாக்குகள்", note: "பெரிய தொகுதிகளில் வாக்குகளும் அதிகம்" },
      closest: {
        title: "குறைந்த வித்தியாசத்தில் வெற்றி",
        note: "இரண்டாம் இடத்தைவிட மிகக் குறைவாகவே அதிகம் பெற்றவர்கள்",
      },
    },
    leaderboardMeasure: {
      votes: "வாக்குகள்",
      share: "வாக்கு சதவீதம்",
      lead: "வித்தியாசம்",
      margin: "வித்தியாசம் %",
    },
    voteCount: (count: string, total: number) =>
      total === 1 ? `${count} வாக்கு` : `${count} வாக்குகள்`,
    shareOfVotes: (percent: string) => `மொத்த வாக்குகளில் ${percent}`,
    fullRanking: "முழுத் தரவரிசையைப் பார்க்க",
    rankBy: "வரிசை",
    highestFirst: (measure: string) => `${measure}: அதிகம் முதலில்`,
    lowestFirst: (measure: string) => `${measure}: குறைவு முதலில்`,
    searchMlas: "எம்.எல்.ஏ., கட்சி அல்லது தொகுதியைத் தேடவும்",
    noMlaMatches: "உங்கள் தேடலுக்குப் பொருந்தும் எம்.எல்.ஏ., கட்சி அல்லது தொகுதி இல்லை.",
    leaderboardNote:
      "இது தேர்தல் முடிவுகளின் தரவரிசை; எம்.எல்.ஏ.க்களின் பணியை மதிப்பிடுவது அல்ல. இங்குள்ள ஒருவர் இப்போது அந்தத் தொகுதியின் எம்.எல்.ஏ.வாக இல்லாமல் இருக்கலாம். இடைத்தேர்தல்கள் சேர்க்கப்படவில்லை.",
    missingSeats: (count: string, _total: number) =>
      `இந்தத் தேர்தலின் அறிக்கையில் ${count} தொகுதிகளுக்கு முடிவு இல்லை.`,
  },
} as const;

export type Labels = (typeof labels)[Locale];

export const localizedName = (name: LocalizedName, locale: Locale): string | null =>
  (locale === "ta" ? (name.ta ?? name.en) : (name.en ?? name.ta)) ?? null;

export const partyText = (party: Party, locale: Locale): string => {
  const name = localizedName(party.name, locale) ?? labels[locale].nameNotInSource;
  return party.abbreviation === null ? name : `${party.abbreviation} · ${name}`;
};

export const formatNumber = (value: number, locale: Locale): string =>
  new Intl.NumberFormat(locale === "ta" ? "ta-IN" : "en-IN").format(value);

export const formatDate = (iso: string, locale: Locale): string =>
  new Intl.DateTimeFormat(locale === "ta" ? "ta-IN" : "en-IN", {
    dateStyle: "long",
    timeZone: "Asia/Kolkata",
  }).format(new Date(iso));

export const partyShort = (party: Party | null, locale: Locale): string =>
  party === null
    ? labels[locale].independentShort
    : (party.abbreviation ?? localizedName(party.name, locale) ?? labels[locale].nameNotInSource);

export const formatPercent = (value: number, locale: Locale): string =>
  `${new Intl.NumberFormat(locale === "ta" ? "ta-IN" : "en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value)}%`;

export const formatPoints = (value: number, locale: Locale): string =>
  new Intl.NumberFormat(locale === "ta" ? "ta-IN" : "en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
    signDisplay: "exceptZero",
  })
    .format(value)
    .replace("-", "−");

export const graphemes = (text: string): string[] => {
  if (typeof Intl !== "undefined" && "Segmenter" in Intl) {
    return [...new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(text)].map(
      (part) => part.segment,
    );
  }
  return text.match(/\P{M}\p{M}*|\p{M}+/gu) ?? [];
};

export const initials = (name: LocalizedName, locale: Locale): string => {
  const text = localizedName(name, locale) ?? "";
  const words = text
    .split(/[\s.,]+/u)
    .map((word) => word.trim())
    .filter((word) => /\p{L}/u.test(word));
  return words
    .slice(0, 2)
    .map((word) => graphemes(word)[0] ?? "")
    .join("")
    .toLocaleUpperCase(locale === "ta" ? "ta-IN" : "en-IN");
};
