# Election symbol drawings come from ECI's 2019 handbook

`apps/api/src/symbols/import-eci.ts` cuts the symbol drawings out of ECI's "Political Parties and Election Symbols" (position as on 01.04.2019; https://old.eci.gov.in/files/file/10381-political-parties-and-election-symbols/, sha256 `9815d05c04aef9b82b619f67e49de3dd8ccb474788fc4669f4b23ab34dee1f62`): pages 120–133 for reserved and paragraph 10A/10B symbols, 134–151 for the 198 free symbols, each drawn above its name. Names were read off the pages and checked by eye; the drawings on one page swap "Tooth Paste" and its neighbour, while the list on page 117 does not.

- When two parties' symbols share a name (Kerala Congress (M) and AIADMK both have "Two Leaves"), the first listed wins, and Tamil Nadu and Puducherry come first.
- pdfjs hands a drawing that repeats only to the first page that paints it, so pages are read in file order; the list order only decides a shared name.
- Images are written as black ink whose opacity is the drawing's darkness, so they sit on any background; faint scan grey is dropped and the rest stretched. The longest side is 72 px: sharp in the directory's 24 × 20 px box on a 3x screen.
- Old drawings are replaced only after every page succeeds.
- The handbook download needs a one-time confirm link with a session cookie.
- The generated `apps/web/src/lib/party-symbols.gen.ts` keeps its "Generated … Do not edit" header with the source URL and hash; generated files are exempt from the comment ban.
