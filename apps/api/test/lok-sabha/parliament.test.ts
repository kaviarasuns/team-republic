import { describe, expect, it } from "@effect/vitest";
import {
  isSamePerson,
  matchMembers,
  parseMemberList,
  readMemberList,
} from "../../src/lok-sabha/parliament.ts";

const member = (overrides: Record<string, unknown> = {}) => ({
  mpsno: 1,
  mpFirstLastName: "S Asha Devi",
  partySname: "AAA",
  stateName: "Tamil Nadu",
  constName: "Sample Town",
  status: "Sitting",
  permanentFaddr: "1 Sample Street",
  personalPhone: "0000000000",
  ...overrides,
});
const list = (...members: ReadonlyArray<object>) => ({
  metaDatasDto: { totalElements: members.length },
  membersDtoList: members,
});
const seats = [{ number: 1, constituency: "SAMPLE TOWN", winner: "ASHA DEVI. S" }];
const check = (...members: ReadonlyArray<object>) =>
  matchMembers(parseMemberList(list(...members), "Tamil Nadu"), seats);

describe("parseMemberList", () => {
  it("keeps no address or phone number", () => {
    expect(parseMemberList(list(member()), "Tamil Nadu")).toEqual([
      {
        memberNumber: 1,
        name: "S Asha Devi",
        party: "AAA",
        constituency: "Sample Town",
        status: "Sitting",
      },
    ]);
  });

  it("refuses a list that is cut short or has another state's member", () => {
    const short = { ...list(member()), metaDatasDto: { totalElements: 2 } };
    expect(() => parseMemberList(short, "Tamil Nadu")).toThrow();
    expect(() => parseMemberList(list(member({ stateName: "Kerala" })), "Tamil Nadu")).toThrow();
  });
});

describe("readMemberList", () => {
  it("does not repeat the response in its error, which could hold personal details", () => {
    const cut = new TextEncoder().encode(JSON.stringify(list(member())).slice(0, -20));
    const page = new TextEncoder().encode("1 Sample Street");
    for (const bytes of [cut, page]) {
      expect(() => readMemberList(bytes, "Tamil Nadu")).toThrow(
        /^Parliament list: .* is not JSON$/,
      );
    }
  });
});

describe("matchMembers", () => {
  it("recognises the election winner", () => {
    expect(check(member())[0]).toMatchObject({ constituencyNumber: 1, isElectionWinner: true });
  });

  it("does not take a successor for the winner, even with a similar name", () => {
    const [, successor] = check(
      member({ status: "Died" }),
      member({ mpsno: 2, mpFirstLastName: "Asha Devi" }),
    );
    expect(successor).toMatchObject({ status: "Sitting", isElectionWinner: false });
  });

  it("refuses an unknown seat, a seat with nobody listed, and two sitting members", () => {
    expect(() => check(member({ constName: "Elsewhere" }))).toThrow();
    expect(() => check()).toThrow();
    expect(() => check(member(), member({ mpsno: 2 }))).toThrow();
  });
});

describe("isSamePerson", () => {
  it("sees through initials, order, spacing and aliases", () => {
    expect(isSamePerson("RAVIKUMAR. D", "D Ravi Kumar")).toBe(true);
    expect(isSamePerson("VIJAYAKUMAR (Alias) VIJAY", "Vijayakumar Alias Vijay")).toBe(true);
    expect(isSamePerson("KANIMOZHI K", "Kanimozhi Rajathi K")).toBe(true);
  });

  it("does not match on one common word", () => {
    expect(isSamePerson("SENTHIL KUMAR", "Ravi Kumar")).toBe(false);
    expect(isSamePerson("RAVIKUMAR. D", "S Senthil Kumar")).toBe(false);
  });
});
