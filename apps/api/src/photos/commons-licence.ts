/**
 * Decides whether a Wikimedia Commons file may be used, from the licence
 * metadata Commons returns (`imageinfo` with `extmetadata`). The allow-list is
 * the product doc's: public domain, CC0, CC BY and CC BY-SA. GODL-India and
 * PD-India files, and files with personality-rights warnings, are kept for a
 * person to check. Files copied from the ECI affidavit portal are rejected.
 */

export interface CommonsMetadata {
  /** `extmetadata.License.value`, e.g. "cc-by-sa-4.0", "cc0", "pd". */
  readonly license: string | null;
  readonly licenseShortName: string | null;
  readonly licenseUrl: string | null;
  /** HTML. */
  readonly artist: string | null;
  /** HTML. */
  readonly credit: string | null;
  /** HTML. */
  readonly imageDescription: string | null;
  readonly attributionRequired: boolean;
  /** `extmetadata.Restrictions.value`, e.g. "personality". */
  readonly restrictions: string | null;
  /** `extmetadata.UsageTerms.value`. */
  readonly usageTerms: string | null;
}

export type CommonsVerdict =
  | {
      readonly kind: "allowed" | "review";
      readonly licenceCode: string;
      readonly shareAlike: boolean;
      readonly reason: string;
    }
  | { readonly kind: "rejected"; readonly reason: string };

const ALLOWED = /^(cc0|pd|cc-by-(2\.0|2\.5|3\.0|4\.0)|cc-by-sa-(2\.0|2\.5|3\.0|4\.0))$/;

const ECI_SOURCE = /(eci\.gov\.in|suvidha\.eci|affidavit\.eci)/i;

/** Text of an HTML fragment, collapsed to one line. */
export const htmlToText = (html: string): string =>
  html
    .replace(/<[^>]*>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();

const licenceCodeOf = (license: string): string => {
  if (license === "cc0") return "CC0-1.0";
  if (license === "pd") return "public-domain";
  return license.toUpperCase();
};

export const judgeCommonsFile = (meta: CommonsMetadata): CommonsVerdict => {
  const provenance = [meta.credit, meta.imageDescription, meta.artist].filter(
    (value): value is string => value !== null,
  );
  if (provenance.some((value) => ECI_SOURCE.test(value))) {
    return {
      kind: "rejected",
      reason:
        "copied from the ECI affidavit portal; Commons has deleted such files as not government works",
    };
  }
  const license = (meta.license ?? "").trim().toLowerCase();
  const terms = `${meta.licenseShortName ?? ""} ${meta.usageTerms ?? ""}`;
  if (/godl/i.test(terms) || /pd-india|pd-ingov/i.test(terms)) {
    return {
      kind: "review",
      licenceCode: /godl/i.test(terms) ? "GODL-India" : "PD-India",
      shareAlike: false,
      reason: "GODL-India and PD-India files need a person to check the source",
    };
  }
  if (!ALLOWED.test(license)) {
    return {
      kind: "rejected",
      reason: `licence ${JSON.stringify(meta.license)} is not on the allow-list`,
    };
  }
  const restriction = (meta.restrictions ?? "").toLowerCase();
  if (restriction.includes("personality")) {
    return {
      kind: "review",
      licenceCode: licenceCodeOf(license),
      shareAlike: license.includes("-sa-"),
      reason: "the file carries a personality-rights warning",
    };
  }
  return {
    kind: "allowed",
    licenceCode: licenceCodeOf(license),
    shareAlike: license.includes("-sa-"),
    reason: "licence on the allow-list",
  };
};

/** "Photo: <author>, <licence>, via Wikimedia Commons". */
export const commonsCredit = (meta: CommonsMetadata): string => {
  const author = meta.artist === null ? "" : htmlToText(meta.artist);
  const licence = meta.licenseShortName === null ? "" : htmlToText(meta.licenseShortName);
  const parts = [author === "" ? "Unknown author" : author, licence].filter((part) => part !== "");
  return `Photo: ${parts.join(", ")}, via Wikimedia Commons`;
};
