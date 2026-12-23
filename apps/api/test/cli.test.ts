import { afterEach, describe, expect, it, vi } from "vitest";
import { parseCli, parseElectionArgs } from "../src/cli.ts";
import { parseSymbolArgs } from "../src/symbols/import-eci.ts";
import { parseReportsArgs } from "../src/photos/reports-cli.ts";

const KNOWN = [{ electionId: "tn-ae-2021" }, { electionId: "tn-ae-2026" }];

describe("parseCli", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    process.exitCode = undefined;
  });

  it("prints the usage on --help and does not parse", () => {
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    const parse = vi.fn();
    expect(parseCli("USAGE", parse, ["--", "--help"])).toBeNull();
    expect(log).toHaveBeenCalledWith("USAGE");
    expect(parse).not.toHaveBeenCalled();
  });

  it("prints the error and the usage on a parse error", () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const parsed = parseCli(
      "USAGE",
      () => {
        throw new Error("bad flag");
      },
      ["--bogus"],
    );
    expect(parsed).toBeNull();
    expect(error).toHaveBeenCalledWith("bad flag\n\nUSAGE");
    expect(process.exitCode).toBe(2);
  });

  it("prints the usage for a help option the parser rejects", () => {
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    const parsed = parseCli(
      "USAGE",
      () => {
        throw new Error("unknown option --help");
      },
      ["tn-ae-2026", "--help"],
    );
    expect(parsed).toBeNull();
    expect(log).toHaveBeenCalledWith("USAGE");
    expect(process.exitCode).toBeUndefined();
  });

  it("passes -h through when it is an option's value", () => {
    expect(parseCli("USAGE", (args) => args, ["set", "--education", "-h"])).toEqual([
      "set",
      "--education",
      "-h",
    ]);
  });

  it("drops the -- separator before parsing", () => {
    expect(parseCli("USAGE", (args) => args, ["--", "queue"])).toEqual(["queue"]);
  });
});

describe("parseElectionArgs", () => {
  it("defaults to every known election", () => {
    expect(parseElectionArgs([], KNOWN)).toEqual({ elections: KNOWN, refresh: false });
  });

  it("reads election ids and --refresh", () => {
    expect(parseElectionArgs(["tn-ae-2026", "--refresh"], KNOWN)).toEqual({
      elections: [KNOWN[1]],
      refresh: true,
    });
  });

  it("imports a repeated election once", () => {
    expect(parseElectionArgs(["tn-ae-2026", "tn-ae-2026"], KNOWN).elections).toEqual([KNOWN[1]]);
  });

  it("rejects unknown elections and options", () => {
    expect(() => parseElectionArgs(["tn-ae-1900"], KNOWN)).toThrow(/Unknown election/);
    expect(() => parseElectionArgs(["--refesh"], KNOWN)).toThrow(/unknown option --refesh/);
  });

  it("allows a command's own flags only when it names them", () => {
    expect(() => parseElectionArgs(["--links-only"], KNOWN)).toThrow(/unknown option --links-only/);
    expect(parseElectionArgs(["--links-only"], KNOWN, ["--links-only"]).elections).toEqual(KNOWN);
  });
});

describe("parseReportsArgs", () => {
  const id = "00000000-0000-4000-8000-000000000003";

  it("reads each command", () => {
    expect(parseReportsArgs(["list"])).toEqual({ kind: "list" });
    expect(parseReportsArgs(["uphold", id])).toEqual({ kind: "uphold", reportId: id });
    expect(parseReportsArgs(["refuse", id])).toEqual({ kind: "refuse", photoId: id });
  });

  it("rejects missing ids and unknown commands", () => {
    expect(() => parseReportsArgs(["reject"])).toThrow(/needs a report id/);
    expect(() => parseReportsArgs(["approve", "nope"])).toThrow(/needs a photo id/);
    expect(() => parseReportsArgs([])).toThrow(/give a command/);
    expect(() => parseReportsArgs(["delete"])).toThrow(/unknown command delete/);
    expect(() => parseReportsArgs(["approve", id, "--dry-run"])).toThrow(/unexpected argument/);
    expect(() => parseReportsArgs(["list", id])).toThrow(/unexpected argument/);
  });
});

describe("parseSymbolArgs", () => {
  it("downloads by default or reads --file", () => {
    expect(parseSymbolArgs([])).toEqual({ file: null });
    expect(parseSymbolArgs(["--file", "handbook.pdf"])).toEqual({ file: "handbook.pdf" });
    expect(parseSymbolArgs(["--file", "-handbook.pdf"])).toEqual({ file: "-handbook.pdf" });
  });

  it("rejects a missing path and extra arguments", () => {
    expect(() => parseSymbolArgs(["--file"])).toThrow(/needs a path/);
    expect(() => parseSymbolArgs(["--fiel", "x.pdf"])).toThrow(/unexpected argument/);
  });
});
