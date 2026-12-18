import { useMemo, useState } from 'react';
import { Calculator, Printer } from 'lucide-react';
import {
  NISAB_WEIGHTS_GRAMS,
  TOLA_GRAMS,
  calculateZakat,
  formatInr,
} from '../../utils/zakat.js';
import useSeo from '../../hooks/useSeo.js';
import Badge from '../../components/ui/Badge.jsx';
import Button from '../../components/ui/Button.jsx';
import Card from '../../components/ui/Card.jsx';
import Input from '../../components/ui/Input.jsx';
import Select from '../../components/ui/Select.jsx';
import PageBanner from '../../components/public/PageBanner.jsx';

const Zakat = () => {
  useSeo({
    title: 'Zakat Calculator',
    description:
      'Privacy-friendly client-side Zakat calculator in INR supporting silver and gold nisab, karats, jewelry rules, and deductible liabilities.',
  });

  const [form, setForm] = useState({
    hawlMet: true,
    nisabBasis: 'silver',
    jewelryMadhab: 'hanafi',
    silverPricePerGram: '',
    goldPricePerGram: '',
    cash: '',
    bank: '',
    goldGrams: '',
    goldKarat: '24',
    jewelryGoldGrams: '',
    jewelryGoldKarat: '22',
    silverGrams: '',
    jewelrySilverGrams: '',
    businessStock: '',
    loansReceivable: '',
    investments: '',
    otherSavings: '',
    debtsDue: '',
    billsWagesDue: '',
    loanInstallmentsDue: '',
  });

  const setField = (key, value) => setForm((prev) => ({ ...prev, [key]: value }));

  const result = useMemo(() => calculateZakat(form), [form]);

  return (
    <div>
      <PageBanner
        eyebrow="Annual Obligation"
        title="Zakat Calculator"
        arabicTitle="حاسبة الزكاة"
        description="Private client-side calculation in INR. Nothing you enter leaves your browser."
        actions={
          <Button
            variant="outline"
            size="sm"
            onClick={() => window.print()}
            className="no-print bg-white/10 text-white border-white/30 hover:bg-white/20 hover:text-white"
          >
            <Printer className="h-4 w-4" aria-hidden="true" />
            Print Breakdown
          </Button>
        }
      />

      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-6">
        <div
          role="note"
          className="rounded-2xl border border-warning-200 bg-warning-50 px-4 py-3 text-sm text-warning-900"
        >
          <strong>Estimate only. Please consult your Imam or a qualified scholar.</strong>
        </div>

        <div className="grid gap-6 lg:grid-cols-12 items-start">
          {/* Inputs */}
          <div className="lg:col-span-7 space-y-5 no-print">
            {/* Nisab & Madhab Preferences */}
            <Card className="space-y-4">
              <h2 className="font-display text-lg font-bold text-ink">
                1. Nisab &amp; Market Rates (INR)
              </h2>

              <label className="flex items-start gap-2.5 text-sm text-ink cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.hawlMet}
                  onChange={(e) => setField('hawlMet', e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-border-strong text-primary-700"
                />
                <span>
                  I have held this wealth (at or above nisab) for one full lunar year (hawl).
                </span>
              </label>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="nisab-basis" className="block text-xs font-semibold text-ink-muted mb-1">
                    Nisab Standard
                  </label>
                  <Select
                    id="nisab-basis"
                    value={form.nisabBasis}
                    onChange={(e) => setField('nisabBasis', e.target.value)}
                  >
                    <option value="silver">
                      Silver — {NISAB_WEIGHTS_GRAMS.silver}g / 52.5 tola (Hanafi default)
                    </option>
                    <option value="gold">
                      Gold — {NISAB_WEIGHTS_GRAMS.gold}g / 7.5 tola
                    </option>
                  </Select>
                </div>

                <div>
                  <label htmlFor="jewelry-madhab" className="block text-xs font-semibold text-ink-muted mb-1">
                    Personal Jewelry Opinion
                  </label>
                  <Select
                    id="jewelry-madhab"
                    value={form.jewelryMadhab}
                    onChange={(e) => setField('jewelryMadhab', e.target.value)}
                  >
                    <option value="hanafi">Hanafi (Gold &amp; silver jewelry zakatable)</option>
                    <option value="other">Other schools (Personal-use jewelry exempt)</option>
                  </Select>
                  <p className="text-[11px] text-ink-muted mt-1">
                    Scholarly opinions differ on worn personal jewelry.
                  </p>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="silver-price" className="block text-xs font-semibold text-ink-muted mb-1">
                    Silver Price per gram (INR)
                  </label>
                  <Input
                    id="silver-price"
                    type="number"
                    min="0"
                    step="any"
                    placeholder="Enter today's local market price"
                    value={form.silverPricePerGram}
                    onChange={(e) => setField('silverPricePerGram', e.target.value)}
                  />
                </div>
                <div>
                  <label htmlFor="gold-price" className="block text-xs font-semibold text-ink-muted mb-1">
                    24K Gold Price per gram (INR)
                  </label>
                  <Input
                    id="gold-price"
                    type="number"
                    min="0"
                    step="any"
                    placeholder="Enter today's local market price"
                    value={form.goldPricePerGram}
                    onChange={(e) => setField('goldPricePerGram', e.target.value)}
                  />
                </div>
              </div>
              <p className="text-xs text-ink-muted">
                Reference: 1 tola = {TOLA_GRAMS} g. Enter today&apos;s local market rate per gram.
              </p>
            </Card>

            {/* Assets */}
            <Card className="space-y-4">
              <h2 className="font-display text-lg font-bold text-ink">
                2. Zakatable Assets
              </h2>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="z-cash" className="block text-xs font-semibold text-ink-muted mb-1">
                    Cash in Hand (INR)
                  </label>
                  <Input
                    id="z-cash"
                    type="number"
                    min="0"
                    value={form.cash}
                    onChange={(e) => setField('cash', e.target.value)}
                  />
                </div>
                <div>
                  <label htmlFor="z-bank" className="block text-xs font-semibold text-ink-muted mb-1">
                    Bank Balances (INR)
                  </label>
                  <Input
                    id="z-bank"
                    type="number"
                    min="0"
                    value={form.bank}
                    onChange={(e) => setField('bank', e.target.value)}
                  />
                </div>

                <div>
                  <label htmlFor="z-gold-grams" className="block text-xs font-semibold text-ink-muted mb-1">
                    Gold Bullion / Savings (grams)
                  </label>
                  <Input
                    id="z-gold-grams"
                    type="number"
                    min="0"
                    step="any"
                    value={form.goldGrams}
                    onChange={(e) => setField('goldGrams', e.target.value)}
                  />
                </div>
                <div>
                  <label htmlFor="z-gold-karat" className="block text-xs font-semibold text-ink-muted mb-1">
                    Gold Purity (Karat)
                  </label>
                  <Select
                    id="z-gold-karat"
                    value={form.goldKarat}
                    onChange={(e) => setField('goldKarat', e.target.value)}
                  >
                    <option value="24">24K (Pure)</option>
                    <option value="22">22K</option>
                    <option value="21">21K</option>
                    <option value="18">18K</option>
                  </Select>
                </div>

                <div>
                  <label htmlFor="z-silver-grams" className="block text-xs font-semibold text-ink-muted mb-1">
                    Silver Savings (grams)
                  </label>
                  <Input
                    id="z-silver-grams"
                    type="number"
                    min="0"
                    step="any"
                    value={form.silverGrams}
                    onChange={(e) => setField('silverGrams', e.target.value)}
                  />
                </div>

                <div>
                  <label htmlFor="z-stock" className="block text-xs font-semibold text-ink-muted mb-1">
                    Business Stock for Sale (INR market value)
                  </label>
                  <Input
                    id="z-stock"
                    type="number"
                    min="0"
                    value={form.businessStock}
                    onChange={(e) => setField('businessStock', e.target.value)}
                  />
                </div>

                {form.jewelryMadhab === 'hanafi' && (
                  <>
                    <div>
                      <label htmlFor="z-jgold" className="block text-xs font-semibold text-ink-muted mb-1">
                        Gold Jewelry (grams)
                      </label>
                      <div className="flex gap-2">
                        <Input
                          id="z-jgold"
                          type="number"
                          min="0"
                          step="any"
                          value={form.jewelryGoldGrams}
                          onChange={(e) => setField('jewelryGoldGrams', e.target.value)}
                        />
                        <Select
                          aria-label="Jewelry gold purity"
                          value={form.jewelryGoldKarat}
                          onChange={(e) => setField('jewelryGoldKarat', e.target.value)}
                          className="w-24"
                        >
                          <option value="24">24K</option>
                          <option value="22">22K</option>
                          <option value="21">21K</option>
                          <option value="18">18K</option>
                        </Select>
                      </div>
                    </div>
                    <div>
                      <label htmlFor="z-jsilver" className="block text-xs font-semibold text-ink-muted mb-1">
                        Silver Jewelry (grams)
                      </label>
                      <Input
                        id="z-jsilver"
                        type="number"
                        min="0"
                        step="any"
                        value={form.jewelrySilverGrams}
                        onChange={(e) => setField('jewelrySilverGrams', e.target.value)}
                      />
                    </div>
                  </>
                )}

                <div>
                  <label htmlFor="z-loans" className="block text-xs font-semibold text-ink-muted mb-1">
                    Loans Receivable (expected to return)
                  </label>
                  <Input
                    id="z-loans"
                    type="number"
                    min="0"
                    value={form.loansReceivable}
                    onChange={(e) => setField('loansReceivable', e.target.value)}
                  />
                </div>
                <div>
                  <label htmlFor="z-inv" className="block text-xs font-semibold text-ink-muted mb-1">
                    Trading Investments / Shares (INR)
                  </label>
                  <Input
                    id="z-inv"
                    type="number"
                    min="0"
                    value={form.investments}
                    onChange={(e) => setField('investments', e.target.value)}
                  />
                </div>
                <div>
                  <label htmlFor="z-other" className="block text-xs font-semibold text-ink-muted mb-1">
                    Other Zakatable Savings (INR)
                  </label>
                  <Input
                    id="z-other"
                    type="number"
                    min="0"
                    value={form.otherSavings}
                    onChange={(e) => setField('otherSavings', e.target.value)}
                  />
                </div>
              </div>
            </Card>

            {/* Liabilities */}
            <Card className="space-y-4">
              <h2 className="font-display text-lg font-bold text-ink">
                3. Deductible Current Liabilities (INR)
              </h2>
              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label htmlFor="z-debt" className="block text-xs font-semibold text-ink-muted mb-1">
                    Debts Due Now
                  </label>
                  <Input
                    id="z-debt"
                    type="number"
                    min="0"
                    value={form.debtsDue}
                    onChange={(e) => setField('debtsDue', e.target.value)}
                  />
                </div>
                <div>
                  <label htmlFor="z-bills" className="block text-xs font-semibold text-ink-muted mb-1">
                    Bills &amp; Wages Due Now
                  </label>
                  <Input
                    id="z-bills"
                    type="number"
                    min="0"
                    value={form.billsWagesDue}
                    onChange={(e) => setField('billsWagesDue', e.target.value)}
                  />
                </div>
                <div>
                  <label htmlFor="z-inst" className="block text-xs font-semibold text-ink-muted mb-1">
                    Current Loan Installments
                  </label>
                  <Input
                    id="z-inst"
                    type="number"
                    min="0"
                    value={form.loanInstallmentsDue}
                    onChange={(e) => setField('loanInstallmentsDue', e.target.value)}
                  />
                </div>
              </div>
              <p className="text-xs text-ink-muted">
                Deduct only amounts currently due, not full multi-year balances. Ask your Imam
                about long-term loans.
              </p>
            </Card>

            <details className="rounded-2xl border border-border bg-surface-card p-4 text-sm">
              <summary className="font-semibold text-ink cursor-pointer">
                Items Excluded &amp; Not Covered Here
              </summary>
              <div className="pt-2 space-y-1 text-xs text-ink-muted">
                <p>
                  <strong>Excluded personal items:</strong> Primary residence, personal
                  vehicle, clothing, household furniture/items, and work tools.
                </p>
                <p>
                  <strong>Not covered by this calculator:</strong> Agricultural produce
                  (ushr), livestock, Zakat al-Fitr, and mineral wealth.
                </p>
              </div>
            </details>
          </div>

          {/* Live Summary */}
          <div className="lg:col-span-5 lg:sticky lg:top-24">
            <Card className="space-y-4 border-primary-200 bg-primary-50/40">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Calculator className="h-5 w-5 text-primary-700" aria-hidden="true" />
                  <h2 className="font-display text-xl font-bold text-ink">
                    Zakat Summary
                  </h2>
                </div>
                <Badge variant={result.zakatDue > 0 ? 'success' : 'neutral'}>
                  2.5% Rate
                </Badge>
              </div>

              <dl className="space-y-2.5 text-sm border-t border-border pt-3 tabular-nums">
                <div className="flex justify-between">
                  <dt className="text-ink-muted">Total Zakatable Assets</dt>
                  <dd className="font-semibold">{formatInr(result.totalAssets)}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-ink-muted">Less Current Liabilities</dt>
                  <dd className="font-semibold text-danger-700">
                    - {formatInr(result.totalLiabilities)}
                  </dd>
                </div>
                <div className="flex justify-between border-t border-border pt-2">
                  <dt className="font-semibold text-ink">Net Zakatable Wealth</dt>
                  <dd className="font-bold text-ink">{formatInr(result.netZakatableWealth)}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-ink-muted">
                    Nisab ({result.nisabBasis === 'silver' ? 'Silver 612.36g' : 'Gold 87.48g'})
                  </dt>
                  <dd className="font-medium">
                    {result.nisabValue !== null ? formatInr(result.nisabValue) : 'Enter metal price'}
                  </dd>
                </div>
              </dl>

              <div className="rounded-xl border border-primary-300 bg-surface-card p-4 text-center space-y-1">
                <span className="text-xs font-semibold uppercase tracking-wider text-primary-800 block">
                  Estimated Zakat Due
                </span>
                <p className="font-display text-3xl font-bold text-primary-900 tabular-nums">
                  {formatInr(result.zakatDue)}
                </p>
                {!result.hawlMet ? (
                  <p className="text-xs text-warning-900">
                    Zakat is not yet due until one full lunar year (hawl) has passed.
                  </p>
                ) : result.nisabValue === null ? (
                  <p className="text-xs text-ink-muted">
                    Enter today&apos;s {result.nisabBasis} price per gram to verify nisab.
                  </p>
                ) : !result.meetsNisab ? (
                  <p className="text-xs text-ink-muted">
                    Net wealth is below the {result.nisabBasis} nisab threshold (Zakat = 0).
                  </p>
                ) : (
                  <p className="text-xs text-primary-800 font-medium">
                    Hawl completed and net wealth meets {result.nisabBasis} nisab.
                  </p>
                )}
              </div>

              <p className="text-xs text-ink-muted text-center">
                Estimate only. Please consult your Imam or a qualified scholar.
              </p>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Zakat;
