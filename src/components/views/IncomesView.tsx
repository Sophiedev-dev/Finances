import React, { useMemo, useState } from 'react';
import { Edit2, Eye, EyeOff, Plus, Trash2, X } from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import { Income, IncomeType } from '../../types/finance';
import { addExact } from '../../utils/financeCalculations';
import { formatDateFR, formatXAF, getCurrentMonthISO, getTodayISO } from '../../utils/formatters';

const INCOME_TYPE_LABELS: Record<IncomeType, string> = {
  salary: 'Salaire mensuel',
  extra: 'Revenu supplémentaire',
  exceptional: 'Revenu exceptionnel',
};

export const IncomesView: React.FC = () => {
  const { dataset, saveIncome, deleteIncome, updateSettings, togglePrivacy, notify } = useFinance();
  const hide = dataset.settings.hideSensitiveAmounts;

  const [salaryRefInput, setSalaryRefInput] = useState(
    dataset.settings.monthlySalaryReference > 0 ? String(dataset.settings.monthlySalaryReference) : ''
  );

  const [editingId, setEditingId] = useState<string | null>(null);
  const [type, setType] = useState<IncomeType>('salary');
  const [source, setSource] = useState('');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(getTodayISO());
  const [accountId, setAccountId] = useState('');
  const [note, setNote] = useState('');
  const [filterType, setFilterType] = useState<'all' | IncomeType>('all');

  const currentMonth = getCurrentMonthISO();

  const stats = useMemo(() => {
    const monthIncomes = dataset.incomes.filter((i) => i.date.startsWith(currentMonth));
    const salaryMonth = monthIncomes
      .filter((i) => i.type === 'salary')
      .reduce((s, i) => addExact(s, i.amount), 0);
    const otherMonth = monthIncomes
      .filter((i) => i.type !== 'salary')
      .reduce((s, i) => addExact(s, i.amount), 0);
    const totalAllTime = dataset.incomes.reduce((s, i) => addExact(s, i.amount), 0);
    return {
      salaryMonth,
      otherMonth,
      totalMonth: addExact(salaryMonth, otherMonth),
      totalAllTime,
    };
  }, [dataset.incomes, currentMonth]);

  const filteredIncomes = useMemo(
    () => (filterType === 'all' ? dataset.incomes : dataset.incomes.filter((i) => i.type === filterType)),
    [dataset.incomes, filterType]
  );

  const handleSaveSalaryReference = async (e: React.FormEvent) => {
    e.preventDefault();
    const val = Number(salaryRefInput);
    if (!Number.isFinite(val) || val < 0) {
      notify('Veuillez saisir un salaire mensuel valide.', 'error');
      return;
    }
    await updateSettings({ monthlySalaryReference: val });
    notify('Salaire mensuel de référence mis à jour.');
  };

  const resetForm = () => {
    setEditingId(null);
    setType('salary');
    setSource('');
    setAmount('');
    setDate(getTodayISO());
    setAccountId('');
    setNote('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await saveIncome({
      id: editingId ?? undefined,
      type,
      source: source || INCOME_TYPE_LABELS[type],
      amount: Number(amount),
      date,
      accountId: accountId || null,
      note,
    });
    if (ok) resetForm();
  };

  const handleEdit = (inc: Income) => {
    setEditingId(inc.id);
    setType(inc.type);
    setSource(inc.source);
    setAmount(String(inc.amount));
    setDate(inc.date);
    setAccountId(inc.accountId || '');
    setNote(inc.note || '');
  };

  return (
    <div className="space-y-6">
      {/* Top Privacy & Summary Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Distinction claire entre votre salaire fixe et vos autres sources de revenus.
        </p>
        <button
          type="button"
          onClick={togglePrivacy}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
        >
          {hide ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
          {hide ? 'Afficher les montants' : 'Masquer les montants'}
        </button>
      </div>

      {/* Summary KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <span className="text-xs text-slate-500 dark:text-slate-400">Salaire encaissé ce mois</span>
          <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
            {formatXAF(stats.salaryMonth, hide)}
          </p>
          <span className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
            Référence mensuelle : {formatXAF(dataset.settings.monthlySalaryReference, hide)}
          </span>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <span className="text-xs text-slate-500 dark:text-slate-400">Autres revenus du mois</span>
          <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-sky-600 dark:text-sky-400">
            {formatXAF(stats.otherMonth, hide)}
          </p>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            Supplémentaires & exceptionnels
          </span>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <span className="text-xs text-slate-500 dark:text-slate-400">Total cumulé (historique)</span>
          <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
            {formatXAF(stats.totalAllTime, hide)}
          </p>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            {dataset.incomes.length} versement(s) enregistré(s)
          </span>
        </div>
      </div>

      {/* Reference Monthly Salary Form */}
      <form
        onSubmit={handleSaveSalaryReference}
        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col sm:flex-row sm:items-end justify-between gap-4"
      >
        <div className="flex-1">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
            Salaire mensuel de référence
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Utilisé comme repère sur votre tableau de bord et vos prévisions lorsque votre salaire change.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <input
            type="number"
            min="0"
            step="any"
            value={salaryRefInput}
            onChange={(e) => setSalaryRefInput(e.target.value)}
            placeholder="Montant en XAF"
            className="w-44 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 dark:text-white"
          />
          <button
            type="submit"
            className="rounded-lg bg-slate-900 dark:bg-emerald-600 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 dark:hover:bg-emerald-700 whitespace-nowrap cursor-pointer"
          >
            Mettre à jour
          </button>
        </div>
      </form>

      {/* Add / Edit Income Entry */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
        <h2 className="text-base font-semibold text-slate-900 dark:text-white mb-4">
          {editingId ? 'Modifier un revenu' : 'Enregistrer un revenu encaissé'}
        </h2>
        <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Type de revenu
            </label>
            <select
              value={type}
              onChange={(e) => setType(e.target.value as IncomeType)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-white"
            >
              <option value="salary">Salaire mensuel</option>
              <option value="extra">Revenu supplémentaire</option>
              <option value="exceptional">Revenu exceptionnel</option>
            </select>
          </div>

          <div className="lg:col-span-2">
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Source / Libellé *
            </label>
            <input
              type="text"
              required
              value={source}
              onChange={(e) => setSource(e.target.value)}
              placeholder="Ex : Salaire Entreprise, Prime, Prestation..."
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-white"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Montant (XAF) *
            </label>
            <input
              type="number"
              min="1"
              step="any"
              required
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="Ex : 250000"
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 dark:text-white"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Date d’encaissement *
            </label>
            <input
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-white"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Compte crédité
            </label>
            <select
              value={accountId}
              onChange={(e) => setAccountId(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-white"
            >
              <option value="">Non rattaché</option>
              {dataset.accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-4">
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Note facultative
            </label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Détails sur ce revenu..."
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-white"
            />
          </div>

          <div className="lg:col-span-2 flex items-end gap-2">
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              {editingId ? 'Mettre à jour' : 'Ajouter le revenu'}
            </button>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-sm text-slate-700 dark:text-slate-300 cursor-pointer"
              >
                <X className="w-4 h-4" />
                Annuler
              </button>
            )}
          </div>
        </form>
      </div>

      {/* Incomes Table */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
            Historique des revenus
          </h3>
          <div className="flex gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800">
            {(['all', 'salary', 'extra', 'exceptional'] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFilterType(f)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md cursor-pointer ${
                  filterType === f
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {f === 'all' ? 'Tous' : INCOME_TYPE_LABELS[f]}
              </button>
            ))}
          </div>
        </div>

        {filteredIncomes.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
            Aucun revenu enregistré.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 dark:bg-slate-800/50 text-xs text-slate-500 dark:text-slate-400">
                <tr>
                  <th className="px-4 py-3 font-medium">Date</th>
                  <th className="px-4 py-3 font-medium">Source</th>
                  <th className="px-4 py-3 font-medium">Type</th>
                  <th className="px-4 py-3 font-medium text-right">Montant</th>
                  <th className="px-4 py-3 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredIncomes.map((inc) => (
                  <tr key={inc.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="px-4 py-3 text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300">
                      {formatDateFR(inc.date)}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-900 dark:text-slate-100">{inc.source}</div>
                      {inc.note && <div className="text-xs text-slate-500">{inc.note}</div>}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300">
                      {INCOME_TYPE_LABELS[inc.type]}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums font-semibold text-emerald-600 dark:text-emerald-400">
                      {formatXAF(inc.amount, hide)}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => handleEdit(inc)}
                        aria-label="Modifier"
                        className="p-1.5 text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteIncome(inc.id)}
                        aria-label="Supprimer"
                        className="p-1.5 text-slate-500 hover:text-rose-600 cursor-pointer ml-1"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
