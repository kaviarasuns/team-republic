# The voter guide says only what an official page says, and names that page

`/guide` answers twelve questions for someone who has never voted or was never told how it works.

- **Only official sources.** Every answer rests on pages of the Election Commission, the Tamil Nadu Chief Electoral Officer, the Tamil Nadu Assembly or India Code, listed under it. A fact we could not open there is left out, even if it is widely known: that the leader of the majority is invited to form the government, that phones are banned inside the polling station, and how long the winner of a bye-election serves. A test keeps the source addresses on those hosts.
- **One date for the whole page.** `CHECKED_ON` is shown at the top. It moves only when every answer has been read against its sources again, so an edit to one answer does not make the others look fresh.
- **Laws and forms age.** The list of accepted identity cards is reissued for each election, so the page says which election the list is from. The Delimitation Act, 2026 will change the number of seats and which are reserved. The guide's numbers, 234, 44, 2, 39 and 118, must be checked when its orders come out.
- **One page, every answer open.** Each answer has its own address, such as `/guide#nota`. Nothing is folded, so the page can be read from top to bottom, searched and printed, and a link always lands on visible text.
- **The text is not in `i18n.ts`.** That file loads on every page, and the guide is about 12 kB compressed. Each language has its own module in `apps/web/src/guide`, imported by the route alone. Both load together, so changing the language needs no request and keeps the reader's place. A test checks that both languages have the same numbers, sites, lists and steps.
- **Two to five sentences.** A test holds each answer to that, leaving out the list of cards and the steps in the polling station.
- **"What is this?" only where people get stuck.** It is beside NOTA in a result, a reserved seat's label, the directory once SC or ST is chosen, a vacant seat's notice and the affidavit. The Vacant tag in long lists has none: it would repeat on many rows, and those rows are links already.
