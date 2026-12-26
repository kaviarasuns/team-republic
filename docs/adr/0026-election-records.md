# The records page shows twelve facts, each from one election

`/records` lists election records since 1967, for the Assembly and for the Lok Sabha seats in Tamil Nadu. Each record has a big number, its place and year, the next places, its source, and a text to share.

- **Which records.** Closest win, most candidates, largest margin, smallest share that won, youngest and oldest winner, highest and lowest turnout, highest share for NOTA, most women elected, seats won by a different party every time, and seats won by the same party every time. Both houses have the same twelve, also when the answer is none.
- **Results only.** Nothing comes from affidavits. The page says what happened, without praise or blame. The Tamil title is "தேர்தல் உச்சங்கள்" (extremes), because "சாதனை" means an achievement.
- **General elections only.** We do not hold every bye-election, so a bye-election record could be wrong. The page says so.
- **No person across elections.** A record is about one winner in one election. The same name in two rows is not called the same person (ADR 0017). The shared text names no person.
- **Places.** Order uses the exact counts, not the rounded percentages. Equal results share a place, and everyone tied for the fifth place is listed.
- **Margins in votes.** "Won by 1 vote" is easier to grasp than a percentage. The page says that bigger constituencies can have larger margins.
- **Turnout.** Same definition as ADR 0019. Four Assembly seats are left out and named: Perambalur 1971, Ilayangudi 1971, Thondamuthur 1989 and Valangiman 1989. Their reports print as many voters who voted as electors, or more. The first three are stored without electors. Valangiman is stored with them, so `records.ts` names it.
- **Women.** Counted as each report marks its candidates. The 1971 reports mark no women, so 1971 is left out instead of shown as 0. A few old marks are wrong, and the page says so.
- **Parties.** Only elections on today's boundaries are compared (ADR 0008), because the same number was another place before. A seat without a result in one of those reports is left out and named.
- **One endpoint.** `GetRecords` ranks in the API and sends only the rows shown: 77 KB for the Assembly instead of every result since 1967. It took about 0.1 to 0.2 seconds on a laptop and is not cached.
- **Addresses.** Each record opens at its own address, such as `/records?house=lok_sabha#closest-win`. The shared text has no address while the website is private (ADR 0016).

Most votes for one candidate and highest share were left out: they are on the leaderboard for each election (ADR 0018).
