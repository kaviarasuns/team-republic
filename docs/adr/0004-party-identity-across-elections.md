# Parties are identified by a key, not by ECI's abbreviation

ECI has printed one party under two abbreviations and one abbreviation for two parties, so the abbreviation is what we show, not what identifies a party (`apps/api/src/ingest/party-identity.ts`, `party.key`). A party with an abbreviation is keyed `abbr:<ABBREVIATION>` in upper case ("MKat" and "MKAT" are one party). A bye-election party no list abbreviates is keyed `name:<normalised name>`. The prefixes keep the namespaces apart.

Changes are listed by hand from comparing the TN 2011, 2016, 2021 and 2026 lists, never guessed:

- Renamed (`RENAMED_ABBREVIATIONS`, stored under the later form; same full name in both lists): AIADMK in 2011 → ADMK from 2016; CPM in 2011/2016 → CPI(M) from 2021; AIPMK in 2016 → AINPMK in 2021; APEP in 2021 → APNP (2016 and 2026); VTK in 2016 → VATAK in 2021.
- Reused (`REUSED_ABBREVIATIONS`): MMKA is Makkal Manadu Katchi in 2011/2016 and Tamizhaga Murpokku Makkal Katchi in 2021/2026. The named party gets its own key; the other keeps the plain `abbr:` key; both show "MMKA".
- Spelling variants accepted as one party: AIJMK (2011, 2016) and DMMK (2016, 2021, 2026).

The 1967–2001 reports (compared 2026-12-23) add:

- Renamed only under the same full name (`RENAMED_WITH_NAME`): ADK "All India Anna Dravida Munnetra Kazhagam" (1977–1991) → ADMK, while ADK from 2011 is Anna Dravidar Kazhagam; FBL → AIFB; HMS (1977) → ABHM; TNC (1984) → TNC(K); LJNSP (2001) → LJP.
- Reused: MUL is Indian Union Muslim League in 1971, Muslim League in 1989 and 1991, and Muslim League Kerala State Committee in 2001; SAP is Social Action Party in 1996 and Samata Party later; SHS is Akhil Bhartiya Shivsena - Rashtrawadi in 1996; TMK is Thayaka Marumalarchi Kazhagam in 1991.
- 1996 prints "XXX" as the name of 13 parties. Their name is stored as null, under a key of their own (`abbr:<ABBREVIATION>/name-not-printed`), even where a later list names the same abbreviation.
- Left apart because the reports do not show they are one party: the 1980 INC(I) and INC, the 1989 ADK(JL) and ADK(JR) factions and ADMK, JNP and JP, SSP and SOP, IFT and IFTP, and the Muslim League names (MUL, IML, TMUL, IUML).

The 2006 report (compared 2026-12-23) adds one reused abbreviation, IJP: All India Justice Party in 1991 and Indian Justice Party in 2006, which gets its own key. It cuts the name of VCK to "Viduthalai Chiruthaigal Katch", accepted as a spelling variant.

The 1967–2004 Lok Sabha reports (compared 2026-12-25 with each other and with every Assembly list) add:

- Renamed: TMM (1989, 1991) → THMM (1999), both "Tharasu Makkal Mandram". "JNP (JP)" (1989) is JNP(JP) of 1980 with a space.
- Reused: KDC is Kamaraj Desiya Congress in 1989 and Kamarajar Deseeya Congress in 2021 and 2026. The names mean the same, but no report links two parties 32 years apart, so the older one gets its own key.
- SSP is "Sanghata Socialist Party" in the 1967 Assembly report and "Samyukta Socialist Party" in the Lok Sabha report of the same month. Both list it as a national party, right after PSP, so it is one party under two translations.
- TMK "Thayaga Marumalrchi Kazhagam" (1991 Lok Sabha) is the Thayaka Marumalarchi Kazhagam of the 1991 Assembly report.
- Misspelt or cut names accepted as variants: "Cummunist", "Bharatiya Jana Sang", "Kazhagamq", "Mummetra", "Jutice", "Natioanl", "Conress", "Fornt", "Pary", "Mandaram", "Peples", "Mahabharath", "(Org)" for "(Organisation)", "Forward Block", and CPI(ML)(L) cut to "(Liberati". A name on this list never replaces a good one, and a good one replaces it whatever the year; otherwise "Janata Pary (JP)" of 1989 would rename the Janata Party (JP) of 1980.
- Left apart because the reports do not show they are one party: JNP(S) and JNP(SR) in 1980, TLJ and THMM of 1998 and 1999 and the unnamed TLJ and THMM of the 1996 Assembly report, BMC likewise, and MHA (1991) and MELPHC (1996).

Any other key that arrives with a different full name stops the import (`checkSameParty`), so a new change is found instead of two parties merging. An existing party keeps the name and source it was first stored with: the 2026 list prints names in another case ("Communist Party Of India (marxist)"), and overwriting would change how earlier elections show the party. The exception is a party stored only from reports up to 2006 (`LAST_OLD_REPORT_YEAR`): a later election replaces its name and source, so that DMK is not shown as the 1967 report's "DRAVIDA MUNITRA KAZHAGAM" or VCK under its cut-off 2006 name when elections are loaded oldest first. A party no candidacy names any more (say, one now mapped by `RENAMED_ABBREVIATIONS` to another key) is deleted.
