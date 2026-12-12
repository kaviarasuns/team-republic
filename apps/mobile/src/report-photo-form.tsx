import { useAtomSet } from "@effect/atom-react";
import { labels, type Locale, PHOTO_REACTIVITY_KEYS, reportPhotoAtom } from "@team-republic/client";
import type { PhotoId, PhotoReportReason, PhotoReporterRole } from "@team-republic/contracts";
import * as Exit from "effect/Exit";
import { useState } from "react";
import { AccessibilityInfo, Pressable, Text, TextInput, View } from "react-native";

import {
  buildReportPayload,
  REPORT_CONTACT_MAX,
  REPORT_DETAILS_MAX,
  REPORT_REASONS,
  REPORTER_ROLES,
} from "./report-payload";

type Status = "closed" | "open" | "sending" | "sent" | "failed";

const fieldClass =
  "mt-1 min-h-11 rounded-lg border border-neutral-300 bg-white px-3 py-2 text-base text-neutral-900 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-100";

/** One question answered by tapping a choice, like a radio group. */
const ChoiceGroup = <T extends string>({
  label,
  choices,
  selected,
  onSelect,
  choiceLabel,
}: {
  readonly label: string;
  readonly choices: readonly T[];
  readonly selected: T;
  readonly onSelect: (choice: T) => void;
  readonly choiceLabel: (choice: T) => string;
}) => (
  <View>
    <Text className="text-sm text-neutral-700 dark:text-neutral-300">{label}</Text>
    <View accessibilityLabel={label} accessibilityRole="radiogroup" className="mt-1 gap-2">
      {choices.map((choice) => {
        const isSelected = choice === selected;
        return (
          <Pressable
            key={choice}
            accessibilityRole="radio"
            accessibilityState={{ selected: isSelected, checked: isSelected }}
            onPress={() => onSelect(choice)}
            className={
              isSelected
                ? "min-h-11 justify-center rounded-lg bg-neutral-900 px-3 dark:bg-neutral-100"
                : "min-h-11 justify-center rounded-lg border border-neutral-300 px-3 active:bg-neutral-100 dark:border-neutral-700 dark:active:bg-neutral-800"
            }
          >
            <Text
              className={
                isSelected
                  ? "text-base font-medium text-white dark:text-neutral-900"
                  : "text-base text-neutral-900 dark:text-neutral-100"
              }
            >
              {choiceLabel(choice)}
            </Text>
          </Pressable>
        );
      })}
    </View>
  </View>
);

/**
 * "Report this photo": who is reporting, why, and optional details. The API
 * hides the photo as soon as the report arrives; `onReported` lets the screen
 * swap the photo for the placeholder straight away.
 */
export const ReportPhotoForm = ({
  photoId,
  locale,
  onReported,
}: {
  readonly photoId: PhotoId;
  readonly locale: Locale;
  readonly onReported: () => void;
}) => {
  const L = labels[locale];
  const report = useAtomSet(reportPhotoAtom, { mode: "promiseExit" });
  const [status, setStatus] = useState<Status>("closed");
  const [role, setRole] = useState<PhotoReporterRole>("candidate");
  const [reason, setReason] = useState<PhotoReportReason>("wrong_person");
  const [details, setDetails] = useState("");
  const [contact, setContact] = useState("");

  if (status === "sent") {
    return (
      <Text
        accessibilityLiveRegion="polite"
        className="mt-3 text-sm text-neutral-700 dark:text-neutral-300"
      >
        {L.reportThanks}
      </Text>
    );
  }

  if (status === "closed") {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={L.reportPhoto}
        className="min-h-11 justify-center self-start active:opacity-70"
        onPress={() => setStatus("open")}
      >
        <Text className="text-sm text-neutral-600 underline dark:text-neutral-400">
          {L.reportPhoto}
        </Text>
      </Pressable>
    );
  }

  const sending = status === "sending";

  const submit = async () => {
    setStatus("sending");
    const exit = await report({
      payload: buildReportPayload({ photoId, reporterRole: role, reason, details, contact }),
      reactivityKeys: PHOTO_REACTIVITY_KEYS,
    });
    if (Exit.isSuccess(exit)) {
      setStatus("sent");
      AccessibilityInfo.announceForAccessibility(L.reportThanks);
      onReported();
    } else {
      setStatus("failed");
    }
  };

  return (
    <View className="mt-3 gap-4 rounded-lg border border-neutral-200 bg-white p-3 dark:border-neutral-800 dark:bg-neutral-950">
      <Text
        accessibilityRole="header"
        className="text-base font-medium text-neutral-900 dark:text-neutral-100"
      >
        {L.reportPhoto}
      </Text>
      <ChoiceGroup
        choiceLabel={(value) => L.reporterRole[value]}
        choices={REPORTER_ROLES}
        label={L.reportWho}
        onSelect={setRole}
        selected={role}
      />
      <ChoiceGroup
        choiceLabel={(value) => L.reason[value]}
        choices={REPORT_REASONS}
        label={L.reportReason}
        onSelect={setReason}
        selected={reason}
      />
      <View>
        <Text className="text-sm text-neutral-700 dark:text-neutral-300">{L.reportDetails}</Text>
        <TextInput
          accessibilityLabel={L.reportDetails}
          className={`${fieldClass} min-h-24`}
          maxLength={REPORT_DETAILS_MAX}
          multiline
          onChangeText={setDetails}
          textAlignVertical="top"
          value={details}
        />
      </View>
      <View>
        <Text className="text-sm text-neutral-700 dark:text-neutral-300">{L.reportContact}</Text>
        <TextInput
          accessibilityLabel={L.reportContact}
          autoCapitalize="none"
          autoCorrect={false}
          className={fieldClass}
          maxLength={REPORT_CONTACT_MAX}
          onChangeText={setContact}
          value={contact}
        />
      </View>
      {status === "failed" ? (
        <Text accessibilityRole="alert" className="text-sm text-red-800 dark:text-red-300">
          {L.reportFailed}
        </Text>
      ) : null}
      <View className="flex-row gap-2">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={sending ? L.sending : L.send}
          accessibilityState={{ disabled: sending, busy: sending }}
          className={`min-h-11 justify-center rounded-lg bg-neutral-900 px-4 active:bg-neutral-700 dark:bg-neutral-100 dark:active:bg-neutral-300 ${sending ? "opacity-60" : ""}`}
          disabled={sending}
          onPress={() => {
            void submit();
          }}
        >
          <Text className="text-base font-medium text-white dark:text-neutral-900">
            {sending ? L.sending : L.send}
          </Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={L.cancel}
          className="min-h-11 justify-center rounded-lg border border-neutral-300 px-4 active:bg-neutral-100 dark:border-neutral-700 dark:active:bg-neutral-800"
          disabled={sending}
          onPress={() => setStatus("closed")}
        >
          <Text className="text-base text-neutral-900 dark:text-neutral-100">{L.cancel}</Text>
        </Pressable>
      </View>
    </View>
  );
};
