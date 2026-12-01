import { AppShell } from './components/AppShell';
import { FinanceProvider } from './context/FinanceContext';

export default function App() {
  return (
    <FinanceProvider>
      <AppShell />
    </FinanceProvider>
  );
}
