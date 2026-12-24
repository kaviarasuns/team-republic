import { describe, expect, it } from "vitest";
import { parseAddPhotoArgs } from "../../src/photos/add-photo.ts";
import {
  commonsCredit,
  type CommonsMetadata,
  judgeCommonsFile,
} from "../../src/photos/commons-licence.ts";
import {
  listingPageUrl,
  parseListingPage,
  parseProfileAge,
} from "../../src/photos/eci-affidavit-listing.ts";
import { parseAssemblyMembers } from "../../src/photos/wikipedia-members.ts";

const listingRow = (name: string, party: string, constituency: string, photo: string) => `
  <tr>
    <td class="text-center">
      <div class="img-bx"><a href="https://affidavit.eci.gov.in/show-profile/eyJ0ZXN0${name.length}" target="_blank"><img src="${photo}" alt="" class="het-90" /></a></div>
    </td>
    <td>
      <div class="details-name">
        <h4 class="bg-blu">${name}</h4>
        <p><strong>Party :</strong> ${party}</p>
        <p><strong>Status :</strong> <strong><font color=#00a65a>Accepted</font></strong></p>
        <p><strong>State :</strong> Test State</p>
        <p><strong>Constituency :</strong> ${constituency}</p>
      </div>
    </td>
  </tr>`;

const listingHtml = (rows: string[]) => `
  <div class="box-inner bg-blu"><p><span>123</span></p>
              <h4>Contesting</h4></div>
  <table><tbody>${rows.join("")}</tbody></table>
  <a href="http://affidavit.eci.gov.in/CandidateCustomFilter?election=X&amp;page=2">2</a>
  <a href="http://affidavit.eci.gov.in/CandidateCustomFilter?election=X&amp;page=13">13</a>`;

describe("parseListingPage", () => {
  it("reads each candidate row and the pager", () => {
    const page = parseListingPage(
      listingHtml([
        listingRow(
          "VELMANI. K",
          "Test Munnetra Party",
          "TEST NAGAR (NORTH)",
          "https://suvidha.eci.gov.in/ac/public/uploads2/candprofile/E00/2026/AC/S00/VELM-1.jpg",
        ),
        listingRow(
          "KUMARAN &amp; CO",
          "Independent",
          "TEST NAGAR (NORTH)",
          "https://suvidha.eci.gov.in/ac/public/uploads2/candprofile/E00/x.jpg",
        ),
      ]),
    );
    expect(page.lastPage).toBe(13);
    expect(page.contestingCount).toBe(123);
    expect(page.skipped).toEqual([]);
    expect(page.entries).toEqual([
      {
        name: "VELMANI. K",
        party: "Test Munnetra Party",
        status: "Accepted",
        constituency: "TEST NAGAR (NORTH)",
        profileUrl: "https://affidavit.eci.gov.in/show-profile/eyJ0ZXN010",
        photoUrl:
          "https://suvidha.eci.gov.in/ac/public/uploads2/candprofile/E00/2026/AC/S00/VELM-1.jpg",
      },
      expect.objectContaining({ name: "KUMARAN & CO", party: null }),
    ]);
  });

  it("takes photos from ECI's Assembly and Parliament stores, but not from lookalikes", () => {
    const photos = [
      "https://suvidhaac.eci.gov.in/uploads1/candprofile/E00/2025/AC/S00/a.jpg",
      "https://suvidhapc.eci.gov.in/uploads4/candprofile/2024/PC/E00/S00/b.jpg",
      "https://suvidhaxx.eci.gov.in/uploads1/candprofile/c.jpg",
      "https://suvidhaac.eci.gov.in.example.test/candprofile/d.jpg",
    ];
    const page = parseListingPage(
      listingHtml(photos.map((photo, i) => listingRow(`P${i}`, "Independent", "X", photo))),
    );
    expect(page.entries.map((entry) => entry.photoUrl)).toEqual([photos[0], photos[1], null, null]);
  });

  it("drops photo links outside the ECI photo store and skips foreign profile links", () => {
    const page = parseListingPage(
      listingHtml([
        listingRow("A", "Independent", "X", "https://example.test/candprofile/a.jpg"),
        listingRow("B", "Independent", "X", "https://suvidha.eci.gov.in/images/no-photo.png"),
      ]).replace(
        "https://affidavit.eci.gov.in/show-profile/eyJ0ZXN01",
        "https://affidavit.eci.gov.in/show-profile/eyJ0ZXN01",
      ),
    );
    expect(page.entries.map((entry) => entry.photoUrl)).toEqual([null, null]);
    const foreign = parseListingPage(
      listingHtml([listingRow("C", "Independent", "X", "")]).replace(
        "https://affidavit.eci.gov.in/show-profile/",
        "https://evil.example.test/",
      ),
    );
    expect(foreign.entries).toEqual([]);
    expect(foreign.skipped).toHaveLength(1);
  });

  it("builds the Contesting listing URL", () => {
    expect(listingPageUrl("1-AC-TEST", "S00", 3)).toBe(
      "https://affidavit.eci.gov.in/CandidateCustomFilter?election=1-AC-TEST&electionType=1-AC-TEST&states=S00&submitName=100&page=3",
    );
  });
});

describe("parseAssemblyMembers", () => {
  const wikitext = [
    "!No.",
    "!Constituency",
    "!Name",
    "|-",
    "|rowspan=2|[[Test district|Test]]",
    "|1",
    "|[[Test Nagar Assembly constituency|Test Nagar]]",
    "|[[T. J. Velmani]]",
    "|{{Party name with color|Test Party}}",
    "|-",
    "|2",
    "|[[Other Assembly constituency|Other]] (SC)",
    "|[[A. Kumaran (politician)|A. Kumaran]]",
    "|-",
    "|2",
    "|[[Other Assembly constituency|Other]] (SC)",
    "|[[B. Bye Winner]]",
    "|-",
    "|300",
    "|[[Nowhere Assembly constituency|Nowhere]]",
    "|[[Not A Seat]]",
  ].join("\n");

  it("reads number, constituency and member rows, first member per seat", () => {
    const { members, repeats } = parseAssemblyMembers(wikitext, 234);
    expect(members).toEqual([
      { constituencyNumber: 1, memberTitle: "T. J. Velmani" },
      { constituencyNumber: 2, memberTitle: "A. Kumaran (politician)" },
    ]);
    expect(repeats).toEqual([{ constituencyNumber: 2, memberTitle: "B. Bye Winner" }]);
  });
});

describe("judgeCommonsFile", () => {
  const meta = (overrides: Partial<CommonsMetadata>): CommonsMetadata => ({
    license: "cc-by-sa-4.0",
    licenseShortName: "CC BY-SA 4.0",
    licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0",
    artist: '<a href="//commons.wikimedia.org/wiki/User:Test">Test Photographer</a>',
    credit: "Own work",
    imageDescription: "A test portrait",
    attributionRequired: true,
    restrictions: null,
    usageTerms: "Creative Commons Attribution-Share Alike 4.0",
    ...overrides,
  });

  it("allows the product doc's licences", () => {
    for (const license of ["cc0", "pd", "cc-by-4.0", "cc-by-sa-3.0", "cc-by-2.0"]) {
      expect(judgeCommonsFile(meta({ license, licenseShortName: license })).kind).toBe("allowed");
    }
    expect(judgeCommonsFile(meta({}))).toEqual({
      kind: "allowed",
      licenceCode: "CC-BY-SA-4.0",
      shareAlike: true,
      reason: "licence on the allow-list",
    });
  });

  it("rejects other licences and files copied from ECI", () => {
    expect(judgeCommonsFile(meta({ license: "cc-by-nc-4.0" })).kind).toBe("rejected");
    expect(judgeCommonsFile(meta({ license: null })).kind).toBe("rejected");
    expect(
      judgeCommonsFile(meta({ credit: '<a href="https://affidavit.eci.gov.in/x">ECI</a>' })).kind,
    ).toBe("rejected");
    expect(judgeCommonsFile(meta({ imageDescription: "from suvidha.eci.gov.in" })).kind).toBe(
      "rejected",
    );
  });

  it("holds GODL-India, PD-India and personality-rights files for review", () => {
    expect(judgeCommonsFile(meta({ license: null, licenseShortName: "GODL-India" }))).toMatchObject(
      {
        kind: "review",
        licenceCode: "GODL-India",
      },
    );
    expect(judgeCommonsFile(meta({ license: "pd", licenseShortName: "PD-India" })).kind).toBe(
      "review",
    );
    expect(judgeCommonsFile(meta({ restrictions: "personality" })).kind).toBe("review");
  });

  it("writes the credit line from the author and licence", () => {
    expect(commonsCredit(meta({}))).toBe(
      "Photo: Test Photographer, CC BY-SA 4.0, via Wikimedia Commons",
    );
    expect(commonsCredit(meta({ artist: null }))).toBe(
      "Photo: Unknown author, CC BY-SA 4.0, via Wikimedia Commons",
    );
  });
});

describe("parseAddPhotoArgs", () => {
  const base = [
    "--candidacy",
    "00000000-0000-0000-0000-000000000001",
    "--file",
    "photo.jpg",
    "--credit",
    "Photo: supplied by the candidate",
    "--source-page",
    "https://example.test/grant",
    "--licence",
    "permission-letter",
  ];

  it("requires a permission reference for a candidate grant", () => {
    expect(parseAddPhotoArgs([...base, "--source", "candidate_grant"])).toMatch(/--permission/);
    expect(
      parseAddPhotoArgs([
        ...base,
        "--source",
        "candidate_grant",
        "--permission",
        "https://example.test/g",
      ]),
    ).toMatchObject({ source: "candidate_grant", permission: "https://example.test/g" });
  });

  it("rejects ECI as a staff source and non-https links", () => {
    expect(parseAddPhotoArgs([...base, "--source", "eci"])).toMatch(/--source must be/);
    expect(
      parseAddPhotoArgs([
        ...base.map((arg) => (arg === "https://example.test/grant" ? "http://example.test" : arg)),
        "--source",
        "pib",
      ]),
    ).toMatch(/https/);
  });
});

describe("parseProfileAge", () => {
  const profileField = (label: string, value: string) => `
    <div class="form-group">
      <label class="col-sm-6">
        <p>${label}: </p>
      </label>
      <div class="col-sm-6">
        <p>${value}</p>
      </div>
    </div>`;

  it("reads the age from a profile page", () => {
    expect(parseProfileAge(profileField("Gender", "male") + profileField("Age", "47"))).toBe(47);
  });

  it("returns null when the page gives no usable age", () => {
    expect(parseProfileAge(profileField("Gender", "male"))).toBeNull();
    expect(parseProfileAge(profileField("Age", ""))).toBeNull();
  });
});
