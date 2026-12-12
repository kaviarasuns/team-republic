import { useAtomSet } from "@effect/atom-react";
import { labels, type Locale, PHOTO_REACTIVITY_KEYS, reportPhotoAtom } from "@team-republic/client";
import type { PhotoId, PhotoReportReason, PhotoReporterRole } from "@team-republic/contracts";
import * as Exit from "effect/Exit";
import { type FormEvent, useId, useState } from "react";

const ROLES: readonly PhotoReporterRole[] = ["candidate", "agent", "photographer", "other"];
const REASONS: readonly PhotoReportReason[] = [
  "copyright",
  "wrong_person",
  "out_of_date",
  "privacy",
  "other",
];

type Status = "closed" | "open" | "sending" | "sent" | "failed";

/**
 * "Report this photo": who is reporting, why, and optional details. The API
 * hides the photo as soon as the report arrives; `onReported` lets the page
 * swap the photo for the placeholder straight away.
 */
export function ReportPhotoForm({
  photoId,
  locale,
  onReported,
}: {
  photoId: PhotoId;
  locale: Locale;
  onReported: () => void;
}) {
  const L = labels[locale];
  const report = useAtomSet(reportPhotoAtom, { mode: "promiseExit" });
  const [status, setStatus] = useState<Status>("closed");
  const [role, setRole] = useState<PhotoReporterRole>("candidate");
  const [reason, setReason] = useState<PhotoReportReason>("wrong_person");
  const [details, setDetails] = useState("");
  const [contact, setContact] = useState("");
  const id = useId();

  if (status === "sent") {
    return (
      <p className="mt-2 text-sm text-neutral-700" role="status">
        {L.reportThanks}
      </p>
    );
  }

  if (status === "closed") {
    return (
      <button
        type="button"
        onClick={() => setStatus("open")}
        className="mt-2 text-xs text-neutral-600 underline decoration-neutral-400 underline-offset-2 hover:text-neutral-900"
      >
        {L.reportPhoto}
      </button>
    );
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setStatus("sending");
    const exit = await report({
      payload: {
        photoId,
        reporterRole: role,
        reason,
        details: details.slice(0, 2000),
        ...(contact.trim() === "" ? {} : { contact: contact.slice(0, 200) }),
      },
      reactivityKeys: PHOTO_REACTIVITY_KEYS,
    });
    if (Exit.isSuccess(exit)) {
      setStatus("sent");
      onReported();
    } else {
      setStatus("failed");
    }
  };

  const field = "mt-1 w-full rounded-md border border-neutral-300 px-2 py-1.5 text-sm";

  return (
    <form
      onSubmit={submit}
      className="mt-3 space-y-3 rounded-md border border-neutral-200 bg-neutral-50 p-3 text-sm"
      aria-labelledby={`${id}-title`}
    >
      <p id={`${id}-title`} className="font-medium text-neutral-900">
        {L.reportPhoto}
      </p>
      <label className="block text-neutral-700">
        {L.reportWho}
        <select
          className={field}
          value={role}
          onChange={(event) => setRole(event.target.value as PhotoReporterRole)}
        >
          {ROLES.map((value) => (
            <option key={value} value={value}>
              {L.reporterRole[value]}
            </option>
          ))}
        </select>
      </label>
      <label className="block text-neutral-700">
        {L.reportReason}
        <select
          className={field}
          value={reason}
          onChange={(event) => setReason(event.target.value as PhotoReportReason)}
        >
          {REASONS.map((value) => (
            <option key={value} value={value}>
              {L.reason[value]}
            </option>
          ))}
        </select>
      </label>
      <label className="block text-neutral-700">
        {L.reportDetails}
        <textarea
          className={field}
          rows={3}
          maxLength={2000}
          value={details}
          onChange={(event) => setDetails(event.target.value)}
        />
      </label>
      <label className="block text-neutral-700">
        {L.reportContact}
        <input
          className={field}
          maxLength={200}
          value={contact}
          onChange={(event) => setContact(event.target.value)}
        />
      </label>
      {status === "failed" ? (
        <p className="text-red-800" role="alert">
          {L.reportFailed}
        </p>
      ) : null}
      <div className="flex gap-2">
        <button
          type="submit"
          disabled={status === "sending"}
          className="rounded-md bg-neutral-900 px-3 py-1.5 font-medium text-white hover:bg-neutral-700 disabled:opacity-60"
        >
          {status === "sending" ? L.sending : L.send}
        </button>
        <button
          type="button"
          onClick={() => setStatus("closed")}
          className="rounded-md border border-neutral-300 px-3 py-1.5 text-neutral-800 hover:bg-neutral-100"
        >
          {L.cancel}
        </button>
      </div>
    </form>
  );
}
