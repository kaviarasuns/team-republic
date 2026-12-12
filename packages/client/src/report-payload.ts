import type { PhotoId, PhotoReportReason, PhotoReporterRole } from "@team-republic/contracts";

export const REPORTER_ROLES: readonly PhotoReporterRole[] = [
  "candidate",
  "agent",
  "photographer",
  "other",
];

export const REPORT_REASONS: readonly PhotoReportReason[] = [
  "copyright",
  "wrong_person",
  "out_of_date",
  "privacy",
  "other",
];

export const REPORT_DETAILS_MAX = 2000;

export const REPORT_CONTACT_MAX = 200;

export type ReportPhotoPayload = {
  readonly photoId: PhotoId;
  readonly reporterRole: PhotoReporterRole;
  readonly reason: PhotoReportReason;
  readonly details: string;
  readonly contact?: string;
};

export const buildReportPayload = (input: {
  readonly photoId: PhotoId;
  readonly reporterRole: PhotoReporterRole;
  readonly reason: PhotoReportReason;
  readonly details: string;
  readonly contact: string;
}): ReportPhotoPayload => {
  const contact = input.contact.trim();
  return {
    photoId: input.photoId,
    reporterRole: input.reporterRole,
    reason: input.reason,
    details: input.details.slice(0, REPORT_DETAILS_MAX),
    ...(contact === "" ? {} : { contact: contact.slice(0, REPORT_CONTACT_MAX) }),
  };
};
