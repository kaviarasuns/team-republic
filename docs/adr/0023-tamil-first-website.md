# The website opens in Tamil and understands names typed in Tamil letters

Our first readers are everyday voters in Tamil Nadu. The website opened in English, headed its pages with ECI's long English report titles, and found a candidate only by the English spelling.

- **Tamil by default.** A first visit opens in Tamil. A choice made with the language button is stored and always wins, also for people who chose English before. The button stays at the top of every page and names the other language in its own letters.
- **The browser's language is ignored.** Many phones in Tamil Nadu are set to English, so that setting does not show that the owner prefers English. Following it would give English to many of the people we want to reach.
- **One place decides.** `apps/web/index.html` sets `lang` before anything is drawn, and the app starts in the language of the page. A screen reader never starts with the wrong voice.
- **Short election titles.** Headings say "தமிழ்நாடு சட்டமன்றத் தேர்தல் 2026" or "Tamil Nadu Assembly election 2026", made from the house, the kind and the year. Source links keep the report's own title, because it names the document they open.
- **Reservation tags** are எஸ்.சி. and எஸ்.டி. in Tamil. A long constituency name now goes on to a second line; it used to be cut off.
- **Names of people and parties stay in English letters** (ADR 0005). We do not transliterate them, on the page or in the database.
- **The phone app** still opens in English.

## Searching in Tamil letters

A Tamil letter stands for several English ones: க is k, g or c, and ECI drops or doubles letters freely. `packages/contracts/src/tamil-spelling.ts` turns a Tamil word into a pattern of the English spellings it can have, and compares it with the simplified spelling that is already stored (ADR 0017). Only the reader's own words are turned into a pattern, so nothing transliterated is shown or saved. A Tamil initial such as மு or எஸ் matches a letter that stands alone. English queries take the same path as before.

- **What it finds.** We typed the names of 220 stored winners in Tamil, picked without choosing, from 1967 to 2026. The rules were tuned on the first 120, where 114 came up on the first page by name, by name with initials, or by name with the constituency. For the other 100, tried once with the rules fixed, it was 96: 76 by the name alone, and 92 with initials. 1,050 English searches gave the same results in the same order as before.
- **What it misses.** Names whose English spelling does not follow the sound (Shahjahan, Lawrence), and misprints in ECI's files. A word longer than 24 letters, or one with no firm consonant, such as ஐயா on its own, is not looked up by sound: it would match thousands of names or slow the search down. When nothing matches, the page suggests English letters.
- **Too many matches.** A pattern is looser than an English spelling, so a common name needs an initial or the constituency. The page says so above the list.
- **Lists on the website** (parties, MPs, the leaderboard and the candidate picker) use the same rules in the browser. `apps/web/src/lib/tamil-search.ts` also knows the everyday Tamil short names of 22 parties, such as திமுக and அதிமுக, and five words that Tamil spells its own way (Congress, Communist, Marxist, League, Bahujan). They are only compared with what the reader types; no page shows them.

We rejected a stored Tamil spelling of every name: it would be a transliteration, and it would miss everyone who spells the name differently. Tamil names printed by the government are the better source; `data-sources.md` says what exists.
