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
    notFound: "We could not find this. The link may be old or mistyped.",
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
      "Type the name in Tamil or English letters. Add an initial or a constituency to narrow it down.",
    candidatesFound: (count: string, total: number) =>
      total === 1 ? `${count} candidate found` : `${count} candidates found`,
    firstCandidates: (shown: string, total: string) => `First ${shown} of ${total} candidates`,
    oneRowPerElection:
      "Each row is one candidate in one election. Two rows with the same name may be different people.",
    noCandidateMatches:
      "No candidate matches your search. Try a shorter name, a different spelling, or English letters.",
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
    parties: "Parties",
    partiesIntro:
      "Every party in the Election Commission's results for Tamil Nadu since 1967: Assembly and Lok Sabha elections.",
    searchParties: "Search by party name or abbreviation",
    partySearchHelp:
      "Type in Tamil or English letters. Names are shown as the Election Commission prints them.",
    noPartyMatches: "No party matches your search. Try fewer letters, or the abbreviation.",
    partiesFound: (count: string, total: number) =>
      total === 1 ? `${count} party found` : `${count} parties found`,
    partiesWithSeats: (count: string) => `Parties that have won a seat (${count})`,
    partiesWithoutSeats: (count: string) => `Parties that have not won a seat (${count})`,
    partyOrder:
      "Parties that have won a seat in a general election come first. Each list runs from A to Z by abbreviation. Under each name are the seats it won out of the seats it contested.",
    partyTally: {
      assembly: (won: string, contested: string, elections: number) =>
        `Assembly: won ${won} of ${contested} seats · ${elections} ${elections === 1 ? "election" : "elections"}`,
      lok_sabha: (won: string, contested: string, elections: number) =>
        `Lok Sabha: won ${won} of ${contested} seats · ${elections} ${elections === 1 ? "election" : "elections"}`,
    },
    onlyByeElections: "Contested bye-elections only",
    independentsHaveNoPage:
      "Independent candidates do not belong to a party, so they have no page here.",
    findIndependents: "Find a candidate by name",
    partySplitNote:
      "When a party split, merged or changed its name, it is listed separately unless the Election Commission's reports show it is the same party. For example, the 1989 Assembly report has ADK(JL), ADK(JR) and ADMK as separate parties, so they are separate here too.",
    seeAllParties: "See all parties",
    partySymbolNote:
      "A symbol is shown only when the report of the party's latest general election prints the same one for all its candidates. It can change from one election to the next.",
    symbolIn: (year: number, name: string) => `Symbol in ${year}: ${name}`,
    alsoPrintedAs: (names: string) => `Some reports print it as ${names}`,
    electionsContested: (count: number, first: number, last: number) =>
      count === 1 ? `1 election, ${first}` : `${count} elections, ${first}–${last}`,
    ofContested: (count: string) => `of ${count} contested`,
    houseElections: { assembly: "Assembly elections", lok_sabha: "Lok Sabha elections" },
    election: "Election",
    shareOfState: "Share of all votes in Tamil Nadu",
    wonPerContested: "Seats won / contested",
    votesAndShare: "Share of all votes, and votes",
    shareWhereContested: "Share in seats contested",
    noCandidates: "No candidates in this report",
    noCandidatesMark:
      "– means the party has no candidates in that election's report. It is not 0%.",
    aboutFigures: "About these figures",
    partyShareNote:
      "The share of all votes is the party's votes out of every vote in Tamil Nadu. The share in seats contested counts only the constituencies where the party had a candidate. Both include NOTA votes where the report counts them.",
    partyAllianceNote:
      "Alliances decide which seats a party contests. Its share of all votes can rise or fall just because it contested more or fewer seats. Each candidate is counted under the party that the report prints, even if they belong to an ally.",
    partyMissingSeats: (year: number, count: string) =>
      `The ${year} report has no result for ${count} seats, so they are not counted.`,
    partyGeneralOnly: "Bye-elections are not counted in the totals above.",
    partySeats: "Results by constituency",
    wonOfContested: (won: string, contested: string) =>
      `Won ${won} of the ${contested} seats it contested.`,
    everySeatContested: "Every seat it contested",
    highestShares: "Highest vote shares",
    lowestShares: "Lowest vote shares",
    showAll: (count: string) => `Show all ${count}`,
    wonMostOften: {
      assembly: (since: number) => `Assembly seats won most often since ${since}`,
      lok_sabha: (since: number) => `Lok Sabha seats won most often since ${since}`,
    },
    wonMostOftenNote:
      "Seats won in at least two general elections on today's boundaries, matched by constituency number. Earlier elections had other boundaries, so they are not joined.",
    partyByeElections: "Bye-elections contested",
    partyByeElectionsNote: "Only bye-elections we have a result for are listed.",
    play: {
      name: "Thoguthi Puzzle",
      question: "Which constituency is this?",
      mode: "Puzzle",
      daily: "Today's puzzle",
      practice: "Practice",
      puzzleOf: (day: string, date: string) => `Puzzle ${day} · ${date}`,
      practiceNote: "Any constituency, as often as you like. Practice does not count.",
      outline: (width: string, height: string) =>
        `Outline of a constituency, about ${width} km from west to east and ${height} km from south to north.`,
      km: (km: string) => `${km} km`,
      rules: [
        "Find the constituency from its outline. You have six guesses.",
        "Each guess shows how far away the answer is, and in which direction.",
        "After three wrong guesses you see the district.",
      ],
      input: "Constituency or district",
      guess: "Guess",
      alreadyGuessed: "Already guessed",
      guessesLeft: (left: number) => (left === 1 ? "Last guess" : `${left} guesses left`),
      hint: "Hint: the district is",
      yourGuesses: "Your guesses",
      answerIs: {
        n: (km: string) => `Answer is ${km} km north`,
        ne: (km: string) => `Answer is ${km} km north-east`,
        e: (km: string) => `Answer is ${km} km east`,
        se: (km: string) => `Answer is ${km} km south-east`,
        s: (km: string) => `Answer is ${km} km south`,
        sw: (km: string) => `Answer is ${km} km south-west`,
        w: (km: string) => `Answer is ${km} km west`,
        nw: (km: string) => `Answer is ${km} km north-west`,
      },
      thisIsIt: "This is it!",
      closeness: (percent: number) => `${percent}% close`,
      mapTitle: "On the map",
      mapEmpty: "Tamil Nadu. Your guesses will appear here.",
      mapNote:
        "Distance and direction are between the centres of the two constituencies. 100% is the answer; 0% is the farthest any two constituencies can be.",
      answer: "Answer",
      foundIn: (guesses: number) =>
        guesses === 1 ? "Found on the first guess!" : `Found in ${guesses} guesses!`,
      notFound: "Not this time. It was:",
      seePage: "See this constituency",
      copy: "Copy result",
      copied: "Copied",
      copyFailed: "Could not copy. Select the text below and copy it.",
      another: "Play another",
      nextIn: (hours: number, minutes: number) =>
        `Next puzzle in ${hours} h ${minutes} min, at midnight in India.`,
      newPuzzle: "Today's puzzle is ready",
      record: "Your results",
      daysInARow: "Days in a row",
      longestRun: "Longest run",
      played: "Played",
      found: "Found",
      guessesNeeded: "Guesses needed",
      recordNote: "Kept only on this device.",
      recordNotKept:
        "This browser is not saving your results. They will be gone when you close the page.",
    },
    elections: "Elections",
    electionsIntro: (since: number) =>
      `Every Assembly and Lok Sabha general election in Tamil Nadu since ${since}, newest first. Open one to see its full story.`,
    seatBars: {
      assembly: (seats: string, majority: string) =>
        `Each bar shows how many of the ${seats} seats each party won. The line marks half of them; a majority needs ${majority}.`,
      lok_sabha: (seats: string) =>
        `Each bar shows how many of Tamil Nadu's ${seats} Lok Sabha seats each party won.`,
    },
    others: "Others",
    partyIdentityNote:
      "Parties that split or merged are counted separately, under the names the Election Commission printed.",
    mostSeats: (party: string, seats: string, total: string) =>
      `${party} won the most seats: ${seats} of ${total}.`,
    registeredVoters: "Registered voters",
    inSeats: (count: string, total: string) => `in ${count} of ${total} seats`,
    votesCounted: "Votes counted",
    turnout: "Turnout",
    womenStood: "Women who stood",
    womenWon: "Women who won",
    ofCandidates: (percent: string) => `${percent} of candidates`,
    ofWinners: (percent: string) => `${percent} of winners`,
    womenNotRecorded:
      "The report for this election lists no woman among its candidates. We believe it did not record this, so we show no figure for women.",
    turnoutNote:
      "Turnout here is the votes counted for candidates and NOTA, as a share of registered voters. Rejected votes are not in our data, so it can be lower than the Election Commission's own turnout, which counts them.",
    votersMisprinted: (count: string, total: number) =>
      `For ${count} ${total === 1 ? "seat" : "seats"} the report prints fewer registered voters than votes, so turnout leaves ${total === 1 ? "it" : "them"} out.`,
    votersMayBeWrong:
      "This report prints some voter numbers wrongly, so a figure here may be wrong too.",
    votesAndSeats: "Share of votes and share of seats",
    votesAndSeatsNote:
      "In each constituency only the candidate with the most votes wins, so a party's share of seats can be far above or below its share of votes. Parties in an alliance contest only some of the seats.",
    seatShare: "Seat share",
    partyResults: "Results by party",
    seatsContested: "Seats contested",
    independents: "Independents",
    total: "Total",
    contested: "Contested",
    candidateCount: (count: string) => `${count} candidates`,
    changeSince: (year: number) => `Change since ${year}`,
    partyChangeNote: (year: number) =>
      `Change is from the general election of ${year}: in seats won, and in percentage points of vote share. “–” means the party did not contest then.`,
    firstNotaNote: (year: number) =>
      `NOTA was counted for the first time in this election, so these vote shares are of a slightly wider total than those of ${year}.`,
    showAllParties: (count: string) => `Show all ${count} parties`,
    showFewerParties: "Show fewer parties",
    highestTurnout: "Highest turnout",
    lowestTurnout: "Lowest turnout",
    votesOfVoters: (votes: string, voters: string) => `${votes} of ${voters} voters`,
    mayNotHoldSeat: "A person listed here may no longer hold the seat.",
    byeElectionsFrom: (year: number) =>
      `We have Assembly bye-elections from ${year} on only. Any earlier one in this term is missing here.`,
    rankMlasOfElection: "Rank all the MLAs elected",
    seeEveryConstituency: "See every constituency",
    findMySeat: "Find my constituency",
    useMyLocation: "Use my location",
    locationPrivacy: "Your location stays on this device. We never see or save it.",
    locating: "Finding your location… Allow it if your browser asks.",
    youAreIn: "You are in this constituency:",
    pickYourSeat:
      "You are close to a boundary, and our map is not exact there. Choose your constituency:",
    nearStateEdge:
      "This is near the edge of Tamil Nadu. If you are in Puducherry or another state, this is not your constituency.",
    locationOutside:
      "This place is not in any Assembly constituency of Tamil Nadu. You can find yours in the list below.",
    locationImprecise:
      "Your device gave only a rough location, so we cannot tell the constituency. Turn on precise location and try again, or find it in the list below.",
    locationProblem: {
      denied:
        "Location is blocked for this site. Allow it in your browser's settings, or find your constituency in the list below.",
      unavailable:
        "Your device could not find its location. Try again, or find your constituency in the list below.",
      timeout:
        "Finding your location took too long. Try again, or find your constituency in the list below.",
      unsupported:
        "This browser cannot give your location to this page. You can find your constituency in the list below.",
    },
    notWhereYouVote: "You may be registered to vote in a different place.",
    checkVoterRoll: "Check on the Election Commission's voter search",
    seeSeatOnMap: "See it on the map",
    mySeat: "My seat",
    saveMySeat: "Save as My seat",
    savedMySeat: "Saved as My seat, on this device only",
    mySeatNotKept: "This browser is not saving it. It will be gone when you close the page.",
    changeMySeat: "Change",
    forgetMySeat: "Forget",
    removeMySeat: "Remove as My seat",
    howToChangeMySeat: "Use your location, or open any constituency and choose “Save as My seat”.",
    mySeatMissing: (number: string) =>
      `Your saved seat, number ${number}, is not in the latest election. Please choose it again.`,
    lastResult: "Last result",
    compareCandidates: "Compare candidates",
    compareOrder: "In the order of their votes. Nobody is ranked by money or by cases.",
    chooseCandidates: "Choose candidates",
    chooseHint: (least: string, most: string) => `Choose ${least} to ${most} candidates.`,
    chosenOf: (chosen: string, most: string) => `${chosen} of ${most} chosen.`,
    untickOne: "Untick one to choose another.",
    showComparison: "Show comparison",
    chosenMissing: (count: string, total: number) =>
      total === 1
        ? `${count} candidate in this link was not found.`
        : `${count} candidates in this link were not found.`,
    comparisonGone:
      "This link no longer works. When we load results again, old links can stop working. Please find the constituency again.",
    ageAndSex: "Age and sex",
    sexes: { male: "Male", female: "Female", third: "Third gender", other: "Other" },
    ageNotInReport: "Age not in the election report",
    familyTogether:
      "The candidate, spouse, joint family (HUF) and dependants together, at the values they declared.",
    detailsDiffer:
      "The detailed pages of this affidavit give a different total for assets or loans.",
    professionAndIncome: "Profession and income",
    fullAffidavit: "Full affidavit",
    wordsMean: "What these words mean",
    notReadMeans:
      "We have the affidavit but have not read this part yet. It tells you nothing about the candidate. Open the PDF to see it.",
    noAffidavitMeans: "We do not have this candidate's affidavit.",
    noneDeclaredMeans: "The candidate's affidavit says there is nothing to declare here.",
    nilMeans: "The affidavit gives this amount as nil.",
    electionCommission: "Election Commission of India",
    publishers: {} as Readonly<Record<string, string>>,
    sourceSheet: (sheet: string) => `sheet ${sheet}`,
    sourceRow: (row: number) => `row ${row}`,
    reservedShort: { SC: "SC", ST: "ST" },
    candidateNameHint: "Name in Tamil or English",
    districts: "Districts",
    districtsIntro:
      "Open a district to see its constituencies, its MLAs and MPs, and how it voted. The list runs from A to Z.",
    searchDistricts: "Search by district or constituency",
    noDistrictMatches: "No district or constituency matches your search.",
    districtsFound: (count: string, total: number) =>
      total === 1 ? `${count} district found` : `${count} districts found`,
    districtName: (name: string) => `${name} district`,
    seeDistrict: (name: string) => `See ${name} district`,
    districtSize: (assembly: number, lokSabha: number) =>
      `${assembly} Assembly constituencies, in ${lokSabha} Lok Sabha ${lokSabha === 1 ? "constituency" : "constituencies"}`,
    districtMapNote:
      "Each number is a constituency in the list. The colour is the party its MLA was elected for.",
    districtMapVacant: "A vacant constituency has no colour.",
    districtSeats: "Constituencies and MLAs",
    districtSeatsNote:
      "Each constituency is under one district, as in the Chief Electoral Officer's list, even if part of its area is in another.",
    wonInYear: (year: number, name: string, party: string) => `${year}: ${name} (${party})`,
    districtMps: "MPs for this district",
    districtMpsNote:
      "A Lok Sabha constituency can cross district borders. Each one here shows which constituencies of this district are in it.",
    districtHistory: (since: number) => `Assembly elections since ${since}`,
    districtHistoryNote:
      "Every year counts the constituencies that are in this district today. Six districts were created in 2019 and 2020, so in an earlier election some of these constituencies may have been in another district.",
    closestResult: "Closest result",
    stateFigure: (figure: string) => `Tamil Nadu ${figure}`,
    districtAgainstState: "Compared with Tamil Nadu",
    wholeStateName: "Tamil Nadu",
    districtAgainstStateNote: (year: number) => `Assembly general election of ${year}`,
    districtPartiesNote:
      "Share of all votes, NOTA included. Parties that won a seat here, or got at least 3% of the votes here or in the state.",
    contestedHere: (count: string, total: string) => `Contested ${count} of ${total} seats here`,
    didNotContestHere: "Did not contest here",
    districtShareNote:
      "Alliances decide which seats a party contests, so its share here can differ from the state just because it contested more or fewer seats here.",
    records: {
      title: "Election records",
      intro: (first: number, last: number) =>
        `The closest, the largest and the rarest results in Tamil Nadu's general elections, ${first} to ${last}.`,
      scope: {
        assembly: (first: number, last: number) =>
          `Tamil Nadu Assembly general elections, ${first}–${last}`,
        lok_sabha: (first: number, last: number) =>
          `Lok Sabha general elections in Tamil Nadu, ${first}–${last}`,
      },
      kinds: {
        "closest-win": "Closest win",
        "most-candidates": "Most candidates for one seat",
        "largest-margin": "Largest margin",
        "smallest-winning-share": "Smallest share that won",
        "youngest-winner": "Youngest winner",
        "oldest-winner": "Oldest winner",
        "highest-turnout": "Highest turnout",
        "lowest-turnout": "Lowest turnout",
        "highest-nota": "Highest share for NOTA",
        "women-elected": "Most women elected",
        "different-party": "A different party every time",
        "same-party": "The same party every time",
      },
      votes: (total: number) => (total === 1 ? "vote" : "votes"),
      candidates: "candidates",
      yearsOld: "years old",
      women: "women",
      constituencies: (total: number) => (total === 1 ? "constituency" : "constituencies"),
      leadFact: (winner: string, runnerUp: string) =>
        `The winner got ${winner} votes and the runner-up ${runnerUp}.`,
      candidatesFact: (count: string) => `${count} people stood for one seat.`,
      winningShareFact: (votes: string, total: string) =>
        `The winner got ${votes} of the ${total} votes counted.`,
      ageFact: (age: string) => `The election report gives the winner's age as ${age}.`,
      turnoutFact: (votes: string, voters: string) =>
        `${votes} votes were counted, from ${voters} registered voters.`,
      notaFact: (votes: string, total: string) =>
        `${votes} of the ${total} votes counted were for “None of the above”.`,
      womenFact: (won: string, seats: string) => `Women won ${won} of the ${seats} seats.`,
      differentPartyFact: (count: string, _total: number, seats: string, years: string) =>
        `In ${count} of ${seats} constituencies, no party won twice in the general elections of ${years}.`,
      samePartyFact: (count: string, total: number, seats: string, years: string) =>
        `In ${total === 0 ? "none" : count} of ${seats} constituencies, the same party won all the general elections of ${years}.`,
      dotIsCandidate: "One dot for each candidate",
      dotIsSeat: "One dot for each constituency",
      runnerUp: "Runner-up",
      next: "After that",
      showSeats: (count: string) => `See the ${count} constituencies`,
      copy: "Copy",
      largeSeatsNote:
        "Counted in votes, so constituencies with more voters can have larger margins.",
      notaSince: (year: number) => `The reports count NOTA from ${year} on.`,
      agesSince: (year: number) => `The reports print ages from ${year} on.`,
      womenNote:
        "Counted as each report marks its candidates. A few entries in the old reports are wrong.",
      womenLeftOut: (years: string) => `${years} is left out: that report records no women.`,
      boundariesNote:
        "Only elections on today's boundaries are compared. Bye-elections in between are not counted.",
      seatsLeftOut: (names: string) =>
        `Left out, because the report of one election has no result for them: ${names}.`,
      reportsOf: (years: string) => `reports of ${years}`,
      coverage: "What these records cover",
      generalOnly:
        "Only general elections count. Bye-elections are left out, because we do not have all of them.",
      votersListNote:
        "The voters' list is revised between elections, and that also moves turnout up or down.",
      turnoutLeftOut: (names: string) =>
        `Left out of turnout: ${names}. For these the report prints as many voters who voted as registered voters, or more, so its number is not reliable.`,
      oneElection:
        "Each record is about one election. The same name in two elections may or may not be the same person.",
    },
    guide: "Voter guide",
    menu: "Menu",
    allPages: "All pages",
    menuPlaces: "Places",
    menuPeople: "People and parties",
    menuMore: "Elections and more",
    whatIsThis: "What is this?",
    skipToContent: "Skip to the content",
    findConstituency: "Find your constituency",
    pageNotFound: "We could not find this page",
    pageNotFoundHelp: "The link may be old or mistyped.",
    pageCrashed: "This page could not be shown",
    pageCrashedHelp:
      "The fault is on our side, or the internet connection dropped. Try loading the page again.",
    reloadPage: "Load the page again",
    mapHelp:
      "The arrow keys move the map, plus and minus zoom. To pick a constituency by name, use the search on this page.",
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
    notFound: "இது கிடைக்கவில்லை. இணைப்பு பழையதாகவோ தவறாகவோ இருக்கலாம்.",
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
    caseStatus: { pending: "நிலுவையில் உள்ளதாக அறிவிக்கப்பட்டது", convicted: "தண்டனை விதிக்கப்பட்டது" },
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
      "பெயரைத் தமிழிலோ ஆங்கிலத்திலோ எழுதலாம். தேடலைச் சுருக்க, முதலெழுத்தையோ தொகுதியையோ சேர்க்கவும்.",
    candidatesFound: (count: string, total: number) =>
      total === 1 ? `${count} வேட்பாளர் கிடைத்தார்` : `${count} வேட்பாளர்கள் கிடைத்தனர்`,
    firstCandidates: (shown: string, total: string) => `${total} வேட்பாளர்களில் முதல் ${shown} பேர்`,
    oneRowPerElection:
      "ஒவ்வொரு வரியும் ஒரு தேர்தலில் ஒரு வேட்பாளரைக் குறிக்கும். ஒரே பெயருள்ள இரு வரிகள் வெவ்வேறு நபர்களாக இருக்கலாம்.",
    noCandidateMatches:
      "உங்கள் தேடலுக்குப் பொருந்தும் வேட்பாளர் இல்லை. பெயரைச் சுருக்கியோ, வேறு விதமாகவோ, ஆங்கிலத்திலோ எழுதிப் பாருங்கள்.",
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
        note: "இரண்டாம் இடத்தைவிட மிகக் குறைந்த வாக்குகளே கூடுதலாகப் பெற்றவர்கள்",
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
    parties: "கட்சிகள்",
    partiesIntro:
      "1967 முதல் தமிழ்நாட்டின் சட்டமன்ற, மக்களவைத் தேர்தல்களுக்குத் தேர்தல் ஆணையம் வெளியிட்ட முடிவுகளில் உள்ள எல்லாக் கட்சிகளும்.",
    searchParties: "கட்சியின் பெயர் அல்லது சுருக்கம் மூலம் தேடுக",
    partySearchHelp:
      "தமிழிலோ ஆங்கிலத்திலோ தட்டச்சு செய்யலாம். தேர்தல் ஆணையம் அச்சிடும் விதத்தில் பெயர்கள் ஆங்கில எழுத்துகளில் காட்டப்படுகின்றன.",
    noPartyMatches:
      "உங்கள் தேடலுக்குப் பொருந்தும் கட்சி இல்லை. குறைவான எழுத்துகளிலோ சுருக்கத்திலோ தேடிப் பாருங்கள்.",
    partiesFound: (count: string, total: number) =>
      total === 1 ? `${count} கட்சி கிடைத்தது` : `${count} கட்சிகள் கிடைத்தன`,
    partiesWithSeats: (count: string) => `ஒரு தொகுதியிலாவது வென்ற கட்சிகள் (${count})`,
    partiesWithoutSeats: (count: string) => `எந்தத் தொகுதியிலும் வெல்லாத கட்சிகள் (${count})`,
    partyOrder:
      "பொதுத் தேர்தலில் ஒரு தொகுதியிலாவது வென்ற கட்சிகள் முதலில் வருகின்றன. இரண்டு பட்டியல்களும் ஆங்கிலச் சுருக்கத்தின் அகர வரிசையில் (A–Z) உள்ளன. போட்டியிட்ட இடங்களில் எத்தனை வென்றது என்பது ஒவ்வொரு பெயருக்கும் கீழே உள்ளது.",
    partyTally: {
      assembly: (won: string, contested: string, elections: number) =>
        `சட்டமன்றம்: ${contested} இடங்களில் ${won} வெற்றி · ${elections} ${elections === 1 ? "தேர்தல்" : "தேர்தல்கள்"}`,
      lok_sabha: (won: string, contested: string, elections: number) =>
        `மக்களவை: ${contested} இடங்களில் ${won} வெற்றி · ${elections} ${elections === 1 ? "தேர்தல்" : "தேர்தல்கள்"}`,
    },
    onlyByeElections: "இடைத்தேர்தல்களில் மட்டும் போட்டியிட்டது",
    independentsHaveNoPage:
      "சுயேச்சை வேட்பாளர்கள் எந்தக் கட்சியையும் சேர்ந்தவர்கள் அல்லர்; எனவே அவர்களுக்கு இங்கே பக்கம் இல்லை.",
    findIndependents: "வேட்பாளரைப் பெயரால் தேடுக",
    partySplitNote:
      "ஒரு கட்சி பிரிந்தாலோ, இணைந்தாலோ, பெயர் மாறினாலோ, அது அதே கட்சி என்று தேர்தல் ஆணையத்தின் அறிக்கைகள் காட்டாவிட்டால் தனிக் கட்சியாகவே பட்டியலிடுகிறோம். எடுத்துக்காட்டாக, 1989 சட்டமன்றத் தேர்தல் அறிக்கையில் ADK(JL), ADK(JR), ADMK ஆகியவை தனித்தனிக் கட்சிகளாக உள்ளன; இங்கும் அப்படியே உள்ளன.",
    seeAllParties: "எல்லாக் கட்சிகளையும் பார்க்க",
    partySymbolNote:
      "கட்சி கடைசியாகப் போட்டியிட்ட பொதுத் தேர்தலின் அறிக்கை, அதன் எல்லா வேட்பாளர்களுக்கும் ஒரே சின்னத்தை அச்சிட்டிருந்தால் மட்டுமே சின்னம் காட்டப்படும். தேர்தலுக்குத் தேர்தல் சின்னம் மாறலாம்.",
    symbolIn: (year: number, name: string) => `${year}-இல் சின்னம்: ${name}`,
    alsoPrintedAs: (names: string) => `சில அறிக்கைகளில் ${names} என்றும் அச்சிடப்பட்டுள்ளது`,
    electionsContested: (count: number, first: number, last: number) =>
      count === 1 ? `1 தேர்தல், ${first}` : `${count} தேர்தல்கள், ${first}–${last}`,
    ofContested: (count: string) => `போட்டி: ${count}`,
    houseElections: { assembly: "சட்டமன்றத் தேர்தல்கள்", lok_sabha: "மக்களவைத் தேர்தல்கள்" },
    election: "தேர்தல்",
    shareOfState: "தமிழ்நாட்டின் மொத்த வாக்குகளில் பங்கு",
    wonPerContested: "வெற்றி / போட்டி",
    votesAndShare: "மொத்த வாக்கில் பங்கு, வாக்குகள்",
    shareWhereContested: "போட்டியிட்ட இடங்களில் பங்கு",
    noCandidates: "இந்த அறிக்கையில் வேட்பாளர் இல்லை",
    noCandidatesMark: "– என்றால், அந்தத் தேர்தல் அறிக்கையில் கட்சிக்கு வேட்பாளர் இல்லை என்று பொருள். அது 0% அல்ல.",
    aboutFigures: "இந்த எண்களைப் பற்றி",
    partyShareNote:
      "மொத்த வாக்கில் பங்கு என்பது தமிழ்நாட்டில் பதிவான எல்லா வாக்குகளிலும் கட்சி பெற்ற வாக்குகளின் சதவீதம். போட்டியிட்ட இடங்களில் பங்கு என்பது கட்சிக்கு வேட்பாளர் இருந்த தொகுதிகளை மட்டும் கணக்கிடுகிறது. அறிக்கையில் நோட்டா வாக்குகள் இருந்தால், இரண்டிலும் அவை சேர்க்கப்படுகின்றன.",
    partyAllianceNote:
      "ஒரு கட்சி எந்தத் தொகுதிகளில் போட்டியிடும் என்பதைக் கூட்டணிகள் முடிவு செய்கின்றன. கூடுதலான அல்லது குறைவான தொகுதிகளில் போட்டியிட்டதாலேயே மொத்த வாக்குகளில் அதன் பங்கு ஏறலாம் அல்லது இறங்கலாம். கூட்டணிக் கட்சியைச் சேர்ந்தவராக இருந்தாலும், அறிக்கை அச்சிடும் கட்சியின் கீழேயே ஒவ்வொரு வேட்பாளரும் கணக்கிடப்படுகிறார்.",
    partyMissingSeats: (year: number, count: string) =>
      `${year} அறிக்கையில் ${count} தொகுதிகளுக்கு முடிவு இல்லை; எனவே அவை கணக்கில் இல்லை.`,
    partyGeneralOnly: "மேலே உள்ள மொத்தங்களில் இடைத்தேர்தல்கள் சேர்க்கப்படவில்லை.",
    partySeats: "தொகுதி வாரியான முடிவுகள்",
    wonOfContested: (won: string, contested: string) =>
      `போட்டியிட்ட ${contested} தொகுதிகளில் ${won} வெற்றி.`,
    everySeatContested: "போட்டியிட்ட எல்லாத் தொகுதிகளும்",
    highestShares: "அதிக வாக்கு சதவீதம்",
    lowestShares: "குறைந்த வாக்கு சதவீதம்",
    showAll: (count: string) => `எல்லாவற்றையும் காட்டு (${count})`,
    wonMostOften: {
      assembly: (since: number) => `${since} முதல் அதிக முறை வென்ற சட்டமன்றத் தொகுதிகள்`,
      lok_sabha: (since: number) => `${since} முதல் அதிக முறை வென்ற மக்களவைத் தொகுதிகள்`,
    },
    wonMostOftenNote:
      "இன்றைய எல்லைகளில் நடந்த பொதுத் தேர்தல்களில் இரண்டு முறையாவது வென்ற தொகுதிகள்; தொகுதி எண்ணைக் கொண்டு பொருத்தப்பட்டவை. முந்தைய தேர்தல்களில் எல்லைகள் வேறு என்பதால் அவை சேர்க்கப்படவில்லை.",
    partyByeElections: "போட்டியிட்ட இடைத்தேர்தல்கள்",
    partyByeElectionsNote: "எங்களிடம் முடிவு உள்ள இடைத்தேர்தல்கள் மட்டுமே இங்கே உள்ளன.",
    play: {
      name: "தொகுதிப் புதிர்",
      question: "இது எந்தத் தொகுதி?",
      mode: "புதிர்",
      daily: "இன்றைய புதிர்",
      practice: "பயிற்சி",
      puzzleOf: (day: string, date: string) => `புதிர் ${day} · ${date}`,
      practiceNote: "எந்தத் தொகுதியும் வரலாம், எத்தனை முறையும் விளையாடலாம். பயிற்சி கணக்கில் சேராது.",
      outline: (width: string, height: string) =>
        `ஒரு தொகுதியின் எல்லைக்கோடு: மேற்கிலிருந்து கிழக்கு வரை சுமார் ${width} கி.மீ., தெற்கிலிருந்து வடக்கு வரை சுமார் ${height} கி.மீ.`,
      km: (km: string) => `${km} கி.மீ.`,
      rules: [
        "எல்லைக்கோட்டைப் பார்த்துத் தொகுதியைக் கண்டுபிடியுங்கள். ஆறு வாய்ப்புகள் உண்டு.",
        "ஒவ்வொரு முறையும், விடை எவ்வளவு தொலைவில், எந்தத் திசையில் உள்ளது என்று காட்டப்படும்.",
        "மூன்று முறை தவறினால், மாவட்டம் காட்டப்படும்.",
      ],
      input: "தொகுதி அல்லது மாவட்டம்",
      guess: "சரிபார்க்க",
      alreadyGuessed: "ஏற்கெனவே சொன்னது",
      guessesLeft: (left: number) => (left === 1 ? "கடைசி வாய்ப்பு" : `இன்னும் ${left} வாய்ப்புகள்`),
      hint: "குறிப்பு: மாவட்டம்",
      yourGuesses: "நீங்கள் சொன்னவை",
      answerIs: {
        n: (km: string) => `விடை வடக்கே ${km} கி.மீ. தொலைவில்`,
        ne: (km: string) => `விடை வடகிழக்கே ${km} கி.மீ. தொலைவில்`,
        e: (km: string) => `விடை கிழக்கே ${km} கி.மீ. தொலைவில்`,
        se: (km: string) => `விடை தென்கிழக்கே ${km} கி.மீ. தொலைவில்`,
        s: (km: string) => `விடை தெற்கே ${km} கி.மீ. தொலைவில்`,
        sw: (km: string) => `விடை தென்மேற்கே ${km} கி.மீ. தொலைவில்`,
        w: (km: string) => `விடை மேற்கே ${km} கி.மீ. தொலைவில்`,
        nw: (km: string) => `விடை வடமேற்கே ${km} கி.மீ. தொலைவில்`,
      },
      thisIsIt: "இதுதான் விடை!",
      closeness: (percent: number) => `${percent}% நெருக்கம்`,
      mapTitle: "வரைபடத்தில்",
      mapEmpty: "தமிழ்நாடு. நீங்கள் சொல்லும் தொகுதிகள் இங்கே தெரியும்.",
      mapNote:
        "தொலைவும் திசையும் இரு தொகுதிகளின் மையங்களுக்கு இடையே அளக்கப்படுகின்றன. 100% என்பது விடை; 0% என்பது இரு தொகுதிகளுக்கு இடையே இருக்கக்கூடிய அதிகபட்சத் தொலைவு.",
      answer: "விடை",
      foundIn: (guesses: number) =>
        guesses === 1
          ? "முதல் முயற்சியிலேயே கண்டுபிடித்துவிட்டீர்கள்!"
          : `${guesses} முயற்சிகளில் கண்டுபிடித்துவிட்டீர்கள்!`,
      notFound: "இந்த முறை கிடைக்கவில்லை. விடை:",
      seePage: "இந்தத் தொகுதியைப் பார்க்க",
      copy: "முடிவை நகலெடுக்க",
      copied: "நகலெடுக்கப்பட்டது",
      copyFailed: "நகலெடுக்க முடியவில்லை. கீழே உள்ள உரையைத் தேர்ந்தெடுத்து நகலெடுக்கவும்.",
      another: "இன்னொன்று விளையாட",
      nextIn: (hours: number, minutes: number) =>
        `அடுத்த புதிருக்கு இன்னும் ${hours} மணி நேரம் ${minutes} நிமிடம். இந்திய நேரப்படி நள்ளிரவில் வரும்.`,
      newPuzzle: "இன்றைய புதிர் தயார்",
      record: "உங்கள் முடிவுகள்",
      daysInARow: "தொடர்ந்து விளையாடிய நாட்கள்",
      longestRun: "மிக நீண்ட தொடர்",
      played: "விளையாடியவை",
      found: "கண்டுபிடித்தவை",
      guessesNeeded: "தேவைப்பட்ட முயற்சிகள்",
      recordNote: "இந்தச் சாதனத்தில் மட்டுமே சேமிக்கப்படுகிறது.",
      recordNotKept: "இந்த உலாவி உங்கள் முடிவுகளைச் சேமிக்கவில்லை. பக்கத்தை மூடினால் அவை அழிந்துவிடும்.",
    },
    elections: "தேர்தல்கள்",
    electionsIntro: (since: number) =>
      `${since} முதல் தமிழ்நாட்டில் நடந்த எல்லாச் சட்டமன்ற, மக்களவைப் பொதுத் தேர்தல்களும் இங்கே உள்ளன; புதியது முதலில். முழு விவரத்துக்கு ஒரு தேர்தலைத் திறக்கவும்.`,
    seatBars: {
      assembly: (seats: string, majority: string) =>
        `${seats} இடங்களில் ஒவ்வொரு கட்சியும் எத்தனை வென்றது என்பதைப் பட்டைகள் காட்டுகின்றன. நடுக்கோடு பாதி இடங்களைக் குறிக்கும்; பெரும்பான்மைக்கு ${majority} இடங்கள் தேவை.`,
      lok_sabha: (seats: string) =>
        `தமிழ்நாட்டின் ${seats} மக்களவை இடங்களில் ஒவ்வொரு கட்சியும் எத்தனை வென்றது என்பதைப் பட்டைகள் காட்டுகின்றன.`,
    },
    others: "மற்றவை",
    partyIdentityNote:
      "பிரிந்த அல்லது இணைந்த கட்சிகள், தேர்தல் ஆணையம் அச்சிட்ட பெயர்களில் தனித்தனியாகக் கணக்கிடப்படுகின்றன.",
    mostSeats: (party: string, seats: string, total: string) =>
      `அதிக இடங்களை வென்ற கட்சி ${party}: ${total}-இல் ${seats}.`,
    registeredVoters: "பதிவு பெற்ற வாக்காளர்கள்",
    inSeats: (count: string, total: string) => `${total}-இல் ${count} தொகுதிகளில்`,
    votesCounted: "எண்ணப்பட்ட வாக்குகள்",
    turnout: "வாக்குப்பதிவு",
    womenStood: "போட்டியிட்ட பெண்கள்",
    womenWon: "வென்ற பெண்கள்",
    ofCandidates: (percent: string) => `வேட்பாளர்களில் ${percent}`,
    ofWinners: (percent: string) => `வென்றவர்களில் ${percent}`,
    womenNotRecorded:
      "இந்தத் தேர்தலின் அறிக்கையில் பெண் வேட்பாளர் ஒருவர்கூடக் குறிப்பிடப்படவில்லை. அறிக்கை இதைப் பதிவு செய்யவில்லை என்று கருதுகிறோம்; எனவே பெண்களின் எண்ணிக்கையைக் காட்டவில்லை.",
    turnoutNote:
      "வேட்பாளர்களுக்கும் நோட்டாவுக்கும் கிடைத்த வாக்குகள், பதிவு பெற்ற வாக்காளர்களில் எத்தனை சதவீதம் என்பதே இங்குள்ள வாக்குப்பதிவு. நிராகரிக்கப்பட்ட வாக்குகளின் விவரம் எங்களிடம் இல்லை. அவற்றையும் சேர்க்கும் தேர்தல் ஆணையத்தின் சதவீதத்தைவிட இது குறைவாக இருக்கலாம்.",
    votersMisprinted: (count: string, total: number) =>
      `${count} ${total === 1 ? "தொகுதியில்" : "தொகுதிகளில்"}, வாக்குகளைவிட வாக்காளர் எண்ணிக்கை குறைவாக அறிக்கையில் அச்சாகியுள்ளது. எனவே வாக்குப்பதிவுக் கணக்கில் ${total === 1 ? "அது" : "அவை"} சேர்க்கப்படவில்லை.`,
    votersMayBeWrong:
      "இந்த அறிக்கையில் சில வாக்காளர் எண்ணிக்கைகள் தவறாக அச்சாகியுள்ளன. எனவே இங்குள்ள எண்ணிலும் பிழை இருக்கலாம்.",
    votesAndSeats: "வாக்குகளில் பங்கும் இடங்களில் பங்கும்",
    votesAndSeatsNote:
      "ஒவ்வொரு தொகுதியிலும் அதிக வாக்குகள் பெற்றவர் மட்டுமே வெல்கிறார். எனவே ஒரு கட்சி வென்ற இடங்களின் சதவீதம், அதன் வாக்கு சதவீதத்தைவிட மிக அதிகமாகவோ மிகக் குறைவாகவோ இருக்கலாம். கூட்டணியில் உள்ள கட்சிகள் சில இடங்களில் மட்டுமே போட்டியிடுகின்றன.",
    seatShare: "இடங்களின் சதவீதம்",
    partyResults: "கட்சிவாரி முடிவுகள்",
    seatsContested: "போட்டியிட்ட இடங்கள்",
    independents: "சுயேச்சைகள்",
    total: "மொத்தம்",
    contested: "போட்டி",
    candidateCount: (count: string) => `${count} வேட்பாளர்கள்`,
    changeSince: (year: number) => `மாற்றம் (${year} முதல்)`,
    partyChangeNote: (year: number) =>
      `மாற்றம் என்பது ${year} பொதுத் தேர்தலுடன் ஒப்பிட்டது: வென்ற இடங்களிலும், வாக்கு சதவீதப் புள்ளிகளிலும். “–” என்றால் அந்தக் கட்சி அப்போது போட்டியிடவில்லை.`,
    firstNotaNote: (year: number) =>
      `நோட்டா முதன்முறையாக இந்தத் தேர்தலில் எண்ணப்பட்டது. எனவே இங்குள்ள வாக்கு சதவீதங்களின் மொத்தம், ${year}-இன் மொத்தத்தைவிடச் சற்று விரிவானது.`,
    showAllParties: (count: string) => `${count} கட்சிகளையும் காட்டு`,
    showFewerParties: "குறைவான கட்சிகளைக் காட்டு",
    highestTurnout: "அதிக வாக்குப்பதிவு",
    lowestTurnout: "குறைந்த வாக்குப்பதிவு",
    votesOfVoters: (votes: string, voters: string) => `${voters} வாக்காளர்களில் ${votes}`,
    mayNotHoldSeat: "இங்குள்ள ஒருவர் இப்போது அந்தத் தொகுதியின் உறுப்பினராக இல்லாமல் இருக்கலாம்.",
    byeElectionsFrom: (year: number) =>
      `${year} முதலான சட்டமன்ற இடைத்தேர்தல்கள் மட்டுமே எங்களிடம் உள்ளன. இந்தப் பதவிக்காலத்தில் அதற்கு முன் நடந்திருந்தால், அது இங்கே இருக்காது.`,
    rankMlasOfElection: "இந்த எம்.எல்.ஏ.க்களின் தரவரிசை",
    seeEveryConstituency: "எல்லாத் தொகுதிகளையும் பார்க்க",
    findMySeat: "என் தொகுதியைக் கண்டறிய",
    useMyLocation: "இருப்பிடத்தைப் பயன்படுத்து",
    locationPrivacy: "இருப்பிடம் இந்தச் சாதனத்திலேயே இருக்கும்; நாங்கள் பார்ப்பதோ சேமிப்பதோ இல்லை.",
    locating: "உங்கள் இருப்பிடத்தைக் கண்டறிகிறது… உலாவி கேட்டால் அனுமதிக்கவும்.",
    youAreIn: "நீங்கள் இருக்கும் தொகுதி:",
    pickYourSeat:
      "நீங்கள் ஒரு தொகுதி எல்லைக்கு அருகில் இருக்கிறீர்கள்; அங்கு எங்கள் வரைபடம் துல்லியமானது அல்ல. உங்கள் தொகுதியைத் தேர்வு செய்யவும்:",
    nearStateEdge:
      "இது தமிழ்நாட்டின் எல்லைக்கு அருகில் உள்ளது. நீங்கள் புதுச்சேரியிலோ வேறு மாநிலத்திலோ இருந்தால், இது உங்கள் தொகுதி அல்ல.",
    locationOutside:
      "இந்த இடம் தமிழ்நாட்டின் எந்தச் சட்டமன்றத் தொகுதியிலும் இல்லை. உங்கள் தொகுதியைக் கீழே உள்ள பட்டியலில் காணலாம்.",
    locationImprecise:
      "உங்கள் சாதனம் தோராயமான இடத்தை மட்டுமே தந்தது; எனவே தொகுதியைச் சொல்ல முடியவில்லை. துல்லியமான இருப்பிடத்தை இயக்கி மீண்டும் முயலவும், அல்லது கீழே உள்ள பட்டியலில் காணவும்.",
    locationProblem: {
      denied:
        "இந்தத் தளத்துக்கு இருப்பிட அனுமதி இல்லை. உலாவியின் அமைப்புகளில் அனுமதிக்கவும், அல்லது கீழே உள்ள பட்டியலில் உங்கள் தொகுதியைக் காணவும்.",
      unavailable:
        "உங்கள் சாதனத்தால் இருப்பிடத்தைக் கண்டறிய முடியவில்லை. மீண்டும் முயலவும், அல்லது கீழே உள்ள பட்டியலில் உங்கள் தொகுதியைக் காணவும்.",
      timeout:
        "இருப்பிடத்தைக் கண்டறிய அதிக நேரம் ஆனது. மீண்டும் முயலவும், அல்லது கீழே உள்ள பட்டியலில் உங்கள் தொகுதியைக் காணவும்.",
      unsupported:
        "இந்த உலாவியால் இந்தப் பக்கத்துக்கு இருப்பிடத்தைத் தர முடியாது. உங்கள் தொகுதியைக் கீழே உள்ள பட்டியலில் காணலாம்.",
    },
    notWhereYouVote: "நீங்கள் வாக்காளராகப் பதிவு செய்த இடம் வேறாக இருக்கலாம்.",
    checkVoterRoll: "தேர்தல் ஆணையத்தின் வாக்காளர் தேடலில் சரிபார்க்க",
    seeSeatOnMap: "வரைபடத்தில் பார்க்க",
    mySeat: "என் தொகுதி",
    saveMySeat: "என் தொகுதியாகச் சேமி",
    savedMySeat: "என் தொகுதியாக இந்தச் சாதனத்தில் மட்டும் சேமிக்கப்பட்டது",
    mySeatNotKept: "இந்த உலாவி இதைச் சேமிக்கவில்லை. பக்கத்தை மூடினால் இது அழிந்துவிடும்.",
    changeMySeat: "மாற்று",
    forgetMySeat: "நீக்கு",
    removeMySeat: "என் தொகுதி என்பதை நீக்கு",
    howToChangeMySeat:
      "உங்கள் இருப்பிடத்தைப் பயன்படுத்தவும், அல்லது ஒரு தொகுதியைத் திறந்து “என் தொகுதியாகச் சேமி” என்பதைத் தேர்வு செய்யவும்.",
    mySeatMissing: (number: string) =>
      `நீங்கள் சேமித்த தொகுதி (எண் ${number}) அண்மைய தேர்தலில் இல்லை. மீண்டும் தேர்வு செய்யவும்.`,
    lastResult: "கடைசி முடிவு",
    compareCandidates: "வேட்பாளர்களை ஒப்பிடுக",
    compareOrder: "பெற்ற வாக்குகளின் வரிசையில். பணத்தையோ வழக்குகளையோ வைத்து யாரும் வரிசைப்படுத்தப்படவில்லை.",
    chooseCandidates: "வேட்பாளர்களைத் தேர்ந்தெடுக்க",
    chooseHint: (least: string, most: string) =>
      `${least} முதல் ${most} வேட்பாளர்கள் வரை தேர்ந்தெடுக்கவும்.`,
    chosenOf: (chosen: string, most: string) => `தேர்ந்தெடுத்தது: ${chosen} / ${most}.`,
    untickOne: "வேறொருவரைச் சேர்க்க, ஒருவரை நீக்கவும்.",
    showComparison: "ஒப்பீட்டைக் காட்டு",
    chosenMissing: (count: string, total: number) =>
      total === 1
        ? `இந்த இணைப்பில் உள்ள ${count} வேட்பாளர் கிடைக்கவில்லை.`
        : `இந்த இணைப்பில் உள்ள ${count} வேட்பாளர்கள் கிடைக்கவில்லை.`,
    comparisonGone:
      "இந்த இணைப்பு இப்போது வேலை செய்யவில்லை. முடிவுகளை மீண்டும் ஏற்றும்போது பழைய இணைப்புகள் செயலிழக்கலாம். தொகுதியை மீண்டும் தேடவும்.",
    ageAndSex: "வயது, பாலினம்",
    sexes: { male: "ஆண்", female: "பெண்", third: "மூன்றாம் பாலினம்", other: "பிற" },
    ageNotInReport: "தேர்தல் அறிக்கையில் வயது இல்லை",
    familyTogether:
      "வேட்பாளர், துணைவர், இந்து கூட்டுக் குடும்பம், சார்ந்தோர் அனைவருக்கும் சேர்த்து, அவர்கள் அறிவித்த மதிப்பின்படி.",
    detailsDiffer:
      "இந்தப் பிரமாணப் பத்திரத்தின் விரிவான பக்கங்கள், சொத்து அல்லது கடனுக்கு வேறு மொத்தத்தைத் தருகின்றன.",
    professionAndIncome: "தொழில், வருமானம்",
    fullAffidavit: "முழுப் பிரமாணப் பத்திரம்",
    wordsMean: "இந்தச் சொற்களின் பொருள்",
    notReadMeans:
      "பிரமாணப் பத்திரம் எங்களிடம் உள்ளது; ஆனால் இந்தப் பகுதியை இன்னும் படிக்கவில்லை. இது வேட்பாளரைப் பற்றி எதையும் சொல்லவில்லை. PDF-ஐத் திறந்து பார்க்கவும்.",
    noAffidavitMeans: "இந்த வேட்பாளரின் பிரமாணப் பத்திரம் எங்களிடம் இல்லை.",
    noneDeclaredMeans: "இங்கு அறிவிக்க எதுவும் இல்லை என்று வேட்பாளரின் பிரமாணப் பத்திரம் சொல்கிறது.",
    nilMeans: "இந்தத் தொகை ஏதுமில்லை என்று பிரமாணப் பத்திரம் குறிப்பிடுகிறது.",
    electionCommission: "இந்தியத் தேர்தல் ஆணையம்",
    publishers: {
      "Election Commission of India": "இந்தியத் தேர்தல் ஆணையம்",
      "Chief Electoral Officer, Tamil Nadu": "தலைமைத் தேர்தல் அதிகாரி, தமிழ்நாடு",
      "Tamil Nadu Legislative Assembly": "தமிழ்நாடு சட்டமன்றப் பேரவை",
      "Lok Sabha Secretariat": "மக்களவைச் செயலகம்",
    } as Readonly<Record<string, string>>,
    sourceSheet: (sheet: string) => `தாள் ${sheet}`,
    sourceRow: (row: number) => `வரிசை ${row}`,
    reservedShort: { SC: "எஸ்.சி.", ST: "எஸ்.டி." },
    candidateNameHint: "பெயர் (தமிழ் / English)",
    missingSeats: (count: string, total: number) =>
      total === 1
        ? `இந்தத் தேர்தலின் அறிக்கையில் ${count} தொகுதிக்கு முடிவு இல்லை.`
        : `இந்தத் தேர்தலின் அறிக்கையில் ${count} தொகுதிகளுக்கு முடிவு இல்லை.`,
    districts: "மாவட்டங்கள்",
    districtsIntro:
      "ஒரு மாவட்டத்தைத் திறந்து அதன் தொகுதிகள், எம்.எல்.ஏ.க்கள், எம்.பி.க்கள், வாக்களித்த விதம் ஆகியவற்றைப் பார்க்கலாம். பட்டியல் அகர வரிசையில் உள்ளது.",
    searchDistricts: "மாவட்டம் அல்லது தொகுதியைத் தேடுக",
    noDistrictMatches: "உங்கள் தேடலுக்குப் பொருந்தும் மாவட்டமோ தொகுதியோ இல்லை.",
    districtsFound: (count: string, total: number) =>
      total === 1 ? `${count} மாவட்டம் கிடைத்தது` : `${count} மாவட்டங்கள் கிடைத்தன`,
    districtName: (name: string) => `${name} மாவட்டம்`,
    seeDistrict: (name: string) => `${name} மாவட்டத்தைப் பார்க்க`,
    districtSize: (assembly: number, lokSabha: number) =>
      `${assembly} சட்டமன்றத் தொகுதிகள்; அவை ${lokSabha} மக்களவைத் ${lokSabha === 1 ? "தொகுதியில்" : "தொகுதிகளில்"} உள்ளன`,
    districtMapNote:
      "ஒவ்வொரு எண்ணும் பட்டியலில் உள்ள ஒரு தொகுதி. எம்.எல்.ஏ. எந்தக் கட்சி சார்பில் வென்றார் என்பதை நிறம் காட்டுகிறது.",
    districtMapVacant: "காலியாக உள்ள தொகுதிக்கு நிறம் இல்லை.",
    districtSeats: "தொகுதிகளும் எம்.எல்.ஏ.க்களும்",
    districtSeatsNote:
      "தலைமைத் தேர்தல் அதிகாரியின் பட்டியலில் உள்ளபடி, ஒவ்வொரு தொகுதியும் ஒரே மாவட்டத்தின் கீழ் உள்ளது; அதன் ஒரு பகுதி வேறு மாவட்டத்தில் இருந்தாலும் இப்படியே.",
    wonInYear: (year: number, name: string, party: string) => `${year}: ${name} (${party})`,
    districtMps: "இந்த மாவட்டத்தின் எம்.பி.க்கள்",
    districtMpsNote:
      "ஒரு மக்களவைத் தொகுதி மாவட்ட எல்லையைத் தாண்டியும் இருக்கலாம். இந்த மாவட்டத்தின் எந்தத் தொகுதிகள் அதில் உள்ளன என்பது ஒவ்வொன்றிலும் உள்ளது.",
    districtHistory: (since: number) => `${since} முதல் சட்டமன்றத் தேர்தல்கள்`,
    districtHistoryNote:
      "இன்று இந்த மாவட்டத்தில் உள்ள தொகுதிகளே எல்லா ஆண்டுகளுக்கும் கணக்கிடப்பட்டுள்ளன. 2019, 2020 ஆண்டுகளில் ஆறு மாவட்டங்கள் உருவாக்கப்பட்டன; எனவே முந்தைய தேர்தலில் இவற்றில் சில தொகுதிகள் வேறு மாவட்டத்தில் இருந்திருக்கலாம்.",
    closestResult: "மிகக் குறைந்த வித்தியாசம்",
    stateFigure: (figure: string) => `தமிழ்நாடு ${figure}`,
    districtAgainstState: "தமிழ்நாட்டுடன் ஒப்பீடு",
    wholeStateName: "தமிழ்நாடு",
    districtAgainstStateNote: (year: number) => `${year} சட்டமன்றப் பொதுத் தேர்தல்`,
    districtPartiesNote:
      "நோட்டா உட்பட மொத்த வாக்குகளில் பங்கு. இங்கே ஒரு தொகுதியிலாவது வென்ற கட்சிகளும், இங்கோ மாநில அளவிலோ குறைந்தது 3% வாக்குகள் பெற்ற கட்சிகளும் உள்ளன.",
    contestedHere: (count: string, total: string) => `இங்குள்ள ${total} தொகுதிகளில் ${count}-இல் போட்டி`,
    didNotContestHere: "இங்கே போட்டியிடவில்லை",
    districtShareNote:
      "ஒரு கட்சி எந்தத் தொகுதிகளில் போட்டியிடும் என்பதைக் கூட்டணிகள் முடிவு செய்கின்றன. இங்கே அதிக அல்லது குறைந்த தொகுதிகளில் போட்டியிட்டதாலேயே அதன் சதவீதம் மாநில அளவிலிருந்து வேறுபடலாம்.",
    records: {
      title: "தேர்தல் உச்சங்கள்",
      intro: (first: number, last: number) =>
        `${first} முதல் ${last} வரை, தமிழ்நாட்டின் பொதுத் தேர்தல்களில் மிக நெருக்கமான, மிகப் பெரிய, மிக அரிதான முடிவுகள்.`,
      scope: {
        assembly: (first: number, last: number) =>
          `தமிழ்நாடு சட்டமன்றப் பொதுத் தேர்தல்கள், ${first}–${last}`,
        lok_sabha: (first: number, last: number) =>
          `தமிழ்நாட்டில் மக்களவைப் பொதுத் தேர்தல்கள், ${first}–${last}`,
      },
      kinds: {
        "closest-win": "மிகக் குறைந்த வித்தியாசத்தில் வெற்றி",
        "most-candidates": "ஒரே தொகுதியில் மிக அதிக வேட்பாளர்கள்",
        "largest-margin": "மிக அதிக வித்தியாசத்தில் வெற்றி",
        "smallest-winning-share": "மிகக் குறைந்த வாக்கு சதவீதத்தில் வெற்றி",
        "youngest-winner": "வென்றவர்களில் மிக இளையவர்",
        "oldest-winner": "வென்றவர்களில் மிக மூத்தவர்",
        "highest-turnout": "மிக அதிக வாக்குப்பதிவு",
        "lowest-turnout": "மிகக் குறைந்த வாக்குப்பதிவு",
        "highest-nota": "நோட்டாவுக்கு மிக அதிக வாக்கு சதவீதம்",
        "women-elected": "மிக அதிகப் பெண்கள் வென்ற தேர்தல்",
        "different-party": "ஒவ்வொரு முறையும் வேறு கட்சி",
        "same-party": "ஒவ்வொரு முறையும் ஒரே கட்சி",
      },
      votes: (total: number) => (total === 1 ? "வாக்கு" : "வாக்குகள்"),
      candidates: "வேட்பாளர்கள்",
      yearsOld: "வயது",
      women: "பெண்கள்",
      constituencies: (total: number) => (total === 1 ? "தொகுதி" : "தொகுதிகள்"),
      leadFact: (winner: string, runnerUp: string) =>
        `வென்றவர் ${winner} வாக்குகளும், இரண்டாம் இடம் பெற்றவர் ${runnerUp} வாக்குகளும் பெற்றனர்.`,
      candidatesFact: (count: string) => `ஓர் இடத்துக்கு ${count} பேர் போட்டியிட்டனர்.`,
      winningShareFact: (votes: string, total: string) =>
        `எண்ணப்பட்ட ${total} வாக்குகளில் வென்றவர் பெற்றது ${votes}.`,
      ageFact: (age: string) => `வென்றவரின் வயது ${age} என்று தேர்தல் அறிக்கை கூறுகிறது.`,
      turnoutFact: (votes: string, voters: string) =>
        `பதிவு பெற்ற வாக்காளர்கள் ${voters}; எண்ணப்பட்ட வாக்குகள் ${votes}.`,
      notaFact: (votes: string, total: string) =>
        `எண்ணப்பட்ட ${total} வாக்குகளில் ${votes} வாக்குகள் நோட்டாவுக்குக் கிடைத்தன.`,
      womenFact: (won: string, seats: string) => `${seats} இடங்களில் ${won} இடங்களைப் பெண்கள் வென்றனர்.`,
      differentPartyFact: (count: string, total: number, seats: string, years: string) =>
        `${years} பொதுத் தேர்தல்களில், ${seats} தொகுதிகளுள் ${total === 1 ? "ஒன்றில்" : `${count}-இல்`} எந்தக் கட்சியும் இரண்டு முறை வெல்லவில்லை.`,
      samePartyFact: (count: string, total: number, seats: string, years: string) =>
        total === 0
          ? `${years} பொதுத் தேர்தல்கள் எல்லாவற்றிலும் ஒரே கட்சி வென்ற தொகுதி, ${seats} தொகுதிகளுள் ஒன்றுகூட இல்லை.`
          : `${years} பொதுத் தேர்தல்கள் எல்லாவற்றிலும், ${seats} தொகுதிகளுள் ${count}-இல் ஒரே கட்சி வென்றது.`,
      dotIsCandidate: "ஒரு புள்ளி ஒரு வேட்பாளர்",
      dotIsSeat: "ஒரு புள்ளி ஒரு தொகுதி",
      runnerUp: "இரண்டாம் இடம்",
      next: "அடுத்த இடங்கள்",
      showSeats: (count: string) => `${count} தொகுதிகளையும் பார்க்க`,
      copy: "நகலெடு",
      largeSeatsNote:
        "இது வாக்குகளின் எண்ணிக்கை; எனவே வாக்காளர்கள் அதிகமுள்ள தொகுதிகளில் வித்தியாசமும் அதிகமாக இருக்கலாம்.",
      notaSince: (year: number) => `${year} முதலான அறிக்கைகளில்தான் நோட்டா வாக்குகள் உள்ளன.`,
      agesSince: (year: number) => `${year} முதலான அறிக்கைகளில்தான் வயது அச்சாகியுள்ளது.`,
      womenNote:
        "ஒவ்வோர் அறிக்கையும் வேட்பாளர்களைக் குறித்தபடியே எண்ணியுள்ளோம். பழைய அறிக்கைகளில் சில குறிப்புகள் தவறாக உள்ளன.",
      womenLeftOut: (years: string) =>
        `${years} சேர்க்கப்படவில்லை: அந்த அறிக்கையில் பெண்கள் எவரும் குறிக்கப்படவில்லை.`,
      boundariesNote:
        "இன்றைய எல்லைகளில் நடந்த தேர்தல்கள் மட்டுமே ஒப்பிடப்படுகின்றன. இடையில் நடந்த இடைத்தேர்தல்கள் கணக்கில் இல்லை.",
      seatsLeftOut: (names: string) => `ஒரு தேர்தலின் அறிக்கையில் முடிவு இல்லாததால் சேர்க்கப்படாதவை: ${names}.`,
      reportsOf: (years: string) => `${years} அறிக்கைகள்`,
      coverage: "இங்கே எவை கணக்கில் வருகின்றன",
      generalOnly:
        "பொதுத் தேர்தல்கள் மட்டுமே கணக்கில் வருகின்றன. எல்லா இடைத்தேர்தல்களின் முடிவுகளும் எங்களிடம் இல்லாததால், அவை சேர்க்கப்படவில்லை.",
      votersListNote:
        "தேர்தல்களுக்கு இடையே வாக்காளர் பட்டியல் திருத்தப்படுகிறது; அதனாலும் வாக்குப்பதிவு சதவீதம் கூடலாம் அல்லது குறையலாம்.",
      turnoutLeftOut: (names: string) =>
        `வாக்குப்பதிவில் சேர்க்கப்படாதவை: ${names}. இவற்றில் பதிவு பெற்ற வாக்காளர்களுக்குச் சமமாகவோ அதிகமாகவோ வாக்களித்தவர்கள் இருந்ததாக அறிக்கையில் அச்சாகியுள்ளது; எனவே அந்த எண் நம்பகமானது அல்ல.`,
      oneElection:
        "ஒவ்வோர் உச்சமும் ஒரு தேர்தலைப் பற்றியது. இரு தேர்தல்களில் ஒரே பெயர் இருந்தால், அது ஒரே நபராக இருக்கலாம், இல்லாமலும் இருக்கலாம்.",
    },
    guide: "வாக்காளர் வழிகாட்டி",
    menu: "மெனு",
    allPages: "எல்லாப் பக்கங்களும்",
    menuPlaces: "தொகுதிகளும் மாவட்டங்களும்",
    menuPeople: "வேட்பாளர்களும் கட்சிகளும்",
    menuMore: "தேர்தல்களும் பிறவும்",
    whatIsThis: "இது என்ன?",
    skipToContent: "உள்ளடக்கத்துக்குச் செல்க",
    findConstituency: "உங்கள் தொகுதியைத் தேடுங்கள்",
    pageNotFound: "இந்தப் பக்கம் கிடைக்கவில்லை",
    pageNotFoundHelp: "இணைப்பு பழையதாகவோ தவறாகவோ இருக்கலாம்.",
    pageCrashed: "இந்தப் பக்கத்தைக் காட்ட முடியவில்லை",
    pageCrashedHelp:
      "எங்கள் தளத்தில் கோளாறு இருக்கலாம், அல்லது இணைய இணைப்பு துண்டிக்கப்பட்டிருக்கலாம். பக்கத்தை மீண்டும் ஏற்றிப் பாருங்கள்.",
    reloadPage: "பக்கத்தை மீண்டும் ஏற்றுக",
    mapHelp:
      "அம்புக்குறி விசைகள் வரைபடத்தை நகர்த்தும்; கூட்டல், கழித்தல் விசைகள் அளவை மாற்றும். தொகுதியைப் பெயரால் தேர்வு செய்ய, இந்தப் பக்கத்தில் உள்ள தேடலைப் பயன்படுத்தவும்.",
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

export const formatSeatChange = (value: number, locale: Locale): string =>
  new Intl.NumberFormat(locale === "ta" ? "ta-IN" : "en-IN", { signDisplay: "exceptZero" })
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
