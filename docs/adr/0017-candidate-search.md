# Candidate search matches the spelling loosely and never joins people

A voter often knows a person's name but not the seat. The website searches every stored candidate, in Assembly and Lok Sabha elections and bye-elections.

- **One row per election.** A row in the results is one candidate in one election. ECI gives no identifier for a person, and many candidates share a name, so the page never says that two rows are the same person (ADR 0005). It says so above the list.
- **Names are in English letters.** ECI's result files print candidates' names in English only, and we do not transliterate names (ADR 0005). On the website, a name can also be typed in Tamil letters (ADR 0023), and so can a constituency.
- **Loose spelling.** The same Tamil name is spelled in many ways: Karunanidhi and Karunanithi, Jayalalitha and Jayalalithaa. Both sides are compared without spaces and dots, without "h", with d as t, z as l, w as v, b as p, g as k, and with a repeated letter counted once. Vowels are not changed, so Elango does not find Ilango. Loose matches never come before names spelled as typed.
- **Words.** Every word must be in the name or start a word of the constituency's name, and at least one word of two letters or more must be in the candidate's name. A single letter is an initial and matches only a letter that stands alone.
- **Order.** Names with exactly the typed words first ("Vijay" before "Vijayakumar"), then names whose words start with them, then loose matches. Within each, the newest election, then winners, then by votes. The order does not depend on the party.
- **Fifty rows.** The page shows the first 50 and the full count, and suggests adding an initial or the constituency.
- **The simplified spelling is stored** in `candidate.name_key`, a column Postgres fills in itself, so an import needs no extra step. The rule is in `apps/api/src/db/name-key.ts`; changing it needs a migration. Every search still reads all 40,000 names, which took 20 ms for a typical search and 110 ms for the slowest one tried, so there is no index.
