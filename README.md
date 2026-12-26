# Team Republic

Politically neutral election and candidate information app, starting with Tamil Nadu.

- `product-doc.md`: vision, personas, features, decisions, open questions (source of truth)
- `data-sources.md`: researched data sources, licences, MVP data strategy

Workflow: update decisions in `product-doc.md` and commit each change with a clear message. Coding agents should read both docs before starting work.

## Layout

| Path | What |
| --- | --- |
| `packages/contracts` | Effect Schema domain types, typed errors, RPC definitions |
| `packages/client` | Effect RPC client, `@effect/atom-react` atoms, Tamil/English UI labels |
| `apps/api` | Node API: Effect RPC (`/rpc`), public HttpApi (`/health`, `/openapi.json`), Better Auth (`/api/auth/*`), outbox worker, ingestion scripts |
| `apps/web` | React + Vite + TanStack Router + Tailwind 4 |
| `apps/mobile` | Expo + Expo Router + uniwind + Legend List |

## Run locally

Requires Node 24.22.1 (`.node-version`; `fnm use` picks it up), pnpm via corepack, and Docker.

First run:

```sh
corepack enable
pnpm install
cp .env.example .env
docker compose up -d --wait     # Postgres 18 + SeaweedFS (S3-compatible)
pnpm db:migrate                 # apply drizzle migrations
pnpm db:seed                    # load TN Assembly results from ECI (see "Results data"; downloads are cached in .cache/)
```

Every day:

```sh
pnpm dev                        # starts Docker, applies migrations, runs API + web
pnpm dev:mobile                 # Expo, in a second terminal (press i / a / w)
```

| URL | What |
| --- | --- |
| https://team-republic.localhost | Web app. `/rpc`, `/api/*` and `/health` are proxied to the API, so the browser stays on one origin |
| https://api.team-republic.localhost | API directly (`/health`, `/openapi.json`) |
| http://localhost:4000 | API on its fixed port, for the mobile app and scripts |

The `.localhost` URLs come from [portless](https://github.com/vercel-labs/portless). The first run asks for `sudo` once to start its HTTPS proxy on port 443 and trust its local CA. Use `PORTLESS=0 pnpm dev` to skip it; the web app then runs on http://localhost:5173.

`pnpm db:reset` deletes the Docker volumes, then migrates and seeds again.

On a physical phone `localhost` is the phone itself. Install Expo Go, then use one of these:

- **USB (Android):** `adb reverse tcp:4000 tcp:4000 && adb reverse tcp:8081 tcp:8081`, then `pnpm dev:mobile --localhost` and press `a`.
- **Same Wi-Fi or Tailscale:** set `EXPO_PUBLIC_API_URL=http://<your-computer-IP>:4000` in `apps/mobile/.env.local`, then run `REACT_NATIVE_PACKAGER_HOSTNAME=<your-computer-IP> npx expo start` in `apps/mobile` and scan the QR code. The computer's firewall must allow ports 4000 and 8081.

The Android emulator uses `http://10.0.2.2:4000`.

### Android beta build

`pnpm --filter @team-republic/mobile build:apk` builds a signed APK in `apps/mobile/dist/` that installs without Expo Go or an app store. It needs JDK 17, the Android SDK (platform 37, build-tools 37.0.0, NDK 27.1.12297006, CMake 3.22.1) and these variables:

| Variable | What |
| --- | --- |
| `EXPO_PUBLIC_API_URL` | The `https` address of the API. It is fixed into the app at build time |
| `JAVA_HOME`, `ANDROID_HOME` | Where the JDK and the SDK are |
| `ANDROID_KEYSTORE`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS` | The signing key. Never commit it, and keep a copy: a phone only accepts an update signed with the same key |
| `ANDROID_ARCHITECTURES` | Optional. Defaults to `armeabi-v7a,arm64-v8a`; add `x86_64` for the emulator |
| `ANDROID_BUILD_WORKERS` | Optional. How many Gradle tasks run at once, each of which can start a C++ compiler per core. Defaults to `2` |

The build runs at low priority and stops its Gradle process when it finishes. On a machine that also serves the live site, cap its memory too: `systemd-run --user --scope -p MemoryMax=8G pnpm --filter @team-republic/mobile build:apk`.

The app installs as `app.teamrepublic.beta`, so a later store version can have its own id and sit beside it. Raise `expo.android.versionCode` in `apps/mobile/app.json` for every build you hand out. The `android/` folder is generated each time, so change `app.json` instead of editing it.

Checks: `pnpm exec vp fmt --check`, `pnpm exec vp lint`, `pnpm -r typecheck`, `pnpm -r test`.

Schema changes: edit `apps/api/src/db/schema.ts`, then `pnpm --filter @team-republic/api db:generate`.

API image: `docker build -f apps/api/Dockerfile -t team-republic-api .`

## Results data

`pnpm db:seed` runs `pnpm --filter @team-republic/api ingest:tn`. With no arguments it loads every configured general election, oldest first, then every bye-election in poll order. Pass election ids to load only those, in the order given:

```sh
pnpm --filter @team-republic/api ingest:tn tn-ae-2016 tn-ae-2021
pnpm --filter @team-republic/api ingest:tn tn-be-2025-02-ac098   # its term election must be stored first
```

The configuration is `apps/api/src/ingest/elections.ts`. Every file is cross-checked before the database is written; a failed check or a rejected election (such as a bye-election whose term election is not stored) writes no database rows. Downloads already saved in `.cache/sources/` and files already archived in object storage stay, and a re-run reuses them. Re-running an election replaces its rows.

| Election | Id | ECI files | Stored |
| --- | --- | --- | --- |
| General 1967, 1971, 1977, 1980, 1984, 1989, 1991, 1996, 2001 | `tn-ae-<year>` | One text PDF each, `<year>.pdf` (old-site docids 3325–3338): its Detailed Results, Constituency Data Summary, Successful Candidates, Performance of Political Parties and Parties sections. Each figure cites its PDF page and line. One vote total per candidate (no postal split), no age or category, no NOTA, no district; reservation only from a printed "(SC)"/"(ST)" | 234 ACs each; 778, 748, 1,390, 1,029, 1,499, 3,046, 2,834, 5,017 and 1,860 candidates. ECI's own misprints are listed in `misprints` |
| General 2006 | `tn-ae-2006` | One text PDF, `2006.pdf` (old-site docid 3339): the same five sections as the older reports. General, postal and total votes, sex, age and category per candidate; electors from the seat's summary page. No NOTA, no district; reservation only from a printed "(SC)"/"(ST)" | 234 ACs, 2,586 candidates. ECI's own misprints are listed in `misprints` |
| General 2011 | `tn-ae-2011` | One text PDF, `2011.pdf` (old-site docid 3340): its Detailed Results, Successful Candidates and Parties sections, read with pdfjs-dist. Each figure cites its PDF page and line. No NOTA existed; no district, and reservation only from a printed "(SC)"/"(ST)" | 234 ACs, 2,748 candidates. Every candidate % and turnout % is recomputed and must match to 2 decimals |
| General 2016 | `tn-ae-2016` | Detailed Results, Successful Candidates, Parties (XLSX). The constituency summary is PDF only, so no district, and reservation only where the name prints "(SC)"/"(ST)" | 232 ACs, 3,728 candidates. 134 Aravakurichi and 174 Thanjavur were adjourned and polled in Nov 2016; the successful-candidates file leaves out 7 ACs (listed in `knownGaps`) |
| General 2021 | `tn-ae-2021` | Detailed Results, Successful Candidates, Parties, Constituency Summary (XLSX) | 234 ACs, 3,998 candidates |
| General 2026 | `tn-ae-2026` | same four reports | 234 ACs, 4,023 candidates |
| Bye 2023, 98 Erode (East) | `tn-be-2023-02-ac098` | one index card (XLSX) | 77 candidates |
| Bye 2024, 233 Vilavancode | `tn-be-2024-04-ac233` | index card | 10 candidates |
| Bye 2024, 75 Vikravandi | `tn-be-2024-07-ac075` | index card | 29 candidates |
| Bye 2025, 98 Erode (East) | `tn-be-2025-02-ac098` | index card | 46 candidates |
| Bye 2026, 35 Madurantakam | `tn-be-2026-10-ac035` | index card | 27 candidates |
| Bye 2026, 101 Dharapuram | `tn-be-2026-10-ac101` | index card | 22 candidates |

**Ids.** General elections are `tn-ae-<year>`. A bye-election is `tn-be-<yyyy>-<mm>-ac<nnn>`: the year and month of the poll and the three-digit AC number. The importer checks all three against the file, and ids sort in poll order.

**Bye-elections.** Each is its own election (`kind = 'bye'`) with one constituency, linked to the general election whose Assembly term it falls in (`election.term_election_id`). A constituency result lists the later bye-elections for the same AC number in the same term; the last winner replaces the general-election winner for the rest of the term, so in the current term that winner is the sitting MLA. Bye-elections are never the default election in lists or on the map, and the map's party seat totals count general elections only. The index card prints the full party name only: it is matched (ignoring case and spacing) against the XLSX parties lists of the term election and then the other configured general elections, newest first. A name no list has is stored by name alone, with no abbreviation.

**Parties across years.** A party is one row across elections, identified by `party.key` (`apps/api/src/ingest/party-identity.ts`), not by the printed abbreviation, because ECI's abbreviations are not stable. Comparing the 2011, 2016, 2021 and 2026 parties lists found, and the importer lists by hand:

- one party under two abbreviations, with the same full name in both lists: `AIADMK`→`ADMK`, `CPM`→`CPI(M)`, `AIPMK`→`AINPMK`, `APEP`→`APNP`, `VTK`→`VATAK`. Each is stored and shown under the later form. Case differences (`MKat`/`MKAT`) are one party.
- one abbreviation for two parties: `MMKA` is Makkal Manadu Katchi in 2011 and 2016 and Tamizhaga Murpokku Makkal Katchi from 2021. They are separate rows.

The 1967–2006 reports add more of both, including `ADK`, which is AIADMK until 1991 and Anna Dravidar Kazhagam from 2011; ADR 0004 lists them.

When a stored party and a new file share a key but the full names differ (beyond case, punctuation and two known spelling variants), the import stops and names the file to add to the lists. Nothing is joined by guesswork.

**Delimitation.** Every election keeps the constituency names and numbers its own report prints. Nothing is joined across the 1976 or 2008 delimitations. The map draws 2008 boundaries and shows Assembly general elections from 2011 and Lok Sabha elections from 2009 on. `apps/web/scripts/build-tn-boundaries.sh` builds both sets of shapes (ADR 0008).

**Fonts.** The website serves its own cut of Noto Sans Tamil. `apps/web/scripts/build-fonts.sh` rebuilds it and needs [uv](https://docs.astral.sh/uv/).

**Districts.** The results files print no district. `pnpm --filter @team-republic/api districts:tn` stores each AC's district (English and Tamil) from the TN Chief Electoral Officer's AC-wise electors page (roll of 06.01.2025, 38 districts) after cross-checking it (ADR 0013). Elections from 2011 on show today's district, and the directory groups seats by it. The same page gives those seats their Tamil names. Run it after `pnpm db:seed`; it checks the stored reservations, and re-running replaces the table. Pass `--refresh` to download the pages again.

**Lok Sabha.** The website names each current Assembly seat's MP and has a page for each of Tamil Nadu's 39 Lok Sabha constituencies (ADR 0014).

```sh
pnpm --filter @team-republic/api ingest:lok-sabha   # 2024 results, and votes by Assembly constituency
pnpm --filter @team-republic/api mps:check          # who holds each seat today, from Parliament's list; run weekly
```

Older elections, back to `tn-ls-1967`, are stored by name: `ingest:lok-sabha tn-ls-2019 tn-ls-2014 tn-ls-2009` and so on (`--help` lists them). Naming elections stores only those, so run the plain command too.

`ingest:lok-sabha bye-elections` stores the ten Lok Sabha bye-elections since 1967 that ECI publishes a result for. Run it after the general elections.

`pnpm --filter @team-republic/api lok-sabha-names:tn` gives the seats their Tamil names, from the TN Chief Electoral Officer's PC-wise electors page (ADR 0014). Run it after `districts:tn` and `ingest:lok-sabha`. Elections from 2009 on show them; older ones keep the printed English name.

`mps:check` needs the results first. Until it has run, the pages say the MP is not checked yet.

**Vacant Assembly seats.** `pnpm --filter @team-republic/api vacancies:check` marks the seats that the Assembly's members page lists as vacant (ADR 0015). It needs `tn-ae-2026` first. Run it weekly, with `mps:check`, and after storing a bye-election, which clears that seat's vacancy.

**Not loaded yet.**

- Assembly bye-elections before 2023. ECI's bye-election index covers 1996 onward (plus a 1952–1995 Excel file); only the TN index cards from 2023 on are configured.

## Candidate photos

Rules: `product-doc.md` (Candidate photos, decided 2026-11-30); research: `candidate-photos.md`, `eci-photos-legal.md`.

```sh
pnpm --filter @team-republic/api photos:eci        # ECI affidavit portal: photos + "View on ECI" links (Lok Sabha 2024, Assembly 2021 and 2026, bye-elections since 2023)
pnpm --filter @team-republic/api photos:commons    # Wikimedia Commons lead images of sitting MLAs
pnpm --filter @team-republic/api photos:add -- --candidacy <uuid> --file photo.jpg --source candidate_grant \
  --credit "Photo: supplied by the candidate" --source-page <https url> --licence permission-letter \
  --permission <link to the signed grant>
pnpm --filter @team-republic/api photos:reports -- list    # also: uphold|reject <report-id>, pending, approve|refuse <photo-id>
```

- Run the importers after `pnpm db:seed` and `pnpm --filter @team-republic/api ingest:lok-sabha`. Re-ingesting an election's results deletes its photos, so run them again afterwards. Downloads are cached in `.cache/photos/`; pass `--refresh` to fetch again. `photos:eci` writes a matching report to `.cache/photos/eci-report-<election>.json`.
- **ECI photos stay off by default.** They have no licence, so the API shows them only when `PHOTOS_ECI_ENABLED=true`. Set it in your local `.env` to see them. The private, team-only site has it on; never turn it on for a public site until product-doc open question 8 is settled.
- A constituency list shows photos for all its candidates or none. A candidate's own page shows their photo either way.
- "Report this photo" hides the photo at once. Importers keep reported photos hidden (by SHA-256) until staff reject the report.
- Commons files under GODL-India, PD-India or a personality-rights warning are stored but not shown until staff `approve` them. Files copied from ECI are rejected.

## Affidavit profiles

A candidate page shows assets, liabilities, education and criminal cases from the candidate's Form 26 affidavit on the ECI affidavit portal. Each figure links to the PDF and names its page. Never an address, phone number, PAN or signature.

```sh
pnpm --filter @team-republic/api photos:eci tn-ae-2026 --links-only       # first: links each candidacy to its ECI profile
pnpm --filter @team-republic/api affidavits:eci tn-ae-2026 --winners      # only the elected members
pnpm --filter @team-republic/api affidavits:eci tn-ls-2024 --winners      # only the 39 MPs elected in 2024
pnpm --filter @team-republic/api affidavits:eci tn-ae-2026 --sample 200   # a fixed spread, to measure the PDFs
pnpm --filter @team-republic/api affidavits:eci tn-ae-2026      # every linked candidacy (resumable)
pnpm --filter @team-republic/api affidavits:desk                # fill in and check the figures in the browser
pnpm --filter @team-republic/api affidavits:review -- queue     # also: show | set | add-case | clear-cases | verify
```

- Needs poppler (`apt install poppler-utils`, `brew install poppler`). `pdftotext` reads the text layer and `pdfimages` finds scanned pages, both locally. The importer sends no PDF or candidate data to any outside service and runs no OCR. The AI readings of the winners' scans did go to an outside service (ADR 0007).
- The sitting members are the winners of `tn-ae-2026`, except in the seats that voted again: run the same two commands for `tn-be-2026-10-ac035` and `tn-be-2026-10-ac101`.
- The importer archives each PDF in object storage with a `source_document` row and stores what it could read with `review_status = 'unreviewed'`. A figure it cannot read reliably stays null and shows as "not read yet", never as zero or "none". The reason goes into `.cache/affidavits/report-<election>.json`, with each PDF's kind (`digital`, `scanned_with_text`, `scanned`).
- Fields are read only from typed PDFs. A scanner app's OCR layer can misread digits and still look well formed, so it is not used. In a 214-PDF sample of TN 2026 (30 Nov 2026), 188 were scans with no text and 26 were scans with OCR text. None was typed, and neither were the 236 affidavits of the winners of TN 2026 and its two October 2026 bye-elections (23 Dec 2026), so for now every figure comes from staff through `affidavits:desk` (or `affidavits:review` on the command line). Staff-entered or verified rows are never overwritten by a re-import (`--reparse` re-reads cached PDFs; `--refresh` downloads again).
- `affidavits:desk` prints an address with a one-time key. The page shows the archived PDF next to the form, opened near the summary table (Part B). Amounts can be joined with `+`, and each field takes the page number on screen. Once all four parts are saved, the amounts must be typed a second time before the affidavit counts as verified.
- `affidavits:readings a.json b.json` loads separate AI readings of the scans. Only figures that two readings agree on are saved, as `origin = 'model'` and unreviewed. It never changes staff or verified rows, and `--dry-run` only counts. Both loaders find an affidavit by its number on the portal, which could be used again in another election, so name the election with `--election tn-ls-2024`. The desk lists these rows as "to check".
- `affidavits:details a.json b.json` loads the detailed pages (Part A) the same way, into `affidavit.details`: assets, loans and dues by family member, income by year, profession and contracts. It leaves the four headline fields alone. A re-import that replaces an affidavit row drops its details, so load them again afterwards.
- Criminal cases are stored and shown exactly as declared, each with its page. The app shows no case count (open question 6).
- ECI serves the PDF as a download, so most browsers ignore `#page=N`; the page number is also printed next to each figure.

## Data rules

Every stored figure references a `source_document` (the archived file, its URL and SHA-256) plus the sheet/row or page it was read from. Raw files are archived in object storage (SeaweedFS locally, S3 in production), never committed. MyNeta/ADR and TCPD Lok Dhaba data are not loaded. See `data-sources.md`.
