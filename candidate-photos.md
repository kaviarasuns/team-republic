# Team Republic: Candidate photo sources and licences (India / Tamil Nadu)

*Researched 28 Nov 2026 (IST). Builds on `data-sources.md` and does not repeat it. In scope: TN assembly 2016/2021/2026, Lok Sabha 2019/2024, and TN local bodies (rural 2019, urban 2022). Every claim links to its source. Anything marked **[UNVERIFIED]** could not be confirmed from a primary page (blocked, JS-only, timed out, or only reported by a third party). This is not legal advice; get a lawyer to review before any commercial launch.*

## Summary table

| # | Source | Coverage | Format | Access | Licence / terms | Commercial OK? | Attribution needed | Confidence |
|---|---|---|---|---|---|---|---|---|
| 1 | ECI Affidavit portal (affidavit.eci.gov.in → photos on suvidha.eci.gov.in) | Every nominated candidate since 2019. Our sample: 60 of 60 photo URLs resolved (TN 2026, TN 2021, TN LS 2019). TN 2016 is not on the portal | JPEG, roughly 10–20 KB, low resolution | Public HTML listings; `robots.txt` allows all | No terms on the portal. eci.gov.in footer says "© Copyright Election Commission of India". The photos are **supplied by the candidates** (ECI letter 576/3/2015), so ECI is probably not the copyright owner | **Unclear.** No licence from ECI, and the photographer or candidate probably owns the copyright | Yes (cite ECI) | High (coverage), Low (terms) |
| 2 | TN CEO (elections.tn.gov.in) | No candidate photos found | n/a | n/a | Reproduction allowed without permission, **but** "Commercial use of web contents is prohibited without the written permission of the Department" | **No** without written permission | Yes | High (terms) |
| 3 | TN SEC (tnsec.tn.gov.in) | No candidate photos found for RLBE 2019 or ULBE 2022 listings | n/a | n/a | "may not be reproduced partially or fully, without due permission" | **No** without permission | Yes | Medium |
| 4 | Digital Sansad (sansad.in) Lok Sabha member photos | All sitting MPs. 18th LS: 39 TN members in the API | JPEG via `sansad.in/getFile/dms/fetch/<uuid>?source=dsp2` | Public JSON API used by the site | No copyright page found on sansad.in. The eparlib copyright page was unreachable **[UNVERIFIED]**. Lok Sabha Secretariat material is likely a "Government work" (s.2(k)(ii)) | **Unclear / likely No** without permission | Yes | Low |
| 5 | TN Legislative Assembly (assembly.tn.gov.in) | 17th Assembly (2026): 230 photo files for 234 seats; vacant seats use a placeholder | JPEG at `/17thassembly/members/NNN.jpg` | Public HTML table | "may be reproduced free of charge **after taking prior proper permission**" | **No** without permission (permission is free to ask for) | Yes ("source must be prominently acknowledged") | High |
| 6 | Wikimedia Commons via Wikidata P18 | TN MLAs 9–23% per assembly; TN MPs 36–41%; losing candidates and local-body candidates close to 0% (sampled, see Coverage) | JPEG/PNG, often high resolution; per-file licence metadata through the API | MediaWiki API (`imageinfo` + `extmetadata`); Wikidata data is CC0 | Per file. Sample of 89 files: CC BY-SA 4.0 (45), GODL-India (12), CC BY-SA 3.0 (8), CC BY 3.0 (6), PD (6), CC0 (5), CC BY 4.0 (5), CC BY 2.0 (1), none (1) | **Yes, per file**, if you follow each licence. Personality rights are not licensed | Yes, per file (77 of 89 say attribution is required) | High |
| 7 | Party websites (DMK, AIADMK, BJP, INC, PMK, NTK, TVK) | Leaders and some candidates | Varies | Mostly broken or JS-only | INC: "informational, non-commercial and personal use only". Others: no terms found or site unreachable | **No** (INC); unknown for the others | n/a | Low |
| 8 | MyNeta / ADR | Shows a photo on candidate pages (e.g. TN 2026), copied from ECI | JPEG on `myneta.info/images_candidate/...` | HTML | ADR terms: non-commercial only, no scraping (see `data-sources.md` §5). No clause specific to photos | **No** | Yes | High |
| 9 | PIB (pib.gov.in) photos | Ministers and office-holders at government events; few TN candidates | JPEG | Web | "may be reproduced free of charge and there is no need for any prior approval"; acknowledge the source; not derogatory or misleading; third-party material excluded | **Likely yes** for PIB-owned photos, but read §9 on GODL and personal data | Yes (prominent) | Medium |

---

## Per-source notes

### 1. ECI Affidavit portal / ENCORE / Suvidha (candidate photos)
- **What is there:** each candidate card on https://affidavit.eci.gov.in/ shows a photo hosted on Suvidha, e.g. `https://suvidha.eci.gov.in/ac/public/uploads2/candprofile/E34/2026/AC/S22/SKANI-2026-20260919051229.jpg`. Older elections use `uploads1/...` (2021) and `pc/public/uploads/candprofile/2019/PC/S22/...` (LS 2019). File names often contain spaces, so URL-encode them.
- **Access changed since `data-sources.md`:** the portal returned HTTP 200 to plain requests on 28 Nov 2026 (it returned 403 in October). `https://affidavit.eci.gov.in/robots.txt` is `User-agent: * / Disallow:` (nothing disallowed). Listings can be fetched with `CandidateCustomFilter?election=<id>&electionType=<id>&states=S22&page=N`. The TN 2026 general election is `32-AC-GENERAL-3-60` (the filter shows "All 4610" nominations for TN), TN 2021 is `10-AC-GENERAL-3-16`, and LS 2019 is `1-PC-GENERAL-1-1`. Profile links are encrypted, single-use-looking tokens (`/show-profile/eyJpdiI6...`), so they are not stable IDs. We saw no CAPTCHA.
- **Terms:** the portal page has no terms, copyright or policy link. Its only notice is a disclaimer: "This is Computer generated report. The data is published dynamically based upon the current updated data by the returning officer, which is subject to change and is purely tentative." (https://affidavit.eci.gov.in/)
- **eci.gov.in:** the site is a JS app. Its bundle has routes for `/terms-and-conditions` (ECINET app terms, already quoted in `data-sources.md` §1) and `/website-policy/privacy-policy-r5/`. We found **no copyright or reproduction-policy route**. The footer reads: "Content Owned and Maintained by Election Commission of India | © Copyright Election Commission of India 2026" (from https://www.eci.gov.in/static/js/main.f31c1a48.js, the site's own bundle). **voters.eci.gov.in** is also a JS app, and we found no terms there **[UNVERIFIED]**.
- **Who took the photo:** ECI requires the candidate to supply it. ECI letter No. 576/3/2015 dated 16.03.2015, as reissued by CEO Telangana for LS 2019, says: "Candidates are required to submit their recent photograph (taken during the preceding period of 3 months before the date of notification)." Photos are "stamp size 2 cm.x2.5 cm … in white/off white background, with full face view". https://ceotelangana.nic.in/GE_2019/2366-Printing%20of%20Ballot%20Papers-Memo%20No.%202366.Elecs.D.2019.pdf. The ECI site also lists a 2017 instruction titled "List of contesting candidates in Form 7A/7B-displaying therein photographs of candidates against their names" (https://old.eci.gov.in/files/file/4333-...). We read only the title; the download needs an interactive step we did not complete **[UNVERIFIED content]**.
- **What that means:** the photo is usually a studio photo commissioned by the candidate. Under Copyright Act s.17(b) the person who commissions a photo "for valuable consideration" is the first owner. So the candidate (or the studio, by agreement) probably owns the copyright, not ECI, and ECI cannot license it to us anyway. Whether ECI's specification makes it a work made "under the direction or control of" Government (s.2(k)) is a legal question. See Legal.
- **Coverage check (28 Nov 2026):** we sampled 3 listing pages for TN 2026, 2 for TN 2021 and 1 for TN LS 2019, with 10 candidates each. All 60 had a photo URL, and all 60 returned HTTP 200 with a JPEG over 2 KB. Non-submission "shall NOT be a ground for rejection" (same letter), so a few candidates may have none. TN 2016 predates the portal (it opened 10 Mar 2019, per `data-sources.md` §4). Whether pre-2019 affidavit archives carry photos is **[UNVERIFIED]**.

### 2. TN CEO (elections.tn.gov.in)
- No candidate photo pages found. The "MLAs - TN Legislative Assembly 2026" page (https://www.elections.tn.gov.in/MLAs.aspx) links to year lists without photos. We found no Form 7A photo lists.
- Copyright policy, verbatim: "Material featured on this site may be produced free of charge in any format or media without requiring specific permission. … the permission to reproduce this material does not extend to any material on this site, which is explicitly identified as being the copyright of a third party. … **Commercial use of web contents is prohibited without the written permission of the Department.**" https://www.elections.tn.gov.in/copyright_policy.aspx
- This also affects the Form 20 PDFs in `data-sources.md` §3: commercial reuse of CEO TN web content needs written permission.

### 3. TN State Election Commission (tnsec.tn.gov.in)
- The candidate abstract page (https://tnsec.tn.gov.in/tnsec_static/abstract_information_about_candidate/abstract_information_about_candidate_t.php) links to nomination listings for Rural 2019, Rural 2021, Urban 2022 and the 2022 casual elections. The Rural 2019 listing (https://tnsec.tn.gov.in/nomination/project_main/nomination_view/) shows district counts without photos. A ward-level detail page returned 404, so whether photos appear deeper down is **[UNVERIFIED]**.
- Copyright, verbatim: "The contents of this website may not be reproduced partially or fully, without due permission from the Tamil Nadu State Election Commission. If referred to as a part of another publication, the source must be appropriately acknowledged." https://tnsec.tn.gov.in/tnsec_static/header_and_footer_related/copy_right_policy.php
- Hyperlinking is allowed: "We do not object to you linking directly to the information that is hosted on this website and no prior permission is required for the same." https://tnsec.tn.gov.in/tnsec_static/header_and_footer_related/hyper_linking_policy.php

### 4. Digital Sansad (sansad.in): Lok Sabha / Rajya Sabha member photos
- The member list is filled from a public JSON API, e.g. `https://sansad.in/api_ls/member?loksabha=18&sitting=1&locale=en&state=Tamil%20Nadu&page=1&size=3`. It returned `totalElements: 39` and an `imageUrl` per MP of the form `https://sansad.in/getFile/dms/fetch/<uuid>?source=dsp2`. **Caution:** the same response includes MPs' personal phone numbers, e-mail addresses and permanent addresses. Do not ingest or store those fields (see DPDP below).
- **Terms:** the sansad.in route manifest lists `/termsAndConditions` (it returned HTTP 500 to us) and `/help`, and no copyright or hyperlinking page. The guessed URLs `/ls/copyright-policy`, `/rs/copyright-policy`, `/ls/hyperlinking-policy` and `/ls/website-policies` all returned 404. The Parliament Digital Library copyright page (https://eparlib.sansad.in/help/copyright-policy.jsp) refused the connection, `eparlib.nic.in` does not resolve, and `rsdebate.nic.in/pages/copyright.jsp` now redirects to a debates page. The policy reported in `data-sources.md` §9 (non-commercial, research and news use; prior permission otherwise) therefore stays **[UNVERIFIED]**.
- Material made under the control of "any Legislature in India" is a Government work (s.2(k)(ii)), and Government is its first owner unless agreed otherwise (s.17(d)). Whether member photos are taken by the Secretariat or supplied by MPs is **[UNVERIFIED]**.
- Rajya Sabha (`sansad.in/rs/members`) failed to load for our fetcher **[UNVERIFIED]**. TN has 18 RS seats; RS is out of scope here.

### 5. TN Legislative Assembly (assembly.tn.gov.in)
- https://assembly.tn.gov.in/17thassembly/members.php is a 234-row table with a PHOTO column. Images are at `https://assembly.tn.gov.in/17thassembly/members/NNN.jpg`, with variants such as `NNN_new.jpg` and `cm.jpeg`, and vacant seats use `000.jpg`. Our fetch found 230 unique photo files and 3 uses of `000.jpg`. Whether older assemblies (16th, 15th) have similar pages is **[UNVERIFIED]**.
- Copyright, verbatim: "The contents published in this portal are primarily owned by the Legislative Assembly Secretariat. Material featured on this Portal maybe reproduced free of charge after taking prior proper permission from the respective Organisation / Department. However, the material has to be reproduced accurately and not to be used in a derogatory manner or in a misleading context … Wherever the material is being published or issued to others, the source must be prominently acknowledged. However, the permission to reproduce this material shall not extend to any material which is identified as being copyright of a third party." https://assembly.tn.gov.in/copyright.php
- This is the best official route for **sitting MLAs**. Ask the Secretariat in writing; reuse is free once permission is given.

### 6. Wikimedia Commons and Wikidata (P18)
- **Wikidata is CC0:** "All data in Wikidata has a CC0 license." (https://www.wikidata.org/wiki/Wikidata:Licensing). The P18 *value* (a file name) is CC0, but **the image itself carries its own Commons licence**.
- **Commons licence mix:** "Almost all images and other media on Wikimedia Commons are under some kind of free license (usually CC BY, CC BY-SA, or GFDL …) or in the public domain. Each media file has its licensing specified on its file description page." Reusers must, where the licence requires it, credit the author, identify the licence and keep ShareAlike on adaptations. "You do not need to obtain a specific statement of permission" for open-licensed files. https://commons.wikimedia.org/wiki/Commons:Reusing_content_outside_Wikimedia
- **Our sample:** we took the 89 distinct P18 files of TN MLAs and MPs linked from the English Wikipedia member lists of the 15th, 16th and 17th TN Assemblies and the TN sections of the 17th and 18th Lok Sabha. Licences: CC BY-SA 4.0 (45), GODL-India (12), CC BY-SA 3.0 (8), CC BY 3.0 (6), public domain (6), CC0 (5), CC BY 4.0 (5), CC BY 2.0 (1), none (1). `AttributionRequired` was true for 77. No file in the sample had a `Restrictions` value (no personality-rights tag).
- **Commons tags need checking:** the GODL-India files are mostly PIB photos ("This file or its source was published by Press Information Bureau on behalf of …"), plus one sourced only to the "Lok Sabha website". A "public domain" file of a TN minister was sourced from karur.nic.in, a state site. Commons itself notes GODL-India is for central-government works "(central government only, not state governments). (under discussion …)". https://commons.wikimedia.org/wiki/Commons:Copyright_rules_by_territory/India. Check each non-CC file by hand.
- **Credit line:** CC BY / BY-SA require "the name of the Original Author", "the title of the Work if supplied" and the licence/URI. In short, "reusers distributing files found at Wikimedia Commons must provide credit line with license and author". https://commons.wikimedia.org/wiki/Commons:Credit_line. Credit the **author** field, not the uploader, when they differ (Commons:Reusing content outside Wikimedia).
- **Personality rights:** the Commons template `{{Personality rights}}` says: "Although this work is freely licensed or in the public domain, the person(s) shown may have rights that legally restrict certain re-uses unless those depicted consent to such uses." (expanded from https://commons.wikimedia.org/wiki/Template:Personality_rights). Commons also notes: "The right of publicity is the right to control the commercial use of one's likeness. The most obvious example of this is in advertising." https://commons.wikimedia.org/wiki/Commons:Photographs_of_identifiable_people. The CC licences themselves say: "Moral rights, such as the right of integrity, are not licensed under this Public License, nor are publicity, privacy, and/or other similar personality rights" (CC BY-SA 4.0 §2(b)(1), https://creativecommons.org/licenses/by-sa/4.0/legalcode.en).
- **ShareAlike:** CC BY-SA applies to "Adapted Material", meaning material "translated, altered, arranged, transformed, or otherwise modified" (same legal code). Showing the photo unchanged next to our own text does not make the app an adaptation. If we crop or retouch, publish the cropped file under the same licence.
- **How to fetch licence metadata** (one call, up to 50 files):
  ```
  https://commons.wikimedia.org/w/api.php?action=query&format=json&formatversion=2
    &titles=File:Jothimani.jpg
    &prop=imageinfo&iiprop=extmetadata|url|sha1|size
    &iiextmetadatafilter=LicenseShortName|LicenseUrl|UsageTerms|Artist|Credit|AttributionRequired|Restrictions|Copyrighted
  ```
  The response for `File:Jothimani.jpg` gives `LicenseShortName: "CC BY-SA 4.0"`, `LicenseUrl: "https://creativecommons.org/licenses/by-sa/4.0"`, `AttributionRequired: "true"`, `Artist` (HTML), `Credit: "Own work"`, and `Restrictions: ""`. `Artist` and `Credit` are HTML; store both the raw and the stripped text. Get P18 in bulk from Wikidata (`wbgetentities` with `props=claims`, or SPARQL `?p wdt:P18 ?img`).
- **Rate limits on 28 Nov 2026:** the Wikidata Query Service was "Aggressively rate-limiting to 1 req / min" during an outage, and the Action APIs returned 429 under load. Build ingestion to be slow and resumable, and send a descriptive User-Agent as Wikimedia asks.

### 7. Party websites
- **INC** (https://www.inc.in/terms-conditions): the site's content, "including … pictures", is "the proprietary property of the INC or its licensors". Users get a licence "for your informational, non-commercial and personal use only" and "shall not copy, transmit or create derivative works of such material without express authorization". **Not usable commercially.**
- **NTK** (https://www.naamtamilar.org/): only a privacy policy; no copyright or reuse terms.
- **DMK** (dmk.in): JS-only, with no legal links in the HTML we received. **AIADMK** (aiadmk.org.in) and **BJP TN** (bjptn.com): TLS certificate errors. **BJP** (bjp.org): timed out. **PMK** (pmkparty.in): HTTP 530. **TVK** (tvk.family): JS-only page. All **[UNVERIFIED]**.
- Even where a party publishes photos, the party may not own them (press photographers, studios). Treat party sites as a **permission route** (ask the party or candidate for a headshot and a written licence), not as a source to scrape.

### 8. MyNeta / ADR (photos)
- Candidate pages show a photo, e.g. `https://myneta.info/images_candidate/TamilNadu2026/<sha1>.jpg` on https://myneta.info/TamilNadu2026/candidate.php?candidate_id=1148.
- ADR's disclaimer says: "All information on this website has been taken by ADR from the website of the Election Commission of India … and all the information is available in public domain." (same page). So the photos are ECI copies.
- ADR's terms have no photo-specific clause, but they cover all "material on this website": no commercial exploitation, no redistribution, no scraping without written consent (https://adrindia.org/content/adr-terms-use; see `data-sources.md` §5). **Not usable.** If ECI photos are needed, go to ECI directly.

### 9. PIB, GIGW boilerplate and GODL-India
- **PIB copyright policy**, verbatim: "Material featured on this website may be reproduced free of charge and there is no need for any prior approval for using the content. The permission to reproduce this material shall not extend to any third-party material. … The material must be reproduced accurately and not used in a derogatory manner or in a misleading context. Wherever the material is being published or issued to others, the source must be prominently acknowledged." https://pib.gov.in/Content/102_2_Copyright-Policy.aspx. PIB photos cover ministers and government events, which helps for ministers among TN MPs and MLAs and does little for ordinary candidates.
- **The shared boilerplate varies a lot:** many .gov.in sites reuse similar copyright text, but the operative sentence differs:
  - PIB: no permission needed.
  - TN CEO: no permission needed, but commercial use needs written permission.
  - TN Assembly: free "after taking prior proper permission".
  - TN SEC: "may not be reproduced … without due permission".

  Read each site's own page and never assume.
- **GODL-India covers images but excludes personal information.** "Data" includes "documents, facts, maps, images, charts, tables and figures". However, "The license does not cover the following kinds of data: a. Personal Information; … c. Names, crests, logos and other official symbols …; d. Data subject to other intellectual property rights". "Personal Information" means information that "is capable of identifying such person". https://odisha.data.gov.in/godl. A recognisable face is personal information, so **GODL does not clearly license candidate portraits**, even though Commons tags many PIB portraits as GODL-India. Rely on PIB's own copyright policy for PIB photos, not on GODL.

---

## Legal (brief, cited; not legal advice)

### Copyright Act 1957
Text from India Code / copyright.gov.in could not be fetched (403 / TLS error). Quotes are from the consolidated text on Indian Kanoon, https://indiankanoon.org/doc/1136195/, which includes the 2012 amendments.
- **Photographs are artistic works.** s.2(c)(i) covers "an engraving or a photograph, whether or not any such work possesses artistic quality". The author of a photograph is "the person taking the photograph" (s.2(d)(iv)).
- **First owner of a commissioned photo:** s.17(b): "in the case of a photograph taken … for valuable consideration at the instance of any person, such person shall, in the absence of any agreement to the contrary, be the first owner of the copyright therein". A candidate who pays a studio for a nomination photo therefore probably owns it.
- **Government works:** s.2(k): a work "made or published by or under the direction or control of— (i) the Government or any department of the Government; (ii) any Legislature in India; (iii) any Court, Tribunal or other judicial authority". s.17(d): "in the case of a Government work, Government shall, in the absence of any agreement to the contrary, be the first owner". s.17(dd) does the same for public undertakings. Official photos taken by PIB, the Lok Sabha Secretariat or the TN Assembly Secretariat are probably Government works. Candidate-supplied ECI photos probably are not, because the candidate made them and ECI only *published* them. This needs a legal opinion, because "published by or under the direction or control of" Government could be argued to cover them.
- **Term:** s.25 (photographs) was "Rep. by the Copyright (Amendment) Act, 2012 (27 of 2012) sec. 13 (w.e.f. 21-6-2012)". Photographs now follow s.22: life of the author plus "sixty years from the beginning of the calendar year next following the year in which the author dies". Government works last 60 years from first publication (s.28; the Indian Kanoon text oddly says "record", so check the official text). All in-scope photos (2016–2026) are in copyright.
- **Fair dealing, s.52(1)(a):** "a fair dealing with any work, not being a computer programme, for the purposes of— (i) private or personal use, including research; (ii) criticism or review …; (iii) the reporting of current events and current affairs". A permanent candidate directory is unlikely to count as "reporting of current events". Do not rely on fair dealing for a photo library **[interpretation]**.
- **s.52(1)(q)** covers Official Gazette matter, Acts with commentary, legislature-appointed committee reports and court judgments. It does **not** cover photographs on websites.

### DPDP Act 2023
Text from https://indiankanoon.org/doc/3510545/; the MeitY PDF returned 403.
- A face photo is "personal data" ("any data about an individual who is identifiable by or in relation to such data", s.2(t)).
- s.3(c)(ii): the Act does not apply to "personal data that is made or caused to be made publicly available by— (A) the Data Principal to whom such personal data relates; or (B) any other person who is under an obligation under any law for the time being in force in India to make such personal data publicly available." Illustration: "X, an individual, while blogging her views, has publicly made available her personal data on social media. In such case, the provisions of this Act shall not apply."
- **Application to photos:**
  - A photo the **candidate submitted for publication** (ECI ballot/affidavit portal, the candidate's own official pages) fits (A) or (B) best.
  - A **third-party photo** (a Wikimedia volunteer at a rally, a press photo) was not made public by the candidate, so the exemption is weaker. Without it we would need consent or a s.7 "legitimate use", and none of the listed uses is "public-interest information".
  - DPDP 2023 has **no journalistic exemption**.

  So copyright points towards Commons and the DPDP exemption points towards candidate-published photos. A lawyer should weigh this.
- **Commencement:** the DPDP Rules were notified on 13/14 Nov 2025 with phased commencement. Secondary sources say most data-fiduciary obligations start about 18 months later, around May 2027 (https://www.scconline.com/blog/post/2025/11/14/meity-notified-digital-personal-data-protection-rules-2025/). The section-by-section commencement is **[UNVERIFIED]**: the gazette was not read. Design for compliance now.
- `data-sources.md` already recommends not republishing addresses or phone numbers. The same applies to the Sansad API fields noted in §4.

### Personality and publicity rights (case law)
- **Titan Industries v Ramkumar Jewellers** (Delhi HC, 26 Apr 2012, CS(OS) 2662/2011): "A celebrity is defined as a famous or a well-known person. … The right to control commercial use of human identity is the right to publicity." It concerned use in **advertising** (jewellery hoardings using the Bachchans). https://indiankanoon.org/doc/181125261/
- **Shivaji Rao Gaikwad (Rajinikanth) v Varsha Productions** (Madras HC, 3 Feb 2015): "the personality right vests on those persons, who have attained the status of celebrity". It also says "A celebrity must be identifiable from defendant's unauthorized use." It concerned a **film title** using the actor's name, and the appeal was settled (https://indiankanoon.org/doc/145376810/). https://indiankanoon.org/doc/26058025/
- **Amitabh Bachchan v Rajat Nagi** (Delhi HC, 25 Nov 2022, CS(COMM) 819/2022): an interim injunction against "unauthorized use of his celebrity status to promote their own goods and services". https://indiankanoon.org/doc/23523817/
- **Anil Kapoor v Simply Life India** (Delhi HC, 20 Sep 2023, CS(COMM) 652/2023), with an explicit carve-out: "There can be no doubt that free speech in respect of a well-known person is protected in the form of right to information, news, satire, parody that is authentic, and also genuine criticism. However, when the same crosses a line, and results in tarnishment, blackening or jeopardises the individual's personality … it would be illegal." The injunction targeted merchandise, ringtones, GIFs and deepfakes. https://indiankanoon.org/doc/113724486/
- **Digital Collectibles v Galactus Funware** (Delhi HC, 26 Apr 2023, 2023:DHC:2796):
  - On public facts: "The information which is available in public domain cannot be owned by anybody, including the players themselves. … even if a third-party were to publish such information for commercial gain, no actionable right arises".
  - Quoting D.M. Entertainment v Baby Gift House (2010): "the over emphasis on a famous person's publicity rights can tend to chill the exercise of such invaluable democratic right … caricature, lampooning, parodies and the like … may not constitute infringement".
  - Note: Striker used player names, statistics and its *own* artwork, not photographs.

  https://indiankanoon.org/doc/97144838/
- **Politicians are covered:** **Konidala Pawan Kalyan v Ashok Kumar (John Doe)** (Delhi HC, 22 Dec 2025, CS(COMM) 1336/2025) protected the name, images and likeness of a plaintiff described as "a nationally recognized political leader currently serving as the Deputy Chief Minister of the State of Andhra Pradesh". The court also declined to act against links it found "neither derogatory nor obnoxious" where commercial gain was not evident, and accepted "fan account" disclaimers for fan pages. https://indiankanoon.org/doc/146173939/. A 2026 Delhi HC order for Raghav Chadha was seen only as a news-hosted PDF **[UNVERIFIED]**.
- **What this means for us:** Indian personality-rights cases target **commercial exploitation that implies endorsement or tarnishes the person** (ads, merchandise, deepfakes, impersonation). Showing a candidate's photo beside factual election information is close to the "right to information, news" carve-out in Anil Kapoor. Risk rises if photos appear in ads, paid promotions, shareable cards with slogans, or anything implying endorsement. No Indian case we found addresses a neutral election-information app **[interpretation]**.

### Election law
- The ECI ballot-photo direction (letter 576/3/2015, above) is about ballot papers. It grants no reuse right and imposes no restriction on third parties.
- Nothing we found in the Model Code of Conduct restricts a neutral publisher from showing candidate photos. The MCC binds parties, candidates and governments (`data-sources.md`, Legal). The s.126 silence period concerns "election matter"; a neutral candidate list with photos is probably not that, but avoid promotional framing in the 48-hour window **[interpretation; UNVERIFIED]**.

---

## Coverage estimate (TN, 28 Nov 2026)

| Election | Candidates (approx.) | ECI portal photo | Official legislature photo | Wikimedia (P18) | Notes |
|---|---|---|---|---|---|
| TN assembly 2026 | ~4,000 contesting (4,610 nominations listed; MyNeta analysed 3,992) | ~100% (30/30 sampled) | Winners: 230/234 files (TN Assembly site) | Winners ~9% (20 of 234 via the 17th Assembly list); losers ~0% | New MLAs have few Commons photos yet |
| TN assembly 2021 | ~3,860 (MyNeta) | ~100% (20/20 sampled) | Winners: older-assembly pages **[UNVERIFIED]** | Winners ~23% (53 of 234 via the 16th Assembly list); losers ~0% | |
| TN assembly 2016 | ~3,800 **[UNVERIFIED]** | Not on portal (pre-2019) | **[UNVERIFIED]** | Winners ~14% (32 of 234 via the 15th Assembly list) | Expect most 2016 candidates to have no usable photo |
| Lok Sabha 2019 (TN) | ~850 **[UNVERIFIED]** | ~100% (10/10 sampled) | Former MPs: sansad.in shows sitting members; ex-members **[UNVERIFIED]** | MPs ~41% (16 of 39) | |
| Lok Sabha 2024 (TN) | ~950 **[UNVERIFIED]** | Not sampled; expected ~100% | 39/39 via sansad.in API | MPs ~36% (14 of 39) | |
| Local bodies 2019 / 2022 | Tens of thousands of ward candidates | Not on ECI (TN SEC runs them) | None found | ~0% | Plan for no photos |

Method: ECI rows count photo URLs that returned HTTP 200 with a JPEG over 2 KB. Wikimedia rows count humans linked from the English Wikipedia member-list sections who have a Wikidata P18, divided by 234 seats (or 39). A separate Wikidata query found 939 people with "position held: Member of the Tamil Nadu Legislative Assembly" (Q24558764), of whom about 92 have P18 (about 10%). Term qualifiers are mostly missing, so Wikidata alone cannot tell you which assembly. "Losers ~0%" is an estimate: losing candidates rarely have Wikipedia articles.

**Bottom line:** only the ECI portal comes close to full coverage, and it is the source with the least clear licence. Licensed sources (Commons, or official sites after permission) cover winners only, and only partially.

---

## Recommendation

**Order of preference for each photo** (use the first one available that is cleared):
1. **Photo licensed directly by the candidate or party.** Ask candidates or parties to submit a headshot through a simple form with a written grant: non-exclusive, worldwide, commercial OK, the right to crop, and a statement that they own it or have the photographer's permission. This is the cleanest route on both copyright and DPDP (the photo is "made available" by the data principal), and it scales well around nomination time.
2. **Official legislature photo with written permission.** Write to the TN Assembly Secretariat (copyright page says free "after taking prior proper permission") for sitting MLAs, and to the Lok Sabha Secretariat for TN MPs. Store the permission letter.
3. **Wikimedia Commons file** with a licence on our allow-list: CC0, PD, CC BY 2.0/3.0/4.0, CC BY-SA 3.0/4.0. Review GODL-India and "PD" files by hand (§6, §9). Show the credit line. Skip files tagged `{{Personality rights}}` unless reviewed.
4. **PIB photo** for ministers, under PIB's copyright policy, with prominent acknowledgement.
5. **ECI affidavit portal photo.** Hold this back for a **non-commercial phase or after legal sign-off / written ECI or CEO-TN permission**. It has the best coverage, but no licence, and the copyright probably belongs to the candidate or photographer. If the lawyer clears it, prefer it during the election window, because the candidate submitted it for publication (DPDP s.3(c)(ii)). Alternatively, hotlink-free *display* with a link back to the ECI profile could be argued as lower risk; the lawyer should decide.
6. **Placeholder** (see below).

**Do not use:** MyNeta or ADR copies, TN CEO or TN SEC content (written permission needed), the INC site, and photos taken from news sites or social media.

**What to store for each photo** (one row per photo, kept separate from the candidate row):
- `candidate_id`, `election_id` (photo as of that election), `source` (enum: `candidate_grant`, `tnla`, `sansad`, `commons`, `pib`, `eci`), `source_page_url`, `file_url`, `retrieved_at`, `sha256`, `width`, `height`.
- `licence_code` (SPDX-style: `CC-BY-SA-4.0`, `CC0-1.0`, `GODL-India`, `PD-India`, `PIB-policy`, `permission-letter`, `none`), `licence_url`, `author_raw` (HTML as received) and `author_text`, `credit_text` (the rendered credit line), `attribution_required`, `share_alike`, `modified` (cropped or resized, yes/no), `restrictions` (e.g. `personality`).
- `commercial_ok` (`yes`, `no`, `unknown`), `review_status` (`auto`, `reviewed`, `rejected`), `reviewer`, `reviewed_at`, `permission_doc_ref` (link to the grant or letter).
- `takedown_status`, `takedown_ticket`, `superseded_by`.
- For Commons, fill these from `extmetadata` (§6) and re-check the licence every few months, because file pages can change.

**Display rules:**
- Show the credit on the profile (for example a small "Photo: <author>, CC BY-SA 4.0" line that opens the source) and on a global attributions page.
- Do not alter faces. Cropping and resizing are fine; mark `modified`.
- Never use photos in ads, push-notification art, or shareable "cards" with slogans. That is where personality-rights risk sits (Anil Kapoor, Pawan Kalyan).
- Show photos the same way for every candidate in a constituency. Missing photos should not make one candidate look worse.

**Fallback when there is no photo:**
- Use a **neutral initials avatar**: one or two letters from the stored name (Tamil when the UI is Tamil, English otherwise), on a single neutral grey, the same for every party. This matches the product doc's neutral colour rule.
- Do **not** use party symbols or party colours as the avatar. Symbols are official marks, GODL excludes "names, crests, logos", and a symbol-as-face puts parties ahead of people.
- Do **not** use AI-generated faces.
- Show the party and the symbol *name* as text beside the avatar.
- Give the empty state a short "No licensed photo yet" note with a link for candidates to submit one (route 1).

**Takedown and correction channel:**
- Add a "Report this photo" link on every profile and a published contact address (for example photos@<domain>). Commit to remove disputed photos within 72 hours (target 24 hours in an election week), and keep a log.
- The intake form should ask who you are (candidate, agent, photographer), which photo, and why (copyright, wrong person, outdated, privacy). Removal falls back to the initials avatar.
- This doubles as the DPDP grievance route once the Act's obligations commence. It also covers wrongly matched photos, a real risk with common Tamil names.

---

## Open questions
1. **ECI photos:** will ECI or CEO TN give written permission to republish affidavit-portal photos commercially? And do they agree that the copyright is the candidate's (s.17(b)) rather than ECI's (s.2(k), s.17(d))? Send a written query.
2. **TN Assembly and Lok Sabha Secretariat:** will they grant blanket permission for member photos, with what credit line, and does it cover past assemblies?
3. **DPDP:** does showing a third-party Commons photo of a candidate need consent once the Act's obligations commence, given there is no journalistic exemption? Does showing an ECI-published photo fall within s.3(c)(ii)(B), meaning ECI is "under an obligation under any law" to publish photos?
4. **GODL vs PIB:** are PIB portraits safe to use under PIB's own policy even though GODL excludes personal information?
5. **Sansad copyright policy:** the eparlib and sansad.in policy pages were unreachable. What does the current policy say about member photos?
6. **Older elections:** do TN 2016 candidate photos exist anywhere usable (the pre-2019 ECI archive, or older TN Assembly member pages)?
7. **TN SEC local bodies:** are there candidate photos on ward-level nomination pages (one page returned 404)? Even if there are, permission is required.
8. **Party sites:** most were down or JS-only. Do DMK, AIADMK, BJP TN, PMK, NTK and TVK publish media kits or photo terms? Can parties issue a blanket headshot licence for their candidates?
9. **Hotlinking:** is linking or embedding the ECI image URL (not copying it) materially lower risk under Indian law? Lawyer's call.
