import { formatDate, labels, type Locale } from "@team-republic/client";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { en } from "../guide/en.ts";
import { ta } from "../guide/ta.ts";
import {
  CHECKED_ON,
  documentUrls,
  type GuideDocument,
  type GuideGroup,
  type GuideText,
  type GuideTopic,
  groups,
  type Topic,
  topics,
} from "../guide/topics.ts";
import { useLocale } from "../lib/locale.tsx";
import { usePageTitle } from "../lib/page-title.ts";

export const Route = createFileRoute("/guide")({
  component: GuidePage,
});

const texts: Record<Locale, GuideText> = { en, ta };
const groupOrder: ReadonlyArray<GuideGroup> = ["before", "day", "seats", "candidates"];

const textLink =
  "underline decoration-neutral-400 underline-offset-2 hover:text-neutral-900 hover:decoration-neutral-800";
const button =
  "inline-flex min-h-11 cursor-pointer items-center rounded-lg border border-neutral-300 bg-white px-4 text-sm font-medium text-neutral-900 hover:bg-neutral-100";

function GuidePage() {
  const { locale } = useLocale();
  const L = labels[locale];
  const text = texts[locale];
  usePageTitle(L.guide);

  return (
    <div className="space-y-8 text-neutral-800">
      <header className="space-y-3">
        <h1 className="text-2xl font-semibold text-neutral-900">{L.guide}</h1>
        <p>{text.intro}</p>
        <p className="text-sm text-neutral-600">{text.checked(formatDate(CHECKED_ON, locale))}</p>
      </header>

      <nav
        aria-labelledby="guide-contents"
        className="rounded-xl bg-white px-4 pt-4 pb-2 shadow-card"
      >
        <h2 id="guide-contents" className="font-semibold text-neutral-900">
          {text.contents}
        </h2>
        <ul className="mt-1 divide-y divide-neutral-100 text-sm">
          {groupOrder.flatMap((group) =>
            groups[group].map((topic) => (
              <li key={topic}>
                <Link
                  to="/guide"
                  hash={topic}
                  className={`flex min-h-11 items-center py-2 ${textLink}`}
                >
                  {text.answers[topic].question}
                </Link>
              </li>
            )),
          )}
        </ul>
      </nav>

      {groupOrder.map((group) => (
        <section key={group} aria-labelledby={`guide-${group}`} className="space-y-3">
          <h2 id={`guide-${group}`} className="text-lg font-semibold text-neutral-900">
            {text.groups[group]}
          </h2>
          {groups[group].map((topic) => (
            <Answer key={topic} topic={topic} locale={locale} />
          ))}
        </section>
      ))}
    </div>
  );
}

function Answer({ topic, locale }: { topic: GuideTopic; locale: Locale }) {
  const text = texts[locale];
  const { question, text: opening, list, steps, more } = text.answers[topic];
  const { act, pages, phones, sources }: Topic = topics[topic];
  return (
    <article
      id={topic}
      aria-labelledby={`${topic}-question`}
      className="scroll-mt-28 space-y-3 rounded-xl bg-white px-4 py-4 shadow-card sm:scroll-mt-20 sm:px-5"
    >
      <h3 id={`${topic}-question`} className="text-lg leading-snug font-semibold text-neutral-900">
        {question}
      </h3>
      {opening.map((paragraph) => (
        <p key={paragraph}>{paragraph}</p>
      ))}
      {list === undefined ? null : (
        <ul className="list-disc space-y-1 pl-5">
          {list.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      )}
      {steps === undefined ? null : (
        <ol className="list-decimal space-y-2 pl-6">
          {steps.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
      )}
      {more?.map((paragraph) => (
        <p key={paragraph}>{paragraph}</p>
      ))}
      <div className="flex flex-wrap gap-2">
        {act === undefined ? null : (
          <a
            href={documentUrls[act]}
            target="_blank"
            rel="noopener noreferrer"
            className={`${button} break-all`}
          >
            {new URL(documentUrls[act]).host}
            <span className="sr-only"> ({text.officialSite})</span>
          </a>
        )}
        {phones?.map((phone) => (
          <a key={phone} href={`tel:${phone.replaceAll(" ", "")}`} className={button}>
            {text.call} {phone}
          </a>
        ))}
        <ShareAnswer topic={topic} question={question} locale={locale} />
      </div>
      {pages === undefined ? null : (
        <p className="flex flex-wrap items-center gap-x-3 text-sm">
          {text.onThisSite}:
          {pages.map((page) => (
            <SitePage key={page} page={page} locale={locale} />
          ))}
        </p>
      )}
      <div className="border-t border-neutral-100 pt-3 text-xs text-neutral-600">
        <h4 className="font-medium">{text.sources}</h4>
        <ul>
          {sources.map(([document, place]) => (
            <li key={document}>
              <a
                href={documentUrls[document]}
                target="_blank"
                rel="noopener noreferrer"
                className={`inline-flex items-center py-1.5 max-sm:min-h-11 ${textLink}`}
              >
                {sourceName(text, document, place)}
              </a>
            </li>
          ))}
        </ul>
      </div>
    </article>
  );
}

const sourceName = (text: GuideText, document: GuideDocument, place?: string): string => {
  const words = text.places[document];
  const name = text.documents[document];
  if (place === undefined || words === undefined) return name;
  return `${name}, ${/[,–]/.test(place) ? words.many : words.one} ${place}`;
};

function SitePage({ page, locale }: { page: NonNullable<Topic["pages"]>[number]; locale: Locale }) {
  const L = labels[locale];
  const [to, name] = (
    {
      home: ["/", L.findMySeat],
      mps: ["/mps", L.mps],
      elections: ["/elections", L.elections],
      candidates: ["/candidates", L.searchCandidates],
    } as const
  )[page];
  return (
    <Link to={to} className={`py-3 ${textLink}`}>
      {name}
    </Link>
  );
}

function ShareAnswer({
  topic,
  question,
  locale,
}: {
  topic: GuideTopic;
  question: string;
  locale: Locale;
}) {
  const L = labels[locale];
  const text = texts[locale];
  const [copy, setCopy] = useState<"idle" | "copied" | "failed">("idle");
  const canShare = "share" in navigator;

  const address = () => new URL(`/guide#${topic}`, window.location.origin).href;

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(address());
      setCopy("copied");
    } catch {
      setCopy("failed");
    }
  };

  const share = async () => {
    try {
      await navigator.share({ title: question, url: address() });
    } catch (error) {
      if (!(error instanceof DOMException && error.name === "AbortError")) await copyLink();
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={canShare ? share : copyLink}
        aria-describedby={`${topic}-question`}
        className={button}
      >
        {copy === "copied" ? `✓ ${L.play.copied}` : canShare ? L.share : text.copyLink}
      </button>
      <p role="status" className={copy === "failed" ? "w-full text-sm" : "sr-only"}>
        {copy === "failed" ? text.copyFailed : copy === "copied" ? L.play.copied : ""}
      </p>
    </>
  );
}
