# Team Republic — Product Doc (working name)

_Last updated: 2026-12-26_

## Vision
A politically neutral app for Indian election history and candidate information, starting with Tamil Nadu and India.

## Personas
- Primary (free): everyday Tamil voters, mobile-first, Tamil language.
- Paying: journalists and researchers (pro tools, exports, API).

## Problem it solves
Two voter moments are both in v1. Before polling day, a voter checks the candidates. Through the year, a voter tracks the current MLA. The website also names the MP.

## Differentiation (vs MyNeta/ADR, ECI, IndiaVotes, Lok Dhaba)
_TBD._

## Features
### MVP
v1 is the phone app for an everyday Tamil voter. It covers the Tamil Nadu Assembly only. The website also shows the 39 MPs (see the 2026-12-24 decision).

The voter can find a constituency, check the candidates before polling day, and see the sitting MLA for the rest of the year.

- A constituency result covers every Tamil Nadu Assembly general election in the ECI statistical-report index from 1967 through the latest listed year. For each constituency in that report, the screen shows the winner, the winner's party, and the vote share. Vote share is computed from the candidate votes in that file.
- The same result lists every candidate in the ECI detailed-results file for that constituency, with the party and the votes that file records.
- A bye-election in an ECI bye-election report replaces the sitting winner for that constituency.
- Each election keeps the constituency name and number printed in that election's report. v1 does not join one constituency across the 1976 delimitation or the 2008 delimitation. `data-sources.md` has no commercial-safe lineage table.
- Before that election's statistical report exists, the constituency lists candidates marked Contesting on the ECI affidavit portal.
- A candidate profile shows family assets, family loans, education, and criminal cases from that candidate's affidavit PDF. The two amounts add up the candidate, the spouse, the Hindu undivided family and the dependants, so the labels say "family". It does not show an address, a phone number, a family PAN, or a signature.
- Affidavit profiles cover elections on the ECI affidavit portal, which opened on 10 March 2019. An earlier election is included only where old.eci.gov.in still links the affidavit. v1 does not add an affidavit profile when neither site has the file.
- Whether a card shows a plain case count or only the declared list is open question 6.
- The constituency shows the sitting MLA. That person is the latest general-election winner, or the winner of a later bye-election in the ECI reports. If the Assembly's own members page lists the seat as vacant, the constituency says so, with the reason, above the result.
- On the website, a seat in the current Assembly also names its sitting MP, and an MPs page lists the 39 Lok Sabha constituencies. Each has a page with the MP, the 2024 result and how each Assembly constituency inside it voted. The MP is checked against Parliament's list of members every week, and a seat nobody holds shows as vacant. For a member who won in 2024, the page also shows their photo, under the same photo rules as candidates, and the family assets and loans they declared, with a link to the full affidavit. The page also lists the winners of the 14 earlier elections since 1967. A constituency links only to its results on the same boundaries: 1967 and 1971, 1977 to 2004, and 2009 on.
- The app is in Tamil and in English. It stores a Tamil name and an English name for a candidate, a party, and a place when the government file contains that form. If the file has one language, that form is stored and the other name stays empty.
- On the website, an Assembly seat also lists its past results since 2011, when today's boundaries came into use: the winner, party and margin of each general election, and of the bye-elections since 2023.
- The website has a candidate search. It covers every stored Assembly and Lok Sabha election, allows for common spelling differences, and shows one row per candidate and election (ADR 0017). A name can be typed in Tamil or English letters; it is shown as ECI prints it, in English.
- The website opens in Tamil. A reader can switch to English, and the choice is remembered (ADR 0023).
- The website has a leaderboard of the MLAs elected in each Assembly general election since 1967, ranked by margin, vote share or votes. It ranks election results only, not an MLA's work in office and nothing from an affidavit (ADR 0018).
- The website has a page for every party in ECI's Tamil Nadu results since 1967: its seats, votes and vote share in each Assembly and Lok Sabha general election, and its results by constituency. The list runs A to Z with seat winners first, and a split or a new name stays a separate party unless ECI's reports link the two (ADR 0020).
- The website has a daily puzzle at `/play`: name an Assembly constituency from its outline, in six guesses, with distance and direction clues. Everyone gets the same seat each day. It shows no party, person or result, and keeps results only on the device (ADR 0022).
- The website has an Elections page listing every Assembly and Lok Sabha general election since 1967, with seats by party and turnout. Each opens a summary: party results and the change since the previous election, vote share against seat share, closest and largest wins, turnout by constituency, women who stood and won, and later bye-elections. Turnout counts votes for candidates and NOTA only, because rejected votes are not stored, and the page says so (ADR 0019).
- A visitor can find their Assembly constituency from their location, worked out entirely in the browser, and see its MLA and MP. Near a border the page offers the possible constituencies instead of guessing. They can keep one as "My seat", remembered on that device only and shown at the top of the home page (ADR 0021).
- On the website, a voter can compare two to four candidates of one Assembly constituency and election, topic by topic: result, age, education, family assets and loans, criminal cases as declared, and profession and income where read. Candidates stand in the order of their votes and are never ranked by wealth or cases (ADR 0025).
- Each of the 38 districts has a page: its constituencies on a small map, their sitting MLAs, the MPs who cover it, its Assembly elections since 2011, and its turnout and vote shares beside the state's (ADR 0027).
- Election records shows twelve facts from Tamil Nadu's general elections since 1967, such as the closest win and the lowest turnout, for the Assembly and the Lok Sabha. Each has its source and can be shared as text (ADR 0026).
- The voter guide answers twelve questions about voting in simple Tamil and English, each with its own link and official sources. It shows the date the facts were checked and gives no advice on whom to vote for (ADR 0028).
- The website is built for a cheap Android phone on a slow connection: it loads nothing from other companies, and pages already seen open again without a download. It can be added to the home screen, but it does not work offline (ADR 0024).
- Every page of the website can be reached from the menu at the top and from the links at the bottom of each page.
- **Tamil typing in every search (website).** The party, MP and leaderboard lists and the candidate picker find names typed in Tamil letters, and know the everyday Tamil short names of parties, such as திமுக and அதிமுக (ADR 0023).
- When a new official result is stored, an open constituency screen updates from the event log under Tech stack. The number still comes from an ECI statistical report or an ECI bye-election report.
- Every result figure links to the ECI file it came from. Every affidavit figure links to the affidavit PDF it came from.
- The web app shows the 234 Assembly constituencies, or the 39 Lok Sabha ones, on a map, for one election at a time. The voter can colour it by the winning party, by the winning margin, or by the change in one party's vote share since the general election before, and can pick a seat to see its result. The phone app has the map with the first two, with pinch to zoom and a search that jumps to a seat.
- The map covers elections held on the 2008 boundaries: Assembly from 2011, Lok Sabha from 2009. It draws the DataMeet assembly boundaries (`India_AC`, CC BY 2.5 India, credited on the map), joined together into the 39 Lok Sabha constituencies for that map, and matches them to results on the constituency number. An election on earlier boundaries stays off the map.
- On the website, a seat page and the side panel can turn the result into a picture to save or share, in Tamil or English. It shows the seat, the election, the top four candidates with party, votes and vote share, the margin and the ECI report. It shows no photo, party symbol, party colour or affidavit figure, and no web address (ADR 0016).
- On the map, the three parties with the most seats across the stored general elections from 2011 on each get a colour from a neutral set, not a party's own colours. Every other party is grey "Other". A legend and the seat panel name the exact party.
- The change in vote share compares two consecutive general elections to the same house on the 2008 boundaries: Assembly from 2011, Lok Sabha from 2009. Those two years have none. A seat the party did not contest in one of them says so and never counts as 0%. The page says that parties contest different seats because of alliances, and lists the party's biggest gains and losses with both percentages.

#### Candidate photos
Decided 2026-11-30 (option G in `eci-photos-legal.md`). Sources and licences are in `candidate-photos.md`.

- A candidate profile and a candidate row in a constituency result may show a photo of the candidate. The photo exists so a voter can recognise the person on the ballot. It is not decoration.
- Every photo has the same size, crop, and position. No party colour, symbol, or border goes around it. Cropping and resizing are allowed. Changing the face is not.
- A constituency's candidate list for an election shows photos only when every candidate in that list has a cleared photo. If one candidate has none, every candidate in that list gets the placeholder. A candidate's own profile shows that candidate's cleared photo either way.
- A photo is shown only when its stored record has a source URL, a licence, a credit line, the date it was fetched, and a commercial-use status of yes. The profile prints the credit under the photo and links to the source. An attributions page lists every credit.
- Photos are copied into our own object storage and resized there. The app does not hotlink a government or Wikimedia server.
- v1 takes a photo from the first of these sources that has one:
  1. A headshot the candidate or the party sends us with a written grant: non-exclusive, commercial use allowed, cropping allowed, and a statement that they own the photo or have the photographer's permission. The grant may cover the photo the candidate already filed with ECI, and it also covers use of the candidate's likeness.
  2. The TN Assembly photo of a sitting MLA, once the Assembly Secretariat gives written permission. Its copyright page allows reuse "after taking prior proper permission".
  3. A Wikimedia Commons file under CC0, public domain, CC BY, or CC BY-SA, credited the way the file page asks. Staff check files marked GODL-India, PD-India, or personality rights by hand before using them. A file whose source is eci.gov.in or suvidha.eci.gov.in is rejected, whatever its tag says: Commons has deleted ECI affidavit photos as not being government works.
  4. A PIB photo of a minister, with PIB's acknowledgement.
- The public app does not show the ECI affidavit portal photo. It has nearly every candidate, but carries no licence, and the candidate or the studio owns it, not ECI (`eci-photos-legal.md`). We keep a copy of each one behind a switch (`PHOTOS_ECI_ENABLED`), which is on in local development and on the private, team-only site (2026-12-24), and off for anything the public can open. Showing them for the current election only, from nomination to results, is open question 8. If the lawyer says no, the copies are deleted. ECI photos never go into pro tools, exports, or a public data API.
- v1 does not take photos from MyNeta/ADR, the TN CEO or TN SEC sites, a party website, a news site, or social media. v1 does not get a photo by going around a block or a CAPTCHA.
- A candidate with no usable photo gets a placeholder: one or two initials on one neutral grey, in Tamil when the app is in Tamil and in English otherwise. The placeholder is not a party symbol, a party colour, a silhouette, or an AI-generated face. It carries a short "No licensed photo yet" note with a link where the candidate can send one. Where the candidate has an ECI affidavit profile, the placeholder also links to it ("View on ECI"). ECI profile links are tokens that may change, so the link is checked before it is shown.
- Photos do not appear in ads, push notifications, or shareable cards.
- Every profile has a "Report this photo" link. The form asks who is reporting (the candidate, an agent, or the photographer), which photo, and why (copyright, wrong person, out of date, or privacy). Staff take the photo down first and check the request afterwards. The placeholder takes its place. The response time is open question 10.
- The map does not show photos.

v1 does not load MyNeta or TCPD Lok Dhaba. Staff may cross-check a figure against those sites by hand. Written permission is open question 4.

v1 reads a data.gov.in dataset only when `data-sources.md` lists that dataset under GODL. The listed GODL sets do not replace the ECI Tamil Nadu Assembly reports.

v1 leaves these out.

- Lok Sabha elections before 1967, the affidavits of Lok Sabha candidates who did not win, and MPs in the phone app.
- Booth-level Form 20 views, exports, and an API.
- Counting-day pages from results.eci.gov.in.
- Candidate comparison and vote-swing maps in the phone app, alliance history, a manifesto tracker, assembly attendance and questions, and alerts.

### V2
See Stages.
### Later
Ideas still to discuss: alliance history, a manifesto tracker, assembly and parliament attendance and questions, and alerts.

## Stages
Decided 2026-12-23. No stage has a date yet.

1. **Cleanup (done 2026-12-23).** All 14 general elections from 1967 to 2026, districts, the map on web and phone, and the open cleanup issues.
2. **Private beta (now).** A real installable phone app, tried by a few Tamil voters.
3. **Affidavits.** Decide how to fill in assets, education and cases, perhaps sitting MLAs first. This is the biggest gap in v1: in a sample of 214 affidavits for 2026, every one was a scan the reader cannot use, so someone has to type the figures in.
4. **Public launch.** The lawyer's answers (open questions 5, 8 and 13, and the favicon, which is also the app icon), then the app stores.
5. **Before the next election.** Candidate lists before results exist, and screens that update by themselves when a result arrives. Both are on the v1 list above; they come after the public launch because they matter only when an election is near.
6. **Paid tools.** Exports, an API and booth-level data for journalists and researchers.
7. **Later.** The rest of Lok Sabha (older elections, a map, the phone app) and alerts. The sitting MPs and the 2024 result came early, on the website (2026-12-24), and so did the MPs' photos and affidavits (2026-12-25).

## Data sources
See `data-sources.md`. Key finding: MyNeta/ADR and TCPD Lok Dhaba are non-commercial only; PRS terms are contradictory. Commercial-safe core: ECI XLSX statistical reports, data.gov.in (GODL), TN Form 20 PDFs, own affidavit parsing from ECI portal, DataMeet maps (CC BY 4.0).

Candidate photos: see `candidate-photos.md`. Key finding: ECI affidavit photos cover almost every candidate but have no licence. Commons, candidate grants, PIB, and the TN Assembly (with permission) are the commercial-safe routes.

## Monetisation
Free app for voters; paid professional tools (booth-level analysis, exports, API) for media/researchers; possible media widget licensing. Avoid political ads and party consulting to protect neutrality.

## Neutrality & legal
_TBD._

## Tech stack
Build the Final stack section below. That decision is from 2026-10-21. Next.js, NestJS, Spring Boot, and Prisma are retired. Mobile stays on Expo, as that section specifies.

### Real-time design for live results
Inspired by [pingdotgg/t3code](https://github.com/pingdotgg/t3code). t3code keeps an event log in a database: commands are recorded first, and a separate worker handles side effects afterward. Clients connect over authenticated RPC on a socket and subscribe per page, so each client only receives updates for what it is viewing. We are adopting this event-log-plus-subscription pattern for live election results.

Note: t3code itself uses Effect's SQL client with raw SQL on SQLite, no ORM. We took the pattern, not the library.

**Backend stack (decided 2026-10-21, superseded later that day by the final stack below):** Hono with Drizzle on Postgres.

### Final stack (decided 2026-10-21, re-checked against what t3code ships)

**Foundation:** TypeScript everywhere, in a pnpm + Vite+ monorepo. Vite+ replaces Turborepo and Biome, since it bundles the task runner, Vitest, oxlint and oxfmt.

**Shared packages**
- `packages/contracts`: Effect Schema types, typed errors and RPC definitions.
- `packages/client`: Effect RPC client plus `@effect/atom-react` state, shared by web and mobile.

**Backend (`apps/api`)**
- Runtime: Node in a single Docker image, built on Effect v4 services and Layers.
- API: Effect RPC for our own apps; Effect HttpApi for public routes and webhooks.
- Database: Postgres with Drizzle's effect-postgres driver; migrations via drizzle-kit.
- Jobs: Postgres outbox (SKIP LOCKED) plus an Effect worker fiber.
- Auth: Better Auth with its Drizzle adapter (tables live in our schema and migrations), plus a CurrentUser RPC middleware.
- Config and observability: Effect Config and Effect's built-in OTLP exporter (`effect/observability/OtlpTracer`), no separate OpenTelemetry SDK.
- Tests: `@effect/vitest` with in-memory Layers.

**Web (`apps/web`):** React, Vite, TanStack Router, Tailwind 4.

**Mobile (`apps/mobile`):** Expo with Expo Router, uniwind (Tailwind for React Native, shared styling with web) and Legend List for long lists; expo-notifications for push, sent from the outbox worker; EAS for builds and over-the-air updates.

**Risk note:** Effect v4, Drizzle 1.0 and Vite+ are all new. Pin exact versions and upgrade deliberately. Keep the outbox and event log as plain SQL so they stay portable.

## Open questions
1. Who is the primary user?
2. What's the one job they hire this app for?
7. Should Lok Sabha Tamil Nadu results be V2 or later? **Resolved: the 39 sitting MPs and the results since 1967 are on the website (see 2026-12-24 decision); the rest is later.**
6. How to show criminal cases (strictly as declared vs plain count on cards)? User is thinking about it.
3. Free/non-commercial or commercial? Decides whether MyNeta/TCPD data can be used.
4. Seek written permission from ADR and TCPD? (not contacted yet)
5. Legal opinion on reusing ECI result data commercially.
8. Can we show ECI affidavit photos for the current election only, from nomination to results, with credit and fast takedown? `eci-photos-legal.md` rates this the most defensible ECI option, but untested in court. Put its lawyer questions to the lawyer together with question 5. The first three: does filing a photo with ECI give third parties an implied licence; does fair dealing for current affairs cover the election window, and does pro-tool revenue defeat it; and does the DPDP s.3(c)(ii) exemption still cover our stored copy after the election.
9. When only some candidates in a constituency have a photo, should the list show the photos that exist, or placeholders for everyone? **Resolved: all or none per constituency list (see 2026-11-30 decision).**
10. How fast do we act on a photo report? The research suggests within 72 hours, and within 24 hours in an election week.
11. Do we write to the TN Assembly Secretariat for MLA photo permission, to ECI and the TN CEO for a no-objection letter on affidavit photos, and to candidates and parties for headshot grants? **Resolved: yes (see 2026-11-30 decision).** Not sent yet. The grant wording goes to the lawyer first, including whether a party can sign one bulk grant for its candidates. Every party and independent candidate gets the same offer.
12. Where do constituency districts come from? The ECI results files have no district, so `district` is empty. Options: a curated table of the 234 seats in the current 38 districts, checked against an official TN list; or the district names in the DataMeet `India_AC` file the map already uses (2008 districts, 32 of them, before the 2019–20 splits). **Resolved: the current 38 districts from the TN CEO's list (see 2026-12-22 decision).**
13. May we show ECI's election-symbol drawings? The directory shows them (see 2026-12-12 decision), copied from ECI's handbook "Political Parties and Election Symbols" (position as on 01.04.2019). GODL does not cover them (it excludes "names, crests, logos and other official symbols"), the handbook has no reuse licence, and ECI's terms claim its content and logos. The symbols themselves are notified in the Gazette under paragraph 17 of the Symbols Order, and Copyright Act s.52(1)(q) allows reproducing matter published in an Official Gazette; whether that covers these handbook drawings is untested. Put this to the lawyer with question 5. If the answer is no, drop `apps/web/public/symbols` and the rows fall back to the party abbreviation alone.

## Decisions
- 2026-10-19: Model is free for voters + paid pro tools. Therefore core data must be commercial-safe (ECI, Form 20, data.gov.in, own affidavit parsing); MyNeta/TCPD only for cross-checking unless written permission.
- 2026-10-19: Primary MVP user is everyday Tamil voters; journalists/researchers are the paying segment.
- 2026-10-19: MVP covers both moments: pre-election candidate check and year-round MLA/MP tracking. (MP tracking superseded 2026-10-21. v1 tracks the sitting MLA only.)
- 2026-10-19: MVP coverage is all of Tamil Nadu: 234 assembly + 39 Lok Sabha seats. (Superseded 2026-10-21.)
- 2026-10-19: Launch with full results history (Lok Sabha since 1951, TN assembly since 1967). Needs constituency lineage mapping across delimitations (1976, 2008). Affidavit data only for recent elections.
- 2026-10-19: Bilingual Tamil + English from day one; store both name forms for candidates, parties, places.
- 2026-10-21: MVP scope is Tamil Nadu only for v1: Tamil Nadu Assembly election results first, not Lok Sabha.
- 2026-10-21: v1 ships both raw TN Assembly results (winner, party, vote share per constituency) AND candidate profiles with affidavit data (assets, liabilities, criminal cases, education) in the same release.
- 2026-10-21: Kaviarasu shared pingdotgg/t3code during the 7 PM call and chose to explore it as possible inspiration beyond the existing NestJS stack; the live-results design adopts its event-log-plus-subscription pattern.
- 2026-10-21: Backend locked to Hono (not Fastify or NestJS) and Drizzle on Postgres (not Prisma), decided on the 7 PM call. Kaviarasu was open to going beyond the existing NestJS stack, looked at pingdotgg/t3code for the real-time event-log pattern, and after comparing Hono vs Fastify chose Hono for its edge-readiness and portability. (Superseded 2026-10-21 by the final Effect stack.)
- 2026-10-21: Final stack locked: Effect v4 backend (Effect RPC + HttpApi) with Drizzle on Postgres, Better Auth, Postgres outbox; React/Vite/TanStack Router web; Expo with uniwind and Legend List mobile; pnpm + Vite+ monorepo. Supersedes the earlier Hono decision. See Tech stack > Final stack.
- 2026-10-21: The MVP section is the v1 feature list. It is the Tamil Nadu Assembly voter loop only. Pro tools, Form 20 booth views, maps, delimitation lineage, and counting-day pages on results.eci.gov.in are outside that list.
- 2026-10-21: The Tech stack opening assumptions are retired. Next.js, NestJS, Spring Boot, and Prisma are not the build target. Build the Final stack section. Mobile stays on Expo.
- 2026-10-24: Lok Sabha timing deferred. V1 and the near-term roadmap stay Tamil Nadu Assembly only (234 constituencies). Lok Sabha comes later, once the TN Assembly experience is stronger. Resolves open question 7.
- 2026-11-13: A constituency map moves into v1, web first, with Electricity Maps (app.electricitymaps.com) as the layout reference: a full-screen map, a layer choice, a year control, and a side panel. It covers 2011 onward on the DataMeet `India_AC` boundaries (CC BY 2.5 India per that dataset's README, not the repo-wide CC BY 4.0). Parties get a neutral palette, not party colours, to protect neutrality. Supersedes the 2026-10-21 decision that kept maps outside the v1 list.
- 2026-11-30: Candidate photos follow option G in `eci-photos-legal.md`. v1 takes photos from candidate or party written grants, TN Assembly photos with permission, Wikimedia Commons under an allowed licence, and PIB. It asks ECI and the TN CEO for a no-objection letter. A candidate with no cleared photo gets an initials placeholder and a "View on ECI" link. v1 does not copy ECI affidavit photos. Showing them for the current election only waits on the lawyer (open question 8). There is never a permanent ECI photo archive, and ECI photos never go into pro tools, exports, or the API. A constituency candidate list shows photos for all its candidates or for none. Resolves open questions 9 and 11.
- 2026-11-30: Build the whole photo system now, including an import of every ECI affidavit photo (TN 2021 and 2026), so every candidate can have a photo the day question 8 is cleared. The ECI photos stay behind a switch that is off on the public site; the public site shows Commons photos and initials until then. Supersedes "v1 does not copy ECI affidavit photos" in the decision above: v1 copies them but does not show them publicly.
- 2026-12-12: The web home page becomes a constituency directory: seats grouped in columns with an index to jump to a group, and a side panel with the seat's result that steps to the previous or next seat with ↑/↓. Chosen from four prototypes (directory, data table, split view, seat grid) because the primary user is a mobile-first voter looking up one seat by place. Seats group by district once district data exists and by first letter until then (open question 12).
- 2026-12-12: The web favicon is a "TR" monogram in white on the app's neutral near-black (#171717), with a thin saffron, white and green bar under it to say India. It uses the tricolour's colours only, not the flag: no Ashoka Chakra, no flag shape, and no map of India. It uses no party symbol or party colour, and the bar is too small and plain to read as any party's flag (the INC flag is a full tricolour with a symbol on the white band). Whether the Flag Code or the Emblems and Names Act limits even this use in a paid product is not settled: ask the lawyer along with open question 8.
- 2026-12-12: Each directory row shows the winner's election symbol beside the party abbreviation, using ECI's own drawings from its handbook "Political Parties and Election Symbols" (position as on 01.04.2019), not our own pictograms. `pnpm --filter @team-republic/api symbols:eci` regenerates them. Ingest now stores each candidacy's symbol as the report prints it. The 2021 and 2026 Detailed Results and the bye-election reports print one; the 2016 sheets and the 2011 PDF do not, so those years show no symbol rather than one inferred from the party. Symbols stay off candidate photos and placeholders, as before. The licence is open question 13.
- 2026-12-22: Constituency districts are today's 38 districts, as the Chief Electoral Officer, Tamil Nadu lists them on the AC-wise electors page (electoral roll of 06.01.2025), in English and Tamil. Every election on the 2008 boundaries (2011 onward) shows the AC's district today, not the district at the time, because the district is there to help a voter find their seat. The directory groups seats by district for those years and by first letter before them. Resolves open question 12.
- 2026-12-23: Results for the nine general elections from 1967 to 2001 come from ECI's own statistical-report PDFs, read by our importer and checked against the other sections of the same report. Where ECI's report contradicts itself, the seat is listed by hand and the doubtful figure is not shown. Old elections appear in the directory and constituency screens, never on the map. 2006 has another layout and follows separately.
- 2026-12-23: The 2006 results come from ECI's report the same way, so every general election from 1967 to 2026 is loaded. Like the older ones, 2006 used the boundaries before 2008 and is not on the map.
- 2026-12-22: The deployment stays private for now, so the lawyer questions (5, 8, 13 and the favicon) do not block building the MVP. They still block a public launch.
- 2026-12-23: The build order is the seven stages under Stages: cleanup, private beta, affidavits, public launch, pre-election features, paid tools, then Lok Sabha and the rest.
- 2026-12-23: Seat names in Tamil come from the CEO's Tamil page that already gives the districts, for elections from 2011 on. The spelling is the CEO's, with two misprints corrected (ADR 0013). Seats in older elections, candidates and parties stay in English until a government source gives their Tamil names.
- 2026-12-24: The website answers "Who is my MP?" now, ahead of stage 7. It shows the sitting MP, kept up to date against Parliament's list, with the party they were elected for. A voter reaches it from their Assembly seat or from an MPs page. Lok Sabha stays out of the election picker, because names such as Chidambaram belong to both an Assembly and a Lok Sabha constituency. MPs' work in Parliament (attendance, questions) waits for permission from the sources. Supersedes the 2026-10-24 decision for these pages only.
- 2026-12-24: A vacant Assembly seat is marked as vacant, from the Assembly's members page, checked every week. The election result under it does not change (ADR 0015).
- 2026-12-24: The site and app stay internal until the owner decides to publish, so the lawyer's answers no longer hold up internal work. The private site shows the photos candidates filed with ECI (Assembly 2021 and 2026, Lok Sabha 2024, and bye-elections since 2023). Before any public launch they go back off, and the lawyer's questions apply again.
- 2026-12-24: A candidate page shows everything Part A of the affidavit declares, not only the four headline figures, starting with ten sitting members. Two AI readings must agree on a figure, and the page says nobody has checked it. Addresses, identity numbers and the names of family members stay out (ADR 0007).
- 2026-12-25: A reader can save or share a seat's result as a picture, on the website first. It carries only checked ECI results. Affidavit figures stay off it, because they are read by machine and a picture leaves their warning behind. It names Team Republic but prints no web address while the site is private. If the seat is vacant or a later bye-election filled it, the picture says so (ADR 0016).
- 2026-12-25: The website map shows where a party gained or lost vote share between two consecutive general elections, ahead of the other V2 ideas (ADR 0008). The phone app follows later.
- 2026-12-25: The website shows the MPs' photos and what the 39 winners of 2024 declared in their affidavits, read by AI the same way as the Assembly winners' (ADR 0007). Only the winners' affidavits are read, so a Lok Sabha page does not compare candidates.
- 2026-12-26: The next stretch of work is the website only. It starts with a seat's past results on Assembly pages, matched on the constituency number from 2011 on (ADR 0008).
- 2026-12-26: The website can search candidates by name. It does not say that two rows with the same name are one person (ADR 0017).
- 2026-12-26: The website ranks the MLAs elected in each general election by their result: four short boards, then every MLA in a table (ADR 0018).
- 2026-12-26: Every party gets a page with its whole record. The list is alphabetical, not a ranking (ADR 0020).
- 2026-12-26: The website gets a daily puzzle about places, not politics, to give people a light reason to come back (ADR 0022).
- 2026-12-26: Every general election gets a summary page on the website (ADR 0019).
- 2026-12-26: The website helps a voter find their constituency from their location, without the location leaving their device (ADR 0021).
- 2026-12-26: The website compares candidates of one Assembly constituency side by side, ahead of the other V2 ideas (ADR 0025).
- 2026-12-26: The website opens in Tamil for a first visit, whatever the browser's language, and names can be searched in Tamil letters (ADR 0023).
- 2026-12-26: Each district has a page. Every year on it is counted by today's districts, so years can be compared (ADR 0027).
- 2026-12-26: The election records leave out bye-elections and four seats whose printed voter numbers are not reliable; the page names those seats (ADR 0026).
- 2026-12-26: The voter guide says only what an official page says, and names that page. Its facts need checking again before each election (ADR 0028).
- 2026-12-26: The website draws its own map and serves its own fonts, to be fast on a cheap phone (ADR 0024).
- 2026-12-26: On a phone the top row holds search, language and a menu with every page; the leaderboard moved into that menu.
- 2026-12-27: **Tamil short names of parties** are used only to match what a reader types. No page shows them, because the Election Commission's reports do not print them (ADR 0023).
