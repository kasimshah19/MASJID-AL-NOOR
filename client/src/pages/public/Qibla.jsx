import { useEffect, useMemo, useState } from 'react';
import { Compass, LocateFixed } from 'lucide-react';
import {
  DEFAULT_MASJID_COORDS,
  calculateQibla,
} from '../../utils/qibla.js';
import useSeo from '../../hooks/useSeo.js';
import Badge from '../../components/ui/Badge.jsx';
import Button from '../../components/ui/Button.jsx';
import Card from '../../components/ui/Card.jsx';
import Input from '../../components/ui/Input.jsx';
import PageBanner from '../../components/public/PageBanner.jsx';

const Qibla = () => {
  useSeo({
    title: 'Qibla Direction Finder',
    description:
      'Compute Qibla direction in degrees from true north and distance to the Kaaba using coordinates or device sensors.',
  });

  const [latInput, setLatInput] = useState(String(DEFAULT_MASJID_COORDS.latitude));
  const [lonInput, setLonInput] = useState(String(DEFAULT_MASJID_COORDS.longitude));
  const [geoStatus, setGeoStatus] = useState('');
  const [geoLoading, setGeoLoading] = useState(false);

  const [compassHeading, setCompassHeading] = useState(null);
  const [compassActive, setCompassActive] = useState(false);
  const [compassMsg, setCompassMsg] = useState('');

  const numericLat = Number(latInput);
  const numericLon = Number(lonInput);
  const coordsValid =
    latInput.trim() !== '' &&
    lonInput.trim() !== '' &&
    Number.isFinite(numericLat) &&
    numericLat >= -90 &&
    numericLat <= 90 &&
    Number.isFinite(numericLon) &&
    numericLon >= -180 &&
    numericLon <= 180;

  const qibla = useMemo(() => {
    if (!coordsValid) return null;
    return calculateQibla(numericLat, numericLon);
  }, [coordsValid, numericLat, numericLon]);

  useEffect(() => {
    if (!compassActive || typeof window === 'undefined') return undefined;

    const handleOrientation = (event) => {
      if (typeof event.webkitCompassHeading === 'number') {
        setCompassHeading(event.webkitCompassHeading);
      } else if (typeof event.alpha === 'number') {
        setCompassHeading((360 - event.alpha) % 360);
      }
    };

    window.addEventListener('deviceorientationabsolute', handleOrientation);
    window.addEventListener('deviceorientation', handleOrientation);

    return () => {
      window.removeEventListener('deviceorientationabsolute', handleOrientation);
      window.removeEventListener('deviceorientation', handleOrientation);
    };
  }, [compassActive]);

  const handleUseMyLocation = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGeoStatus('Geolocation is not supported in this browser.');
      return;
    }

    setGeoLoading(true);
    setGeoStatus('');

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLatInput(pos.coords.latitude.toFixed(5));
        setLonInput(pos.coords.longitude.toFixed(5));
        setGeoStatus('Updated to your current device coordinates (stays in your browser).');
        setGeoLoading(false);
      },
      (err) => {
        setGeoLoading(false);
        setGeoStatus(
          err?.code === 1
            ? 'Location permission denied. Enter coordinates manually or use masjid defaults.'
            : 'Unable to retrieve your location right now.'
        );
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleEnableCompass = async () => {
    if (typeof window === 'undefined' || !('DeviceOrientationEvent' in window)) {
      setCompassMsg(
        'Device orientation sensors are unavailable here. Use the True North static dial.'
      );
      return;
    }

    try {
      if (typeof window.DeviceOrientationEvent.requestPermission === 'function') {
        const state = await window.DeviceOrientationEvent.requestPermission();
        if (state !== 'granted') {
          setCompassMsg('Compass sensor permission was declined.');
          return;
        }
      }
      setCompassActive(true);
      setCompassMsg(
        'Live compass active. Calibrate by moving your phone in a figure 8 away from metal or magnets.'
      );
    } catch {
      setCompassMsg('Could not activate live compass sensor.');
    }
  };

  const dialRotation =
    qibla && compassHeading !== null
      ? (qibla.bearingDeg - compassHeading + 360) % 360
      : qibla?.bearingDeg ?? 0;

  return (
    <div>
      <PageBanner
        eyebrow="Direction to Makkah"
        title="Qibla Finder"
        arabicTitle="اتجاه القبلة"
        description="Great-circle initial bearing to the Kaaba from true north."
      />

      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-6">
        <div className="grid gap-6 md:grid-cols-12 items-start">
          {/* Coordinates & Controls */}
          <Card className="md:col-span-5 space-y-4">
            <h2 className="font-display text-lg font-bold text-ink">
              Your Reference Coordinates
            </h2>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="qibla-lat"
                  className="block text-xs font-semibold text-ink-muted mb-1"
                >
                  Latitude (-90..90)
                </label>
                <Input
                  id="qibla-lat"
                  type="number"
                  step="any"
                  value={latInput}
                  onChange={(e) => setLatInput(e.target.value)}
                />
              </div>
              <div>
                <label
                  htmlFor="qibla-lon"
                  className="block text-xs font-semibold text-ink-muted mb-1"
                >
                  Longitude (-180..180)
                </label>
                <Input
                  id="qibla-lon"
                  type="number"
                  step="any"
                  value={lonInput}
                  onChange={(e) => setLonInput(e.target.value)}
                />
              </div>
            </div>

            {!coordsValid && (
              <p role="alert" className="text-xs text-danger-700 font-medium">
                Enter valid latitude (-90 to 90) and longitude (-180 to 180).
              </p>
            )}

            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                loading={geoLoading}
                onClick={handleUseMyLocation}
              >
                <LocateFixed className="h-4 w-4" aria-hidden="true" />
                Use My Location
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => {
                  setLatInput(String(DEFAULT_MASJID_COORDS.latitude));
                  setLonInput(String(DEFAULT_MASJID_COORDS.longitude));
                  setGeoStatus('Reset to default masjid coordinates (Dondaicha).');
                }}
              >
                Masjid Default
              </Button>
            </div>

            {geoStatus && (
              <p role="status" className="text-xs text-ink-muted">
                {geoStatus}
              </p>
            )}

            <div className="border-t border-border pt-3 space-y-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleEnableCompass}
              >
                <Compass className="h-4 w-4" aria-hidden="true" />
                {compassActive ? 'Compass Enabled' : 'Enable Live Phone Compass'}
              </Button>
              {compassMsg && <p className="text-xs text-ink-muted">{compassMsg}</p>}
              <p className="text-[11px] text-ink-muted">
                For the masjid&apos;s own saf direction, follow the established qibla of the
                building; confirm with the Imam.
              </p>
            </div>
          </Card>

          {/* Dial Visualization */}
          <Card className="md:col-span-7 flex flex-col items-center text-center space-y-5">
            {qibla ? (
              qibla.atKaaba ? (
                <div className="py-10 space-y-2">
                  <Badge variant="success">At the Kaaba</Badge>
                  <p className="font-display text-2xl font-bold text-ink">
                    You are at the Sacred Mosque in Makkah
                  </p>
                </div>
              ) : (
                <>
                  <div className="flex flex-wrap items-center justify-center gap-2">
                    <Badge variant="primary">True north</Badge>
                    {compassHeading !== null && (
                      <Badge variant="accent">Live compass mode</Badge>
                    )}
                  </div>

                  {/* Compass Dial SVG */}
                  <div
                    className="relative h-60 w-60 rounded-full border-4 border-primary-200 bg-primary-50/40 flex items-center justify-center"
                    role="img"
                    aria-label={`Qibla bearing ${qibla.bearingDeg} degrees ${qibla.cardinal} from True north`}
                  >
                    <span className="absolute top-2 text-xs font-bold text-primary-900">N</span>
                    <span className="absolute right-3 text-xs font-semibold text-ink-muted">E</span>
                    <span className="absolute bottom-2 text-xs font-semibold text-ink-muted">S</span>
                    <span className="absolute left-3 text-xs font-semibold text-ink-muted">W</span>

                    <div
                      style={{ transform: `rotate(${dialRotation}deg)` }}
                      className="h-44 w-4 transition-transform duration-300 flex flex-col items-center"
                    >
                      <div className="w-0 h-0 border-l-[9px] border-r-[9px] border-b-[22px] border-l-transparent border-r-transparent border-b-primary-700" />
                      <div className="w-1.5 flex-1 bg-primary-700 rounded-b-full" />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-6 w-full max-w-sm border-t border-border pt-4">
                    <div>
                      <span className="text-xs uppercase tracking-wider text-ink-muted block">
                        Qibla Bearing (True north)
                      </span>
                      <span className="font-display text-2xl font-bold text-primary-900 tabular-nums">
                        {qibla.bearingDeg}° {qibla.cardinal}
                      </span>
                    </div>
                    <div>
                      <span className="text-xs uppercase tracking-wider text-ink-muted block">
                        Distance to Makkah
                      </span>
                      <span className="font-display text-2xl font-bold text-ink tabular-nums">
                        {qibla.distanceKm.toLocaleString('en-IN')} km
                      </span>
                    </div>
                  </div>

                  <p className="text-xs text-ink-muted">
                    Sensor readings can be affected by magnetic interference and local magnetic
                    declination; calibrate by moving the phone in a figure 8.
                  </p>
                </>
              )
            ) : (
              <p className="py-12 text-sm text-ink-muted">
                Provide valid coordinates to display Qibla direction.
              </p>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
};

export default Qibla;
