import type { PhotoId, PhotoReportReason, PhotoReporterRole } from "@team-republic/contracts";

/** Who may report a photo, in the order the form lists them. */
export const REPORTER_ROLES: readonly PhotoReporterRole[] = [
  "candidate",
  "agent",
  "photographer",
  "other",
];

/** Why a photo is reported, in the order the form lists them. */
export const REPORT_REASONS: readonly PhotoReportReason[] = [
  "copyright",
  "wrong_person",
  "out_of_date",
  "privacy",
  "other",
];

/** The longest `details` the ReportPhoto RPC accepts. */
export const REPORT_DETAILS_MAX = 2000;

/** The longest `contact` the ReportPhoto RPC accepts. */
export const REPORT_CONTACT_MAX = 200;

export type ReportPhotoPayload = {
  readonly photoId: PhotoId;
  readonly reporterRole: PhotoReporterRole;
  readonly reason: PhotoReportReason;
  readonly details: string;
  readonly contact?: string;
};

/**
 * The ReportPhoto payload from what the form holds. Cuts `details` and
 * `contact` to the lengths the API accepts, and leaves `contact` out when it
 * is blank, since it is optional.
 */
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
