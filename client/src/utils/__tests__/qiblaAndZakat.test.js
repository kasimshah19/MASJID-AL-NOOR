import { describe, expect, it } from 'vitest';
import { DEFAULT_MASJID_COORDS, KAABA_COORDS, calculateQibla } from '../qibla.js';
import { calculateZakat, formatInr } from '../zakat.js';

describe('qibla bearing & distance', () => {
  it('computes Dondaicha default coordinates near 276-277 deg True north', () => {
    const res = calculateQibla(DEFAULT_MASJID_COORDS.latitude, DEFAULT_MASJID_COORDS.longitude);
    expect(res.atKaaba).toBe(false);
    expect(res.bearingDeg).toBeGreaterThanOrEqual(275.5);
    expect(res.bearingDeg).toBeLessThanOrEqual(277.5);
    expect(res.distanceKm).toBeGreaterThan(3400);
  });

  it('handles cardinal symmetry and at-Kaaba coordinates', () => {
    const south = calculateQibla(KAABA_COORDS.latitude + 10, KAABA_COORDS.longitude);
    expect(south.bearingDeg).toBeCloseTo(180, 0);

    const north = calculateQibla(KAABA_COORDS.latitude - 10, KAABA_COORDS.longitude);
    expect(north.bearingDeg).toBe(0);

    const here = calculateQibla(KAABA_COORDS.latitude, KAABA_COORDS.longitude);
    expect(here.atKaaba).toBe(true);
    expect(here.bearingDeg).toBe(0);
  });
});

describe('zakat calculator rules', () => {
  const baseRates = {
    silverPricePerGram: 95, // nisab = 58174.20
    goldPricePerGram: 7800, // nisab = 682344
  };

  it('returns 0 when hawl is not completed or net wealth is below nisab', () => {
    const noHawl = calculateZakat({
      ...baseRates,
      hawlMet: false,
      cash: 100000,
    });
    expect(noHawl.zakatDue).toBe(0);

    const belowNisab = calculateZakat({
      ...baseRates,
      hawlMet: true,
      nisabBasis: 'silver',
      cash: 40000,
    });
    expect(belowNisab.meetsNisab).toBe(false);
    expect(belowNisab.zakatDue).toBe(0);
  });

  it('computes 2.5% above silver/gold nisab, converts karats, deducts liabilities, and toggles jewelry madhab', () => {
    const hanafi = calculateZakat({
      ...baseRates,
      hawlMet: true,
      nisabBasis: 'silver',
      jewelryMadhab: 'hanafi',
      cash: 100000,
      goldGrams: 10,
      goldKarat: 24,
      jewelryGoldGrams: 24,
      jewelryGoldKarat: 22, // 22g pure
      debtsDue: 10000,
    });

    // pure gold = 10 + 22 = 32g -> 32 * 7800 = 249600; total = 349600; net = 339600; 2.5% = 8490
    expect(hanafi.pureGoldGrams).toBe(32);
    expect(hanafi.netZakatableWealth).toBe(339600);
    expect(hanafi.zakatDue).toBe(8490);

    const exempt = calculateZakat({
      ...baseRates,
      hawlMet: true,
      nisabBasis: 'gold',
      jewelryMadhab: 'other',
      cash: 100000,
      goldGrams: 10,
      goldKarat: 24,
      jewelryGoldGrams: 24,
      jewelryGoldKarat: 22,
    });
    // Excludes jewelryGoldGrams; net = 178000 < gold nisab (682344) -> 0 due
    expect(exempt.pureGoldGrams).toBe(10);
    expect(exempt.zakatDue).toBe(0);
    expect(formatInr(123456.78)).toContain('1,23,456.78');
  });
});
