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
} from '../../types/finance';
import { DEFAULT_CATEGORIES, DEFAULT_SETTINGS } from './defaults';
import { FinanceStorageService } from './FinanceStorageService';

const DB_NAME = 'kauri_finances_db';
const DB_VERSION = 1;

const STORES = {
  expenses: 'expenses',
  incomes: 'incomes',
  categories: 'categories',
  budgets: 'budgets',
  savingsOperations: 'savingsOperations',
  savingsGoals: 'savingsGoals',
  accounts: 'accounts',
  transfers: 'transfers',
  settings: 'settings',
} as const;

type StoreName = (typeof STORES)[keyof typeof STORES];

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB est indisponible dans ce navigateur.'));
      return;
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      (Object.values(STORES) as StoreName[]).forEach((storeName) => {
        if (!db.objectStoreNames.contains(storeName)) {
          db.createObjectStore(storeName, { keyPath: 'id' });
        }
      });
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Erreur d'ouverture IndexedDB"));
  });
}

function getAllFromStore<T>(db: IDBDatabase, storeName: StoreName): Promise<T[]> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const store = tx.objectStore(storeName);
    const req = store.getAll();
    req.onsuccess = () => resolve((req.result as T[]) ?? []);
    req.onerror = () => reject(req.error);
  });
}

function putInStore<T>(db: IDBDatabase, storeName: StoreName, value: T): Promise<void> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    const store = tx.objectStore(storeName);
    const req = store.put(value);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

function deleteFromStore(db: IDBDatabase, storeName: StoreName, id: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    const store = tx.objectStore(storeName);
    const req = store.delete(id);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

export function validateBackupPayload(raw: unknown): {
  valid: boolean;
  error?: string;
  payload?: FullBackupPayload;
  summary?: {
    expensesCount: number;
    incomesCount: number;
    categoriesCount: number;
    budgetsCount: number;
    savingsOperationsCount: number;
    savingsGoalsCount: number;
    accountsCount: number;
    transfersCount: number;
    exportedAt: string;
  };
} {
  if (!raw || typeof raw !== 'object') {
    return { valid: false, error: 'Le fichier sélectionné ne contient pas un objet JSON valide.' };
  }

  const obj = raw as Record<string, unknown>;
  const validAppNames = ['Finances', 'Kauri Finances'];
  if (!validAppNames.includes(String(obj.app)) || typeof obj.version !== 'number' || !obj.data || typeof obj.data !== 'object') {
    return {
      valid: false,
      error: 'Format de sauvegarde non reconnu. Utilisez un fichier exporté depuis Finances.',
    };
  }

  const data = obj.data as Record<string, unknown>;
  const requiredArrays = [
    'expenses',
    'incomes',
    'categories',
    'budgets',
    'savingsOperations',
    'savingsGoals',
    'accounts',
    'transfers',
  ];

  for (const key of requiredArrays) {
    if (!Array.isArray(data[key])) {
      return { valid: false, error: `Section manquante ou invalide dans la sauvegarde : ${key}.` };
    }
  }

  if (!data.settings || typeof data.settings !== 'object') {
    return { valid: false, error: 'Paramètres manquants dans le fichier de sauvegarde.' };
  }

  // Validate basic record integrity (id & numeric amounts)
  for (const exp of data.expenses as Expense[]) {
    if (!exp.id || typeof exp.amount !== 'number' || Number.isNaN(exp.amount) || !exp.date) {
      return { valid: false, error: 'Une ou plusieurs dépenses du fichier sont corrompues.' };
    }
  }
  for (const inc of data.incomes as Income[]) {
    if (!inc.id || typeof inc.amount !== 'number' || Number.isNaN(inc.amount) || !inc.date) {
      return { valid: false, error: 'Un ou plusieurs revenus du fichier sont corrompus.' };
    }
  }

  const payload = raw as FullBackupPayload;
  return {
    valid: true,
    payload,
    summary: {
      expensesCount: payload.data.expenses.length,
      incomesCount: payload.data.incomes.length,
      categoriesCount: payload.data.categories.length,
      budgetsCount: payload.data.budgets.length,
      savingsOperationsCount: payload.data.savingsOperations.length,
      savingsGoalsCount: payload.data.savingsGoals.length,
      accountsCount: payload.data.accounts.length,
      transfersCount: payload.data.transfers.length,
      exportedAt: payload.exportedAt || 'Inconnue',
    },
  };
}

class IndexedDbFinanceStorage implements FinanceStorageService {
  private dbPromise: Promise<IDBDatabase> | null = null;

  private getDb(): Promise<IDBDatabase> {
    if (!this.dbPromise) {
      this.dbPromise = openDatabase();
    }
    return this.dbPromise;
  }

  async init(): Promise<void> {
    const db = await this.getDb();
    const existingCategories = await getAllFromStore<Category>(db, STORES.categories);
    if (existingCategories.length === 0) {
      const tx = db.transaction(STORES.categories, 'readwrite');
      const store = tx.objectStore(STORES.categories);
      for (const cat of DEFAULT_CATEGORIES) {
        store.put(cat);
      }
      await new Promise<void>((resolve, reject) => {
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    }

    const existingSettings = await getAllFromStore<AppSettings>(db, STORES.settings);
    if (existingSettings.length === 0) {
      await putInStore(db, STORES.settings, DEFAULT_SETTINGS);
    }
  }

  async loadAll(): Promise<FinanceDataset> {
    await this.init();
    const db = await this.getDb();
    const [
      expenses,
      incomes,
      categories,
      budgets,
      savingsOperations,
      savingsGoals,
      accounts,
      transfers,
      settingsList,
    ] = await Promise.all([
      getAllFromStore<Expense>(db, STORES.expenses),
      getAllFromStore<Income>(db, STORES.incomes),
      getAllFromStore<Category>(db, STORES.categories),
      getAllFromStore<Budget>(db, STORES.budgets),
      getAllFromStore<SavingsOperation>(db, STORES.savingsOperations),
      getAllFromStore<SavingsGoal>(db, STORES.savingsGoals),
      getAllFromStore<Account>(db, STORES.accounts),
      getAllFromStore<Transfer>(db, STORES.transfers),
      getAllFromStore<AppSettings>(db, STORES.settings),
    ]);

    return {
      expenses: expenses.sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)),
      incomes: incomes.sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)),
      categories,
      budgets,
      savingsOperations: savingsOperations.sort((a, b) => b.date.localeCompare(a.date)),
      savingsGoals,
      accounts,
      transfers: transfers.sort((a, b) => b.date.localeCompare(a.date)),
      settings: settingsList[0] ?? DEFAULT_SETTINGS,
    };
  }

  async saveExpense(expense: Expense): Promise<void> {
    const db = await this.getDb();
    await putInStore(db, STORES.expenses, expense);
  }

  async deleteExpense(id: string): Promise<void> {
    const db = await this.getDb();
    await deleteFromStore(db, STORES.expenses, id);
  }

  async saveIncome(income: Income): Promise<void> {
    const db = await this.getDb();
    await putInStore(db, STORES.incomes, income);
  }

  async deleteIncome(id: string): Promise<void> {
    const db = await this.getDb();
    await deleteFromStore(db, STORES.incomes, id);
  }

  async saveCategory(category: Category): Promise<void> {
    const db = await this.getDb();
    await putInStore(db, STORES.categories, category);
  }

  async deleteCategory(id: string): Promise<void> {
    const db = await this.getDb();
    await deleteFromStore(db, STORES.categories, id);
  }

  async saveBudget(budget: Budget): Promise<void> {
    const db = await this.getDb();
    await putInStore(db, STORES.budgets, budget);
  }

  async deleteBudget(id: string): Promise<void> {
    const db = await this.getDb();
    await deleteFromStore(db, STORES.budgets, id);
  }

  async saveSavingsOperation(operation: SavingsOperation): Promise<void> {
    const db = await this.getDb();
    await putInStore(db, STORES.savingsOperations, operation);
  }

  async deleteSavingsOperation(id: string): Promise<void> {
    const db = await this.getDb();
    await deleteFromStore(db, STORES.savingsOperations, id);
  }

  async saveSavingsGoal(goal: SavingsGoal): Promise<void> {
    const db = await this.getDb();
    await putInStore(db, STORES.savingsGoals, goal);
  }

  async deleteSavingsGoal(id: string): Promise<void> {
    const db = await this.getDb();
    await deleteFromStore(db, STORES.savingsGoals, id);
  }

  async saveAccount(account: Account): Promise<void> {
    const db = await this.getDb();
    await putInStore(db, STORES.accounts, account);
  }

  async deleteAccount(id: string): Promise<void> {
    const db = await this.getDb();
    await deleteFromStore(db, STORES.accounts, id);
  }

  async saveTransfer(transfer: Transfer): Promise<void> {
    const db = await this.getDb();
    await putInStore(db, STORES.transfers, transfer);
  }

  async deleteTransfer(id: string): Promise<void> {
    const db = await this.getDb();
    await deleteFromStore(db, STORES.transfers, id);
  }

  async saveSettings(settings: AppSettings): Promise<void> {
    const db = await this.getDb();
    await putInStore(db, STORES.settings, settings);
  }

  async exportBackup(): Promise<FullBackupPayload> {
    const data = await this.loadAll();
    const now = new Date().toISOString();
    const updatedSettings: AppSettings = { ...data.settings, lastBackupAt: now };
    await this.saveSettings(updatedSettings);
    return {
      version: 1,
      app: 'Finances',
      exportedAt: now,
      data: {
        ...data,
        settings: updatedSettings,
      },
    };
  }

  async restoreBackup(payload: FullBackupPayload): Promise<void> {
    const db = await this.getDb();
    const allStores = Object.values(STORES) as StoreName[];

    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(allStores, 'readwrite');
      for (const storeName of allStores) {
        tx.objectStore(storeName).clear();
      }
      const { data } = payload;
      data.expenses.forEach((item) => tx.objectStore(STORES.expenses).put(item));
      data.incomes.forEach((item) => tx.objectStore(STORES.incomes).put(item));
      (data.categories.length > 0 ? data.categories : DEFAULT_CATEGORIES).forEach((item) =>
        tx.objectStore(STORES.categories).put(item)
      );
      data.budgets.forEach((item) => tx.objectStore(STORES.budgets).put(item));
      data.savingsOperations.forEach((item) => tx.objectStore(STORES.savingsOperations).put(item));
      data.savingsGoals.forEach((item) => tx.objectStore(STORES.savingsGoals).put(item));
      data.accounts.forEach((item) => tx.objectStore(STORES.accounts).put(item));
      data.transfers.forEach((item) => tx.objectStore(STORES.transfers).put(item));
      tx.objectStore(STORES.settings).put({
        ...DEFAULT_SETTINGS,
        ...data.settings,
        id: 'singleton',
      });

      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  async resetAllData(): Promise<void> {
    const db = await this.getDb();
    const allStores = Object.values(STORES) as StoreName[];

    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(allStores, 'readwrite');
      for (const storeName of allStores) {
        tx.objectStore(storeName).clear();
      }
      DEFAULT_CATEGORIES.forEach((cat) => tx.objectStore(STORES.categories).put(cat));
      tx.objectStore(STORES.settings).put(DEFAULT_SETTINGS);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }
}

export const financeStorage: FinanceStorageService = new IndexedDbFinanceStorage();
