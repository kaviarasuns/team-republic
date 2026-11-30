import { apiUrl, initials, labels, type Locale } from "@team-republic/client";
import type { CandidatePhoto, LocalizedName } from "@team-republic/contracts";
import { useState } from "react";
import { Image, Text, View } from "react-native";

import { displayName } from "./display-name";

/** `sm` for a row in a candidate list, `lg` for the candidate's own profile. */
const SIZES = {
  sm: { box: "h-14 w-11", text: "text-sm" },
  lg: { box: "h-40 w-32", text: "text-3xl" },
} as const;

export type CandidateAvatarSize = keyof typeof SIZES;

/**
 * A candidate's photo, or their initials on one neutral grey when there is
 * none. Same size and crop for every candidate, with no party colour or
 * symbol (product-doc "Candidate photos").
 */
export const CandidateAvatar = ({
  name,
  photo,
  locale,
  size,
}: {
  readonly name: LocalizedName;
  readonly photo: CandidatePhoto | null;
  readonly locale: Locale;
  readonly size: CandidateAvatarSize;
}) => {
  const [failed, setFailed] = useState(false);
  const { box, text } = SIZES[size];

  if (photo !== null && !failed) {
    return (
      <Image
        accessibilityLabel={labels[locale].photoOf(displayName(name, locale))}
        className={`${box} rounded-md bg-neutral-100 dark:bg-neutral-800`}
        onError={() => setFailed(true)}
        resizeMode="cover"
        source={{ uri: apiUrl(photo.path) }}
      />
    );
  }

  return (
    <View
      accessibilityElementsHidden
      className={`${box} items-center justify-center rounded-md bg-neutral-200 dark:bg-neutral-700`}
      importantForAccessibility="no-hide-descendants"
    >
      <Text className={`${text} font-medium text-neutral-600 dark:text-neutral-300`}>
        {initials(name, locale)}
      </Text>
    </View>
  );
};
