import { labels, type Locale } from "@team-republic/client";
import { useState } from "react";

export const strongButton =
  "min-h-11 cursor-pointer rounded-xl bg-neutral-900 px-4 text-sm font-semibold text-white transition-[background-color,scale] duration-150 ease-out-strong hover:bg-neutral-700 active:scale-95 motion-reduce:transition-none";
const quietButton =
  "min-h-11 cursor-pointer rounded-xl bg-white px-4 text-sm font-medium shadow-[inset_0_0_0_1px_rgb(0_0_0/0.18)] transition-[background-color,scale] duration-150 ease-out-strong hover:bg-neutral-100 active:scale-95 motion-reduce:transition-none";

export function ShareText({
  text,
  copyLabel,
  isQuiet = false,
  locale,
}: {
  text: string;
  copyLabel: string;
  isQuiet?: boolean;
  locale: Locale;
}) {
  const L = labels[locale];
  const [copy, setCopy] = useState<"idle" | "copied" | "failed">("idle");
  const canShare = "share" in navigator;
  const mainButton = isQuiet ? quietButton : strongButton;

  const copyText = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopy("copied");
    } catch {
      setCopy("failed");
    }
  };
  const share = async () => {
    try {
      await navigator.share({ text });
    } catch (error) {
      if (!(error instanceof DOMException && error.name === "AbortError")) await copyText();
    }
  };

  return (
    <div className="mt-3">
      <div className="flex flex-wrap gap-2">
        {canShare ? (
          <button type="button" onClick={share} className={mainButton}>
            {L.share}
          </button>
        ) : null}
        <button type="button" onClick={copyText} className={canShare ? quietButton : mainButton}>
          {copy === "copied" ? `✓ ${L.play.copied}` : copyLabel}
        </button>
      </div>
      <p role="status" className={copy === "failed" ? "mt-2 text-sm text-neutral-700" : "sr-only"}>
        {copy === "failed" ? L.play.copyFailed : copy === "copied" ? L.play.copied : ""}
      </p>
      {copy === "failed" ? (
        <textarea
          readOnly
          aria-label={L.shareResult}
          value={text}
          rows={7}
          onFocus={(event) => event.target.select()}
          className="mt-2 w-full rounded-lg border border-neutral-300 p-2.5 text-sm"
        />
      ) : null}
    </div>
  );
}
