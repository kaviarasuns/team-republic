import {
  buildShareCard,
  labels,
  type Locale,
  type SeatMember,
  type ShareCard,
  shareCardFileName,
  shareCardLines,
} from "@team-republic/client";
import type { ConstituencyResult } from "@team-republic/contracts";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { lockScroll, trapTab } from "../lib/modal.ts";
import { CARD_HEIGHT, CARD_WIDTH } from "../lib/share-card-layout.ts";
import { drawShareCard } from "../lib/share-card-picture.ts";

export const quietButton =
  "min-h-11 cursor-pointer rounded-lg bg-white px-3.5 py-2 text-sm font-medium text-neutral-900 shadow-[inset_0_0_0_1px_rgb(0_0_0/0.18)] hover:bg-neutral-100";
export const strongButton =
  "min-h-11 cursor-pointer rounded-lg bg-neutral-900 px-3.5 py-2 text-sm font-medium text-white hover:bg-neutral-700";

export function ShareResult({
  data,
  member,
  locale,
}: {
  data: ConstituencyResult;
  member: SeatMember | null;
  locale: Locale;
}) {
  const L = labels[locale];
  const buttonRef = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const card = useMemo(() => buildShareCard(data, locale, member), [data, locale, member]);
  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
        className={quietButton}
      >
        {L.shareResult}
      </button>
      {open ? (
        <ShareDialog
          card={card}
          fileName={shareCardFileName(data)}
          locale={locale}
          onClosed={() => {
            setOpen(false);
            buttonRef.current?.focus({ preventScroll: true });
          }}
        />
      ) : null}
    </>
  );
}

type Picture =
  | { readonly status: "drawing" }
  | { readonly status: "failed" }
  | { readonly status: "ready"; readonly url: string; readonly file: File };

const usePicture = (card: ShareCard, fileName: string): Picture => {
  const [picture, setPicture] = useState<Picture>({ status: "drawing" });
  useEffect(() => {
    let current = true;
    let url: string | null = null;
    drawShareCard(card).then(
      (blob) => {
        if (!current) return;
        const file = new File([blob], fileName, { type: "image/png" });
        url = URL.createObjectURL(file);
        setPicture({ status: "ready", url, file });
      },
      () => {
        if (current) setPicture({ status: "failed" });
      },
    );
    return () => {
      current = false;
      if (url !== null) URL.revokeObjectURL(url);
    };
  }, [card, fileName]);
  return picture;
};

const canShare = (file: File): boolean =>
  "canShare" in navigator && navigator.canShare({ files: [file] });

const wasCancelled = (error: unknown): boolean =>
  error instanceof DOMException && error.name === "AbortError";

function ShareDialog({
  card,
  fileName,
  locale,
  onClosed,
}: {
  card: ShareCard;
  fileName: string;
  locale: Locale;
  onClosed: () => void;
}) {
  const L = labels[locale];
  const titleId = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const picture = usePicture(card, fileName);
  const [shareFailed, setShareFailed] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog !== null && !dialog.open) dialog.showModal();
    return lockScroll();
  }, []);

  const share = async (file: File) => {
    setShareFailed(false);
    try {
      await navigator.share({ files: [file] });
    } catch (error) {
      if (!wasCancelled(error)) setShareFailed(true);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onClose={onClosed}
      onClick={(event) => {
        if (event.target === event.currentTarget) event.currentTarget.close();
      }}
      onKeyDown={(event) => {
        if (event.key === "Tab") trapTab(event.currentTarget, event);
      }}
      className="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100vw-2rem)] max-w-md overflow-hidden rounded-2xl bg-white text-neutral-900 shadow-panel backdrop:bg-neutral-950/50 open:flex"
    >
      <div className="flex min-h-0 w-full flex-col">
        <h2 id={titleId} className="px-5 pt-4 pb-3 font-semibold">
          {L.shareResult}
        </h2>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5">
          {picture.status === "ready" ? (
            <img
              src={picture.url}
              alt={L.pictureOfResult}
              className="block h-auto w-full rounded-lg shadow-card"
            />
          ) : (
            <p
              role={picture.status === "failed" ? "alert" : "status"}
              style={{ aspectRatio: `${CARD_WIDTH} / ${CARD_HEIGHT}` }}
              className="grid place-items-center rounded-lg bg-neutral-100 p-6 text-center text-sm text-neutral-700"
            >
              {picture.status === "failed" ? L.pictureFailed : L.makingPicture}
            </p>
          )}
          <ul className="sr-only">
            {shareCardLines(card).map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </div>
        {shareFailed ? (
          <p role="alert" className="px-5 pt-3 text-sm text-red-800">
            {L.shareFailed}
          </p>
        ) : null}
        <div className="flex flex-wrap gap-2 px-5 pt-3 pb-4">
          {picture.status === "ready" ? (
            <>
              {canShare(picture.file) ? (
                <button type="button" onClick={() => share(picture.file)} className={strongButton}>
                  {L.share}
                </button>
              ) : null}
              <a
                href={picture.url}
                download={fileName}
                className={canShare(picture.file) ? quietButton : strongButton}
              >
                {L.savePicture}
              </a>
            </>
          ) : null}
          <button
            type="button"
            onClick={() => dialogRef.current?.close()}
            className={`${quietButton} ml-auto`}
          >
            {L.close}
          </button>
        </div>
      </div>
    </dialog>
  );
}
