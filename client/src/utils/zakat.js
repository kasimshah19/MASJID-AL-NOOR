export const TOLA_GRAMS = 11.664;

export const NISAB_WEIGHTS_GRAMS = Object.freeze({
  silver: 612.36, // 52.5 tola
  gold: 87.48, // 7.5 tola
});

export const ZAKAT_RATE = 0.025;

export const KARAT_PURITY = Object.freeze({
  24: 1,
  22: 22 / 24,
  21: 21 / 24,
  18: 18 / 24,
});

const round2 = (num) => Math.round((Number(num) + Number.EPSILON) * 100) / 100;

const num = (val) => {
  const n = Number(val);
  return Number.isFinite(n) && n > 0 ? n : 0;
};

export const formatInr = (value) => {
  const amount = Number.isFinite(Number(value)) ? Number(value) : 0;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
};

/**
 * Pure client-side Zakat calculation engine (INR).
 * Encodes Hanafi vs other personal jewelry rules, silver/gold nisab basis,
 * karat-to-24K conversion, deductible current liabilities, and 1-lunar-year hawl gate.
 */
export const calculateZakat = (input = {}) => {
  const hawlMet = Boolean(input.hawlMet);
  const nisabBasis = input.nisabBasis === 'gold' ? 'gold' : 'silver';
  const jewelryMadhab = input.jewelryMadhab === 'other' ? 'other' : 'hanafi';

  const goldPrice = num(input.goldPricePerGram);
  const silverPrice = num(input.silverPricePerGram);

  const goldKarat = KARAT_PURITY[Number(input.goldKarat)] ? Number(input.goldKarat) : 24;
  const goldPurity = KARAT_PURITY[goldKarat];
  const pureGoldBullionGrams = num(input.goldGrams) * goldPurity;

  const jewelryGoldKarat = KARAT_PURITY[Number(input.jewelryGoldKarat)]
    ? Number(input.jewelryGoldKarat)
    : 22;
  const pureJewelryGoldGrams =
    jewelryMadhab === 'hanafi'
      ? num(input.jewelryGoldGrams) * KARAT_PURITY[jewelryGoldKarat]
      : 0;

  const totalPureGoldGrams = pureGoldBullionGrams + pureJewelryGoldGrams;
  const goldValue = totalPureGoldGrams * goldPrice;

  const totalSilverGrams =
    num(input.silverGrams) +
    (jewelryMadhab === 'hanafi' ? num(input.jewelrySilverGrams) : 0);
  const silverValue = totalSilverGrams * silverPrice;

  const cashAssets =
    num(input.cash) +
    num(input.bank) +
    num(input.businessStock) +
    num(input.loansReceivable) +
    num(input.investments) +
    num(input.otherSavings);

  const totalAssets = round2(cashAssets + goldValue + silverValue);

  const totalLiabilities = round2(
    num(input.debtsDue) + num(input.billsWagesDue) + num(input.loanInstallmentsDue)
  );

  const netZakatableWealth = round2(Math.max(0, totalAssets - totalLiabilities));

  const nisabPricePerGram = nisabBasis === 'gold' ? goldPrice : silverPrice;
  const nisabWeightGrams = NISAB_WEIGHTS_GRAMS[nisabBasis];
  const nisabValue =
    nisabPricePerGram > 0 ? round2(nisabWeightGrams * nisabPricePerGram) : null;

  const meetsNisab = nisabValue !== null && nisabValue > 0 && netZakatableWealth >= nisabValue;
  const zakatDue = hawlMet && meetsNisab ? round2(netZakatableWealth * ZAKAT_RATE) : 0;

  return {
    hawlMet,
    nisabBasis,
    jewelryMadhab,
    pureGoldGrams: round2(totalPureGoldGrams),
    silverGrams: round2(totalSilverGrams),
    goldValue: round2(goldValue),
    silverValue: round2(silverValue),
    cashAssets: round2(cashAssets),
    totalAssets,
    totalLiabilities,
    netZakatableWealth,
    nisabWeightGrams,
    nisabValue,
    meetsNisab,
    zakatDue,
  };
};
