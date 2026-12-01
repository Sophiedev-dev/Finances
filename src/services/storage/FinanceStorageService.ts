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

export interface FinanceStorageService {
  init(): Promise<void>;
  loadAll(): Promise<FinanceDataset>;

  // Expenses
  saveExpense(expense: Expense): Promise<void>;
  deleteExpense(id: string): Promise<void>;

  // Incomes
  saveIncome(income: Income): Promise<void>;
  deleteIncome(id: string): Promise<void>;

  // Categories
  saveCategory(category: Category): Promise<void>;
  deleteCategory(id: string): Promise<void>;

  // Budgets
  saveBudget(budget: Budget): Promise<void>;
  deleteBudget(id: string): Promise<void>;

  // Savings Operations
  saveSavingsOperation(operation: SavingsOperation): Promise<void>;
  deleteSavingsOperation(id: string): Promise<void>;

  // Savings Goals
  saveSavingsGoal(goal: SavingsGoal): Promise<void>;
  deleteSavingsGoal(id: string): Promise<void>;

  // Accounts
  saveAccount(account: Account): Promise<void>;
  deleteAccount(id: string): Promise<void>;

  // Transfers
  saveTransfer(transfer: Transfer): Promise<void>;
  deleteTransfer(id: string): Promise<void>;

  // Settings
  saveSettings(settings: AppSettings): Promise<void>;

  // Backup & Restore
  exportBackup(): Promise<FullBackupPayload>;
  restoreBackup(payload: FullBackupPayload): Promise<void>;
  resetAllData(): Promise<void>;
}
