// Location helpers used by the exam venue check.
const EARTH_RADIUS_METERS = 6371000;
const toRadians = degrees => (degrees * Math.PI) / 180;

// True when the latitude (-90..90) and longitude (-180..180) are real numbers in range
export function isValidCoordinate(latitude, longitude) {
  return Number.isFinite(latitude) && Number.isFinite(longitude) &&
    latitude >= -90 && latitude <= 90 && longitude >= -180 && longitude <= 180;
}

// Haversine formula: distance in metres between two points on the Earth's surface
export function distanceMeters(lat1, lon1, lat2, lon2) {
  const dLat = toRadians(lat2 - lat1);
  const dLon = toRadians(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 +
    Math.cos(toRadians(lat1)) * Math.cos(toRadians(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_METERS * Math.asin(Math.sqrt(a));
}

// Readable distance: "450 m" or "3.2 km"
export function formatMeters(meters) {
  return meters < 1000 ? `${Math.round(meters)} m` : `${(meters / 1000).toFixed(1)} km`;
}
