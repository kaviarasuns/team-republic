# Team Republic: Can we show ECI affidavit-portal candidate photos?

*Researched 28 Nov 2026 (IST). Not legal advice; take this to a lawyer before launch.*

This builds on `candidate-photos.md` (§1 ECI and the Legal section), `data-sources.md` (Legal) and `product-doc.md` (Candidate photos; open questions 5 and 8), and does not repeat them. **[UNVERIFIED]** means we could not confirm it from a primary source. **[interpretation]** marks our own reasoning. Statute quotes come from the consolidated Copyright Act text at https://indiankanoon.org/doc/1136195/ (India Code was unreachable).

---

## Bottom line

- **No, not by default.** The photos almost certainly belong to the candidate (or the candidate's studio), not to ECI. Nobody has given us a licence, and ECI could not give one if asked. In 2023 Wikimedia Commons deleted an ECI affidavit photo on exactly this reasoning (§1).
- **Safest route to the same photos:** ask the candidate or party for a written grant (Option D). Ask ECI and the TN CEO for a no-objection letter in parallel (E). Until a photo is cleared, link to the ECI profile with no photo (C), and use Commons and the other licensed sources (F).
- **Interim option, only if the lawyer signs off:** show ECI photos for the *current* election only, between nomination and results, with credit, fast takedown, and no monetised surface (Option B). This has the best defences: fair dealing for "current affairs", the voter's right to know, and DPDP s.3(c)(ii). Do **not** keep a permanent ECI-photo archive (Option A).
- **Real exposure is modest but not zero.** The likely claim is a takedown demand or an injunction plus costs. In one Delhi HC photo case the court ordered ₹5 lakh costs even though the photos had already been taken down (§8). Criminal provisions exist (s.63) but are unlikely to be used against neutral, credited, fast-takedown use **[interpretation]**.
- **Confidence:** high that ECI does not own the copyright. Medium that Option B would survive a challenge. We found no Indian case on implied licence or fair dealing for photos that a candidate submitted to a government body.

---

## Decision options

Risk ratings are **[interpretation]**. Coverage figures come from `candidate-photos.md`.

| Option | What we do | Copyright risk | DPDP risk | Personality-rights risk | Coverage | Effort | Verdict |
|---|---|---|---|---|---|---|---|
| **A** | Show ECI photos for every election, permanently, with credit and a fast takedown | **Medium-high.** No licence. Fair dealing is weak for a permanent archive. Takedown does not wipe out past infringement | Low now. Low-medium after May 2027 for old or losing candidates (erasure requests) | Low, if neutral and never in ads | ~100% of candidates since 2019; none before 2019 | Low | **No** without a lawyer's opinion or a grant |
| **B** | Show ECI photos for the *current* election only, from nomination to results (plus a short grace period), then swap in a cleared photo or an initials avatar | **Medium-low.** The "current events and current affairs" defence and the right-to-know argument are at their strongest here. Still untested | Low (s.3(c)(ii); a live election) | Low | ~100% of current candidates, during the window only | Medium (window logic, swap job) | **Possible interim**, only after lawyer sign-off |
| **C** | Show no photo; link "View on ECI" to the candidate's affidavit page | **Very low.** A plain link is not reproduction **[interpretation]**. Profile URLs are encrypted tokens and may not stay stable | None | None | 0% photos; link only | Low | **Yes**, as the default fallback |
| **D** | The candidate, or the party on the candidate's behalf, signs a written grant covering their ECI photo, or sends a new one | **Very low**, if the signer owns the photo or has the studio's consent | Very low (consent, or s.3(c)(ii)(A)) | Very low (persona consent written in) | Unknown. Likely high for major-party candidates if parties sign one bulk grant **[UNVERIFIED]** | Medium-high (outreach, records) | **Yes. Primary route** |
| **E** | ECI or the CEO TN gives written permission | **Lower but not zero.** ECI can only clear its own rights; the candidate's copyright remains. Shows good faith and settles any s.2(k) claim | Low | Low | Same as A, if granted | Low effort to ask; slow, uncertain answer | **Ask now**, alongside D |
| **F** | No ECI photos. Commons, PIB, the TN Assembly (with permission) and candidate grants only | **Very low**, but exclude Commons files that were copied from ECI (§1) | Low-medium (third-party photos lack the s.3(c)(ii) cover) | Low | Winners 9–41%; losers ~0% | Medium | **Yes** (current v1 plan) |
| **G** | Combination: **D + E + C + F now**; add **B** for the next election only after the lawyer clears it; never A | Low overall | Low | Low | Grows with grants; ~100% in the window if B is cleared | Medium-high | **Recommended** |

---

## 1. Government work (s.2(k), s.17(d))

**Statute.** s.2(k): "'Government work' means a work which is made or published by or under the direction or control of— (i) the Government or any department of the Government; (ii) any Legislature in India; (iii) any Court, Tribunal or other judicial authority in India". s.17(d): "in the case of a Government work, Government shall, in the absence of any agreement to the contrary, be the first owner". https://indiankanoon.org/doc/1136195/

**Case law: *Agarwala Publishing House v Board of High School & Intermediate Education* (Allahabad HC, 19 Apr 1966).** The Board said question papers it commissioned were Government works. The court disagreed:
- "The word 'direction', used here in close conjunction with the word 'control' … must mean 'guidance' or 'instructions'. The Board no doubt asks the paper-setters to prepare the question papers … But the phrase 'under the direction or control of the Board' obviously suggests something more than a mere initial impetus of this kind and implies that the whole process of preparation must be directed by the Board."
- "It follows from this that the examination papers are not 'Government Work' … and consequently Proviso (d) to Section 17 cannot operate to confer ownership of the copyright in those papers on the Board or on the Government."
- "Simply by issuing a notification … the State Government could not arrogate to itself or to the Board a right which neither of them possessed under the law relating to copyright".

https://indiankanoon.org/doc/1183558/

**Applied to us [interpretation].** ECI sets the format of the photo (size, background, taken within the last 3 months). That is an instruction about specification, not direction of "the whole process of preparation". A studio photographer working for the candidate makes the photo. On *Agarwala*, the "made … under the direction or control" limb fails.

The "**published** by … Government" limb is the weaker point. Read literally, s.2(k) covers anything Government publishes. We found no case reading "published" so widely that a private work becomes Government property just because Government publishes it. *Agarwala*'s point that Government cannot take copyright it never had cuts against that reading. Ask the lawyer (Q1).

Even if the photo *were* a Government work, that would only mean ECI owns it. We would still need ECI's permission, and ECI publishes no reuse licence (§6).

**Wikimedia Commons practice.** Commons deleted an ECI affidavit photo on this ground: "**Deleted:** per nomination. The photos come from the affidavits that were filled out by the candidates. As such, they are not works by the Indian government and thus {{GODL-India}} cannot apply." (closing admin, 1 Jun 2023). https://commons.wikimedia.org/wiki/Commons:Deletion_requests/File:Mekapati_Vikram_Reddy1.jpg

Commons still hosts other suvidha.eci.gov.in photos that are wrongly tagged GODL-India, for example:
- https://commons.wikimedia.org/wiki/File:Navya_Haridas_(politician)_in_2024.jpg
- https://commons.wikimedia.org/wiki/File:ABDUL_AZIZ_(Indian_Politician).jpg

**Action for Option F:** reject any Commons file whose `source` points at `eci.gov.in` or `suvidha.eci.gov.in`, whatever its licence tag says.

**Copyright Office guidance:** we found none on s.2(k) **[UNVERIFIED]**; copyright.gov.in was unreachable in earlier research.

---

## 2. Commissioned photographs (s.17(b))

**Statute.** s.17(b): "in the case of a photograph taken … for valuable consideration at the instance of any person, such person shall, in the absence of any agreement to the contrary, be the first owner of the copyright therein". https://indiankanoon.org/doc/1136195/

**Cases:**
- ***The Cinema Resource Centre v Ganga Rudraiah*** (Madras HC Division Bench, 27 Aug 2026, O.S.A.(CAD) 17/2022) upheld a film producer's copyright in production stills taken by photographers he engaged. It applied *Lalgudi Jayaraman v Cleveland Cultural Alliance* ((2008) 4 LW 511), quoting "the payment of valuable consideration, by itself creates a copyright in favour of the person making payment, if the work in question is a photograph" and "The payment of valuable consideration is matter for persumption under law, in the absence of contract to contrary." https://indiankanoon.org/doc/141507651/ (the single-judge ruling: https://indiankanoon.org/doc/107210151/)
- ***Nanki Maggo Papneja v Mrs Flakes*** (District Judge (Commercial)-03, South Delhi, 29 Nov 2025, CS (Comm) 92/2020; a trial court, so not binding) tested the "agreement to the contrary" limb. The court held: "The words 'agreement to contrary' occurring in Section 17 (b) … referred to assignment of copyright as per Section 18 … no assignment … shall be valid unless it is in writing signed by the assignor". An unsigned email term was therefore not an agreement to the contrary, and the paying party owned the work. On this reading, a studio keeps copyright only under signed written terms. https://indiankanoon.org/doc/102433629/
- ***Kajal Aggarwal v VVD & Sons*** (Madras HC Division Bench) held that the commissioning producer owned an advertising film for the full statutory term, even though the contract ran for one year. https://indiankanoon.org/doc/154033807/

**Applied to ECI photos [interpretation].** A candidate who pays a studio for a nomination photo is presumptively the first owner. A photo taken free by a friend, a party worker or the candidate's own phone is owned by whoever took it. Those owners have not licensed anyone.

**Studio terms:** we found no source on whether Indian portrait studios' standard terms keep copyright **[UNVERIFIED]**. Most passport/stamp-photo studios work on oral, cash terms with no written terms, so s.17(b) would apply by default. Under *Nanki*, unsigned terms would not override it **[interpretation]**. Either way, the owner is never ECI and never us.

---

## 3. Implied licence

**Statute:**
- s.30: the owner "may grant any interest in the right by licence **in writing** by him or by his duly authorised agent".
- s.30A applies s.19 to licences "with any necessary adaptations". s.19(1): "No assignment … shall be valid unless it is in writing signed by the assignor". s.19(5): if no period is stated, "it shall be deemed to be five years". s.19(6): if no territory is stated, "it shall be presumed to extend within India".

https://indiankanoon.org/doc/1136195/

**Case law.** We found **no Indian judgment** deciding whether a person who gives a work to a government body for publication grants third parties an implied licence. Indian Kanoon searches for "implied licence" with s.30 returned nothing on point.

The closest authority cuts against an implied licence. In *Ganga Rudraiah* (Madras DB, Aug 2026): "mere knowledge of such possession or appreciation of the preservation work does not amount to assignment, licence or relinquishment of copyright. The defendants have not produced any agreement or other material to show that late Mr.Rudraiah or the plaintiffs had transferred, licensed or relinquished the copyright." https://indiankanoon.org/doc/141507651/

The Delhi HC reasoned the same way about personality rights in *Sourav Ganguly v Masha Sajdeh* (interim, 6 Nov 2026): licences for archival footage "concern the use of the archival footage and clearly exclude use of any personal rights. Therefore, such licenses cannot, by themselves, be construed as consent". We read this only in news reports (https://lawchakra.in/?p=327352) and did not read the order **[UNVERIFIED]**.

**[interpretation]**
- Any implied licence from submitting a photo to ECI most likely runs to ECI only. It would cover ballot papers, Form 7A, the affidavit portal and ECI's own apps, because that is the purpose the candidate knew about.
- Extending it to a commercial third party's permanent database would go beyond that purpose. The s.30 writing requirement makes a court less likely to imply a broad licence at all.
- ADR/MyNeta and media copying the photos shows a practice; it does not create a licence.

---

## 4. Fair dealing for current events and current affairs (s.52(1)(a)(iii))

**Statute.** "a fair dealing with any work … for the purposes of … (iii) the reporting of current events and current affairs". https://indiankanoon.org/doc/1136195/

**Cases:**
- ***Super Cassettes v Hamar Television*** (Delhi HC, 24 May 2010). Its summary of principles includes:
  - "(ii) It is a question of fact, degree, and at the end of the day overall impression carried by the court";
  - "(v) In ascertaining as to what would constitute reportage of 'current events' … Courts ought to adopt a liberal approach";
  - "(xi) The motive of the user shall play an important role";
  - "**(xii) Commercial use of copyrighted work cannot simplicitor make it unfair**";
  - "(xiii) … 'transformative use' may be deemed in certain situations as fair use".

  On the facts, the defence failed. https://indiankanoon.org/doc/543688/
- ***New Delhi Television v ICC Development*** (Delhi HC Division Bench, 11 Oct 2012). The court noted the single judge's reliance on *Media Works NZ v Sky*, where extracts "had to be used within 24 hours of the event in order for it to amount to a 'current event', and that too, only in a program that reported current events". It held that "news … would qualify to be a case of reporting if the broadcast is result oriented and not an analysis by way of review or comments". https://indiankanoon.org/doc/84812632/ (single judge: https://indiankanoon.org/doc/23480235/)
- ***ESPN Star Sports v Global Broadcast News*** (Delhi HC Division Bench, 26 Sep 2008) records the news broadcasters' submission: "Fair dealing is purely a question of fact and no order can possibly be made in relation to fair dealing, except after a full-dressed trial". It also records their reliance on Article 19(1)(a) for news reporting. We did not confirm the Bench's own holding on fair dealing **[UNVERIFIED]**. https://indiankanoon.org/doc/184944149/
- ***Akuate Internet v Star India*** (Delhi HC Division Bench, 30 Aug 2013) is about **facts**, not photos. Match facts in the public domain cannot be monopolised, "irrespective of whether the object of such third party is to publish such information for commercial gain or without any such motive". This helps our *data* (names, parties, results) but not the photos, which are works. https://indiankanoon.org/doc/66104323/
- ***Chancellor, Masters & Scholars of Univ. of Oxford v Rameshwari Photocopy*** (Delhi HC Division Bench, 9 Dec 2016) is a s.52(1)(i) education case. Fairness is judged by the "extent justified by the purpose". The useful lesson for us is that purpose matters more than commercial form. https://indiankanoon.org/doc/114459608/
- ***Civic Chandran v Ammini Amma*** (Kerala HC, 1996): we could not find the judgment on Indian Kanoon, so it is not quoted here **[UNVERIFIED]**.
- ***ICC v Idea Cellular***: not found **[UNVERIFIED]**.

**How long is something "current"? [interpretation]**
- No Indian court has set a time limit for current affairs. The 24-hour *Media Works* test was applied to sports footage under "current events", which is narrower than "current affairs".
- A live election, from notification to results, is plausibly a current affair throughout. Showing who is on the ballot is close to "result-oriented" reporting, not review.
- A permanent archive of 2019–2026 candidates is history, not current affairs. Fair dealing there is weak, which is why Option A fails and Option B is arguable.
- Commercial motive does not defeat fair dealing by itself (*Super Cassettes* xii). Monetising the photo itself (ads next to it, paid exports of it) would count against us (motive, factor xi).

---

## 5. Voters' right to know

- ***Union of India v ADR*** (SC, 2 May 2002): "The voter has the elementary right to know full particulars of a candidate … it is held that right to know about the candidate is a natural right flowing from the concept of democracy and is an integral part of Article 19(1)(a)". This passage is restated in *Public Interest Foundation*. https://indiankanoon.org/doc/6396968/
- ***PUCL v Union of India*** (SC, 13 Mar 2003) reaffirmed the right to know. https://indiankanoon.org/doc/15059075/
- ***Resurgence India v ECI*** (SC, 13 Sep 2013): "the citizen's right to know of the candidate who represents him in the Parliament will constitute an integral part of Article 19(1)(a)". https://indiankanoon.org/doc/77678068/
- ***Public Interest Foundation v UoI*** (SC Constitution Bench, 25 Sep 2018), para 116: directions to **candidates and parties**. "(iv) The concerned political party shall be obligated to put up on its website the aforesaid information … (v) The candidate as well as the concerned political party shall issue a declaration in the widely circulated newspapers … and also give wide publicity in the electronic media. When we say wide publicity, we mean that the same shall be done at least thrice after filing of the nomination papers." https://api.sci.gov.in/supremecourt/2011/36674/36674_2011_Judgement_25-Sep-2018.pdf
- ***Rambabu Singh Thakur v Sunil Arora*** (SC, 13 Feb 2020) added website, newspaper and social-media publication of criminal antecedents by parties. https://api.sci.gov.in/supremecourt/2018/44369/44369_2018_4_1501_20493_Judgement_13-Feb-2020.pdf
- ***Lok Prahari v UoI*** (SC, 16 Feb 2018; sources of income in Form 26) is listed at https://indiankanoon.org/doc/155665765/. We did not read it; we found nothing in it about photographs **[UNVERIFIED]**.

**What these give us [interpretation].** None of the judgments mentions photographs. All of them put duties on the State, ECI, candidates and parties to *disclose*; none grants a third party a right to reproduce copyright works. They help us in two ways:
1. They strengthen the "current affairs" and public-interest weighting in fair dealing. *Super Cassettes* (ix) says freedom of expression "includes the right to publish and receive information".
2. They make a court less likely to grant an *interim injunction* against neutral voter information.

They do not answer a damages claim. *Super Cassettes* (ix) adds that the courts' restraint "would, however, not necessarily protect the infringer in an action … for damages".

**RTI Act**
- s.4(3): "every information shall be disseminated widely and in such form and manner which is easily accessible to the public." This is a duty on public authorities; it grants no reuse licence.
- s.9 cuts the other way: a PIO "may reject a request … where such a request for providing access would involve an infringement of copyright subsisting in a person other than the State."

So the RTI Act itself recognises third-party copyright in material held by government. https://indiankanoon.org/doc/671631/

**NDSAP 2012** applies to "sharable non-sensitive data … generated using public funds" (copy at https://transdev.assam.gov.in/sites/default/files/menu/document/pndd_medhassu_in/ndsap-30jan2012.pdf; not checked against the gazette **[UNVERIFIED]**). Candidate photos are not generated with public funds and are personal, so NDSAP and GODL do not reach them. `candidate-photos.md` §9 already shows that GODL excludes personal information.

---

## 6. ECI and government policy

- **ECI:** we found no copyright, reproduction or hyperlink policy for eci.gov.in.
  - `/copyright-policy` and `/website-policy` return the empty JS shell.
  - The live bundle (https://www.eci.gov.in/static/js/main.f31c1a48.js) has only the footer "© Copyright Election Commission of India 2026". Its ECINET app terms say: "All content, including logos, UI design, and database structures, is the exclusive property of the ECI and is protected under Indian copyright laws."
  - The affidavit portal has no terms (https://affidavit.eci.gov.in/; checked again 28 Nov 2026).
- **CEO TN:** "Commercial use of web contents is prohibited without the written permission of the Department." https://www.elections.tn.gov.in/copyright_policy.aspx. This covers CEO TN's own site, not suvidha.eci.gov.in **[interpretation]**.
- **The common GIGW-style text** varies from site to site:
  - NITI Aayog: "Material featured on this Portal may be reproduced free of charge after taking proper permission by sending a mail to us. … the permission to reproduce this material shall not extend to any material which is identified as being copyright of a third party." https://www.niti.gov.in/copyright-policy
  - CEO Puducherry: "may be produced free of charge … without requiring specific permission … does not extend to any material … explicitly identified as being the copyright of a third party." https://ceopuducherry.py.gov.in/copyright_policy.php

  We did not find the GIGW 3.0 text itself **[UNVERIFIED]**. Every version excludes third-party material, and candidate photos are third-party material, so even a permissive ECI policy would not clear them **[interpretation]**.
- **ECI's own apps and partnerships:**
  - ECI's site says the Know Your Candidate app shows "information about the candidate's criminal antecedents" (same bundle). That ECI's KYC/ECINET shows photos was not confirmed from an ECI page **[UNVERIFIED]**.
  - Google's 2024 post: "We're collaborating with the Election Commission of India (ECI) to enable people to easily discover critical voting information … YouTube surfaces a variety of election information panels, including on … candidate information." It does not mention photos. https://blog.google/intl/en-in/company-news/outreach-initiatives/supporting-the-2024-indian-general-election/
  - We found no ECI statement or press release authorising third parties to reuse candidate photos **[UNVERIFIED that none exists]**.

---

## 7. Practice and precedent

What we can cite:
- **ADR/MyNeta** copies ECI photos (`candidate-photos.md` §8).
- **Wikimedia Commons** deletes ECI affidavit photos when challenged (§1), but some survive with wrong GODL tags.
- **Litigation:** we found no takedown, notice or lawsuit over republishing ECI candidate photos or affidavit material, and no challenge to ADR/MyNeta over that data. ADR's 2025 dispute with ECI's counsel concerned an affidavit put before the Supreme Court, not republication (https://www.adrindia.org/content/adr-refutes-allegation-of-giving-false-voter-affidavit-in-sc-hearing).

Not verified: whether The Hindu, Indian Express, NDTV, India Today or Google election panels show ECI portal photos, and how they credit them **[UNVERIFIED]**. We did not check outlet pages. Absence of litigation is not evidence of a licence **[interpretation]**.

---

## 8. Remedies and real exposure

**Statute**
- **s.51(a)(i):** infringement is doing, "without a licence granted by the owner", anything the owner has the exclusive right to do. For an artistic work that includes reproducing it, including storing it electronically, and communicating it to the public (s.14(c)).
- **s.55(1):** "injunction, damages, accounts and otherwise". The innocent-infringer limit applies only if the defendant "was not aware and had no reasonable ground for believing that copyright subsisted". After this research we cannot claim that.
- **s.63:** a person who "knowingly infringes" faces "imprisonment for a term which shall not be less than six months but which may extend to three years and with fine which shall not be less than fifty thousand rupees but which may extend to two lakh rupees". The court may go lower where the infringement "has not been made for gain in the course of trade or business".
- **s.64:** police (sub-inspector or above) may seize infringing copies without a warrant.

All at https://indiankanoon.org/doc/1136195/

**What real cases look like**
- ***Louis Vuitton v haute24.com*** (Delhi HC, 21 Aug 2024, CS(COMM) 874/2022). The defendants said the photos "have already been taken down". The court still issued an injunction and ordered "A sum of ₹5,00,000/-, as costs". **Takedown limits exposure but does not erase it.** https://livelaw.in/pdf_upload/59221082024sc8742022174554-557693.pdf
- ***Abhi Traders v Fashnear*** (Delhi HC, 28 Apr 2025, CS(COMM) 180/2024) ended in a permanent injunction against copying product photos; the plaintiff did not press its other reliefs. https://delhihighcourt.nic.in/app/showFileJudgment/ABL28042025SC1802024_134412.pdf
- We found no reported damages figure specific to portrait or headshot infringement in India **[UNVERIFIED]**.

**Likely claim against us [interpretation].** The most probable is a takedown demand from a candidate or rival who wants a photo removed, often as a lever in a wider dispute such as criminal-case display. After that comes a suit for injunction plus costs in Delhi or Madras HC. Damages would be small; the plaintiff would struggle to show loss from neutral use of a passport-style photo. Criminal complaints are possible in a heated election, which is the main reason to prefer D over A.

**IT Act s.79 safe harbour does not apply to us.**
- It covers "third party information … made available or hosted by" an intermediary, and only if the intermediary does not "(i) initiate the transmission, (ii) select the receiver … and (iii) select or modify the information". https://indiankanoon.org/doc/844026/
- *MySpace v Super Cassettes* (Delhi HC Division Bench, 23 Dec 2016) protects platforms for user uploads until they have "specific or actual knowledge". https://indiankanoon.org/doc/12972852/
- We pick, fetch, resize and publish the photos ourselves, so they are our content, not third-party information. **Confirmed: s.79 does not help** **[interpretation, high confidence]**.

---

## 9. DPDP status and privacy

**Commencement**
- The Act starts "on such date as the Central Government may, by notification … and different dates may be appointed for different provisions" (s.1(2), https://indiankanoon.org/doc/3510545/).
- PIB, 17 Nov 2025: "DPDP Rules notified on 14 November 2025" and "The Rules introduce an eighteen-month period for phased compliance." https://static.pib.gov.in/WriteReadData/specificdocs/documents/2025/nov/doc20251117695301.pdf
- Secondary sources say the gazette date is 13 Nov 2025 (G.S.R. 843(E)) and that data-fiduciary duties start **13 May 2027**. A Removal of Difficulties Order of Oct 2026 changed only wording in ss.9–10, not dates (https://dpdprules.org/timeline; https://www.mondaq.com/india/data-protection/1857872/). We did not read the gazette; the section-by-section dates are **[UNVERIFIED]**.

**s.3(c)(ii) scope [interpretation]**
- (A) covers data "made or caused to be made publicly available by the Data Principal". A candidate who submits a photo knowing ECI publishes it has "caused" it to be made public; that is the best fit.
- (B) covers a person "under an obligation under any law … to make such personal data publicly available". ECI publishes affidavits under its own instructions and Article 324, and whether that counts as "any law" is open (Q5).
- The exemption attaches to the *data*, so on its wording it should survive our republication. Commentators warn it may be read narrowly (`data-sources.md`, Legal).

**Archives**
- s.17(2)(b) exempts processing "necessary for research, archiving or statistical purposes if the personal data is not to be used to take any decision specific to a Data Principal and such processing is carried on in accordance with such standards as may be prescribed". This may cover past-election records; check the prescribed standards in the 2025 Rules **[UNVERIFIED]**.
- s.12(3) erasure applies to data processed on consent ("for the processing of which she has previously given consent"). It would bite on Option D grants: a candidate could withdraw consent later. Design for that.

**Privacy and the right to be forgotten**
- *Puttaswamy* (SC, 2017), Kaul J: such a right "cannot be exercised where the information/ data is necessary, for exercising the right of freedom of expression and information, for compliance with legal obligations, … for archiving purposes in the public interest, scientific or historical research purposes or statistical purposes". https://indiankanoon.org/doc/91938676/
- *Laksh Vir Singh Yadav v UoI* (Delhi HC, 29 May 2026, 2026:DHC:4891) recognised the right to be forgotten as part of Article 21 privacy. It was about masking judicial records for people who were acquitted or only incidentally named; we did not read the judgment (https://www.verdictum.in/delhi-high-court/laksh-vir-singh-yadav-v-union-of-india-connected-matters-2026dhc4891-1615077) **[UNVERIFIED detail]**.
- We found no Indian order applying the right to be forgotten to an election candidate's record **[UNVERIFIED]**.

**[interpretation]** A losing or former candidate has a weaker privacy claim over the fact of having stood for election, which is a public act, than over a face photo that is kept forever. Keeping the record while replacing the photo with an initials avatar on request is the low-friction answer.

---

## 10. Personality rights after Pawan Kalyan

- **Shashi Tharoor (MP):** interim protection, Delhi HC, 8 May 2026, against deepfake videos with politically sensitive statements wrongly attributed to him. https://www.livelaw.in/high-court/delhi-high-court/shashi-tharoor-personality-rights-interim-protection-533375
- **Raghav Chadha (MP), Delhi HC 2026:** "There is no personality right involved. However, I have ordered take down of only 5 documents. Rest is not defamatory prima facie". Prima facie the posts were "criticism of Chadha's political decision". This shows courts separating commentary on politicians from persona misuse. https://www.livelaw.in/high-court/delhi-high-court/raghav-chadha-no-personality-rights-take-down-defamatory-content-539427
- **Ravi Kishan (MP and actor):** interim order, July 2026, against AI and obscene misuse. https://www.livelaw.in/high-court/delhi-high-court/delhi-high-court-protects-actor-ravi-kishans-personality-rights-orders-takedown-of-ai-generated-obscene-content-540275 (report only).
- **Abhishek Sharma v Ashok Kumar** (Delhi HC, 23 Nov 2026, CS(COMM) 702/2026; a cricketer): "This Court, therefore, does not subscribe to the idea of 'personality rights' as a collective concept, under which all such claims are gathered into one cause of action and met with an omnibus injunction." https://lawchakra.in/high-court/delhi-high-court/abhishek-sharma-personality-rights/ (report).
- **Sourav Ganguly** (Delhi HC, Nov 2026): a copyright licence is not consent to use someone's persona (§3). This is why the Option D grant must cover **both** copyright and use of the person's likeness.

**[interpretation]** Every 2026 order concerns deepfakes, obscenity, merchandise, or commercial exploitation implying endorsement. The news and information carve-out from *Anil Kapoor* and the *Chadha* approach both point to low risk for a neutral, uniform candidate photo next to factual election data. Risk rises sharply if the photo appears in ads, shareable cards, social previews, or any AI-modified form.

---

## Questions to put to the lawyer

1. Under s.2(k), is a candidate-supplied nomination photo a "Government work" because ECI **publishes** it, even though *Agarwala Publishing* (All HC 1966) holds that ECI's format instructions are not "direction or control"? Can we treat the candidate or studio as the owner?
2. Does a candidate who submits a photo to ECI grant an **implied licence** that reaches third parties? Consider the s.30/30A writing requirement and *Ganga Rudraiah* (Mad DB 2026: "mere knowledge … does not amount to … licence"). If it does, what is its scope?
3. Would s.52(1)(a)(iii) cover Option B: ECI photos shown, uniformly and with credit, in a free voter app from nomination to results? How long after results may we keep them? Does revenue from separate pro tools (with no photos in them) defeat the defence?
4. If a candidate or photographer sues over Option B, what is realistic: an injunction plus costs like *Louis Vuitton* (₹5 lakh), or damages? Is **s.63 criminal exposure** realistic for a company with a written takedown policy, and does crediting or fast removal matter to "knowingly"?
5. **DPDP:** is ECI "under an obligation under any law" (s.3(c)(ii)(B)) to publish candidate photos, or does only (A) apply? Does the exemption survive our republication and storage after the election? From 13 May 2027, does s.17(2)(b) (archiving) cover past-candidate photos?
6. Would a **no-objection letter from ECI / CEO TN** materially reduce risk, given they probably don't own the copyright? What exact wording should we ask for?
7. **Grant form:** does a candidate grant need s.19-style terms (duration, territory, consideration) to avoid the s.19(5) five-year and s.19(6) India-only defaults? Can a party or election agent sign for the candidate? How do we handle a photo the candidate does not own (studio copyright)?
8. Does the CEO TN clause "Commercial use of web contents is prohibited without the written permission" or ECI's ECINET terms ("All content … is the exclusive property of the ECI") bind us when we fetch from affidavit.eci.gov.in / suvidha.eci.gov.in?
9. Is **embedding or hotlinking** the suvidha.eci.gov.in image, instead of copying it, materially lower risk under s.14(c) and s.51? (Our product doc currently forbids hotlinking.)
10. When a losing or former candidate asks for **removal**, must we remove their photo, their record, or neither? Does *Laksh Vir Singh Yadav* (Del HC 2026) extend to electoral records?

---

## If we go ahead: minimum safeguards

These apply to Option B, or to ECI photos covered by a grant under D.

- **Credit, under every ECI-sourced photo:** "Photo submitted by the candidate to the Election Commission of India (affidavit.eci.gov.in). Shown for voter information only. Report or request removal." Link the last sentence to the report form. List all credits on the attributions page.
- **Takedown:**
  - Hide the photo **at once (target 1 hour)** when the candidate, their agent, or a person claiming copyright reports it. Review afterwards.
  - Close the review within 72 hours, or 24 hours in election week.
  - Log every report.
  - If a hidden photo turns out to be fine, put it back only with a grant.
- **Where photos must never appear:**
  - ads, sponsored placements, push-notification art, share cards, Open Graph / social preview images, merchandise;
  - paid pro tools, exports, API responses and licensed media widgets (the pro tier must carry no ECI photos);
  - any AI-edited, upscaled, beautified or face-swapped version.

  Crop and resize only.
- **Uniformity:** within a constituency, show ECI photos for all candidates or none.
- **Storage:**
  - Keep our own copy (per the product doc), plus `source = eci`, the source URL, `retrieved_at`, sha256 and `election_id`.
  - Strip EXIF. Do not run face recognition or train models on the photos.
  - Mark `commercial_ok = unknown` and `review_status = interim_window` so the product rule "commercial-use status of yes" is not silently bypassed. The rule needs an explicit, lawyer-approved exception.
- **Window and re-checks:**
  - Start display at the close of nominations and stop it a set number of days after results (the lawyer sets the number).
  - A daily job re-fetches each URL. If ECI removes or changes a photo, we follow.
  - After the window, swap to a granted, Commons or Assembly photo, or to the initials avatar.
- **Commons filter:** reject Commons files whose source is `eci.gov.in` or `suvidha.eci.gov.in`.
- **Candidate grant form (Option D), draft wording for the lawyer to finalise:**

  > I, [name], a candidate for [constituency] in [election], confirm that (a) I own the copyright in the photograph described below (including the photograph I submitted to the Election Commission of India with my nomination), or the photographer has given me permission to grant the rights below; and (b) the photograph shows me.
  >
  > I grant [Company] a non-exclusive, worldwide, royalty-free, perpetual (or: [N]-year) licence to copy, store, resize, crop and publish this photograph, and to use my name and likeness with it, **only** to identify me alongside factual election information in [Company]'s apps, website and licensed data products. This licence does not cover advertising, endorsement or any change to my face.
  >
  > I may withdraw this licence for future use by writing to [address]. [Company] will remove the photograph within [7] days of receiving my notice.
  >
  > Signed / e-signed: ______ Date: ______ Signed by: ☐ candidate ☐ election agent ☐ party office-bearer (authorisation attached)

  Keep the signed form linked from `permission_doc_ref`. A **party bulk grant** covering all its candidates scales best; ask the lawyer whether a party can grant on a candidate's behalf (Q7).
