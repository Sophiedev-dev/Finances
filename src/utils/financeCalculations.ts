import {
  Account,
  Budget,
  Category,
  Expense,
  FinanceDataset,
  Income,
  PeriodPreset,
  SavingsGoal,
  SavingsOperation,
  Transfer,
} from '../types/finance';
import { addExact, formatXAF, getCurrentMonthISO, getTodayISO, subtractExact } from './formatters';
export { addExact, subtractExact };

export interface DateRange {
  start: string; // YYYY-MM-DD
  end: string; // YYYY-MM-DD
  label: string;
}

export function getPeriodDateRange(
  preset: PeriodPreset,
  referenceDateISO = getTodayISO(),
  customStart?: string,
  customEnd?: string
): DateRange {
  const [y, m, d] = referenceDateISO.split('-').map(Number);
  const ref = new Date(y, m - 1, d);

  if (preset === 'day') {
    return { start: referenceDateISO, end: referenceDateISO, label: `Journée du ${referenceDateISO}` };
  }

  if (preset === 'week') {
    const dayOfWeek = ref.getDay(); // 0 = Sun, 1 = Mon
    const diffToMon = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
    const monday = new Date(ref);
    monday.setDate(ref.getDate() + diffToMon);
    const sunday = new Date(monday);
    sunday.setDate(monday.getDate() + 6);
    const toISO = (dt: Date) =>
      `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
    return { start: toISO(monday), end: toISO(sunday), label: 'Semaine en cours' };
  }

  if (preset === 'month') {
    const monthPrefix = `${y}-${String(m).padStart(2, '0')}`;
    const lastDay = new Date(y, m, 0).getDate();
    return {
      start: `${monthPrefix}-01`,
      end: `${monthPrefix}-${String(lastDay).padStart(2, '0')}`,
      label: new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric' }).format(ref),
    };
  }

  if (preset === 'quarter') {
    const q = Math.floor((m - 1) / 3);
    const startMonth = q * 3 + 1;
    const endMonth = startMonth + 2;
    const lastDay = new Date(y, endMonth, 0).getDate();
    return {
      start: `${y}-${String(startMonth).padStart(2, '0')}-01`,
      end: `${y}-${String(endMonth).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`,
      label: `T${q + 1} ${y}`,
    };
  }

  if (preset === 'year') {
    return {
      start: `${y}-01-01`,
      end: `${y}-12-31`,
      label: `Année ${y}`,
    };
  }

  const s = customStart && customStart <= (customEnd || customStart) ? customStart : referenceDateISO;
  const e = customEnd && customEnd >= s ? customEnd : s;
  return { start: s, end: e, label: `Du ${s} au ${e}` };
}

export function isDateInRange(dateISO: string, range: DateRange): boolean {
  return dateISO >= range.start && dateISO <= range.end;
}

export interface PeriodSummary {
  totalIncome: number;
  salaryIncome: number;
  extraIncome: number;
  exceptionalIncome: number;
  totalExpenses: number;
  totalSaved: number;
  availableBalance: number;
  savingsRate: number;
  expenseCount: number;
  incomeCount: number;
  savingsCount: number;
}

export function computePeriodSummary(
  dataset: Pick<FinanceDataset, 'expenses' | 'incomes' | 'savingsOperations'>,
  range: DateRange
): PeriodSummary {
  const incomes = dataset.incomes.filter((i) => isDateInRange(i.date, range));
  const expenses = dataset.expenses.filter((e) => isDateInRange(e.date, range));
  const savings = dataset.savingsOperations.filter((s) => isDateInRange(s.date, range));

  let salaryIncome = 0;
  let extraIncome = 0;
  let exceptionalIncome = 0;

  for (const inc of incomes) {
    if (inc.type === 'salary') salaryIncome = addExact(salaryIncome, inc.amount);
    else if (inc.type === 'extra') extraIncome = addExact(extraIncome, inc.amount);
    else exceptionalIncome = addExact(exceptionalIncome, inc.amount);
  }

  const totalIncome = addExact(addExact(salaryIncome, extraIncome), exceptionalIncome);
  const totalExpenses = expenses.reduce((sum, e) => addExact(sum, e.amount), 0);
  const totalSaved = savings.reduce((sum, s) => addExact(sum, s.amount), 0);

  // Rule §17: Solde disponible = revenus encaissés - dépenses de consommation - transferts vers l'épargne
  const availableBalance = subtractExact(subtractExact(totalIncome, totalExpenses), totalSaved);
  const savingsRate = totalIncome > 0 ? (totalSaved / totalIncome) * 100 : 0;

  return {
    totalIncome,
    salaryIncome,
    extraIncome,
    exceptionalIncome,
    totalExpenses,
    totalSaved,
    availableBalance,
    savingsRate,
    expenseCount: expenses.length,
    incomeCount: incomes.length,
    savingsCount: savings.length,
  };
}

export interface AccountBalanceDetail {
  account: Account;
  currentBalance: number;
  inflows: number;
  outflows: number;
  transfersIn: number;
  transfersOut: number;
}

export function computeAccountBalances(
  accounts: Account[],
  incomes: Income[],
  expenses: Expense[],
  savingsOperations: SavingsOperation[],
  transfers: Transfer[]
): { details: AccountBalanceDetail[]; totalNetWorth: number; totalSavingsAccounts: number } {
  const details = accounts.map((account) => {
    const inflows = incomes
      .filter((i) => i.accountId === account.id)
      .reduce((acc, i) => addExact(acc, i.amount), 0);

    const outflows = expenses
      .filter((e) => e.accountId === account.id)
      .reduce((acc, e) => addExact(acc, e.amount), 0);

    const transfersInFromTransfers = transfers
      .filter((t) => t.toAccountId === account.id)
      .reduce((acc, t) => addExact(acc, t.amount), 0);

    const transfersOutFromTransfers = transfers
      .filter((t) => t.fromAccountId === account.id)
      .reduce((acc, t) => addExact(acc, t.amount), 0);

    const savingsIn = savingsOperations
      .filter((s) => s.toAccountId === account.id)
      .reduce((acc, s) => addExact(acc, s.amount), 0);

    const savingsOut = savingsOperations
      .filter((s) => s.fromAccountId === account.id)
      .reduce((acc, s) => addExact(acc, s.amount), 0);

    const totalIn = addExact(transfersInFromTransfers, savingsIn);
    const totalOut = addExact(transfersOutFromTransfers, savingsOut);

    const currentBalance = subtractExact(
      addExact(addExact(account.initialBalance, inflows), totalIn),
      addExact(outflows, totalOut)
    );

    return {
      account,
      currentBalance,
      inflows,
      outflows,
      transfersIn: totalIn,
      transfersOut: totalOut,
    };
  });

  const totalNetWorth = details.reduce((sum, d) => addExact(sum, d.currentBalance), 0);
  const totalSavingsAccounts = details
    .filter((d) => d.account.isSavingsAccount || d.account.type === 'savings')
    .reduce((sum, d) => addExact(sum, d.currentBalance), 0);

  return { details, totalNetWorth, totalSavingsAccounts };
}

export interface CategoryBreakdownItem {
  category: Category;
  total: number;
  count: number;
  percentage: number;
}

export function computeCategoryBreakdown(
  expenses: Expense[],
  categories: Category[]
): CategoryBreakdownItem[] {
  const totalAll = expenses.reduce((sum, e) => addExact(sum, e.amount), 0);
  const byCat = new Map<string, { total: number; count: number }>();

  for (const exp of expenses) {
    const prev = byCat.get(exp.categoryId) ?? { total: 0, count: 0 };
    byCat.set(exp.categoryId, {
      total: addExact(prev.total, exp.amount),
      count: prev.count + 1,
    });
  }

  const items: CategoryBreakdownItem[] = [];
  for (const [catId, stats] of byCat.entries()) {
    const cat = categories.find((c) => c.id === catId) ?? {
      id: catId,
      name: 'Catégorie supprimée',
      group: 'custom' as const,
      color: '#64748B',
      isDefault: false,
      createdAt: '',
    };
    items.push({
      category: cat,
      total: stats.total,
      count: stats.count,
      percentage: totalAll > 0 ? (stats.total / totalAll) * 100 : 0,
    });
  }

  return items.sort((a, b) => b.total - a.total);
}

export interface BudgetStatus {
  budget: Budget;
  category: Category | undefined;
  spent: number;
  remaining: number;
  percentUsed: number;
  status: 'ok' | 'warning' | 'reached' | 'exceeded';
}

export function computeBudgetStatuses(
  budgets: Budget[],
  expenses: Expense[],
  categories: Category[],
  monthISO = getCurrentMonthISO()
): BudgetStatus[] {
  const monthExpenses = expenses.filter((e) => e.date.startsWith(monthISO));

  return budgets.map((budget) => {
    const category = categories.find((c) => c.id === budget.categoryId);
    const spent = monthExpenses
      .filter((e) => e.categoryId === budget.categoryId || e.subCategoryId === budget.categoryId)
      .reduce((sum, e) => addExact(sum, e.amount), 0);

    const remaining = subtractExact(budget.monthlyLimit, spent);
    const percentUsed = budget.monthlyLimit > 0 ? (spent / budget.monthlyLimit) * 100 : 0;

    let status: BudgetStatus['status'] = 'ok';
    if (spent > budget.monthlyLimit) status = 'exceeded';
    else if (spent === budget.monthlyLimit && budget.monthlyLimit > 0) status = 'reached';
    else if (percentUsed >= (budget.alertThresholdPercent || 80)) status = 'warning';

    return {
      budget,
      category,
      spent,
      remaining,
      percentUsed,
      status,
    };
  });
}

export interface GoalProgress {
  goal: SavingsGoal;
  linkedOperationsTotal: number;
  totalSaved: number;
  remainingAmount: number;
  percentComplete: number;
  remainingMonths: number;
  requiredMonthlySavings: number;
  isFeasible: boolean;
  suggestedDeadlineISO: string | null;
}

export function computeGoalProgress(
  goal: SavingsGoal,
  savingsOperations: SavingsOperation[],
  estimatedMonthlyCapacity: number
): GoalProgress {
  const linkedOperationsTotal = savingsOperations
    .filter((op) => op.goalId === goal.id)
    .reduce((sum, op) => addExact(sum, op.amount), 0);

  const totalSaved = addExact(goal.initialSavedAmount, linkedOperationsTotal);
  const remainingAmount = Math.max(0, subtractExact(goal.targetAmount, totalSaved));
  const percentComplete = goal.targetAmount > 0 ? Math.min(100, (totalSaved / goal.targetAmount) * 100) : 0;

  const today = new Date();
  const [dy, dm, dd] = goal.deadline.split('-').map(Number);
  const deadlineDate = new Date(dy, (dm || 1) - 1, dd || 1);

  const monthsDiff =
    (deadlineDate.getFullYear() - today.getFullYear()) * 12 + (deadlineDate.getMonth() - today.getMonth());
  const remainingMonths = Math.max(1, monthsDiff);
  const requiredMonthlySavings = remainingAmount > 0 ? Math.ceil(remainingAmount / remainingMonths) : 0;

  const isFeasible =
    remainingAmount === 0 ||
    (estimatedMonthlyCapacity > 0 ? requiredMonthlySavings <= estimatedMonthlyCapacity : false);

  let suggestedDeadlineISO: string | null = null;
  if (!isFeasible && remainingAmount > 0 && estimatedMonthlyCapacity > 0) {
    const realisticMonths = Math.ceil(remainingAmount / estimatedMonthlyCapacity);
    const suggested = new Date(today.getFullYear(), today.getMonth() + realisticMonths, today.getDate());
    suggestedDeadlineISO = `${suggested.getFullYear()}-${String(suggested.getMonth() + 1).padStart(2, '0')}-${String(
      suggested.getDate()
    ).padStart(2, '0')}`;
  }

  return {
    goal,
    linkedOperationsTotal,
    totalSaved,
    remainingAmount,
    percentComplete,
    remainingMonths,
    requiredMonthlySavings,
    isFeasible,
    suggestedDeadlineISO,
  };
}

export interface MonthEndForecast {
  hasEnoughData: boolean;
  daysElapsed: number;
  totalDaysInMonth: number;
  actualSpentSoFar: number;
  projectedAdditionalExpenses: number;
  projectedTotalExpenses: number;
  projectedRemainingBalance: number;
  budgetsAtRisk: { categoryName: string; projectedSpend: number; limit: number }[];
  canMeetSavingsTarget: boolean;
  savingsTarget: number;
}

export function computeMonthEndForecast(dataset: FinanceDataset): MonthEndForecast {
  const now = new Date();
  const y = now.getFullYear();
  const m = now.getMonth() + 1;
  const monthISO = `${y}-${String(m).padStart(2, '0')}`;
  const totalDaysInMonth = new Date(y, m, 0).getDate();
  const daysElapsed = Math.max(1, now.getDate());
  const daysRemaining = Math.max(0, totalDaysInMonth - daysElapsed);

  const monthExpenses = dataset.expenses.filter((e) => e.date.startsWith(monthISO));
  const monthIncomes = dataset.incomes.filter((i) => i.date.startsWith(monthISO));
  const monthSaved = dataset.savingsOperations
    .filter((s) => s.date.startsWith(monthISO))
    .reduce((sum, s) => addExact(sum, s.amount), 0);

  const actualSpentSoFar = monthExpenses.reduce((sum, e) => addExact(sum, e.amount), 0);
  const actualIncomeSoFar =
    monthIncomes.reduce((sum, i) => addExact(sum, i.amount), 0) ||
    dataset.settings.monthlySalaryReference ||
    0;

  const dailyAverage = actualSpentSoFar / daysElapsed;
  const projectedAdditionalExpenses = Math.round(dailyAverage * daysRemaining);
  const projectedTotalExpenses = addExact(actualSpentSoFar, projectedAdditionalExpenses);
  const projectedRemainingBalance = subtractExact(
    subtractExact(actualIncomeSoFar, projectedTotalExpenses),
    monthSaved
  );

  const budgetsAtRisk: { categoryName: string; projectedSpend: number; limit: number }[] = [];
  for (const b of dataset.budgets) {
    const catSpent = monthExpenses
      .filter((e) => e.categoryId === b.categoryId)
      .reduce((sum, e) => addExact(sum, e.amount), 0);
    const catProjected = Math.round((catSpent / daysElapsed) * totalDaysInMonth);
    if (catProjected > b.monthlyLimit && b.monthlyLimit > 0) {
      const cat = dataset.categories.find((c) => c.id === b.categoryId);
      budgetsAtRisk.push({
        categoryName: cat?.name ?? 'Catégorie',
        projectedSpend: catProjected,
        limit: b.monthlyLimit,
      });
    }
  }

  const savingsTarget = dataset.settings.monthlySavingsTarget || 0;
  const remainingNeededForSavings = Math.max(0, subtractExact(savingsTarget, monthSaved));
  const canMeetSavingsTarget =
    savingsTarget === 0 || projectedRemainingBalance >= remainingNeededForSavings;

  return {
    hasEnoughData: monthExpenses.length > 0 || monthIncomes.length > 0,
    daysElapsed,
    totalDaysInMonth,
    actualSpentSoFar,
    projectedAdditionalExpenses,
    projectedTotalExpenses,
    projectedRemainingBalance,
    budgetsAtRisk,
    canMeetSavingsTarget,
    savingsTarget,
  };
}

export interface AdvisorInsight {
  id: string;
  severity: 'info' | 'success' | 'warning' | 'alert';
  topic: 'expenses' | 'budgets' | 'savings' | 'allocation';
  title: string;
  message: string;
}

export function computeAdvisorInsights(dataset: FinanceDataset, hideSensitive = false): AdvisorInsight[] {
  const insights: AdvisorInsight[] = [];
  const fmt = (v: number) => formatXAF(v, hideSensitive);

  const now = new Date();
  const currentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const prevDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const prevMonth = `${prevDate.getFullYear()}-${String(prevDate.getMonth() + 1).padStart(2, '0')}`;

  const currentExpenses = dataset.expenses.filter((e) => e.date.startsWith(currentMonth));
  const prevExpenses = dataset.expenses.filter((e) => e.date.startsWith(prevMonth));
  const currentIncomes = dataset.incomes.filter((i) => i.date.startsWith(currentMonth));
  const currentSavings = dataset.savingsOperations.filter((s) => s.date.startsWith(currentMonth));

  const totalCurrentExp = currentExpenses.reduce((s, e) => addExact(s, e.amount), 0);
  const totalCurrentInc =
    currentIncomes.reduce((s, i) => addExact(s, i.amount), 0) ||
    dataset.settings.monthlySalaryReference ||
    0;
  const totalCurrentSaved = currentSavings.reduce((s, op) => addExact(s, op.amount), 0);

  if (dataset.expenses.length === 0 && dataset.incomes.length === 0) {
    return [
      {
        id: 'empty-start',
        severity: 'info',
        topic: 'allocation',
        title: 'En attente de vos premières données réelles',
        message:
          'Enregistrez votre salaire mensuel et vos premières dépenses pour que votre conseiller financier analyse vos habitudes réelles en XAF.',
      },
    ];
  }

  // 1. Month-over-month category comparison
  const currByCat = computeCategoryBreakdown(currentExpenses, dataset.categories);
  const prevByCat = computeCategoryBreakdown(prevExpenses, dataset.categories);

  for (const item of currByCat) {
    const prevMatch = prevByCat.find((p) => p.category.id === item.category.id);
    if (prevMatch && prevMatch.total > 0 && item.total > prevMatch.total * 1.2) {
      const pctIncrease = Math.round(((item.total - prevMatch.total) / prevMatch.total) * 100);
      insights.push({
        id: `spike-${item.category.id}`,
        severity: 'warning',
        topic: 'expenses',
        title: `Hausse inhabituelle : ${item.category.name}`,
        message: `Tu as dépensé ${fmt(item.total)} en « ${item.category.name} » ce mois-ci, contre ${fmt(
          prevMatch.total
        )} le mois précédent (+${pctIncrease} %).`,
      });
    }
  }

  // 2. Dominant spending category & 10% reduction opportunity
  if (currByCat.length > 0 && totalCurrentExp > 0) {
    const top = currByCat[0];
    if (top.percentage >= 25) {
      const potentialSaving = Math.round(top.total * 0.1);
      insights.push({
        id: 'top-category',
        severity: 'info',
        topic: 'expenses',
        title: `Poste principal : ${top.category.name}`,
        message: `Cette catégorie représente ${Math.round(top.percentage)} % de tes dépenses du mois (${fmt(
          top.total
        )}). Réduire ce poste de 10 % libérerait ${fmt(potentialSaving)} par mois.`,
      });
    }
  }

  // 3. Budget pace warnings
  const budgetStatuses = computeBudgetStatuses(dataset.budgets, dataset.expenses, dataset.categories, currentMonth);
  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const daysLeft = Math.max(0, daysInMonth - now.getDate());

  for (const bs of budgetStatuses) {
    const name = bs.category?.name ?? 'Budget';
    if (bs.status === 'exceeded') {
      insights.push({
        id: `budget-over-${bs.budget.id}`,
        severity: 'alert',
        topic: 'budgets',
        title: `Budget dépassé : ${name}`,
        message: `Tu as dépensé ${fmt(bs.spent)} sur un budget de ${fmt(bs.budget.monthlyLimit)} (dépassement de ${fmt(
          Math.abs(bs.remaining)
        )}).`,
      });
    } else if (bs.status === 'warning' || bs.status === 'reached') {
      insights.push({
        id: `budget-warn-${bs.budget.id}`,
        severity: 'warning',
        topic: 'budgets',
        title: `Alerte budget : ${name}`,
        message: `Tu as déjà utilisé ${Math.round(bs.percentUsed)} % de ton budget « ${name} » alors qu'il reste ${daysLeft} jour(s) avant la fin du mois.`,
      });
    }
  }

  // 4. Savings objective check
  const target = dataset.settings.monthlySavingsTarget;
  if (target > 0) {
    if (totalCurrentSaved >= target) {
      insights.push({
        id: 'savings-achieved',
        severity: 'success',
        topic: 'savings',
        title: 'Objectif d’épargne mensuel atteint',
        message: `Félicitations ! Tu as déjà épargné ${fmt(totalCurrentSaved)} ce mois-ci pour un objectif de ${fmt(
          target
        )}.`,
      });
    } else {
      const missing = subtractExact(target, totalCurrentSaved);
      insights.push({
        id: 'savings-remaining',
        severity: 'info',
        topic: 'savings',
        title: 'Progression de ton épargne mensuelle',
        message: `Tu as épargné ${fmt(totalCurrentSaved)} sur ${fmt(target)} ce mois-ci. Il reste ${fmt(
          missing
        )} à transférer vers ton épargne.`,
      });
    }
  }

  // 5. Income allocation check
  if (totalCurrentInc > 0) {
    const expenseRatio = (totalCurrentExp / totalCurrentInc) * 100;
    const idealSavings = Math.round(totalCurrentInc * 0.2);
    if (expenseRatio > 85) {
      insights.push({
        id: 'allocation-tight',
        severity: 'alert',
        topic: 'allocation',
        title: 'Marge de manœuvre mensuelle réduite',
        message: `Tes dépenses représentent déjà ${Math.round(
          expenseRatio
        )} % de tes revenus (${fmt(totalCurrentExp)} sur ${fmt(
          totalCurrentInc
        )}). Limite les achats non essentiels pour préserver ton équilibre.`,
      });
    } else {
      insights.push({
        id: 'allocation-healthy',
        severity: 'success',
        topic: 'allocation',
        title: 'Répartition recommandée de tes revenus',
        message: `Sur la base de ${fmt(totalCurrentInc)} de revenus, une épargne cible de 20 % correspond à ${fmt(
          idealSavings
        )} par mois, en gardant tes dépenses essentielles sous ${fmt(Math.round(totalCurrentInc * 0.5))}.`,
      });
    }
  }

  // 6. Forecast warning
  const forecast = computeMonthEndForecast(dataset);
  if (forecast.hasEnoughData && forecast.projectedAdditionalExpenses > 0) {
    insights.push({
      id: 'forecast-pace',
      severity: forecast.projectedRemainingBalance < 0 ? 'alert' : 'info',
      topic: 'expenses',
      title: 'Estimation de fin de mois',
      message: `Au rythme actuel, tu pourrais enregistrer environ ${fmt(
        forecast.projectedAdditionalExpenses
      )} de dépenses supplémentaires d'ici la fin du mois (total estimé : ${fmt(forecast.projectedTotalExpenses)}).`,
    });
  }

  return insights;
}

export function computeMonthlySeries(
  dataset: FinanceDataset,
  monthsCount: number
): { month: string; label: string; income: number; expense: number; saved: number }[] {
  const now = new Date();
  const result: { month: string; label: string; income: number; expense: number; saved: number }[] = [];

  for (let i = monthsCount - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const label = new Intl.DateTimeFormat('fr-FR', { month: 'short', year: '2-digit' }).format(d);

    const income = dataset.incomes
      .filter((x) => x.date.startsWith(key))
      .reduce((s, x) => addExact(s, x.amount), 0);
    const expense = dataset.expenses
      .filter((x) => x.date.startsWith(key))
      .reduce((s, x) => addExact(s, x.amount), 0);
    const saved = dataset.savingsOperations
      .filter((x) => x.date.startsWith(key))
      .reduce((s, x) => addExact(s, x.amount), 0);

    result.push({ month: key, label, income, expense, saved });
  }

  return result;
}
