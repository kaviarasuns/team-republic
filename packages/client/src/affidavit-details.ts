import type {
  AffidavitCell,
  AffidavitDetails,
  AffidavitHolder,
  AffidavitRowKind,
  AffidavitSection,
  AffidavitSectionKind,
  AffidavitStatement,
  SourceRef,
} from "@team-republic/contracts";
import type { Locale } from "./i18n.ts";

const ROUNDING = 5;

interface DetailLabels {
  readonly title: string;
  readonly show: string;
  readonly income: string;
  readonly incomeNote: string;
  readonly nothingDeclared: string;
  readonly unread: string;
  readonly nil: string;
  readonly printedTotal: string;
  readonly partsDiffer: string;
  readonly summaryDiffers: string;
  readonly holder: Record<AffidavitHolder, string>;
  readonly section: Record<AffidavitSectionKind, string>;
  readonly row: Record<AffidavitRowKind, string>;
  readonly statement: Record<AffidavitStatement["kind"], string>;
  readonly properties: (count: number) => string;
  readonly inherited: Record<"none" | "some" | "all", string>;
}

export const detailLabels: Record<Locale, DetailLabels> = {
  en: {
    title: "Everything declared in the affidavit",
    show: "Tap a heading to open it. Amounts are what the candidate declared, at the prices they gave.",
    income: "Income shown in tax returns",
    incomeNote: "Total income for each financial year, as declared.",
    nothingDeclared: "None declared",
    unread: "Could not be read with certainty. See the PDF.",
    nil: "None declared:",
    printedTotal: "Total printed in the affidavit",
    partsDiffer: "The total printed in the affidavit does not match the items above.",
    summaryDiffers:
      "The affidavit's own summary gives a different total for assets or loans from these detailed pages. Both are shown as declared.",
    holder: {
      self: "Candidate",
      spouse: "Spouse",
      huf: "Joint family (HUF)",
      dependants: "Dependants",
    },
    section: {
      movable: "Cash, savings, vehicles and jewellery",
      immovable: "Land and buildings",
      liabilities: "Loans and other debts",
      governmentDues: "Dues to government",
      disputed: "Debts in dispute",
    },
    row: {
      cash: "Cash in hand",
      deposits: "Bank and other deposits",
      securities: "Shares, bonds and mutual funds",
      insurance: "Insurance and postal savings",
      loansGiven: "Loans given to others",
      vehicles: "Vehicles",
      jewellery: "Jewellery",
      otherMovable: "Other assets",
      agricultural: "Farm land",
      nonAgricultural: "Other land",
      commercial: "Commercial buildings",
      residential: "Houses and flats",
      otherImmovable: "Other property",
      bankLoans: "Loans from banks and institutions",
      otherLoans: "Loans from people and companies",
      otherLiabilities: "Other debts",
      accommodationDues: "Government housing",
      transportDues: "Government transport",
      incomeTaxDues: "Income tax",
      gstDues: "GST",
      propertyTaxDues: "Property tax",
      otherDues: "Other dues",
    },
    statement: {
      profession: "Profession",
      incomeSources: "Sources of income",
      contracts: "Contracts with government and public companies",
    },
    properties: (count) => (count === 1 ? "1 property" : `${count} properties`),
    inherited: { none: "not inherited", some: "some inherited", all: "inherited" },
  },
  ta: {
    title: "பிரமாணப் பத்திரத்தில் அறிவித்த அனைத்தும்",
    show: "தலைப்பைத் தொட்டுத் திறக்கவும். தொகைகள் வேட்பாளர் அறிவித்தவை; அவர் குறிப்பிட்ட மதிப்பின்படி.",
    income: "வருமான வரிக் கணக்கில் காட்டிய வருமானம்",
    incomeNote: "ஒவ்வொரு நிதியாண்டின் மொத்த வருமானம், அறிவித்தபடி.",
    nothingDeclared: "ஏதுமில்லை",
    unread: "உறுதியாகப் படிக்க முடியவில்லை. PDF-ஐப் பார்க்கவும்.",
    nil: "எதுவும் அறிவிக்கப்படாதவை:",
    printedTotal: "பிரமாணப் பத்திரத்தில் அச்சிட்ட மொத்தம்",
    partsDiffer: "பிரமாணப் பத்திரத்தில் அச்சிட்ட மொத்தம் மேலே உள்ளவற்றின் கூட்டுத்தொகையுடன் பொருந்தவில்லை.",
    summaryDiffers:
      "பிரமாணப் பத்திரத்தின் சுருக்கப் பகுதி, சொத்து அல்லது கடனுக்கு இந்த விரிவான பக்கங்களிலிருந்து வேறுபட்ட மொத்தத்தைத் தருகிறது. இரண்டும் அறிவித்தபடியே காட்டப்படுகின்றன.",
    holder: {
      self: "வேட்பாளர்",
      spouse: "துணைவர்",
      huf: "இந்து கூட்டுக் குடும்பம்",
      dependants: "சார்ந்தோர்",
    },
    section: {
      movable: "ரொக்கம், சேமிப்பு, வாகனங்கள், நகைகள்",
      immovable: "நிலம் மற்றும் கட்டடங்கள்",
      liabilities: "கடன்கள் மற்றும் பிற பொறுப்புகள்",
      governmentDues: "அரசுக்குச் செலுத்த வேண்டியவை",
      disputed: "தகராறில் உள்ள பொறுப்புகள்",
    },
    row: {
      cash: "கையில் உள்ள ரொக்கம்",
      deposits: "வங்கி மற்றும் பிற வைப்புகள்",
      securities: "பங்குகள், பத்திரங்கள், பரஸ்பர நிதிகள்",
      insurance: "காப்பீடு மற்றும் அஞ்சல் சேமிப்பு",
      loansGiven: "பிறருக்குக் கொடுத்த கடன்கள்",
      vehicles: "வாகனங்கள்",
      jewellery: "நகைகள்",
      otherMovable: "பிற சொத்துகள்",
      agricultural: "விவசாய நிலம்",
      nonAgricultural: "விவசாயம் அல்லாத நிலம்",
      commercial: "வணிகக் கட்டடங்கள்",
      residential: "வீடுகள் மற்றும் அடுக்குமாடிக் குடியிருப்புகள்",
      otherImmovable: "பிற அசையாச் சொத்துகள்",
      bankLoans: "வங்கி மற்றும் நிதி நிறுவனக் கடன்கள்",
      otherLoans: "தனிநபர் மற்றும் நிறுவனங்களிடம் பெற்ற கடன்கள்",
      otherLiabilities: "பிற பொறுப்புகள்",
      accommodationDues: "அரசுக் குடியிருப்பு",
      transportDues: "அரசுப் போக்குவரத்து",
      incomeTaxDues: "வருமான வரி",
      gstDues: "ஜி.எஸ்.டி.",
      propertyTaxDues: "சொத்து வரி",
      otherDues: "பிற நிலுவைகள்",
    },
    statement: {
      profession: "தொழில்",
      incomeSources: "வருமான ஆதாரங்கள்",
      contracts: "அரசு மற்றும் பொதுத்துறை நிறுவன ஒப்பந்தங்கள்",
    },
    properties: (count) => `${count} சொத்து${count === 1 ? "" : "கள்"}`,
    inherited: {
      none: "பரம்பரைச் சொத்து அல்ல",
      some: "சில பரம்பரைச் சொத்துகள்",
      all: "பரம்பரைச் சொத்து",
    },
  },
};

export const atPage = (document: SourceRef, page: number): SourceRef => ({
  ...document,
  url: `${document.url}#page=${page}`,
  page,
});

export const sumCells = (cells: ReadonlyArray<AffidavitCell>): number | null =>
  cells.some(({ rupees }) => rupees === null)
    ? null
    : cells.reduce((total, { rupees }) => total + (rupees ?? 0), 0);

export const sectionSummary = (section: AffidavitSection) => {
  const parts = sumCells(section.rows.flatMap(({ cells }) => cells));
  const printed = section.total === null ? null : sumCells(section.total.cells);
  const holderOf = (cells: ReadonlyArray<AffidavitCell>, holder: AffidavitHolder) =>
    sumCells(cells.filter((cell) => cell.holder === holder));
  const partsDiffer =
    section.total !== null &&
    section.rows.length > 0 &&
    (["self", "spouse", "huf", "dependants"] as const).some((holder) => {
      const [items, total] = [
        holderOf(
          section.rows.flatMap(({ cells }) => cells),
          holder,
        ),
        holderOf(section.total?.cells ?? [], holder),
      ];
      return items !== null && total !== null && Math.abs(items - total) > ROUNDING;
    });
  const useParts = section.total === null || (printed === 0 && parts !== 0);
  return { total: useParts ? parts : printed, partsDiffer };
};

export const summaryDiffers = (
  { sections }: AffidavitDetails,
  summary: { readonly assets: number | null; readonly loans: number | null },
): boolean => {
  const printed = (kinds: ReadonlyArray<AffidavitSectionKind>) => {
    const totals = sections
      .filter(({ kind }) => kinds.includes(kind))
      .map(({ total }) => (total === null ? null : sumCells(total.cells)));
    return totals.length < kinds.length || totals.includes(null)
      ? null
      : totals.reduce<number>((all, total) => all + (total ?? 0), 0);
  };
  const differ = (detailed: number | null, declared: number | null) =>
    detailed !== null && declared !== null && Math.abs(detailed - declared) > ROUNDING;
  return (
    differ(printed(["movable", "immovable"]), summary.assets) ||
    differ(printed(["liabilities"]), summary.loans)
  );
};

export const cellNote = ({ note, property }: AffidavitCell, locale: Locale): string | null => {
  const L = detailLabels[locale];
  const parts = [
    note,
    property?.count == null ? null : L.properties(property.count),
    property?.area ?? null,
    property?.inherited == null ? null : L.inherited[property.inherited],
  ].filter((part) => part !== null);
  return parts.length === 0 ? null : parts.join(", ");
};
