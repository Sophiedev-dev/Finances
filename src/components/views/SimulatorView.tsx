import React, { useMemo, useState } from 'react';
import { Calculator } from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import { formatXAF } from '../../utils/formatters';

function simulateFutureValue(monthly: number, months: number, annualRatePercent: number): number {
  if (monthly <= 0 || months <= 0) return 0;
  if (annualRatePercent <= 0) {
    return monthly * months;
  }
  const r = annualRatePercent / 100 / 12;
  return Math.round(monthly * ((Math.pow(1 + r, months) - 1) / r));
}

function monthsToTarget(monthly: number, target: number, annualRatePercent: number): number | null {
  if (monthly <= 0 || target <= 0) return null;
  if (annualRatePercent <= 0) {
    return Math.ceil(target / monthly);
  }
  const r = annualRatePercent / 100 / 12;
  let balance = 0;
  for (let m = 1; m <= 600; m++) {
    balance = balance * (1 + r) + monthly;
    if (balance >= target) return m;
  }
  return null;
}

export const SimulatorView: React.FC = () => {
  const { dataset } = useFinance();
  const hide = dataset.settings.hideSensitiveAmounts;

  const [monthlyAmount, setMonthlyAmount] = useState('20000');
  const [durationValue, setDurationValue] = useState('5');
  const [durationUnit, setDurationUnit] = useState<'months' | 'years'>('years');
  const [targetGoal, setTargetGoal] = useState('600000');
  const [annualRate, setAnnualRate] = useState('0');

  const [scenarioA, setScenarioA] = useState('10000');
  const [scenarioB, setScenarioB] = useState('20000');
  const [scenarioC, setScenarioC] = useState('30000');

  const monthlyNum = Math.max(0, Number(monthlyAmount) || 0);
  const totalMonths =
    durationUnit === 'years'
      ? Math.max(1, (Number(durationValue) || 1) * 12)
      : Math.max(1, Number(durationValue) || 1);
  const targetNum = Math.max(0, Number(targetGoal) || 0);
  const rateNum = Math.max(0, Number(annualRate) || 0);

  const projectedTotal = useMemo(
    () => simulateFutureValue(monthlyNum, totalMonths, rateNum),
    [monthlyNum, totalMonths, rateNum]
  );

  const neededMonths = useMemo(
    () => monthsToTarget(monthlyNum, targetNum, rateNum),
    [monthlyNum, targetNum, rateNum]
  );

  const comparisonRows = useMemo(() => {
    const amounts = [Number(scenarioA) || 0, Number(scenarioB) || 0, Number(scenarioC) || 0];
    return amounts.map((amt) => ({
      monthly: amt,
      after1Y: simulateFutureValue(amt, 12, rateNum),
      after3Y: simulateFutureValue(amt, 36, rateNum),
      after5Y: simulateFutureValue(amt, 60, rateNum),
      after10Y: simulateFutureValue(amt, 120, rateNum),
      monthsForGoal: targetNum > 0 ? monthsToTarget(amt, targetNum, rateNum) : null,
    }));
  }, [scenarioA, scenarioB, scenarioC, rateNum, targetNum]);

  return (
    <div className="space-y-6">
      {/* Main Interactive Calculator */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
        <div className="flex items-center gap-2 mb-1">
          <Calculator className="w-4 h-4 text-emerald-600" />
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Simulateur d’épargne personnelle
          </h2>
        </div>
        <p className="text-xs text-slate-500 dark:text-slate-400 mb-5">
          Les simulations sont calculées sans rendement financier par défaut (0 %), sauf si vous saisissez explicitement un taux annuel.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Épargne mensuelle (XAF)
            </label>
            <input
              type="number"
              min="0"
              step="any"
              value={monthlyAmount}
              onChange={(e) => setMonthlyAmount(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 dark:text-white"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Durée
            </label>
            <div className="flex gap-2">
              <input
                type="number"
                min="1"
                value={durationValue}
                onChange={(e) => setDurationValue(e.target.value)}
                className="w-20 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 dark:text-white"
              />
              <select
                value={durationUnit}
                onChange={(e) => setDurationUnit(e.target.value as 'months' | 'years')}
                className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-2 text-sm text-slate-900 dark:text-white"
              >
                <option value="months">Mois</option>
                <option value="years">Années</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Objectif éventuel (XAF)
            </label>
            <input
              type="number"
              min="0"
              step="any"
              value={targetGoal}
              onChange={(e) => setTargetGoal(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 dark:text-white"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Taux annuel optionnel (%)
            </label>
            <input
              type="number"
              min="0"
              max="50"
              step="0.1"
              value={annualRate}
              onChange={(e) => setAnnualRate(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 dark:text-white"
            />
          </div>

          <div className="rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 p-3 flex flex-col justify-center">
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              Capital simulé ({totalMonths} mois)
            </span>
            <span className="text-lg font-bold font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
              {formatXAF(projectedTotal, hide)}
            </span>
          </div>
        </div>

        {targetNum > 0 && (
          <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 text-sm text-slate-700 dark:text-slate-300">
            {neededMonths ? (
              <span>
                Pour atteindre <strong className="font-mono">{formatXAF(targetNum, hide)}</strong> en épargnant{' '}
                <strong className="font-mono">{formatXAF(monthlyNum, hide)}</strong> par mois, il vous faudra{' '}
                <strong className="text-emerald-600 dark:text-emerald-400">
                  {neededMonths} mois ({Math.floor(neededMonths / 12)} an(s) et {neededMonths % 12} mois)
                </strong>
                .
              </span>
            ) : (
              <span>Saisissez un montant mensuel positif pour calculer le délai vers votre objectif.</span>
            )}
          </div>
        )}
      </div>

      {/* Multi-Scenario Comparison */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-white">
              Comparaison de 3 scénarios d’épargne
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Ajustez les montants mensuels pour mesurer l’impact à 1 an, 3 ans, 5 ans et 10 ans.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <input
              type="number"
              value={scenarioA}
              onChange={(e) => setScenarioA(e.target.value)}
              className="w-28 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-xs font-mono tabular-nums"
              aria-label="Scénario 1"
            />
            <input
              type="number"
              value={scenarioB}
              onChange={(e) => setScenarioB(e.target.value)}
              className="w-28 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-xs font-mono tabular-nums"
              aria-label="Scénario 2"
            />
            <input
              type="number"
              value={scenarioC}
              onChange={(e) => setScenarioC(e.target.value)}
              className="w-28 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-xs font-mono tabular-nums"
              aria-label="Scénario 3"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 dark:bg-slate-800/50 text-xs text-slate-500 dark:text-slate-400">
              <tr>
                <th className="px-4 py-3 font-medium">Épargne mensuelle</th>
                <th className="px-4 py-3 font-medium text-right">Après 1 an</th>
                <th className="px-4 py-3 font-medium text-right">Après 3 ans</th>
                <th className="px-4 py-3 font-medium text-right">Après 5 ans</th>
                <th className="px-4 py-3 font-medium text-right">Après 10 ans</th>
                {targetNum > 0 && <th className="px-4 py-3 font-medium text-right">Délai objectif</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono tabular-nums">
              {comparisonRows.map((row, idx) => (
                <tr key={idx} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="px-4 py-3 font-semibold text-slate-900 dark:text-white">
                    {formatXAF(row.monthly, hide)}
                  </td>
                  <td className="px-4 py-3 text-right text-slate-700 dark:text-slate-300">
                    {formatXAF(row.after1Y, hide)}
                  </td>
                  <td className="px-4 py-3 text-right text-slate-700 dark:text-slate-300">
                    {formatXAF(row.after3Y, hide)}
                  </td>
                  <td className="px-4 py-3 text-right font-semibold text-emerald-600 dark:text-emerald-400">
                    {formatXAF(row.after5Y, hide)}
                  </td>
                  <td className="px-4 py-3 text-right font-semibold text-sky-600 dark:text-sky-400">
                    {formatXAF(row.after10Y, hide)}
                  </td>
                  {targetNum > 0 && (
                    <td className="px-4 py-3 text-right text-xs text-slate-600 dark:text-slate-300">
                      {row.monthsForGoal ? `${row.monthsForGoal} mois` : '—'}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
