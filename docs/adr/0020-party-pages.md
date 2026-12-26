# A party page adds up ECI's results and claims nothing about the party

The website lists every party in the stored results (`/parties`) and has a page for each (`/parties/$partyId`): seats and votes in every general election since 1967, its results by constituency, and the seats it won most often.

- **Identity is ADR 0004's.** A page is one row of `party`. Nothing is merged or linked beyond the lists in `party-identity.ts`, and the pages say so, with the three AIADMK entries of the 1989 Assembly report as the example. The other abbreviations in those lists are shown and searched, so "AIADMK" finds ADMK.
- **Order of the list.** Parties that won a seat in a general election come first, then the rest, each from A to Z by abbreviation. The page states the order. Sorting by seats or votes would be a ranking.
- **Two shares, both named.** The share of all votes divides by every vote in the state, the other by the votes in the seats the party contested. Both count NOTA as everywhere else (`result-math.ts`). An alliance that gives the party more or fewer seats can move the first one by itself, without any voter changing sides, and the page says so.
- **A gap is not 0%.** A row runs from the party's first to its last general election in that house. An election between them without candidates shows a dash in the chart and words in the table. A share too small for two decimals reads "< 0.01%".
- **Seats without a result are not counted.** The 2016 Assembly report has 232 seats, and the page says that two are missing.
- **A seat counts once.** The 1967 report prints two DMK candidates in Panamarathupatti. Both have their votes counted, in one seat contested.
- **Seats won most often** match on the constituency number, for general elections on today's boundaries only (Assembly from 2011, Lok Sabha from 2009). The 1976 and 2008 delimitations are never crossed.
- **Bye-elections** are listed on their own and are not in any total. A few parties contested nothing else.
- **Symbol.** Shown only when the party's latest general election report prints the same symbol for all its candidates, with the year. Reports up to 2016 mostly print none, and a symbol is never inferred from an older or newer election.
- **Independents** have no page, because they are not a party. The list says so and links to the candidate search.
- **Colour.** All bars are the same grey. Both charts of a page share one scale, so Assembly and Lok Sabha shares can be compared.
- **Speed.** There is no new index or table. On the full data and a laptop, `ListParties` answers in 30 to 110 ms and `GetParty` in under 60 ms for every party.
