/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import { Loader2 } from 'lucide-react';
import { Dashboard } from './components/Dashboard';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LoginView } from './components/LoginView';
import { AuthProvider, useAuth } from './context/AuthContext';

function AuthGate() {
  const { user, authReady } = useAuth();

  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center gap-3">
        <Loader2 className="w-7 h-7 text-blue-700 animate-spin" />
        <p className="text-sm font-medium text-slate-600">
          Verifying Google authentication session...
        </p>
      </div>
    );
  }

  if (!user) {
    return <LoginView />;
  }

  return <Dashboard />;
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <AuthGate />
      </AuthProvider>
    </ErrorBoundary>
  );
}
