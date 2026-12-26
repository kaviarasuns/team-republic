import { describe, expect, it } from "vitest";
import { en } from "../src/guide/en.ts";
import { ta } from "../src/guide/ta.ts";
import {
  documentUrls,
  type GuideAnswer,
  type GuideTopic,
  groups,
  type Topic,
  topics,
} from "../src/guide/topics.ts";

const topicIds = Object.values(groups).flat();

const officialHosts = [
  "eci.gov.in",
  "elections.tn.gov.in",
  "assembly.tn.gov.in",
  "indiacode.gov.in",
];

const allText = ({ question, text, list = [], steps = [], more = [] }: GuideAnswer) =>
  [question, ...text, ...list, ...steps, ...more].join("\n");

const numbersIn = (answer: GuideAnswer) =>
  [...new Set(allText(answer).match(/\d+/g) ?? [])].map(Number).toSorted((a, b) => a - b);

const sitesIn = (answer: GuideAnswer) => allText(answer).match(/[a-z]+\.eci\.gov\.in/g) ?? [];

const sentences = ({ text, more = [] }: GuideAnswer) =>
  [...text, ...more]
    .join(" ")
    .replace(/(?:எம்|எல்|பி|ஏ)\./g, "")
    .split(/[.?]\s|:$/)
    .filter((sentence) => sentence.trim() !== "").length;

describe("voter guide", () => {
  it("puts every topic in exactly one group", () => {
    expect(topicIds.toSorted()).toEqual(Object.keys(topics).toSorted());
  });

  it("links only to official sites", () => {
    for (const url of Object.values(documentUrls)) {
      const { host, protocol } = new URL(url);
      expect(protocol).toBe("https:");
      expect(
        officialHosts.some((official) => host === official || host.endsWith(`.${official}`)),
        url,
      ).toBe(true);
    }
  });

  it.each(topicIds)("answers %s the same way in both languages", (id: GuideTopic) => {
    const topic: Topic = topics[id];
    expect(topic.sources.length).toBeGreaterThan(0);
    expect(numbersIn(ta.answers[id])).toEqual(numbersIn(en.answers[id]));
    expect(sitesIn(ta.answers[id])).toEqual(sitesIn(en.answers[id]));
    expect(ta.answers[id].list?.length).toBe(en.answers[id].list?.length);
    expect(ta.answers[id].steps?.length).toBe(en.answers[id].steps?.length);
  });

  it.each(topicIds)("keeps %s to two to five sentences", (id: GuideTopic) => {
    for (const text of [en, ta]) {
      expect(sentences(text.answers[id])).toBeGreaterThanOrEqual(2);
      expect(sentences(text.answers[id])).toBeLessThanOrEqual(5);
    }
  });
});
