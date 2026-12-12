export function parseNearLocation(latitude: unknown, longitude: unknown) {
  function coordinate(value: unknown, limit: number) {
    if (typeof value !== 'string' || !/^-?\d{1,3}(?:\.\d{1,6})?$/.test(value)) return null;
    const number = Number(value);
    return Math.abs(number) <= limit ? number : null;
  }
  const lat = coordinate(latitude, 90);
  const lon = coordinate(longitude, 180);
  return lat === null || lon === null ? null : { lat, lon };
}
