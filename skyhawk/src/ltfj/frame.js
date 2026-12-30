/* Local frame of Sabiha Gokcen: metres, x east, z south, origin at the aerodrome reference point (AIP). Ellipsoidal scale, so a 3000 m runway measures 3000 m. */
export const LAT = 40.8983333, LON = 29.3091667;
const r = Math.PI / 180, e2 = .00669437999, s = Math.sin(LAT * r), w = Math.sqrt(1 - e2 * s * s), KX = 6378137 / w * Math.cos(LAT * r) * r, KZ = 6378137 * (1 - e2) / w ** 3 * r;
export const xz = (lat, lon) => [(lon - LON) * KX, (LAT - lat) * KZ], ll = (x, z) => [LAT - z / KZ, LON + x / KX];
