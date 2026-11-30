import * as Linking from "expo-linking";
import { Pressable, Text } from "react-native";

/**
 * A link to a page outside the app, such as a photo's source page or the
 * candidate's ECI affidavit-portal page. Opens in the system browser.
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
}) => (
  <Pressable
    accessibilityRole="link"
    accessibilityLabel={accessibilityLabel ?? children}
    className="min-h-11 justify-center active:opacity-70"
    onPress={() => {
      void Linking.openURL(url);
    }}
  >
    <Text className={className}>{children}</Text>
  </Pressable>
);
