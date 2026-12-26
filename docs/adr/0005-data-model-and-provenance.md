# Every figure points at the file it was printed in, and nothing is joined by inference

The product's promise is that every number links to its government source. The schema (`apps/api/src/db/schema.ts`) follows from that:

- `source_document` is one file exactly as fetched, archived in object storage. Every stored figure points at one, plus the sheet and row, or the 1-based PDF page (null for a spreadsheet). Clients link to a page with `#page=N`.
- A constituency is one row per election, as that election's report prints it. No stored row joins the same seat across elections. When a page is read, seats are matched on the constituency number, only between elections on the same boundaries. `constituency_lineage` stays empty because there is no commercial-safe lineage source and links must not be guessed; `delimitation` stays empty until we hold the order document itself.
- A candidate is a person as named in one source row. No cross-election identity resolution in v1.
- A bye-election is its own election with `term_election_id` pointing at the general election whose term it falls in. Its winner replaces that election's winner for the same AC number as sitting member, so a result lists later bye-elections for the seat, oldest first. Bye-elections are never the default election.
- Vote share is computed against every vote line the file prints for the constituency, NOTA included (product doc). Total and margin are computed from candidate rows of the same document that the constituency's NOTA line cites.
- Names are stored as printed. A language form is null when the file lacks it; names are never transliterated or translated, and UI labels never translate data names.
- Side effects go through a transactional outbox: messages are enqueued inside the writer's transaction, and workers claim batches with `FOR UPDATE SKIP LOCKED`.
