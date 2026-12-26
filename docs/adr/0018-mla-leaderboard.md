# The MLA leaderboard ranks election results only

The website has a leaderboard of the MLAs elected in each Assembly general election since 1967: four short boards on top, and every MLA in a table below.

- **What it ranks.** Votes, vote share, and the margin over the runner-up in votes and as a share of all votes. These come from ECI's reports for every election. We hold no figures on an MLA's work in office, and the page says that it does not rank it.
- **What it does not rank.** Affidavit figures: they are read by machine, and the app does not rank people by money (ADR 0007).
- **General elections only.** A bye-election fills one seat, months or years later, so its winner has nobody to be ranked against. The page says so, and says that a person listed may no longer hold the seat. A seat that is vacant now carries the "Vacant" tag.
- **Places.** Order uses the exact vote counts, not the rounded percentages on screen. Equal results share a place. Place 1 is the top of the order chosen, so in "lowest first" it is the lowest.
- **The boards.** Largest margins and highest vote shares compare small and big constituencies fairly. Most votes does not, and says so. Closest wins is ranked in votes, because "won by 1 vote" says more than "won by less than 0.01%". A board opens the table in its own order, so both always agree.
- **No comparison between years.** Each year is its own ranking. Nobody is joined across elections (ADR 0005).
- **No new endpoint.** `GetElectionMap` already returns every winner of an election, so the ranking is done in the browser (`apps/web/src/lib/leaderboard.ts`).
- **Menu.** Five entries do not fit beside the name on a phone in Tamil, so candidate search and the leaderboard are icons there.

Four layouts were tried with real data. The boards and the table were combined; one row per year, and one dot per MLA, were dropped.
