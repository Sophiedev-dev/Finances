import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Database,
  Download,
  Eye,
  EyeOff,
  Moon,
  Shield,
  Sun,
  Trash2,
  Upload,
} from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import { validateBackupPayload } from '../../services/storage/indexedDbStorage';
import { FullBackupPayload } from '../../types/finance';
import { formatDateFR } from '../../utils/formatters';
import { PWAInstallButton } from '../PWAInstallButton';

export const SettingsView: React.FC = () => {
  const {
    dataset,
    togglePrivacy,
    toggleTheme,
    exportJsonBackup,
    restoreJsonBackup,
    resetAllData,
    notify,
  } = useFinance();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [pendingBackup, setPendingBackup] = useState<{
    payload: FullBackupPayload;
    summary: NonNullable<ReturnType<typeof validateBackupPayload>['summary']>;
  } | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setImportError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const check = validateBackupPayload(parsed);
      if (!check.valid || !check.payload || !check.summary) {
        setImportError(check.error || 'Fichier de sauvegarde invalide.');
        setPendingBackup(null);
      } else {
        setPendingBackup({ payload: check.payload, summary: check.summary });
      }
    } catch {
      setImportError('Impossible de lire ce fichier JSON. Vérifiez qu’il n’est pas corrompu.');
      setPendingBackup(null);
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleConfirmRestore = async () => {
    if (!pendingBackup) return;
    await restoreJsonBackup(pendingBackup.payload);
    setPendingBackup(null);
  };

  const handleConfirmReset = async () => {
    await resetAllData();
    setConfirmReset(false);
  };

  return (
    <div className="space-y-6 max-w-4xl">
      {/* Appearance & Confidentiality */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <h2 className="text-base font-semibold text-slate-900 dark:text-white">
          Apparence et confidentialité visuelle
        </h2>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-3 border-b border-slate-100 dark:border-slate-800">
          <div>
            <div className="text-sm font-medium text-slate-900 dark:text-white">Thème de l’interface</div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Basculez entre le mode clair et le mode sombre.
            </div>
          </div>
          <button
            type="button"
            onClick={toggleTheme}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 dark:border-slate-700 px-3.5 py-2 text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer w-fit"
          >
            {dataset.settings.theme === 'dark' ? (
              <>
                <Sun className="w-4 h-4 text-amber-500" />
                Passer au mode clair
              </>
            ) : (
              <>
                <Moon className="w-4 h-4 text-slate-700" />
                Passer au mode sombre
              </>
            )}
          </button>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-2">
          <div>
            <div className="text-sm font-medium text-slate-900 dark:text-white">
              Masquage des montants sensibles (Show / Hide)
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Masque visuellement le salaire, les revenus, l’épargne et les soldes (confidentialité visuelle à l’écran, sans altérer vos calculs).
            </div>
          </div>
          <button
            type="button"
            onClick={togglePrivacy}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 dark:border-slate-700 px-3.5 py-2 text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer w-fit"
          >
            {dataset.settings.hideSensitiveAmounts ? (
              <>
                <Eye className="w-4 h-4" />
                Afficher les montants
              </>
            ) : (
              <>
                <EyeOff className="w-4 h-4" />
                Masquer les montants
              </>
            )}
          </button>
        </div>
      </div>

      {/* Backup & Restore (JSON) */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <div className="flex items-center gap-2">
          <Database className="w-4 h-4 text-emerald-600" />
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Sauvegarde locale et restauration (JSON)
          </h2>
        </div>

        <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
          Toutes vos données financières sont stockées exclusivement dans votre navigateur via{' '}
          <strong>IndexedDB</strong> et restent conservées après actualisation, fermeture ou redémarrage. Exportez régulièrement un fichier de sauvegarde JSON pour sécuriser votre historique sur 10 ans et plus.
        </p>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs rounded-lg bg-slate-50 dark:bg-slate-800/50 p-3 border border-slate-200 dark:border-slate-800">
          <div>
            <span className="text-slate-500">Dépenses</span>
            <p className="font-mono font-semibold text-slate-900 dark:text-white">{dataset.expenses.length}</p>
          </div>
          <div>
            <span className="text-slate-500">Revenus</span>
            <p className="font-mono font-semibold text-slate-900 dark:text-white">{dataset.incomes.length}</p>
          </div>
          <div>
            <span className="text-slate-500">Comptes & Transferts</span>
            <p className="font-mono font-semibold text-slate-900 dark:text-white">
              {dataset.accounts.length} / {dataset.transfers.length}
            </p>
          </div>
          <div>
            <span className="text-slate-500">Dernière sauvegarde</span>
            <p className="font-mono font-semibold text-slate-900 dark:text-white">
              {dataset.settings.lastBackupAt
                ? formatDateFR(dataset.settings.lastBackupAt.slice(0, 10))
                : 'Aucune'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={exportJsonBackup}
            className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-700 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            Télécharger une sauvegarde complète (.json)
          </button>

          <label className="inline-flex items-center gap-2 rounded-lg border border-slate-300 dark:border-slate-700 px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer">
            <Upload className="w-4 h-4" />
            Importer une sauvegarde (.json)
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleFileChange}
              className="hidden"
            />
          </label>
        </div>

        {importError && (
          <div className="flex items-center gap-2 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 p-3 text-xs text-rose-700 dark:text-rose-300">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{importError}</span>
          </div>
        )}

        {/* Confirmation Box before replacing existing data */}
        {pendingBackup && (
          <div className="rounded-lg border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/30 p-4 space-y-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-amber-900 dark:text-amber-200">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              Fichier vérifié et valide — Confirmer la restauration ?
            </div>
            <p className="text-xs text-amber-800 dark:text-amber-300">
              Date d’export : <strong>{pendingBackup.summary.exportedAt.slice(0, 10)}</strong> ·{' '}
              {pendingBackup.summary.expensesCount} dépense(s), {pendingBackup.summary.incomesCount} revenu(s),{' '}
              {pendingBackup.summary.budgetsCount} budget(s), {pendingBackup.summary.savingsGoalsCount} objectif(s),{' '}
              {pendingBackup.summary.accountsCount} compte(s).
              <br />
              <strong>Attention :</strong> restaurer cette sauvegarde remplacera vos données actuelles.
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={handleConfirmRestore}
                className="rounded-lg bg-amber-700 px-3.5 py-2 text-xs font-medium text-white hover:bg-amber-800 cursor-pointer"
              >
                Confirmer et remplacer les données
              </button>
              <button
                type="button"
                onClick={() => {
                  setPendingBackup(null);
                  notify('Restauration annulée.', 'warning');
                }}
                className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                Annuler
              </button>
            </div>
          </div>
        )}
      </div>

      {/* PWA & Security Info */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Shield className="w-4 h-4 text-sky-600" />
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              Application Web Progressive (PWA) & Confidentialité
            </h2>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Zéro base distante, zéro télémétrie externe. Vous pouvez installer Kauri Finances sur votre ordinateur ou smartphone.
          </p>
        </div>
        <PWAInstallButton />
      </div>

      {/* Reset Danger Zone */}
      <div className="rounded-xl border border-rose-200 dark:border-rose-900/60 bg-white dark:bg-slate-900 p-5 space-y-3">
        <h2 className="text-sm font-semibold text-rose-700 dark:text-rose-400">
          Réinitialiser les données locales
        </h2>
        <p className="text-xs text-slate-600 dark:text-slate-400">
          Supprime définitivement toutes vos transactions, comptes, budgets et objectifs d’IndexedDB (pensez à exporter une sauvegarde JSON avant).
        </p>

        {!confirmReset ? (
          <button
            type="button"
            onClick={() => setConfirmReset(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-rose-300 dark:border-rose-800 px-3.5 py-2 text-xs font-medium text-rose-700 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Effacer toutes les données
          </button>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleConfirmReset}
              className="rounded-lg bg-rose-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-rose-700 cursor-pointer"
            >
              Oui, tout supprimer définitivement
            </button>
            <button
              type="button"
              onClick={() => setConfirmReset(false)}
              className="rounded-lg border border-slate-300 dark:border-slate-700 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              Annuler
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
