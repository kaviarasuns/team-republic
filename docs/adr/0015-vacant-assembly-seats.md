# Vacant Assembly seats come from the Assembly's own members page

An ECI result says who won a seat and changes only when a bye-election report appears. In December 2026 six of the 234 seats were empty, and the site still showed a winner with no sign of it.

`vacancies:check` reads the Tamil Nadu Legislative Assembly's members page (https://assembly.tn.gov.in/17thassembly/members.php). It marks empty rows "VACANT" and carries a notice for each in fixed wording: "consequent on the resignation of … elected … from 141. Tiruchirappalli (East) Constituency".

- **The result stays.** The winner did win. The seat gets a notice above the result, with the reason, the source and the date of the check, and a "Vacant" tag in the lists. No date of vacancy is shown, because the page prints none.
- **The page must agree with itself.** It must have 234 rows, and the rows marked vacant and the notices must name the same seats. Otherwise nothing is stored and the older answer stays, with its date.
- **A stored bye-election beats an old notice.** Storing a bye-election clears the seat's vacancy. If the page still carries a notice about someone other than that bye-election's winner, the notice is ignored and logged. Names are compared only here, because a spelling difference must not hide a real vacancy. When the member who resigned wins the seat back, the old notice cannot be told from a new one: the next check shows the seat as vacant until the Assembly removes it.
- **Only this page is trusted.** The same site's `17thassembly_members.php` still listed five of the six as members on 24 December 2026.
- **Personal data stays out.** The page also prints members' addresses and phone numbers. As with Parliament's list (ADR 0014), only the notices are kept, and the archived file holds only those.
- The page belongs to one Assembly. After the next general election, change `TERM` in `apps/api/src/assembly/check-vacancies.ts`.
