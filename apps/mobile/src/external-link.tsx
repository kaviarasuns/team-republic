import { labels } from "@team-republic/client";
import * as Linking from "expo-linking";
import { Alert, Pressable, Text } from "react-native";
import { useLocale } from "./locale-context";

/**
 * A link to a page outside the app, such as a photo's source page or the
 * candidate's ECI affidavit-portal page. Opens in the system browser. When
 * the system cannot open it, says so instead of failing silently.
 */
export const ExternalLink = ({
  url,
  children,
  accessibilityLabel,
  className = "text-sm text-neutral-700 underline dark:text-neutral-300",
}: {
  readonly url: string;
  readonly children: string;
  /** Defaults to the link text. */
  readonly accessibilityLabel?: string;
  readonly className?: string;
}) => {
  const { locale } = useLocale();
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={accessibilityLabel ?? children}
      className="min-h-11 justify-center active:opacity-70"
      onPress={() => {
        Linking.openURL(url).catch(() => {
          Alert.alert(labels[locale].linkFailed, url);
        });
      }}
    >
      <Text className={className}>{children}</Text>
    </Pressable>
  );
};
