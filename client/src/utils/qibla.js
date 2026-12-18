export const KAABA_COORDS = Object.freeze({
  latitude: 21.4225,
  longitude: 39.8262,
});

export const DEFAULT_MASJID_COORDS = Object.freeze({
  latitude: 21.32,
  longitude: 74.57,
});

const toRad = (deg) => (deg * Math.PI) / 180;
const toDeg = (rad) => (rad * 180) / Math.PI;

const EARTH_RADIUS_KM = 6371.0088;

const CARDINALS = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];

export const getCardinalDirection = (bearingDeg) => {
  const idx = Math.round(((bearingDeg % 360) + 360) % 360 / 22.5) % 16;
  return CARDINALS[idx];
};

/**
 * Compute great-circle initial bearing (degrees clockwise from true north) and distance to the Kaaba.
 */
export const calculateQibla = (latitude, longitude) => {
  const lat1 = Number(latitude);
  const lon1 = Number(longitude);
  if (!Number.isFinite(lat1) || !Number.isFinite(lon1)) {
    throw new Error('Valid numeric coordinates are required');
  }

  const phi1 = toRad(lat1);
  const phi2 = toRad(KAABA_COORDS.latitude);
  const dPhi = toRad(KAABA_COORDS.latitude - lat1);
  const dLambda = toRad(KAABA_COORDS.longitude - lon1);

  const a =
    Math.sin(dPhi / 2) ** 2 +
    Math.cos(phi1) * Math.cos(phi2) * Math.sin(dLambda / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const distanceKm = EARTH_RADIUS_KM * c;

  if (distanceKm < 0.05) {
    return {
      bearingDeg: 0,
      cardinal: 'N',
      distanceKm: 0,
      atKaaba: true,
    };
  }

  const y = Math.sin(dLambda) * Math.cos(phi2);
  const x =
    Math.cos(phi1) * Math.sin(phi2) -
    Math.sin(phi1) * Math.cos(phi2) * Math.cos(dLambda);

  const rawBearing = (toDeg(Math.atan2(y, x)) + 360) % 360;
  const bearingDeg = Math.round(rawBearing * 10) / 10;

  return {
    bearingDeg,
    cardinal: getCardinalDirection(bearingDeg),
    distanceKm: Math.round(distanceKm * 10) / 10,
    atKaaba: false,
  };
};
