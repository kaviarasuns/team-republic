type Vowel = "a" | "aa" | "i" | "ii" | "u" | "uu" | "e" | "ee" | "ai" | "o" | "oo" | "au";

interface Letter {
  readonly consonant: string;
  readonly vowel: Vowel | null;
}

const VOWELS: Readonly<Record<string, Vowel>> = {
  அ: "a",
  ஆ: "aa",
  இ: "i",
  ஈ: "ii",
  உ: "u",
  ஊ: "uu",
  எ: "e",
  ஏ: "ee",
  ஐ: "ai",
  ஒ: "o",
  ஓ: "oo",
  ஔ: "au",
};

const VOWEL_SIGNS: Readonly<Record<string, Vowel>> = {
  "\u0bbe": "aa",
  "\u0bbf": "i",
  "\u0bc0": "ii",
  "\u0bc1": "u",
  "\u0bc2": "uu",
  "\u0bc6": "e",
  "\u0bc7": "ee",
  "\u0bc8": "ai",
  "\u0bca": "o",
  "\u0bcb": "oo",
  "\u0bcc": "au",
};

const PULLI = "\u0bcd";

const CONSONANTS: Readonly<Record<string, string>> = {
  க: "[kcq]",
  ங: "n",
  ச: "[scj]",
  ஜ: "j",
  ஞ: "[kj]?ny?",
  ட: "t",
  ண: "n",
  த: "t",
  ந: "n",
  ன: "n",
  ப: "[pf]",
  ம: "m",
  ய: "y?",
  ர: "r",
  ற: "r",
  ல: "l",
  ள: "l",
  ழ: "l",
  வ: "v",
  ஸ: "s",
  ஷ: "s",
  ஶ: "s",
  ஹ: "",
};

const VOWEL_SPELLINGS: Readonly<Record<Vowel, string>> = {
  a: "a",
  aa: "a",
  i: "[iy]",
  ii: "[iey]",
  u: "u",
  uu: "[uo]",
  e: "e",
  ee: "(?:e[iey]?|a[iey])",
  ai: "(?:[ae]?[iy]|[ae])",
  o: "o",
  oo: "o",
  au: "[ao][uv]u?",
};

const INITIAL_LETTERS: Readonly<Record<string, string>> = {
  க: "kgch",
  ச: "scj",
  ஜ: "jg",
  ஞ: "gn",
  ட: "td",
  த: "td",
  ந: "n",
  ன: "n",
  ப: "pbf",
  ம: "m",
  ய: "y",
  ர: "r",
  ல: "l",
  வ: "vw",
  ஸ: "s",
  ஷ: "s",
  ஹ: "h",
  அ: "a",
  ஆ: "a",
  இ: "ie",
  ஈ: "ie",
  உ: "u",
  ஊ: "uo",
  எ: "e",
  ஏ: "ae",
  ஐ: "ia",
  ஒ: "o",
  ஓ: "o",
};

const LETTER_NAMES: Readonly<Record<string, string>> = {
  எப்: "f",
  எஃப்: "f",
  எச்: "h",
  ஹெச்: "h",
  எல்: "l",
  எம்: "m",
  என்: "n",
  ஆர்: "r",
  இரா: "r",
  எஸ்: "s",
  டபிள்யூ: "w",
  டபுள்யூ: "w",
  எக்ஸ்: "x",
  ஒய்: "y",
  இசட்: "z",
  யு: "u",
  யூ: "u",
};

export const nameKeyWords = (text: string): string =>
  text
    .toLowerCase()
    .replace(/[\s\p{P}\p{S}]+/gu, " ")
    .replace(/[dzwb]/g, (letter) => ({ d: "t", z: "l", w: "v", b: "p" })[letter] ?? letter)
    .replace(/[gh]/g, (letter) => (letter === "g" ? "k" : ""))
    .replace(/(.)\1+/g, "$1");

export const isTamil = (word: string): boolean => /\p{Script=Tamil}/u.test(word);

export const isTamilInitial = (word: string): boolean => /^\p{Script=Tamil}\p{M}?$/u.test(word);

export const tamilInitialLetters = (word: string): string | null =>
  LETTER_NAMES[word] ??
  (isTamilInitial(word) ? (INITIAL_LETTERS[Array.from(word)[0] ?? ""] ?? null) : null);

const lettersOf = (word: string): ReadonlyArray<Letter> => {
  const characters = Array.from(
    word.replace(/\u0bc6ள(?!\p{M})/gu, "\u0bcc").replace(/(?<=[க-ஹ])வு/gu, "\u0bcc"),
  );
  return characters.flatMap((character, index): ReadonlyArray<Letter> => {
    const vowel = VOWELS[character];
    if (vowel !== undefined) return [{ consonant: "", vowel }];
    if (/[\p{M}ஃ]/u.test(character)) return [];
    const next = characters[index + 1] ?? "";
    const inherent = CONSONANTS[character] === undefined ? null : "a";
    return [
      { consonant: character, vowel: next === PULLI ? null : (VOWEL_SIGNS[next] ?? inherent) },
    ];
  });
};

const SHORT: Readonly<Partial<Record<Vowel, Vowel>>> = {
  aa: "a",
  ii: "i",
  uu: "u",
  ee: "e",
  oo: "o",
};

const isOneOf = (text: string | undefined, options: string): boolean =>
  text !== undefined && text !== "" && options.includes(text);

const soundsLikeH = (before: Letter, letter: Letter): boolean => {
  if (letter.consonant === "ஹ") return true;
  if (letter.consonant !== "க") return false;
  if (before.consonant === "ம") return true;
  if (isOneOf(before.consonant, "ரஜஷ")) {
    return before.vowel !== null && !isOneOf(letter.vowel ?? "", "aa");
  }
  return before.vowel === "a" && letter.vowel === "aa";
};

const consonantPattern = (letters: ReadonlyArray<Letter>, index: number): string => {
  const { consonant, vowel } = letters[index] ?? { consonant: "", vowel: null };
  const before = letters[index - 1];
  const after = letters[index + 1];
  const spelling = CONSONANTS[consonant] ?? consonant;
  if (vowel === null && after !== undefined) {
    if (consonant === "ற") return after.consonant === "ற" ? "" : "[rt]";
    if (consonant === "ய") return after.consonant === "ய" ? "[iy]?" : "[iy]a?";
    if (isOneOf(consonant, "ஞங")) return "n";
    if (isOneOf(consonant, "ணன") && after.consonant === "ப") return "[nm]";
    if (CONSONANTS[after.consonant] === spelling) return "";
    if (isOneOf(consonant, "கட") && isOneOf(after.consonant, "சஸஷ")) return "";
  }
  if (vowel === null && after === undefined) {
    if (consonant === "ய") return "[iy]";
    if (consonant === "ங") return "nk?";
  }
  if (before !== undefined && before.vowel === null) {
    if (before.consonant === "க" && consonant === "க") return "(?:c?k|[cq])";
    if (before.consonant === "ச" && consonant === "ச") return "(?:tc|[scj])";
    if (before.consonant === "ற" && consonant === "ற") return "(?:tr?|r)";
    if (before.consonant === "ன" && consonant === "ற") return "t?r";
    if (isOneOf(before.consonant, "கட") && isOneOf(consonant, "சஸஷ")) {
      return "(?:ks|x|tc|ts|c|s)";
    }
  }
  if (index === 0 && consonant === "ய") return "y";
  if (before?.vowel != null && isOneOf(consonant, "சஜஸ") && vowel !== null) {
    return consonant === "ஜ" ? "[jl]" : `[scjl]${vowel === "aa" ? "v?" : ""}`;
  }
  if (index === 0 && consonant === "ச" && vowel === "ii") return "[sc]r?";
  if (consonant === "வ" && before?.vowel === "u" && isOneOf(before.consonant, "சஸ")) return "v?";
  if (isOneOf(consonant, "சஸ") && vowel === "aa") return `${spelling}v?`;
  return spelling;
};

const vowelPattern = (letters: ReadonlyArray<Letter>, index: number): string => {
  const { consonant, vowel } = letters[index] ?? { consonant: "", vowel: null };
  if (vowel === null) return "";
  const before = letters[index - 1];
  const after = letters[index + 1];
  const spelling = VOWEL_SPELLINGS[vowel];
  if (index === 0 && consonant === "") {
    if (vowel === "ii") return `${spelling}a?`;
    if (vowel === "i") return isOneOf(after?.consonant, "ரல") ? "[iey]?" : "[iey]";
    if (vowel === "u" && isOneOf(after?.consonant, "ரல")) return "u?";
    if (vowel === "e" || vowel === "ee") return `y?${spelling}`;
  }
  if (consonant === "ஜ" && vowel === "e") return "[ea]";
  if (index === 0 && vowel === "a" && isOneOf(consonant, "ரலஜக")) return "[ae]";
  if (index === 0 && vowel === "aa" && isOneOf(consonant, "ஜத")) return "[ao]";
  if (index === 0 && vowel === "ee" && isOneOf(consonant, "டஜப")) return "[ae][iey]?";
  if (index === 0 && vowel === "a" && isOneOf(consonant, "சஷ") && after?.consonant === "ண") {
    return "[au]";
  }
  if (index === 0 && vowel === "u" && consonant === "ம" && after?.consonant !== "ர") return "[uo]";
  if (vowel === "a" && consonant === "க" && before?.consonant === "க" && after?.consonant === "ர") {
    return "a?";
  }
  if (vowel === "a" && after === undefined) return "a?";
  if (
    vowel === "a" &&
    index === letters.length - 2 &&
    index > 0 &&
    isOneOf(after?.consonant, "ரத")
  ) {
    return "[ae]";
  }
  if (vowel === "u" && after === undefined && isOneOf(consonant, "தடல")) return "u?";
  if (vowel === "u" && isOneOf(consonant, "சஸ") && after?.consonant === "வ") return "u?";
  if (vowel === "u" && isOneOf(consonant, "சஷ") && before?.vowel === null) {
    return isOneOf(before.consonant, "கட") ? "u?" : spelling;
  }
  if (vowel === "u" && consonant === "ய") return "[ui]";
  if (vowel === "i" && isOneOf(consonant, "கதபட") && after?.consonant === "ர") return "[iy]?";
  if (vowel === "u" && consonant === "ர" && before?.vowel === "i") return "[iu]";
  return spelling;
};

const LONGEST_WORD = 24;

const canBeLeftOut = (pattern: string): boolean => new RegExp(`^(?:${pattern})$`).test("");

export const tamilKeyPattern = (word: string): string | null => {
  const letters = lettersOf(word);
  if (letters.length > LONGEST_WORD) return null;
  const spellings = letters.map((letter, index) => {
    const before = letters[index - 1];
    const consonant = consonantPattern(letters, index);
    const vowel = vowelPattern(letters, index);
    if (before === undefined || before.vowel === null || !soundsLikeH(before, letter)) {
      return { pattern: `${consonant}${vowel}`, needsConsonant: !canBeLeftOut(consonant) };
    }
    const sameVowel =
      letter.vowel !== null &&
      (SHORT[letter.vowel] ?? letter.vowel) === (SHORT[before.vowel] ?? before.vowel);
    if (sameVowel || letter.vowel === "u") {
      return { pattern: `(?:${consonant}${vowel})?`, needsConsonant: false };
    }
    return {
      pattern: consonant === "" ? vowel : `(?:${consonant})?${vowel}`,
      needsConsonant: false,
    };
  });
  return spellings.some(({ needsConsonant }) => needsConsonant)
    ? spellings.map(({ pattern }) => pattern).join("")
    : null;
};
