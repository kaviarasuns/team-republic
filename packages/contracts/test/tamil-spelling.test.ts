import { describe, expect, it } from "vitest";
import { nameKeyWords, tamilInitialLetters, tamilKeyPattern } from "../src/tamil-spelling.ts";

const finds = (word: string, key: string) => new RegExp(`^${tamilKeyPattern(word)}$`).test(key);

describe("tamilKeyPattern", () => {
  it.each([
    ["ஸ்டாலின்", "stalin"],
    ["பழனிசாமி", "palanisami"],
    ["பழனிசாமி", "palanisvami"],
    ["விஜய்", "vijay"],
    ["கனிமொழி", "kanimoli"],
    ["செந்தில்", "sentil"],
    ["பாலாஜி", "palaji"],
    ["சீமான்", "seman"],
    ["ஜெயலலிதா", "jayalalita"],
    ["பன்னீர்செல்வம்", "panerselvam"],
    ["செங்கோட்டையன்", "senkotaiyan"],
    ["மாணிக்கம்", "manickam"],
    ["மாணிக்கம்", "manikam"],
    ["பிச்சாண்டி", "pitcanti"],
    ["வெற்றிவேல்", "vetrivel"],
    ["அன்பழகன்", "anpalakan"],
    ["சுப்பிரமணியன்", "supramanian"],
    ["ராஜேந்திரன்", "rajentran"],
    ["கிருஷ்ணன்", "krisnan"],
    ["லட்சுமணன்", "laksmanan"],
    ["லட்சுமணன்", "latcumanan"],
    ["சீனிவாசன்", "srinivasan"],
    ["சீனிவாசன்", "senivasan"],
    ["ஞானசேகரன்", "knanasekaran"],
    ["இளங்கோவன்", "elankovan"],
    ["இராமன்", "raman"],
    ["சண்முகம்", "sunmukam"],
  ])("%s finds the key %s", (word, key) => {
    expect(finds(word, key)).toBe(true);
  });

  it("reads க as the h that the key leaves out", () => {
    expect(finds("மகாலிங்கம்", "malinkam")).toBe(true);
    expect(finds("மோகன்", "moan")).toBe(true);
    expect(finds("ரகுமான்", "raman")).toBe(true);
    expect(finds("முருகன்", "muruan")).toBe(false);
  });

  it("accepts the common way of typing ௌ with the letter ள", () => {
    expect(finds("கெளதமன்", "kovtaman")).toBe(true);
    expect(finds("கௌதமன்", "kautaman")).toBe(true);
  });

  it("keeps different names apart", () => {
    expect(finds("விஜய்", "vijayakumar")).toBe(false);
    expect(finds("கருணாநிதி", "karunakaran")).toBe(false);
    expect(finds("சேகர்", "sankar")).toBe(false);
  });

  it("gives no pattern for letters that English spelling leaves out", () => {
    expect(["அஃ", "ஃஃ", "ஹ்ஹ்"].map(tamilKeyPattern)).toEqual([null, null, null]);
  });

  it("gives no pattern for a word that would match most names or takes long to look up", () => {
    const words = ["ஹை".repeat(50), "ஹைஹை", "ஐயா", "கமலா".repeat(9)];
    expect(words.map(tamilKeyPattern)).toEqual([null, null, null, null]);
    expect(tamilKeyPattern("அஃப்சல்")).not.toBeNull();
  });

  it("matches the start of a name while the last letter is still being typed", () => {
    expect(new RegExp(`^${tamilKeyPattern("ஸ்டால")}`).test("stalin")).toBe(true);
  });
});

describe("tamilInitialLetters", () => {
  it("reads Tamil initials and the Tamil names of English letters", () => {
    expect(tamilInitialLetters("மு")).toBe("m");
    expect(tamilInitialLetters("க")).toBe("kgch");
    expect(tamilInitialLetters("எஸ்")).toBe("s");
    expect(tamilInitialLetters("இரா")).toBe("r");
    expect(tamilInitialLetters("மணி")).toBeNull();
  });
});

describe("nameKeyWords", () => {
  it("simplifies a name as the database does, word by word", () => {
    expect(nameKeyWords("Dr. BHUVANESWARAN-Gopal, Edappadi")).toBe("tr puvanesvaran kopal etapati");
  });
});
