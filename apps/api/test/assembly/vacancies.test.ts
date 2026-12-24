import { describe, expect, it } from "@effect/vitest";
import { parseVacancies, splitByHolder } from "../../src/assembly/vacancies.ts";

const notice = (reason: string, member: string, seat: string) =>
  `<p>@ A vacancy has occurred among the Members of the Tamil Nadu Legislative Assembly, consequent on the ${reason} of the ${member} , a Member elected to the Tamil Nadu Legislative Assembly from ${seat} Constituency.</p>`;

const page = (marked: ReadonlyArray<string>, notices: ReadonlyArray<string>, rows = 234) => {
  const names = Array.from({ length: rows }, (_, i) => marked[i] ?? `Member ${i} (AAA) (Seat)`);
  const body = names
    .map((name, i) => `<tr><td>${i + 1}</td><td><br>${name}<br></td><td>1 Sample Street</td></tr>`)
    .join("");
  return `<table><tr><td>Serial No.</td><td>NAME</td><td>ADDRESS</td></tr>${body}</table>${notices.join("")}`;
};

const MARKED = ["Sample Town (East) @ VACANT", "%Vacant <br> (Riverside)", "(Hilltop) (VACANT) #"];
const NOTICES = [
  notice("resignation", "Thiru. S. Arul", "141. Sample Town (East)"),
  notice("demise", "Tmt. Chitra", "7. Riverside"),
  notice("disqualification", "Dr. Devi", "30. Hilltop"),
];

describe("parseVacancies", () => {
  it("reads the seat, the member and the reason from the notices", () => {
    expect(parseVacancies(page(MARKED, NOTICES))).toEqual([
      {
        constituencyNumber: 141,
        constituency: "Sample Town (East)",
        member: "S. Arul",
        reason: "resigned",
      },
      { constituencyNumber: 7, constituency: "Riverside", member: "Chitra", reason: "died" },
      { constituencyNumber: 30, constituency: "Hilltop", member: "Dr. Devi", reason: "other" },
    ]);
  });

  it("accepts a page with no vacancy", () => {
    expect(parseVacancies(page([], []))).toEqual([]);
  });

  it("refuses a page whose rows and notices disagree, or that is cut short", () => {
    expect(() => parseVacancies(page(MARKED, NOTICES.slice(1)))).toThrow();
    expect(() => parseVacancies(page(MARKED.slice(1), NOTICES))).toThrow();
    expect(() => parseVacancies(page([], [], 200))).toThrow();
    expect(() => parseVacancies("<html>Down for maintenance</html>")).toThrow();
  });
});

describe("splitByHolder", () => {
  it("drops a notice once a bye-election has put someone else in the seat", () => {
    const vacancies = parseVacancies(page(MARKED, NOTICES));
    const { current, filled } = splitByHolder(vacancies, [
      { number: 141, member: "ARUL S" },
      { number: 7, member: "ELANGO K" },
      { number: 30, member: "DEVI" },
    ]);
    expect(current.map((vacancy) => vacancy.constituencyNumber)).toEqual([141, 30]);
    expect(filled.map((vacancy) => vacancy.constituencyNumber)).toEqual([7]);
  });
});
