const WRONG_FORM_SHA256 = new Set([
  "f3e248ce19b17c03ca6d687a32cf436174302eaefc72f6c2671b4e5002780c8d",
  "34571b973acd370598848d2e116db075a6d0fca3f5aa469b14236ab72893512b",
  "a1c619609281bc42ba69f0725f80476563b65938c7bff09d5e1e663ebee24bed",
  "d5fe516a6a69609f75def32cecc54a4428d831cd4357c1d3a059691b11d99b5a",
  "1a7f9c8fa4240c0bf74e1ad5fd9a0303884fc6e0507534d3de6bbed4c3bc2091",
  "122c08b953c0b2c126e583190e493ed63f7dd0d36f39b331fc3b3c230624d8a6",
]);

const WRONG_FOR_ONE_AFFIDAVIT: ReadonlyMap<string, string> = new Map([
  ["c66d5f158ad7290b79d48b67b2990616efb354a49699577b8541bb22747dc426", "17477"],
]);

export const isAnotherPersonsForm = (sha256: string, affidavitId: string | null): boolean =>
  WRONG_FORM_SHA256.has(sha256) ||
  (affidavitId !== null && WRONG_FOR_ONE_AFFIDAVIT.get(sha256) === affidavitId);
