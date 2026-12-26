import { labels, type Locale } from "@team-republic/client";
import { Link } from "@tanstack/react-router";
import type { GuideTopic } from "../guide/topics.ts";

export function GuideLink({
  topic,
  subject,
  locale,
}: {
  topic: GuideTopic;
  subject: string;
  locale: Locale;
}) {
  return (
    <Link
      to="/guide"
      hash={topic}
      className="-my-3.5 inline-block py-3.5 text-xs font-normal whitespace-nowrap text-neutral-600 underline decoration-neutral-400 underline-offset-2 hover:text-neutral-900 hover:decoration-neutral-800"
    >
      {labels[locale].whatIsThis}
      <span className="sr-only"> {subject}</span>
    </Link>
  );
}
