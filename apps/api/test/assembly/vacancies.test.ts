import { describe, expect, it } from "@effect/vitest";
import { isSomeoneElse, parseVacancies, splitFilled } from "../../src/assembly/vacancies.ts";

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
      {
        constituencyNumber: 30,
        constituency: "Hilltop",
        member: "Dr. Devi",
        reason: "disqualified",
      },
    ]);
  });

  it("accepts a page with no vacancy", () => {
    expect(parseVacancies(page([], []))).toEqual([]);
  });

  it("refuses a page whose rows and notices disagree, or that is cut short", () => {
    expect(() => parseVacancies(page(MARKED, NOTICES.slice(1)))).toThrow();
    expect(() => parseVacancies(page(MARKED.slice(1), NOTICES))).toThrow();
    expect(() => parseVacancies(page(["VACANT"], []))).toThrow();
    expect(() => parseVacancies(page([], [], 200))).toThrow();
    expect(() => parseVacancies("<html>Down for maintenance</html>")).toThrow();
  });
});

describe("splitFilled", () => {
  const vacancies = parseVacancies(page(MARKED, NOTICES));
  const numbers = (list: ReadonlyArray<{ readonly constituencyNumber: number }>) =>
    list.map((vacancy) => vacancy.constituencyNumber);

  it("trusts the page while no bye-election is stored for the seat", () => {
    expect(numbers(splitFilled(vacancies, []).current)).toEqual([141, 7, 30]);
  });

  it("drops a notice once a bye-election has put someone else in the seat", () => {
    const { current, filled } = splitFilled(vacancies, [
      { number: 7, member: "ELANGO K" },
      { number: 141, member: "ARUL S" },
    ]);
    expect(numbers(current)).toEqual([141, 30]);
    expect(numbers(filled)).toEqual([7]);
  });
});

describe("isSomeoneElse", () => {
  it.each([
    ["S. Arul", "ARUL S"],
    ["R. Raj", "Raj. R"],
    ["C. Joseph Vijay", "JOSEPH VIJAY"],
    ["Dr. C.Vijayabaskar", "Vijayabaskar. C"],
    ["Ravi Kumar", "RAVIKUMAR"],
  ])("takes %s and %s for one person", (left, right) => {
    expect(isSomeoneElse(left, right)).toBe(false);
  });

  it.each([
    ["S. Raja", "K. Raja"],
    ["Senthil Kumar", "Ravi Kumar"],
    ["Chitra", "Elango K"],
  ])("tells %s from %s", (left, right) => {
    expect(isSomeoneElse(left, right)).toBe(true);
  });
});
