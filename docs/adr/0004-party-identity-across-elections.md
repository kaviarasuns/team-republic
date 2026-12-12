# Parties are identified by a key, not by ECI's abbreviation

ECI has printed one party under two abbreviations and one abbreviation for two parties, so the abbreviation is what we show, not what identifies a party (`apps/api/src/ingest/party-identity.ts`, `party.key`). A party with an abbreviation is keyed `abbr:<ABBREVIATION>` in upper case ("MKat" and "MKAT" are one party). A bye-election party no list abbreviates is keyed `name:<normalised name>`. The prefixes keep the namespaces apart.

Changes are listed by hand from comparing the TN 2011, 2016, 2021 and 2026 lists, never guessed:

- Renamed (`RENAMED_ABBREVIATIONS`, stored under the later form; same full name in both lists): AIADMK in 2011 → ADMK from 2016; CPM in 2011/2016 → CPI(M) from 2021; AIPMK in 2016 → AINPMK in 2021; APEP in 2021 → APNP (2016 and 2026); VTK in 2016 → VATAK in 2021.
- Reused (`REUSED_ABBREVIATIONS`): MMKA is Makkal Manadu Katchi in 2011/2016 and Tamizhaga Murpokku Makkal Katchi in 2021/2026. The named party gets its own key; the other keeps the plain `abbr:` key; both show "MMKA".
- Spelling variants accepted as one party: AIJMK (2011, 2016) and DMMK (2016, 2021, 2026).

Any other key that arrives with a different full name stops the import (`checkSameParty`), so a new change is found instead of two parties merging. An existing party keeps the name and source it was first stored with: the 2026 list prints names in another case ("Communist Party Of India (marxist)"), and overwriting would change how earlier elections show the party. A party no candidacy names any more (say, one now mapped by `RENAMED_ABBREVIATIONS` to another key) is deleted.
