import React from 'react';
import {
  AlertCircle,
  BarChart3,
  CheckCircle2,
  Database,
  FileSpreadsheet,
  Lock,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export function LoginView() {
  const { signInWithGoogle, authLoading, authError, clearAuthError } = useAuth();

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      <header className="w-full border-b border-slate-200 bg-white">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between gap-8">
          <span className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 font-display">
            AI-Powered Data Analytics Advisor
          </span>
          <span className="text-xs text-slate-500 hidden sm:inline whitespace-nowrap shrink-0">
            MBA Entrepreneurship & Innovation · Decision Intelligence Workbench
          </span>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-6 py-12 lg:py-20 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
        <section className="lg:col-span-7 space-y-6">
          <p className="text-xs font-semibold tracking-wide text-blue-700">
            Automated Dataset Profiling · Gemini Model Advisory
          </p>
          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-slate-900 leading-tight max-w-2xl">
            Turn raw business spreadsheets into defensible machine learning strategy.
          </h1>
          <p className="text-base text-slate-600 leading-relaxed max-w-2xl">
            Upload any CSV or Excel workbook to compute exact column statistics, surface data
            quality risks, and receive dynamic algorithm rankings, statistical tests, and
            executive recommendations tailored to your dataset.
          </p>

          <div className="pt-4 grid grid-cols-1 sm:grid-cols-2 gap-6 border-t border-slate-200">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <FileSpreadsheet className="w-4 h-4 text-blue-700 shrink-0" />
                <span>CSV & Multi-Sheet Excel Parsing</span>
              </div>
              <p className="text-sm text-slate-600 leading-relaxed">
                Programmatic profiling of distributions, missingness, duplicates, outliers,
                and semantic column roles.
              </p>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <Sparkles className="w-4 h-4 text-blue-700 shrink-0" />
                <span>Dynamic Algorithm Ranking</span>
              </div>
              <p className="text-sm text-slate-600 leading-relaxed">
                Context-aware recommendations powered by the Gemini API—never restricted to a
                fixed algorithm checklist.
              </p>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <BarChart3 className="w-4 h-4 text-blue-700 shrink-0" />
                <span>Statistical & Business Translation</span>
              </div>
              <p className="text-sm text-slate-600 leading-relaxed">
                Hypothesis tests, preprocessing roadmaps, and MBA-ready operational guidance
                with transparent limitations.
              </p>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <Database className="w-4 h-4 text-blue-700 shrink-0" />
                <span>Private Session & History</span>
              </div>
              <p className="text-sm text-slate-600 leading-relaxed">
                Raw dataset rows stay in your browser; only aggregated statistical summaries
                are evaluated by Gemini.
              </p>
            </div>
          </div>
        </section>

        <section className="lg:col-span-5">
          <div className="bg-white border border-slate-200 rounded-xl p-8 space-y-6">
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
                <Lock className="w-3.5 h-3.5 text-slate-700" />
                <span>Authenticated Workspace Access</span>
              </div>
              <h2 className="text-2xl font-bold text-slate-900">
                Sign in to launch the Advisor
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                Google Authentication is required before uploading datasets, invoking Gemini
                analysis, or viewing saved advisory reports.
              </p>
            </div>

            {authError && (
              <div
                role="alert"
                className="bg-red-50 border border-red-200 rounded-lg p-4 flex items-start gap-3"
              >
                <AlertCircle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
                <div className="flex-1 text-sm text-red-800 leading-relaxed">
                  <p>{authError}</p>
                  <button
                    type="button"
                    onClick={clearAuthError}
                    className="mt-2 text-xs font-semibold text-red-900 underline hover:no-underline"
                  >
                    Dismiss message
                  </button>
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={signInWithGoogle}
              disabled={authLoading}
              className="w-full flex items-center justify-center gap-3 px-5 py-3.5 rounded-lg border border-slate-300 bg-white text-slate-900 font-semibold text-sm hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 disabled:opacity-60 disabled:cursor-not-allowed transition-colors cursor-pointer"
            >
              <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                />
              </svg>
              <span>{authLoading ? 'Signing in with Google...' : 'Continue with Google'}</span>
            </button>

            <div className="pt-4 border-t border-slate-100 space-y-2 text-xs text-slate-500">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                <span>Protected by Firebase Authentication & verified server tokens</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                <span>Analysis history isolated strictly to your Google account</span>
              </div>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
