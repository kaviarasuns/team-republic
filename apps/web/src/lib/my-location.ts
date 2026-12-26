import type { Place } from "./locate.ts";

export type LocationProblem = "denied" | "unavailable" | "timeout" | "unsupported";

const problemOf = ({ code }: GeolocationPositionError): LocationProblem => {
  if (code === GeolocationPositionError.PERMISSION_DENIED) return "denied";
  return code === GeolocationPositionError.TIMEOUT ? "timeout" : "unavailable";
};

export const askForPlace = (
  onPlace: (place: Place) => void,
  onProblem: (problem: LocationProblem) => void,
): void => {
  if (!window.isSecureContext || !("geolocation" in navigator)) {
    onProblem("unsupported");
    return;
  }
  navigator.geolocation.getCurrentPosition(
    ({ coords }) => onPlace(coords),
    (error) => onProblem(problemOf(error)),
    { enableHighAccuracy: true, timeout: 20_000 },
  );
};
