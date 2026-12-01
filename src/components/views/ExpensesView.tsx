import React, { useMemo, useState } from 'react';
import { Edit2, FolderPlus, Plus, Search, Trash2, X } from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import { Expense } from '../../types/finance';
import { addExact } from '../../utils/financeCalculations';
import { formatDateFR, formatXAF, getTodayISO } from '../../utils/formatters';

export const ExpensesView: React.FC = () => {
  const { dataset, saveExpense, deleteExpense, saveCategory } = useFinance();

  // Form state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(getTodayISO());
  const [categoryId, setCategoryId] = useState('cat-nourriture');
  const [subCategoryId, setSubCategoryId] = useState('');
  const [description, setDescription] = useState('');
  const [note, setNote] = useState('');
  const [accountId, setAccountId] = useState('');

  // Custom category modal
  const [showCatForm, setShowCatForm] = useState(false);
  const [newCatName, setNewCatName] = useState('');
  const [newCatParentId, setNewCatParentId] = useState('');
  const [newCatColor, setNewCatColor] = useState('#10B981');

  // Search & filters
  const [searchTerm, setSearchTerm] = useState('');
  const [filterCategory, setFilterCategory] = useState('all');
  const [filterDateStart, setFilterDateStart] = useState('');
  const [filterDateEnd, setFilterDateEnd] = useState('');
  const [selectedDay, setSelectedDay] = useState('');

  const topCategories = useMemo(
    () => dataset.categories.filter((c) => !c.parentId),
    [dataset.categories]
  );

  const subCategoriesForSelected = useMemo(
    () => dataset.categories.filter((c) => c.parentId === categoryId),
    [dataset.categories, categoryId]
  );

  const filteredExpenses = useMemo(() => {
    return dataset.expenses.filter((exp) => {
      if (searchTerm.trim()) {
        const q = searchTerm.trim().toLowerCase();
        const matchDesc = exp.description.toLowerCase().includes(q);
        const matchNote = (exp.note || '').toLowerCase().includes(q);
        if (!matchDesc && !matchNote) return false;
      }
      if (filterCategory !== 'all' && exp.categoryId !== filterCategory && exp.subCategoryId !== filterCategory) {
        return false;
      }
      if (selectedDay && exp.date !== selectedDay) return false;
      if (filterDateStart && exp.date < filterDateStart) return false;
      if (filterDateEnd && exp.date > filterDateEnd) return false;
      return true;
    });
  }, [dataset.expenses, searchTerm, filterCategory, filterDateStart, filterDateEnd, selectedDay]);

  const totalFiltered = useMemo(
    () => filteredExpenses.reduce((sum, e) => addExact(sum, e.amount), 0),
    [filteredExpenses]
  );

  // Automatic daily summary
  const dailySummary = useMemo(() => {
    const map = new Map<string, { date: string; total: number; count: number }>();
    for (const exp of filteredExpenses) {
      const prev = map.get(exp.date) ?? { date: exp.date, total: 0, count: 0 };
      map.set(exp.date, {
        date: exp.date,
        total: addExact(prev.total, exp.amount),
        count: prev.count + 1,
      });
    }
    return Array.from(map.values()).sort((a, b) => b.date.localeCompare(a.date));
  }, [filteredExpenses]);

  const resetForm = () => {
    setEditingId(null);
    setAmount('');
    setDate(getTodayISO());
    setCategoryId('cat-nourriture');
    setSubCategoryId('');
    setDescription('');
    setNote('');
    setAccountId('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const numericAmount = Number(amount);
    const ok = await saveExpense({
      id: editingId ?? undefined,
      amount: numericAmount,
      date,
      categoryId,
      subCategoryId: subCategoryId || null,
      description,
      note,
      accountId: accountId || null,
    });
    if (ok) resetForm();
  };

  const handleEdit = (exp: Expense) => {
    setEditingId(exp.id);
    setAmount(String(exp.amount));
    setDate(exp.date);
    setCategoryId(exp.categoryId);
    setSubCategoryId(exp.subCategoryId || '');
    setDescription(exp.description);
    setNote(exp.note || '');
    setAccountId(exp.accountId || '');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await saveCategory({
      name: newCatName,
      group: 'custom',
      parentId: newCatParentId || null,
      color: newCatColor,
    });
    if (ok) {
      setNewCatName('');
      setNewCatParentId('');
      setShowCatForm(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Add / Edit Expense Form */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            {editingId ? 'Modifier une dépense' : 'Nouvelle dépense quotidienne'}
          </h2>
          <button
            type="button"
            onClick={() => setShowCatForm((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
          >
            <FolderPlus className="w-3.5 h-3.5" />
            Créer une catégorie / sous-catégorie
          </button>
        </div>

        {showCatForm && (
          <form
            onSubmit={handleCreateCategory}
            className="mb-5 p-4 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end"
          >
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Nom de la catégorie
              </label>
              <input
                type="text"
                required
                value={newCatName}
                onChange={(e) => setNewCatName(e.target.value)}
                placeholder="Ex : Abonnement sport"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Catégorie parente (optionnel)
              </label>
              <select
                value={newCatParentId}
                onChange={(e) => setNewCatParentId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-white"
              >
                <option value="">Catégorie principale</option>
                {topCategories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Couleur
              </label>
              <input
                type="color"
                value={newCatColor}
                onChange={(e) => setNewCatColor(e.target.value)}
                className="h-9 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-1 cursor-pointer"
              />
            </div>
            <div className="flex gap-2">
              <button
                type="submit"
                className="flex-1 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-medium text-white hover:bg-emerald-700 cursor-pointer"
              >
                Enregistrer
              </button>
              <button
                type="button"
                onClick={() => setShowCatForm(false)}
                className="rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer"
              >
                Annuler
              </button>
            </div>
          </form>
        )}

        <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-4">
          <div className="lg:col-span-2">
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Nom / Description *
            </label>
            <input
              type="text"
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Ex : Petit-déjeuner, Transport aller bureau..."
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
              placeholder="Ex : 500"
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
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-white"
            />
          </div>

          <div className="lg:col-span-2">
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Catégorie *
            </label>
            <select
              value={categoryId}
              onChange={(e) => {
                setCategoryId(e.target.value);
                setSubCategoryId('');
              }}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-white"
            >
              <optgroup label="Transport (Aller / Retour séparés)">
                {topCategories
                  .filter((c) => c.group === 'transport')
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
              </optgroup>
              <optgroup label="Catégories générales">
                {topCategories
                  .filter((c) => c.group !== 'transport')
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
              </optgroup>
            </select>
          </div>

          {subCategoriesForSelected.length > 0 && (
            <div className="lg:col-span-2">
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Sous-catégorie
              </label>
              <select
                value={subCategoryId}
                onChange={(e) => setSubCategoryId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-white"
              >
                <option value="">Aucune</option>
                {subCategoriesForSelected.map((sc) => (
                  <option key={sc.id} value={sc.id}>
                    {sc.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="lg:col-span-2">
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Compte débité (optionnel)
            </label>
            <select
              value={accountId}
              onChange={(e) => setAccountId(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-white"
            >
              <option value="">Non rattaché à un compte</option>
              {dataset.accounts.map((acc) => (
                <option key={acc.id} value={acc.id}>
                  {acc.name}
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-2">
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Note facultative
            </label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Précision utile..."
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-white"
            />
          </div>

          <div className="lg:col-span-2 flex items-end gap-2">
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              {editingId ? 'Mettre à jour' : 'Enregistrer la dépense'}
            </button>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-sm text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
                Annuler
              </button>
            )}
          </div>
        </form>
      </div>

      {/* Filters & Search */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="relative lg:col-span-2">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Rechercher par nom ou note..."
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 pl-9 pr-3 py-2 text-sm text-slate-900 dark:text-white"
            />
          </div>

          <select
            value={filterCategory}
            onChange={(e) => setFilterCategory(e.target.value)}
            className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-white"
          >
            <option value="all">Toutes les catégories</option>
            {dataset.categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          <input
            type="date"
            value={filterDateStart}
            onChange={(e) => setFilterDateStart(e.target.value)}
            title="Date de début"
            className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-white"
          />

          <input
            type="date"
            value={filterDateEnd}
            onChange={(e) => setFilterDateEnd(e.target.value)}
            title="Date de fin"
            className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-white"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
          <div className="flex items-center gap-3">
            <span>
              <strong className="text-slate-900 dark:text-white">{filteredExpenses.length}</strong> dépense(s)
              affichée(s)
            </span>
            {selectedDay && (
              <button
                type="button"
                onClick={() => setSelectedDay('')}
                className="text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer"
              >
                Journée filtrée : {formatDateFR(selectedDay)} (Effacer)
              </button>
            )}
          </div>
          <span className="font-mono tabular-nums font-semibold text-rose-600 dark:text-rose-400">
            Total filtré : {formatXAF(totalFiltered)}
          </span>
        </div>
      </div>

      {/* Main List + Automatic Daily Summary */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Historique des dépenses
            </h3>
          </div>

          {filteredExpenses.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
              Aucune dépense ne correspond à vos critères.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 dark:bg-slate-800/50 text-xs text-slate-500 dark:text-slate-400">
                  <tr>
                    <th className="px-4 py-3 font-medium">Date</th>
                    <th className="px-4 py-3 font-medium">Description</th>
                    <th className="px-4 py-3 font-medium">Catégorie</th>
                    <th className="px-4 py-3 font-medium text-right">Montant</th>
                    <th className="px-4 py-3 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredExpenses.map((exp) => {
                    const cat = dataset.categories.find((c) => c.id === exp.categoryId);
                    const subCat = exp.subCategoryId
                      ? dataset.categories.find((c) => c.id === exp.subCategoryId)
                      : null;
                    const acc = exp.accountId
                      ? dataset.accounts.find((a) => a.id === exp.accountId)
                      : null;

                    return (
                      <tr key={exp.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                        <td className="px-4 py-3 whitespace-nowrap text-xs text-slate-600 dark:text-slate-300 font-mono tabular-nums">
                          {formatDateFR(exp.date)}
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-medium text-slate-900 dark:text-slate-100">{exp.description}</div>
                          {(exp.note || acc) && (
                            <div className="text-xs text-slate-500 dark:text-slate-400">
                              {[acc?.name, exp.note].filter(Boolean).join(' · ')}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300">
                          {cat?.name ?? 'Catégorie'}
                          {subCat ? ` / ${subCat.name}` : ''}
                        </td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums font-semibold text-rose-600 dark:text-rose-400 whitespace-nowrap">
                          {formatXAF(exp.amount)}
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => handleEdit(exp)}
                            aria-label="Modifier"
                            className="p-1.5 text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteExpense(exp.id)}
                            aria-label="Supprimer"
                            className="p-1.5 text-slate-500 hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer ml-1"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Automatic Daily Summary */}
        <div className="xl:col-span-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 h-fit">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-1">
            Récapitulatif quotidien automatique
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
            Cliquez sur une journée pour consulter ses dépenses.
          </p>

          {dailySummary.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400">Aucune journée enregistrée.</p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-96 overflow-y-auto">
              {dailySummary.map((day) => (
                <button
                  key={day.date}
                  type="button"
                  onClick={() => setSelectedDay((prev) => (prev === day.date ? '' : day.date))}
                  className={`w-full py-2.5 px-2 flex items-center justify-between text-left rounded-md transition-colors cursor-pointer ${
                    selectedDay === day.date
                      ? 'bg-emerald-50 dark:bg-emerald-950/40'
                      : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                  }`}
                >
                  <div>
                    <div className="text-xs font-medium text-slate-900 dark:text-slate-100">
                      {formatDateFR(day.date)}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      {day.count} opération(s)
                    </div>
                  </div>
                  <span className="text-xs font-mono tabular-nums font-semibold text-rose-600 dark:text-rose-400">
                    {formatXAF(day.total)}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
