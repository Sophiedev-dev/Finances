export type NavSection =
  | 'dashboard'
  | 'expenses'
  | 'calendar'
  | 'incomes'
  | 'savings'
  | 'goals'
  | 'budgets'
  | 'accounts'
  | 'simulator'
  | 'advisor'
  | 'analytics'
  | 'settings';

export type PeriodPreset = 'day' | 'week' | 'month' | 'quarter' | 'year' | 'custom';

export type IncomeType = 'salary' | 'extra' | 'exceptional';

export type AccountType = 'bank' | 'mobile_money' | 'cash' | 'savings' | 'other';

export interface Category {
  id: string;
  name: string;
  group: 'transport' | 'life' | 'custom';
  parentId?: string | null;
  color: string;
  isDefault: boolean;
  createdAt: string;
}

export interface Expense {
  id: string;
  amount: number;
  date: string; // YYYY-MM-DD
  categoryId: string;
  subCategoryId?: string | null;
  description: string;
  note?: string;
  accountId?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Income {
  id: string;
  amount: number;
  date: string; // YYYY-MM-DD
  type: IncomeType;
  source: string;
  note?: string;
  accountId?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Budget {
  id: string;
  categoryId: string;
  monthlyLimit: number;
  alertThresholdPercent: number;
  updatedAt: string;
}

export interface SavingsOperation {
  id: string;
  amount: number;
  date: string; // YYYY-MM-DD
  fromAccountId?: string | null;
  toAccountId?: string | null;
  goalId?: string | null;
  note?: string;
  createdAt: string;
}

export interface SavingsGoal {
  id: string;
  name: string;
  targetAmount: number;
  initialSavedAmount: number;
  startDate: string; // YYYY-MM-DD
  deadline: string; // YYYY-MM-DD
  note?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Account {
  id: string;
  name: string;
  type: AccountType;
  initialBalance: number;
  isSavingsAccount: boolean;
  note?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Transfer {
  id: string;
  fromAccountId: string;
  toAccountId: string;
  amount: number;
  date: string; // YYYY-MM-DD
  note?: string;
  createdAt: string;
}

export interface AppSettings {
  id: 'singleton';
  monthlySalaryReference: number;
  monthlySavingsTarget: number;
  hideSensitiveAmounts: boolean;
  theme: 'light' | 'dark';
  lastBackupAt?: string;
}

export interface FinanceDataset {
  expenses: Expense[];
  incomes: Income[];
  categories: Category[];
  budgets: Budget[];
  savingsOperations: SavingsOperation[];
  savingsGoals: SavingsGoal[];
  accounts: Account[];
  transfers: Transfer[];
  settings: AppSettings;
}

export interface FullBackupPayload {
  version: number;
  app: string;
  exportedAt: string;
  data: FinanceDataset;
}
