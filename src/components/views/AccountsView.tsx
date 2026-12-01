import React, { useMemo, useState } from 'react';
import { ArrowLeftRight, Edit2, Landmark, Plus, Trash2, X } from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import { Account, AccountType } from '../../types/finance';
import { computeAccountBalances } from '../../utils/financeCalculations';
import { formatDateFR, formatXAF, getTodayISO } from '../../utils/formatters';

const ACCOUNT_TYPE_LABELS: Record<AccountType, string> = {
  bank: 'Compte bancaire',
  mobile_money: 'Mobile Money',
  cash: 'Argent liquide',
  savings: 'Compte d’épargne',
  other: 'Autre réserve',
};

export const AccountsView: React.FC = () => {
  const { dataset, saveAccount, deleteAccount, saveTransfer, deleteTransfer } = useFinance();
  const hide = dataset.settings.hideSensitiveAmounts;

  // Account form
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [type, setType] = useState<AccountType>('mobile_money');
  const [initialBalance, setInitialBalance] = useState('0');
  const [isSavingsAccount, setIsSavingsAccount] = useState(false);
  const [note, setNote] = useState('');

  // Transfer form
  const [fromAccountId, setFromAccountId] = useState('');
  const [toAccountId, setToAccountId] = useState('');
  const [transferAmount, setTransferAmount] = useState('');
  const [transferDate, setTransferDate] = useState(getTodayISO());
  const [transferNote, setTransferNote] = useState('');

  // Account inspector
  const [selectedAccountId, setSelectedAccountId] = useState<string>('');

  const balances = useMemo(
    () =>
      computeAccountBalances(
        dataset.accounts,
        dataset.incomes,
        dataset.expenses,
        dataset.savingsOperations,
        dataset.transfers
      ),
    [dataset]
  );

  const resetAccountForm = () => {
    setEditingId(null);
    setName('');
    setType('mobile_money');
    setInitialBalance('0');
    setIsSavingsAccount(false);
    setNote('');
  };

  const handleSaveAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await saveAccount({
      id: editingId ?? undefined,
      name,
      type,
      initialBalance: Number(initialBalance) || 0,
      isSavingsAccount: isSavingsAccount || type === 'savings',
      note,
    });
    if (ok) resetAccountForm();
  };

  const handleEditAccount = (acc: Account) => {
    setEditingId(acc.id);
    setName(acc.name);
    setType(acc.type);
    setInitialBalance(String(acc.initialBalance));
    setIsSavingsAccount(acc.isSavingsAccount);
    setNote(acc.note || '');
  };

  const handleSaveTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await saveTransfer({
      fromAccountId,
      toAccountId,
      amount: Number(transferAmount),
      date: transferDate,
      note: transferNote,
    });
    if (ok) {
      setTransferAmount('');
      setTransferNote('');
    }
  };

  // Account history for selected account
  const selectedHistory = useMemo(() => {
    if (!selectedAccountId) return [];
    const items: { id: string; date: string; label: string; kind: string; delta: number }[] = [];

    dataset.incomes
      .filter((i) => i.accountId === selectedAccountId)
      .forEach((i) =>
        items.push({ id: i.id, date: i.date, label: i.source, kind: 'Entrée (Revenu)', delta: i.amount })
      );

    dataset.expenses
      .filter((e) => e.accountId === selectedAccountId)
      .forEach((e) =>
        items.push({ id: e.id, date: e.date, label: e.description, kind: 'Sortie (Dépense)', delta: -e.amount })
      );

    dataset.transfers
      .filter((t) => t.fromAccountId === selectedAccountId || t.toAccountId === selectedAccountId)
      .forEach((t) => {
        const isIn = t.toAccountId === selectedAccountId;
        const otherId = isIn ? t.fromAccountId : t.toAccountId;
        const other = dataset.accounts.find((a) => a.id === otherId)?.name ?? 'Compte';
        items.push({
          id: t.id,
          date: t.date,
          label: isIn ? `Transfert reçu de ${other}` : `Transfert vers ${other}`,
          kind: 'Transfert interne',
          delta: isIn ? t.amount : -t.amount,
        });
      });

    dataset.savingsOperations
      .filter((s) => s.fromAccountId === selectedAccountId || s.toAccountId === selectedAccountId)
      .forEach((s) => {
        const isIn = s.toAccountId === selectedAccountId;
        items.push({
          id: s.id,
          date: s.date,
          label: s.note || 'Opération d’épargne',
          kind: isIn ? 'Entrée épargne' : 'Sortie vers épargne',
          delta: isIn ? s.amount : -s.amount,
        });
      });

    return items.sort((a, b) => b.date.localeCompare(a.date));
  }, [selectedAccountId, dataset]);

  return (
    <div className="space-y-6">
      {/* Total Net Worth Banner */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <span className="text-xs text-slate-500 dark:text-slate-400">Patrimoine financier total</span>
          <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
            {formatXAF(balances.totalNetWorth, hide)}
          </p>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            Somme exacte de vos {dataset.accounts.length} compte(s)
          </span>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <span className="text-xs text-slate-500 dark:text-slate-400">Disponible courant</span>
          <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
            {formatXAF(balances.totalNetWorth - balances.totalSavingsAccounts, hide)}
          </p>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            Banque, Mobile Money, Liquide
          </span>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <span className="text-xs text-slate-500 dark:text-slate-400">Comptes d’épargne</span>
          <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-sky-600 dark:text-sky-400">
            {formatXAF(balances.totalSavingsAccounts, hide)}
          </p>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            Réserves dédiées à l’épargne
          </span>
        </div>
      </div>

      {/* Add Account & Internal Transfer */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex items-center gap-2 mb-4">
            <Landmark className="w-4 h-4 text-emerald-600" />
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              {editingId ? 'Modifier le compte' : 'Ajouter un compte / emplacement financier'}
            </h2>
          </div>

          <form onSubmit={handleSaveAccount} className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Nom personnalisé *
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ex : MTN MoMo, Orange Money, Compte UBA..."
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Type de compte
                </label>
                <select
                  value={type}
                  onChange={(e) => {
                    const nextType = e.target.value as AccountType;
                    setType(nextType);
                    if (nextType === 'savings') setIsSavingsAccount(true);
                  }}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-white"
                >
                  {Object.entries(ACCOUNT_TYPE_LABELS).map(([k, label]) => (
                    <option key={k} value={k}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Solde initial (XAF) *
                </label>
                <input
                  type="number"
                  step="any"
                  required
                  value={initialBalance}
                  onChange={(e) => setInitialBalance(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Note
                </label>
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Optionnel"
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-white"
                />
              </div>
            </div>

            <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={isSavingsAccount}
                onChange={(e) => setIsSavingsAccount(e.target.checked)}
                className="rounded border-slate-300"
              />
              Ce compte sert principalement de réserve d’épargne
            </label>

            <div className="flex gap-2 pt-1">
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                {editingId ? 'Mettre à jour' : 'Ajouter le compte'}
              </button>
              {editingId && (
                <button
                  type="button"
                  onClick={resetAccountForm}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-sm text-slate-700 dark:text-slate-300 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                  Annuler
                </button>
              )}
            </div>
          </form>
        </div>

        {/* Internal Transfers */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex items-center gap-2 mb-1">
            <ArrowLeftRight className="w-4 h-4 text-sky-600" />
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Transfert entre mes comptes
            </h2>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
            Un transfert interne ajuste les soldes sans jamais être compté comme un revenu ou une dépense.
          </p>

          <form onSubmit={handleSaveTransfer} className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Compte source *
                </label>
                <select
                  required
                  value={fromAccountId}
                  onChange={(e) => setFromAccountId(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-white"
                >
                  <option value="">Sélectionner...</option>
                  {dataset.accounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Compte destinataire *
                </label>
                <select
                  required
                  value={toAccountId}
                  onChange={(e) => setToAccountId(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-white"
                >
                  <option value="">Sélectionner...</option>
                  {dataset.accounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Montant (XAF) *
                </label>
                <input
                  type="number"
                  min="1"
                  step="any"
                  required
                  value={transferAmount}
                  onChange={(e) => setTransferAmount(e.target.value)}
                  placeholder="Ex : 15000"
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Date *
                </label>
                <input
                  type="date"
                  required
                  value={transferDate}
                  onChange={(e) => setTransferDate(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-white"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Motif (optionnel)
              </label>
              <input
                type="text"
                value={transferNote}
                onChange={(e) => setTransferNote(e.target.value)}
                placeholder="Ex : Dépôt vers Mobile Money"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-white"
              />
            </div>

            <button
              type="submit"
              disabled={dataset.accounts.length < 2}
              className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-4 py-2 text-sm font-medium text-white hover:bg-sky-700 disabled:opacity-50 cursor-pointer"
            >
              <ArrowLeftRight className="w-4 h-4" />
              Effectuer le transfert
            </button>
          </form>
        </div>
      </div>

      {/* Accounts List */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {balances.details.map((d) => (
          <div
            key={d.account.id}
            className={`rounded-xl border p-5 transition-colors ${
              selectedAccountId === d.account.id
                ? 'border-emerald-600 bg-emerald-50/40 dark:bg-emerald-950/20'
                : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900'
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">{d.account.name}</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {ACCOUNT_TYPE_LABELS[d.account.type]}
                </p>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => handleEditAccount(d.account)}
                  aria-label="Modifier"
                  className="p-1 text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                >
                  <Edit2 className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => deleteAccount(d.account.id)}
                  aria-label="Supprimer"
                  className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <p className="mt-3 text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
              {formatXAF(d.currentBalance, hide)}
            </p>

            <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500">
              <span className="font-mono tabular-nums">
                Initial : {formatXAF(d.account.initialBalance, hide)}
              </span>
              <button
                type="button"
                onClick={() =>
                  setSelectedAccountId((prev) => (prev === d.account.id ? '' : d.account.id))
                }
                className="text-emerald-600 dark:text-emerald-400 font-medium hover:underline cursor-pointer"
              >
                {selectedAccountId === d.account.id ? 'Masquer historique' : 'Voir historique'}
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Selected Account History */}
      {selectedAccountId && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-3">
            Historique du compte : {dataset.accounts.find((a) => a.id === selectedAccountId)?.name}
          </h3>
          {selectedHistory.length === 0 ? (
            <p className="text-xs text-slate-500">Aucun mouvement rattaché à ce compte.</p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {selectedHistory.map((item) => (
                <div key={item.id} className="py-2.5 flex items-center justify-between text-xs">
                  <div>
                    <div className="font-medium text-slate-900 dark:text-slate-100">{item.label}</div>
                    <div className="text-slate-500">
                      {formatDateFR(item.date)} · {item.kind}
                    </div>
                  </div>
                  <span
                    className={`font-mono tabular-nums font-semibold ${
                      item.delta >= 0 ? 'text-emerald-600' : 'text-rose-600'
                    }`}
                  >
                    {item.delta >= 0 ? '+' : ''}
                    {formatXAF(item.delta, hide)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Transfers Log */}
      {dataset.transfers.length > 0 && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Historique des transferts internes
            </h3>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {dataset.transfers.map((tr) => {
              const from = dataset.accounts.find((a) => a.id === tr.fromAccountId)?.name ?? 'Compte';
              const to = dataset.accounts.find((a) => a.id === tr.toAccountId)?.name ?? 'Compte';
              return (
                <div key={tr.id} className="px-5 py-3 flex items-center justify-between text-sm">
                  <div>
                    <div className="font-medium text-slate-900 dark:text-slate-100">
                      {from} → {to}
                    </div>
                    <div className="text-xs text-slate-500">
                      {formatDateFR(tr.date)}
                      {tr.note ? ` · ${tr.note}` : ''}
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-mono tabular-nums font-semibold text-sky-600 dark:text-sky-400">
                      {formatXAF(tr.amount, hide)}
                    </span>
                    <button
                      type="button"
                      onClick={() => deleteTransfer(tr.id)}
                      aria-label="Supprimer le transfert"
                      className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
