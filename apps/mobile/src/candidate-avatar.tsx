import { apiUrl, initials, labels, type Locale } from "@team-republic/client";
import type { CandidatePhoto, LocalizedName } from "@team-republic/contracts";
import { useState } from "react";
import { Image, Text, View } from "react-native";

import { displayName } from "./display-name";

/**
 * A candidate's photo, or their initials on one neutral grey when there is
 * none. Same size and crop for every candidate, with no party colour or
 * symbol (product-doc "Candidate photos").
 */
export const CandidateAvatar = ({
  name,
  photo,
  locale,
}: {
  readonly name: LocalizedName;
  readonly photo: CandidatePhoto | null;
  readonly locale: Locale;
}) => {
  const [failed, setFailed] = useState(false);

  if (photo !== null && !failed) {
    return (
      <Image
        accessibilityLabel={labels[locale].photoOf(displayName(name, locale))}
        className="h-14 w-11 rounded-md bg-neutral-100 dark:bg-neutral-800"
        onError={() => setFailed(true)}
        resizeMode="cover"
        source={{ uri: apiUrl(photo.path) }}
      />
    );
  }

  return (
    <View
      accessibilityElementsHidden
      className="h-14 w-11 items-center justify-center rounded-md bg-neutral-200 dark:bg-neutral-700"
      importantForAccessibility="no-hide-descendants"
    >
      <Text className="text-sm font-medium text-neutral-600 dark:text-neutral-300">
        {initials(name, locale)}
      </Text>
    </View>
  );
};
