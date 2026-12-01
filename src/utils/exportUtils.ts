import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { FinanceDataset } from '../types/finance';
import {
  computeAdvisorInsights,
  computeAccountBalances,
  computeCategoryBreakdown,
  computeGoalProgress,
  computePeriodSummary,
  getPeriodDateRange,
} from './financeCalculations';
import { formatDateFR, formatPercent, formatXAF } from './formatters';

function escapeCsv(val: string | number | undefined | null): string {
  const str = String(val ?? '');
  if (str.includes(';') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportTransactionsCSV(dataset: FinanceDataset): void {
  const rows: string[] = [];
  rows.push(['Type', 'Date', 'Description / Source', 'Catégorie / Sous-type', 'Compte', 'Montant (XAF)', 'Note'].join(';'));

  for (const exp of dataset.expenses) {
    const cat = dataset.categories.find((c) => c.id === exp.categoryId)?.name ?? 'Autres';
    const acc = dataset.accounts.find((a) => a.id === exp.accountId)?.name ?? 'Non spécifié';
    rows.push(
      [
        'Dépense',
        exp.date,
        escapeCsv(exp.description),
        escapeCsv(cat),
        escapeCsv(acc),
        -exp.amount,
        escapeCsv(exp.note),
      ].join(';')
    );
  }

  for (const inc of dataset.incomes) {
    const acc = dataset.accounts.find((a) => a.id === inc.accountId)?.name ?? 'Non spécifié';
    const typeLabel =
      inc.type === 'salary' ? 'Salaire' : inc.type === 'extra' ? 'Revenu supplémentaire' : 'Revenu exceptionnel';
    rows.push(
      [
        'Revenu',
        inc.date,
        escapeCsv(inc.source),
        typeLabel,
        escapeCsv(acc),
        inc.amount,
        escapeCsv(inc.note),
      ].join(';')
    );
  }

  for (const sav of dataset.savingsOperations) {
    const toAcc = dataset.accounts.find((a) => a.id === sav.toAccountId)?.name ?? 'Épargne';
    const goal = dataset.savingsGoals.find((g) => g.id === sav.goalId)?.name ?? '';
    rows.push(
      [
        'Épargne',
        sav.date,
        escapeCsv(goal ? `Épargne : ${goal}` : 'Opération d’épargne'),
        'Transfert vers épargne',
        escapeCsv(toAcc),
        sav.amount,
        escapeCsv(sav.note),
      ].join(';')
    );
  }

  for (const tr of dataset.transfers) {
    const from = dataset.accounts.find((a) => a.id === tr.fromAccountId)?.name ?? '?';
    const to = dataset.accounts.find((a) => a.id === tr.toAccountId)?.name ?? '?';
    rows.push(
      [
        'Transfert interne',
        tr.date,
        escapeCsv(`${from} → ${to}`),
        'Neutre (hors revenus/dépenses)',
        escapeCsv(from),
        tr.amount,
        escapeCsv(tr.note),
      ].join(';')
    );
  }

  const csvContent = '\uFEFF' + rows.join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `kauri-finances-export-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function generateFinancialReportPDF(
  dataset: FinanceDataset,
  mode: 'monthly' | 'annual',
  referenceYear: number,
  referenceMonth?: number
): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const hide = dataset.settings.hideSensitiveAmounts;

  const refDate =
    mode === 'monthly'
      ? `${referenceYear}-${String(referenceMonth ?? new Date().getMonth() + 1).padStart(2, '0')}-01`
      : `${referenceYear}-01-01`;

  const range = getPeriodDateRange(mode === 'monthly' ? 'month' : 'year', refDate);
  const summary = computePeriodSummary(dataset, range);
  const periodExpenses = dataset.expenses.filter((e) => e.date >= range.start && e.date <= range.end);
  const breakdown = computeCategoryBreakdown(periodExpenses, dataset.categories);
  const netWorth = computeAccountBalances(
    dataset.accounts,
    dataset.incomes,
    dataset.expenses,
    dataset.savingsOperations,
    dataset.transfers
  );
  const insights = computeAdvisorInsights(dataset, hide);

  // Header
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, 210, 32, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(18);
  doc.text('Kauri Finances — Bilan Financier', 14, 15);
  doc.setFontSize(10);
  doc.text(
    `${mode === 'monthly' ? 'Rapport mensuel' : 'Bilan annuel'} : ${range.label} | Généré le ${formatDateFR(
      new Date().toISOString().slice(0, 10)
    )}`,
    14,
    24
  );

  // Summary Table
  doc.setTextColor(15, 23, 42);
  doc.setFontSize(13);
  doc.text('1. Synthèse financière (valeurs exactes en XAF)', 14, 44);

  autoTable(doc, {
    startY: 48,
    head: [['Indicateur', 'Montant / Valeur']],
    body: [
      ['Total des revenus encaissés', formatXAF(summary.totalIncome, hide)],
      ['  dont Salaire', formatXAF(summary.salaryIncome, hide)],
      ['  dont Revenus supplémentaires & exceptionnels', formatXAF(summary.extraIncome + summary.exceptionalIncome, hide)],
      ['Total des dépenses de consommation', formatXAF(summary.totalExpenses, false)],
      ['Total transféré vers l’épargne', formatXAF(summary.totalSaved, hide)],
      ['Taux d’épargne réel', formatPercent(summary.savingsRate)],
      ['Solde disponible sur la période', formatXAF(summary.availableBalance, hide)],
      ['Patrimoine financier total actuel (tous comptes)', formatXAF(netWorth.totalNetWorth, hide)],
    ],
    theme: 'grid',
    headStyles: { fillColor: [16, 185, 129] },
    styles: { fontSize: 9.5, cellPadding: 2.5 },
  });

  // Categories Table
  const afterSummaryY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 110;
  doc.setFontSize(13);
  doc.text('2. Répartition des dépenses par catégorie', 14, afterSummaryY + 10);

  autoTable(doc, {
    startY: afterSummaryY + 14,
    head: [['Catégorie', 'Transactions', 'Total dépensé', 'Part']],
    body:
      breakdown.length > 0
        ? breakdown.map((b) => [
            b.category.name,
            String(b.count),
            formatXAF(b.total, false),
            formatPercent(b.percentage),
          ])
        : [['Aucune dépense enregistrée sur cette période', '0', '0 XAF', '0 %']],
    theme: 'striped',
    headStyles: { fillColor: [30, 41, 59] },
    styles: { fontSize: 9, cellPadding: 2.5 },
  });

  // Goals Progress
  const afterCatY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 170;
  if (afterCatY < 245 && dataset.savingsGoals.length > 0) {
    doc.setFontSize(13);
    doc.text('3. Progression des objectifs financiers', 14, afterCatY + 10);

    autoTable(doc, {
      startY: afterCatY + 14,
      head: [['Objectif', 'Épargné', 'Cible', 'Avancement']],
      body: dataset.savingsGoals.map((g) => {
        const prog = computeGoalProgress(g, dataset.savingsOperations, 0);
        return [
          g.name,
          formatXAF(prog.totalSaved, hide),
          formatXAF(g.targetAmount, hide),
          formatPercent(prog.percentComplete),
        ];
      }),
      theme: 'grid',
      headStyles: { fillColor: [14, 165, 233] },
      styles: { fontSize: 9, cellPadding: 2.5 },
    });
  }

  // Recommendations
  const afterGoalsY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 220;
  if (insights.length > 0) {
    const startRecY = afterGoalsY > 235 ? 20 : afterGoalsY + 10;
    if (afterGoalsY > 235) doc.addPage();
    doc.setFontSize(13);
    doc.text('Recommandations personnalisées', 14, startRecY);
    autoTable(doc, {
      startY: startRecY + 4,
      head: [['Analyse', 'Observation']],
      body: insights.slice(0, 6).map((ins) => [ins.title, ins.message]),
      theme: 'plain',
      headStyles: { fillColor: [241, 245, 249], textColor: [15, 23, 42] },
      styles: { fontSize: 8.5, cellPadding: 2.5 },
    });
  }

  doc.save(`kauri-bilan-${mode}-${referenceYear}${mode === 'monthly' ? `-${referenceMonth ?? ''}` : ''}.pdf`);
}
