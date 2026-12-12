import { useAtomMount } from "@effect/atom-react";
import { ElectionClient } from "@team-republic/client";

export function RuntimeMount() {
  useAtomMount(ElectionClient.runtime);
  return null;
}
