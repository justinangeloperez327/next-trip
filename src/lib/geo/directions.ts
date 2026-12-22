/**
 * Google Maps directions from the phone's current place to a stop. Opens the
 * app when it's installed. Uses the pin when there is one, otherwise the
 * location text, and lets Maps pick walking or driving, since it knows where the
 * person is. Null when the stop has neither.
 * https://developers.google.com/maps/documentation/urls/get-started
 */
export function directionsUrl(stop: {
  location: string | null;
  latitude: number | null;
  longitude: number | null;
}): string | null {
  const destination =
    stop.latitude != null && stop.longitude != null
      ? `${stop.latitude},${stop.longitude}`
      : stop.location;
  if (!destination) return null;
  const params = new URLSearchParams({ api: "1", destination });
  return `https://www.google.com/maps/dir/?${params}`;
}
