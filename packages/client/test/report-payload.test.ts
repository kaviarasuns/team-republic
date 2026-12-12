import { PhotoReportReason, PhotoReporterRole, type PhotoId } from "@team-republic/contracts";
import { describe, expect, it } from "vitest";

import {
  buildReportPayload,
  REPORT_CONTACT_MAX,
  REPORT_DETAILS_MAX,
  REPORT_REASONS,
  REPORTER_ROLES,
} from "../src/report-payload.ts";

const photoId = "photo-1" as PhotoId;

describe("buildReportPayload", () => {
  it("sends what the reporter chose and wrote", () => {
    expect(
      buildReportPayload({
        photoId,
        reporterRole: "photographer",
        reason: "copyright",
        details: "I took this photo.",
        contact: "studio@example.org",
      }),
    ).toEqual({
      photoId,
      reporterRole: "photographer",
      reason: "copyright",
      details: "I took this photo.",
      contact: "studio@example.org",
    });
  });

  it("leaves out a blank contact, since it is optional", () => {
    const payload = buildReportPayload({
      photoId,
      reporterRole: "candidate",
      reason: "wrong_person",
      details: "",
      contact: "   ",
    });
    expect(payload).not.toHaveProperty("contact");
    expect(payload.details).toBe("");
  });

  it("trims the contact before sending it", () => {
    const payload = buildReportPayload({
      photoId,
      reporterRole: "agent",
      reason: "out_of_date",
      details: "",
      contact: "  9876543210 ",
    });
    expect(payload.contact).toBe("9876543210");
  });

  it("cuts details and contact to the lengths the API accepts", () => {
    const payload = buildReportPayload({
      photoId,
      reporterRole: "other",
      reason: "privacy",
      details: "d".repeat(REPORT_DETAILS_MAX + 50),
      contact: "c".repeat(REPORT_CONTACT_MAX + 50),
    });
    expect(payload.details).toHaveLength(2000);
    expect(payload.contact).toHaveLength(200);
  });
});

describe("report choices", () => {
  it("offers every role and reason the ReportPhoto RPC accepts", () => {
    expect([...REPORTER_ROLES].sort()).toEqual([...PhotoReporterRole.literals].sort());
    expect([...REPORT_REASONS].sort()).toEqual([...PhotoReportReason.literals].sort());
  });
});
