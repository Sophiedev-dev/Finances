import React, { useState } from 'react';
import {
  BarChart3,
  Calculator,
  CalendarDays,
  CreditCard,
  Eye,
  EyeOff,
  Landmark,
  LayoutDashboard,
  Menu,
  Moon,
  PiggyBank,
  Settings,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Target,
  TrendingUp,
  X,
} from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import { NavSection } from '../types/finance';
import { OfflineIndicator } from './OfflineIndicator';
import { PWAInstallButton } from './PWAInstallButton';
import { AccountsView } from './views/AccountsView';
import { AdvisorView } from './views/AdvisorView';
import { AnalyticsView } from './views/AnalyticsView';
import { BudgetsView } from './views/BudgetsView';
import { CalendarView } from './views/CalendarView';
import { DashboardView } from './views/DashboardView';
import { ExpensesView } from './views/ExpensesView';
import { GoalsView } from './views/GoalsView';
import { IncomesView } from './views/IncomesView';
import { SavingsView } from './views/SavingsView';
import { SettingsView } from './views/SettingsView';
import { SimulatorView } from './views/SimulatorView';

const NAV_ITEMS: { id: NavSection; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'dashboard', label: 'Tableau de bord', icon: LayoutDashboard },
  { id: 'expenses', label: 'Mes dépenses', icon: CreditCard },
  { id: 'calendar', label: 'Calendrier financier', icon: CalendarDays },
  { id: 'incomes', label: 'Mes revenus', icon: TrendingUp },
  { id: 'savings', label: 'Mon épargne', icon: PiggyBank },
  { id: 'goals', label: 'Mes objectifs', icon: Target },
  { id: 'budgets', label: 'Mes budgets', icon: SlidersHorizontal },
  { id: 'accounts', label: 'Mes comptes et patrimoine', icon: Landmark },
  { id: 'simulator', label: 'Simulateur d’épargne', icon: Calculator },
  { id: 'advisor', label: 'Conseiller financier', icon: Sparkles },
  { id: 'analytics', label: 'Statistiques et rapports', icon: BarChart3 },
  { id: 'settings', label: 'Paramètres', icon: Settings },
];

export const AppShell: React.FC = () => {
  const { dataset, loading, error, toasts, dismissToast, togglePrivacy, toggleTheme } = useFinance();
  const [activeSection, setActiveSection] = useState<NavSection>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const activeNav = NAV_ITEMS.find((n) => n.id === activeSection) ?? NAV_ITEMS[0];
  const hide = dataset.settings.hideSensitiveAmounts;

  const handleNavigate = (section: NavSection) => {
    setActiveSection(section);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 p-6">
        <div className="w-full max-w-md space-y-4">
          <div className="h-6 w-48 rounded bg-slate-200 dark:bg-slate-800 animate-pulse" />
          <div className="h-32 w-full rounded-xl bg-slate-200 dark:bg-slate-800 animate-pulse" />
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Chargement de vos données locales IndexedDB...
          </p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 p-6">
        <div className="max-w-md rounded-xl border border-rose-200 dark:border-rose-900 bg-white dark:bg-slate-900 p-6 space-y-3">
          <h1 className="text-base font-semibold text-rose-700 dark:text-rose-400">
            Erreur de stockage local
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300">{error}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 sticky top-0 h-screen">
        <div className="h-16 px-5 flex items-center border-b border-slate-200 dark:border-slate-800">
          <span className="text-lg font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap">
            Kauri Finances
          </span>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavigate(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors text-left cursor-pointer ${
                  isActive
                    ? 'bg-slate-900 text-white dark:bg-emerald-600 dark:text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
          Stockage local IndexedDB · XAF
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/50"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative w-72 max-w-[85vw] bg-white dark:bg-slate-900 h-full flex flex-col border-r border-slate-200 dark:border-slate-800 z-10">
            <div className="h-14 px-4 flex items-center justify-between border-b border-slate-200 dark:border-slate-800">
              <span className="text-base font-bold text-slate-900 dark:text-white">Kauri Finances</span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Fermer le menu"
                className="p-2 text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto p-3 space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = activeSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNavigate(item.id)}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-left cursor-pointer ${
                      isActive
                        ? 'bg-slate-900 text-white dark:bg-emerald-600'
                        : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-16 px-4 sm:px-6 lg:px-8 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-sm sticky top-0 z-30 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Ouvrir le menu"
              className="lg:hidden p-2 -ml-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <h1 className="text-base sm:text-lg font-semibold text-slate-900 dark:text-white truncate">
              {activeNav.label}
            </h1>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <PWAInstallButton compact />
            <button
              type="button"
              onClick={togglePrivacy}
              aria-label={hide ? 'Afficher les montants' : 'Masquer les montants'}
              title={hide ? 'Afficher les montants sensibles' : 'Masquer les montants sensibles'}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
            >
              {hide ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
              <span className="hidden sm:inline">{hide ? 'Afficher' : 'Masquer'}</span>
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Changer de thème"
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              {dataset.settings.theme === 'dark' ? (
                <Sun className="w-4 h-4 text-amber-400" />
              ) : (
                <Moon className="w-4 h-4" />
              )}
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 pb-24 lg:pb-10 max-w-7xl w-full mx-auto">
          {activeSection === 'dashboard' && <DashboardView onNavigate={handleNavigate} />}
          {activeSection === 'expenses' && <ExpensesView />}
          {activeSection === 'calendar' && <CalendarView />}
          {activeSection === 'incomes' && <IncomesView />}
          {activeSection === 'savings' && <SavingsView />}
          {activeSection === 'goals' && <GoalsView />}
          {activeSection === 'budgets' && <BudgetsView />}
          {activeSection === 'accounts' && <AccountsView />}
          {activeSection === 'simulator' && <SimulatorView />}
          {activeSection === 'advisor' && <AdvisorView />}
          {activeSection === 'analytics' && <AnalyticsView />}
          {activeSection === 'settings' && <SettingsView />}
        </main>
      </div>

      {/* Mobile Bottom Quick Nav (compact <= 60px) */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 h-14 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 grid grid-cols-5">
        {(
          [
            { id: 'dashboard', label: 'Accueil', icon: LayoutDashboard },
            { id: 'expenses', label: 'Dépenses', icon: CreditCard },
            { id: 'incomes', label: 'Revenus', icon: TrendingUp },
            { id: 'savings', label: 'Épargne', icon: PiggyBank },
            { id: 'advisor', label: 'Conseils', icon: Sparkles },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const isActive = activeSection === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => handleNavigate(tab.id)}
              className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium cursor-pointer ${
                isActive ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Toast Notifications */}
      {toasts.length > 0 && (
        <div className="fixed bottom-16 lg:bottom-5 right-4 z-50 space-y-2 max-w-sm">
          {toasts.map((t) => (
            <div
              key={t.id}
              className={`flex items-center justify-between gap-3 rounded-lg px-4 py-3 text-xs font-medium shadow-lg border ${
                t.type === 'error'
                  ? 'bg-rose-600 text-white border-rose-700'
                  : t.type === 'warning'
                  ? 'bg-amber-600 text-white border-amber-700'
                  : 'bg-slate-900 text-white dark:bg-emerald-600 border-slate-800 dark:border-emerald-700'
              }`}
            >
              <span>{t.text}</span>
              <button
                type="button"
                onClick={() => dismissToast(t.id)}
                aria-label="Fermer la notification"
                className="opacity-80 hover:opacity-100 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}

      <OfflineIndicator />
    </div>
  );
};
