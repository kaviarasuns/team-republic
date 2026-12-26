import type { GuideText } from "./topics.ts";

export const en: GuideText = {
  intro:
    "Short answers for anyone who has never voted, or was never told how it works. This page does not say whom to vote for.",
  checked: (date) =>
    `We checked every answer against the official pages named under it on ${date}. Rules and forms can change, so look at the official page before you act.`,
  contents: "Questions",
  officialSite: "Official site",
  call: "Call",
  onThisSite: "On this site",
  sources: "Sources",
  copyLink: "Copy link",
  copyFailed: "Could not copy. Copy the address from the top of your browser.",
  groups: {
    before: "Before the election",
    day: "On voting day",
    seats: "Seats, winners and governments",
    candidates: "Candidates and complaints",
  },
  answers: {
    vote: {
      question: "Can I vote, and from what age?",
      text: [
        "You can vote if you are an Indian citizen, you are 18 or older, and your name is on the voter list for the place where you live.",
        "Your age is checked on four dates each year: 1 January, 1 April, 1 July and 1 October.",
        "You can apply before you turn 18. Your name is added for the first of those dates on which you are 18.",
      ],
    },
    register: {
      question: "How do I get on the voter list, or change my details?",
      text: [
        "To get on the list for the first time, fill in Form 6. If you have moved or a detail is wrong, fill in Form 8.",
        "You can do this at voters.eci.gov.in, or on a free paper form from the Booth Level Officer, the election officer for your polling area.",
        "With Form 6, give a recent photo, copies of papers that show your date of birth and address, and the declaration form.",
        "Apply early: new names and moves are taken only until 10 days before the last date for nominations.",
      ],
    },
    check: {
      question: "How do I check that I am on the list, and find my polling station?",
      text: [
        "Search at electoralsearch.eci.gov.in with your voter card number, your mobile number, or your name and other details.",
        "The result also shows your polling station.",
        "You can also call the voter helpline, 1950. Check well before every election.",
      ],
    },
    bring: {
      question: "What must I take with me on voting day?",
      text: [
        "Take your voter card (EPIC). If you do not have it, you can show any one of these instead:",
      ],
      list: [
        "Aadhaar card",
        "Driving licence",
        "PAN card",
        "Indian passport",
        "Bank or post office passbook with your photo",
        "MGNREGA (rural work scheme) job card",
        "Pension papers with your photo",
        "Disability card (UDID)",
        "Ayushman Bharat card, or the Labour Ministry's health insurance smart card",
        "Staff card with your photo from the government, a public sector company or a public limited company",
        "Smart card of the National Population Register",
        "Official card of an MP, MLA or MLC",
      ],
      more: [
        "This is the list from the bye-elections of October 2026.",
        "A card alone is not enough: your name must be on the voter list.",
        "You can leave your mobile phone at a counter just outside the polling station.",
      ],
    },
    "polling-station": {
      question: "What happens inside the polling station?",
      text: ["You usually go to three officers, one after the other, and then vote alone."],
      steps: [
        "The first officer finds your name on the voter list and checks your card.",
        "The second officer puts ink on your left forefinger, takes your signature or thumbprint, and gives you a slip.",
        "The third officer looks at the ink and the slip, and gets the machine ready for your vote.",
        "Go behind the screen. Press the blue button next to the name and symbol you choose. A red light comes on.",
        "Look at the small window beside the machine. A paper slip shows the number, name and symbol for about 7 seconds, then drops into a sealed box. A loud beep means your vote is recorded.",
      ],
      more: [
        "If the slip shows a different name or symbol, tell the presiding officer, who is in charge there. You must sign a statement, and then you cast a test vote to check it.",
        "If you cannot see the symbols or press the button because of blindness or a disability, the presiding officer can let you take a companion aged 18 or older.",
      ],
    },
    nota: {
      question: "What is NOTA, and what does it do?",
      text: [
        "NOTA means “None of the above”. It comes last on the voting machine, after all the candidates.",
        "It is for voters who do not want to vote for any of the candidates, and the choice stays secret.",
        "NOTA votes are counted and shown in the result. But NOTA cannot win a seat: the candidate with the most votes is elected, however many people chose NOTA.",
      ],
    },
    roles: {
      question: "What do an MLA, an MP and a local councillor do?",
      text: [
        "An MLA is elected by one Assembly constituency and helps make Tamil Nadu's laws, on subjects such as police, hospitals, farming and water supply.",
        "An MP in the Lok Sabha is elected by one Lok Sabha constituency and helps make laws for the whole country, on subjects such as defence, railways and foreign affairs.",
        "A councillor or panchayat member is elected by a small part of a town or village, whose local body can be given work such as drinking water, local roads and street lights.",
        "Tamil Nadu elects 234 MLAs and 39 Lok Sabha MPs. Local elections are run by a separate State Election Commission, and this site does not cover them.",
      ],
    },
    winner: {
      question: "How is a winner decided, and how is a government formed?",
      text: [
        "In each constituency the candidate with the most votes wins, even with less than half of the votes. If the top two are equal, the winner is drawn by lot.",
        "The Governor appoints the Chief Minister, and then the other ministers on the Chief Minister's advice.",
        "The ministers answer together to the Assembly, which decides by majority vote: if all 234 members vote, that means 118 or more.",
        "For the whole country, the President appoints the Prime Minister, and the ministers answer together to the Lok Sabha.",
      ],
    },
    reserved: {
      question: "What is a reserved constituency?",
      text: [
        "In a constituency reserved for Scheduled Castes (SC) or Scheduled Tribes (ST), only people from that group can be candidates.",
        "Everyone on its voter list can vote there, whatever their community.",
        "The number of these seats follows the share of SC and ST people in the state: in Tamil Nadu, 44 of the 234 Assembly seats are reserved for SC and 2 for ST.",
        "A law in force since 12 December 2026 sets up a commission to redraw constituencies and reserve about one third of the seats for women. An Assembly sitting when its orders come out keeps its old constituencies until it is dissolved.",
      ],
    },
    "bye-election": {
      question: "What is a bye-election, and why can a seat be vacant?",
      text: [
        "A seat is vacant when nobody holds it, for example because the member resigned, died or was disqualified.",
        "A bye-election lets the voters of that one constituency choose a new member.",
        "It must be held within six months. It need not be if less than a year of the member's term is left, or if the Election Commission, after consulting the central government, certifies that it is difficult.",
      ],
    },
    affidavit: {
      question: "What is an affidavit, and what must a candidate declare?",
      text: [
        "An affidavit is a written statement made on oath, which every candidate must give with the nomination paper, in Form 26.",
        "It gives the candidate's education and criminal cases, and the income, property and loans of the candidate, the husband or wife, and dependants. Pending cases and convictions are listed separately: a pending case is not a conviction.",
        "Anyone can read these affidavits at affidavit.eci.gov.in. A candidate who hides required information or knowingly gives false information can get up to six months in prison, a fine, or both.",
      ],
    },
    complaint: {
      question: "How do I complain about a problem, or a candidate breaking the rules?",
      text: [
        "At the polling station, tell the presiding officer, whose duty is to keep order and see that voting is fair.",
        "During an election, anyone can report a broken rule with a photo or video in cVIGIL, now part of the ECINET app, without giving a name.",
        "Paying or threatening voters, for example, is against the rules, and so is asking for votes within 100 metres of a polling station on voting day.",
        "For other complaints, call 1950 or use “Register Complaint” at voters.eci.gov.in.",
        "A voter or candidate of that constituency can challenge a result in the High Court within 45 days.",
      ],
    },
  },
  documents: {
    constitution: "Constitution of India",
    act1950: "Representation of the People Act, 1950",
    act1951: "Representation of the People Act, 1951",
    rules1961: "Conduct of Elections Rules, 1961",
    delimitationAct: "Delimitation Act, 2026",
    rollQuestions: "Election Commission: questions on the voter list (PDF)",
    lateForms: "Election Commission: instruction of 3 December 2026 on Forms 6 and 8 (PDF)",
    stateForms: "Chief Electoral Officer, Tamil Nadu: forms",
    voterPortal: "Election Commission: Voters' Service Portal",
    voterSearch: "Election Commission: voter search",
    electionNotice: "Chief Electoral Officer, Tamil Nadu: press note of 16 March 2026 (PDF)",
    acceptedIds: "Election Commission: press note of 7 September 2026 (PDF)",
    initiatives: "Election Commission: 30 initiatives (PDF)",
    handbooks: "Election Commission: handbooks for candidates and returning officers, 2023",
    machineQuestions: "Election Commission: questions on voting machines",
    localElections: "Election Commission: who runs which election",
    assemblyMembers: "Tamil Nadu Legislative Assembly: members",
    affidavitForm: "Form 26 (PDF)",
    affidavits: "Election Commission: candidate affidavits",
    affidavitPortal: "Election Commission: about the affidavit portal",
    conduct: "Election Commission: Model Code of Conduct",
    cvigil: "Election Commission: cVIGIL",
    cvigilInEcinet: "Election Commission: press note of 17 April 2026 (PDF)",
    stateOffice: "Chief Electoral Officer, Tamil Nadu",
  },
  places: {
    constitution: { one: "article", many: "articles" },
    act1950: { one: "section", many: "sections" },
    act1951: { one: "section", many: "sections" },
    rules1961: { one: "rule", many: "rules" },
    delimitationAct: { one: "section", many: "sections" },
  },
};
