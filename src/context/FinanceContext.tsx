import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { DEFAULT_CATEGORIES, DEFAULT_SETTINGS } from '../services/storage/defaults';
import { financeStorage } from '../services/storage/indexedDbStorage';
import {
  Account,
  AppSettings,
  Budget,
  Category,
  Expense,
  FinanceDataset,
  FullBackupPayload,
  Income,
  SavingsGoal,
  SavingsOperation,
  Transfer,
} from '../types/finance';
import { generateId } from '../utils/formatters';

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'warning';
  text: string;
}

interface FinanceContextValue {
  dataset: FinanceDataset;
  loading: boolean;
  error: string | null;
  toasts: ToastMessage[];
  dismissToast: (id: string) => void;
  notify: (text: string, type?: ToastMessage['type']) => void;

  // Settings & UI toggles
  togglePrivacy: () => Promise<void>;
  toggleTheme: () => Promise<void>;
  updateSettings: (partial: Partial<AppSettings>) => Promise<void>;

  // CRUD
  saveExpense: (input: Omit<Expense, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }) => Promise<boolean>;
  deleteExpense: (id: string) => Promise<void>;

  saveIncome: (input: Omit<Income, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }) => Promise<boolean>;
  deleteIncome: (id: string) => Promise<void>;

  saveCategory: (input: Omit<Category, 'id' | 'createdAt' | 'isDefault'> & { id?: string }) => Promise<boolean>;
  deleteCategory: (id: string) => Promise<void>;

  saveBudget: (input: Omit<Budget, 'id' | 'updatedAt'> & { id?: string }) => Promise<boolean>;
  deleteBudget: (id: string) => Promise<void>;

  saveSavingsOperation: (input: Omit<SavingsOperation, 'id' | 'createdAt'> & { id?: string }) => Promise<boolean>;
  deleteSavingsOperation: (id: string) => Promise<void>;

  saveSavingsGoal: (input: Omit<SavingsGoal, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }) => Promise<boolean>;
  deleteSavingsGoal: (id: string) => Promise<void>;

  saveAccount: (input: Omit<Account, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }) => Promise<boolean>;
  deleteAccount: (id: string) => Promise<void>;

  saveTransfer: (input: Omit<Transfer, 'id' | 'createdAt'> & { id?: string }) => Promise<boolean>;
  deleteTransfer: (id: string) => Promise<void>;

  // Backup & Reset
  exportJsonBackup: () => Promise<void>;
  restoreJsonBackup: (payload: FullBackupPayload) => Promise<void>;
  resetAllData: () => Promise<void>;
  reloadData: () => Promise<void>;
}

const emptyDataset: FinanceDataset = {
  expenses: [],
  incomes: [],
  categories: DEFAULT_CATEGORIES,
  budgets: [],
  savingsOperations: [],
  savingsGoals: [],
  accounts: [],
  transfers: [],
  settings: DEFAULT_SETTINGS,
};

const FinanceContext = createContext<FinanceContextValue | null>(null);

export const FinanceProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [dataset, setDataset] = useState<FinanceDataset>(emptyDataset);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const notify = useCallback((text: string, type: ToastMessage['type'] = 'success') => {
    const id = generateId('toast');
    setToasts((prev) => [...prev, { id, type, text }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4000);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const applyThemeClass = useCallback((theme: 'light' | 'dark') => {
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, []);

  const reloadData = useCallback(async () => {
    try {
      setError(null);
      const data = await financeStorage.loadAll();
      setDataset(data);
      applyThemeClass(data.settings.theme);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Impossible de charger les données locales IndexedDB.';
      setError(msg);
    } finally {
      setLoading(false);
    }
  }, [applyThemeClass]);

  useEffect(() => {
    reloadData();
  }, [reloadData]);

  const updateSettings = useCallback(
    async (partial: Partial<AppSettings>) => {
      const updated: AppSettings = { ...dataset.settings, ...partial, id: 'singleton' };
      await financeStorage.saveSettings(updated);
      applyThemeClass(updated.theme);
      setDataset((prev) => ({ ...prev, settings: updated }));
    },
    [dataset.settings, applyThemeClass]
  );

  const togglePrivacy = useCallback(async () => {
    await updateSettings({ hideSensitiveAmounts: !dataset.settings.hideSensitiveAmounts });
  }, [dataset.settings.hideSensitiveAmounts, updateSettings]);

  const toggleTheme = useCallback(async () => {
    const nextTheme = dataset.settings.theme === 'dark' ? 'light' : 'dark';
    await updateSettings({ theme: nextTheme });
  }, [dataset.settings.theme, updateSettings]);

  const saveExpense = useCallback(
    async (input: Omit<Expense, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }) => {
      if (!Number.isFinite(input.amount) || input.amount <= 0) {
        notify('Le montant de la dépense doit être supérieur à 0 XAF.', 'error');
        return false;
      }
      if (!input.description.trim()) {
        notify('Veuillez saisir un nom ou une description pour la dépense.', 'error');
        return false;
      }
      if (!input.date) {
        notify('Veuillez sélectionner une date valide.', 'error');
        return false;
      }

      const now = new Date().toISOString();
      const existing = input.id ? dataset.expenses.find((e) => e.id === input.id) : undefined;

      // Duplicate guard (only warn on new exact match same day/amount/description)
      if (!existing) {
        const duplicate = dataset.expenses.find(
          (e) =>
            e.date === input.date &&
            e.amount === input.amount &&
            e.description.trim().toLowerCase() === input.description.trim().toLowerCase()
        );
        if (duplicate) {
          notify('Attention : une dépense identique existe déjà à cette date (doublon enregistré).', 'warning');
        }
      }

      const record: Expense = {
        id: existing?.id ?? generateId('exp'),
        amount: input.amount,
        date: input.date,
        categoryId: input.categoryId,
        subCategoryId: input.subCategoryId ?? null,
        description: input.description.trim(),
        note: input.note?.trim() || '',
        accountId: input.accountId || null,
        createdAt: existing?.createdAt ?? now,
        updatedAt: now,
      };

      await financeStorage.saveExpense(record);
      await reloadData();
      notify(existing ? 'Dépense modifiée avec succès.' : 'Dépense enregistrée.');
      return true;
    },
    [dataset.expenses, notify, reloadData]
  );

  const deleteExpense = useCallback(
    async (id: string) => {
      await financeStorage.deleteExpense(id);
      await reloadData();
      notify('Dépense supprimée.');
    },
    [notify, reloadData]
  );

  const saveIncome = useCallback(
    async (input: Omit<Income, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }) => {
      if (!Number.isFinite(input.amount) || input.amount <= 0) {
        notify('Le montant du revenu doit être supérieur à 0 XAF.', 'error');
        return false;
      }
      if (!input.source.trim()) {
        notify('Veuillez indiquer la source du revenu.', 'error');
        return false;
      }
      if (!input.date) {
        notify('Veuillez choisir une date.', 'error');
        return false;
      }

      const now = new Date().toISOString();
      const existing = input.id ? dataset.incomes.find((i) => i.id === input.id) : undefined;
      const record: Income = {
        id: existing?.id ?? generateId('inc'),
        amount: input.amount,
        date: input.date,
        type: input.type,
        source: input.source.trim(),
        note: input.note?.trim() || '',
        accountId: input.accountId || null,
        createdAt: existing?.createdAt ?? now,
        updatedAt: now,
      };

      await financeStorage.saveIncome(record);
      if (input.type === 'salary' && !existing) {
        await updateSettings({ monthlySalaryReference: input.amount });
      }
      await reloadData();
      notify(existing ? 'Revenu mis à jour.' : 'Revenu enregistré.');
      return true;
    },
    [dataset.incomes, notify, reloadData, updateSettings]
  );

  const deleteIncome = useCallback(
    async (id: string) => {
      await financeStorage.deleteIncome(id);
      await reloadData();
      notify('Revenu supprimé.');
    },
    [notify, reloadData]
  );

  const saveCategory = useCallback(
    async (input: Omit<Category, 'id' | 'createdAt' | 'isDefault'> & { id?: string }) => {
      if (!input.name.trim()) {
        notify('Le nom de la catégorie est obligatoire.', 'error');
        return false;
      }
      const existing = input.id ? dataset.categories.find((c) => c.id === input.id) : undefined;
      const record: Category = {
        id: existing?.id ?? generateId('cat'),
        name: input.name.trim(),
        group: input.group,
        parentId: input.parentId ?? null,
        color: input.color || '#10B981',
        isDefault: existing?.isDefault ?? false,
        createdAt: existing?.createdAt ?? new Date().toISOString(),
      };
      await financeStorage.saveCategory(record);
      await reloadData();
      notify(existing ? 'Catégorie modifiée.' : 'Catégorie ajoutée.');
      return true;
    },
    [dataset.categories, notify, reloadData]
  );

  const deleteCategory = useCallback(
    async (id: string) => {
      await financeStorage.deleteCategory(id);
      await reloadData();
      notify('Catégorie supprimée.');
    },
    [notify, reloadData]
  );

  const saveBudget = useCallback(
    async (input: Omit<Budget, 'id' | 'updatedAt'> & { id?: string }) => {
      if (!Number.isFinite(input.monthlyLimit) || input.monthlyLimit <= 0) {
        notify('Le plafond du budget doit être supérieur à 0 XAF.', 'error');
        return false;
      }
      const existingByCategory = dataset.budgets.find((b) => b.categoryId === input.categoryId);
      const existing = input.id
        ? dataset.budgets.find((b) => b.id === input.id)
        : existingByCategory;

      const record: Budget = {
        id: existing?.id ?? generateId('bud'),
        categoryId: input.categoryId,
        monthlyLimit: input.monthlyLimit,
        alertThresholdPercent: input.alertThresholdPercent || 80,
        updatedAt: new Date().toISOString(),
      };
      await financeStorage.saveBudget(record);
      await reloadData();
      notify('Budget mensuel enregistré.');
      return true;
    },
    [dataset.budgets, notify, reloadData]
  );

  const deleteBudget = useCallback(
    async (id: string) => {
      await financeStorage.deleteBudget(id);
      await reloadData();
      notify('Budget supprimé.');
    },
    [notify, reloadData]
  );

  const saveSavingsOperation = useCallback(
    async (input: Omit<SavingsOperation, 'id' | 'createdAt'> & { id?: string }) => {
      if (!Number.isFinite(input.amount) || input.amount <= 0) {
        notify('Le montant épargné doit être supérieur à 0 XAF.', 'error');
        return false;
      }
      if (input.fromAccountId && input.toAccountId && input.fromAccountId === input.toAccountId) {
        notify('Le compte source et le compte d’épargne doivent être différents.', 'error');
        return false;
      }
      const existing = input.id ? dataset.savingsOperations.find((s) => s.id === input.id) : undefined;
      const record: SavingsOperation = {
        id: existing?.id ?? generateId('sav'),
        amount: input.amount,
        date: input.date,
        fromAccountId: input.fromAccountId || null,
        toAccountId: input.toAccountId || null,
        goalId: input.goalId || null,
        note: input.note?.trim() || '',
        createdAt: existing?.createdAt ?? new Date().toISOString(),
      };
      await financeStorage.saveSavingsOperation(record);
      await reloadData();
      notify('Opération d’épargne enregistrée (hors dépenses de consommation).');
      return true;
    },
    [dataset.savingsOperations, notify, reloadData]
  );

  const deleteSavingsOperation = useCallback(
    async (id: string) => {
      await financeStorage.deleteSavingsOperation(id);
      await reloadData();
      notify('Opération d’épargne supprimée.');
    },
    [notify, reloadData]
  );

  const saveSavingsGoal = useCallback(
    async (input: Omit<SavingsGoal, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }) => {
      if (!input.name.trim()) {
        notify('Le nom de l’objectif est obligatoire.', 'error');
        return false;
      }
      if (!Number.isFinite(input.targetAmount) || input.targetAmount <= 0) {
        notify('Le montant souhaité doit être supérieur à 0 XAF.', 'error');
        return false;
      }
      if (input.initialSavedAmount < 0) {
        notify('Le montant déjà économisé ne peut pas être négatif.', 'error');
        return false;
      }
      if (!input.deadline || input.deadline < input.startDate) {
        notify('La date limite doit être postérieure à la date de début.', 'error');
        return false;
      }

      const now = new Date().toISOString();
      const existing = input.id ? dataset.savingsGoals.find((g) => g.id === input.id) : undefined;
      const record: SavingsGoal = {
        id: existing?.id ?? generateId('goal'),
        name: input.name.trim(),
        targetAmount: input.targetAmount,
        initialSavedAmount: input.initialSavedAmount,
        startDate: input.startDate,
        deadline: input.deadline,
        note: input.note?.trim() || '',
        createdAt: existing?.createdAt ?? now,
        updatedAt: now,
      };
      await financeStorage.saveSavingsGoal(record);
      await reloadData();
      notify(existing ? 'Objectif mis à jour.' : 'Objectif financier créé.');
      return true;
    },
    [dataset.savingsGoals, notify, reloadData]
  );

  const deleteSavingsGoal = useCallback(
    async (id: string) => {
      await financeStorage.deleteSavingsGoal(id);
      await reloadData();
      notify('Objectif supprimé.');
    },
    [notify, reloadData]
  );

  const saveAccount = useCallback(
    async (input: Omit<Account, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }) => {
      if (!input.name.trim()) {
        notify('Le nom du compte est obligatoire.', 'error');
        return false;
      }
      if (!Number.isFinite(input.initialBalance)) {
        notify('Le solde initial doit être un nombre valide.', 'error');
        return false;
      }
      const now = new Date().toISOString();
      const existing = input.id ? dataset.accounts.find((a) => a.id === input.id) : undefined;
      const record: Account = {
        id: existing?.id ?? generateId('acc'),
        name: input.name.trim(),
        type: input.type,
        initialBalance: input.initialBalance,
        isSavingsAccount: input.isSavingsAccount || input.type === 'savings',
        note: input.note?.trim() || '',
        createdAt: existing?.createdAt ?? now,
        updatedAt: now,
      };
      await financeStorage.saveAccount(record);
      await reloadData();
      notify(existing ? 'Compte mis à jour.' : 'Compte financier ajouté.');
      return true;
    },
    [dataset.accounts, notify, reloadData]
  );

  const deleteAccount = useCallback(
    async (id: string) => {
      await financeStorage.deleteAccount(id);
      await reloadData();
      notify('Compte supprimé.');
    },
    [notify, reloadData]
  );

  const saveTransfer = useCallback(
    async (input: Omit<Transfer, 'id' | 'createdAt'> & { id?: string }) => {
      if (!input.fromAccountId || !input.toAccountId) {
        notify('Sélectionnez le compte source et le compte destinataire.', 'error');
        return false;
      }
      if (input.fromAccountId === input.toAccountId) {
        notify('Impossible de transférer vers le même compte.', 'error');
        return false;
      }
      if (!Number.isFinite(input.amount) || input.amount <= 0) {
        notify('Le montant du transfert doit être supérieur à 0 XAF.', 'error');
        return false;
      }
      const existing = input.id ? dataset.transfers.find((t) => t.id === input.id) : undefined;
      const record: Transfer = {
        id: existing?.id ?? generateId('trf'),
        fromAccountId: input.fromAccountId,
        toAccountId: input.toAccountId,
        amount: input.amount,
        date: input.date,
        note: input.note?.trim() || '',
        createdAt: existing?.createdAt ?? new Date().toISOString(),
      };
      await financeStorage.saveTransfer(record);
      await reloadData();
      notify('Transfert interne enregistré (neutre sur vos revenus et dépenses).');
      return true;
    },
    [dataset.transfers, notify, reloadData]
  );

  const deleteTransfer = useCallback(
    async (id: string) => {
      await financeStorage.deleteTransfer(id);
      await reloadData();
      notify('Transfert supprimé.');
    },
    [notify, reloadData]
  );

  const exportJsonBackup = useCallback(async () => {
    const payload = await financeStorage.exportBackup();
    const json = JSON.stringify(payload, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `kauri-finances-sauvegarde-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    await reloadData();
    notify('Sauvegarde JSON téléchargée.');
  }, [notify, reloadData]);

  const restoreJsonBackup = useCallback(
    async (payload: FullBackupPayload) => {
      await financeStorage.restoreBackup(payload);
      await reloadData();
      notify('Sauvegarde restaurée avec succès dans IndexedDB.');
    },
    [notify, reloadData]
  );

  const resetAllData = useCallback(async () => {
    await financeStorage.resetAllData();
    await reloadData();
    notify('Toutes les données financières locales ont été réinitialisées.');
  }, [notify, reloadData]);

  return (
    <FinanceContext.Provider
      value={{
        dataset,
        loading,
        error,
        toasts,
        dismissToast,
        notify,
        togglePrivacy,
        toggleTheme,
        updateSettings,
        saveExpense,
        deleteExpense,
        saveIncome,
        deleteIncome,
        saveCategory,
        deleteCategory,
        saveBudget,
        deleteBudget,
        saveSavingsOperation,
        deleteSavingsOperation,
        saveSavingsGoal,
        deleteSavingsGoal,
        saveAccount,
        deleteAccount,
        saveTransfer,
        deleteTransfer,
        exportJsonBackup,
        restoreJsonBackup,
        resetAllData,
        reloadData,
      }}
    >
      {children}
    </FinanceContext.Provider>
  );
};

export function useFinance(): FinanceContextValue {
  const ctx = useContext(FinanceContext);
  if (!ctx) throw new Error('useFinance doit être utilisé dans un FinanceProvider');
  return ctx;
}
