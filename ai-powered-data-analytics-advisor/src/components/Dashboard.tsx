import React, { useCallback, useEffect, useState } from 'react';
import {
  BarChart3,
  Clock,
  Cpu,
  Download,
  FileSpreadsheet,
  LogOut,
  Menu,
  Printer,
  ShieldAlert,
  Sparkles,
  User as UserIcon,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { extractExcelSheet, parseDatasetFile, type ParsedWorkbook } from '../lib/datasetParser';
import { profileDataset } from '../lib/datasetProfiler';
import {
  deleteAnalysisFromHistory,
  fetchUserAnalysisHistory,
  saveAnalysisToHistory,
} from '../lib/firebase';
import { exportReportToCsv, exportReportToHtml, exportReportToPdf } from '../lib/reportExporter';
import type {
  AdvisorRequestPreferences,
  DatasetProfile,
  GeminiAdvisorReport,
  SavedAnalysisRecord,
} from '../types/analytics';
import { DatasetProfileSection } from './DatasetProfileSection';
import { DatasetUploadPanel } from './DatasetUploadPanel';
import { GeminiRecommendationsSection } from './GeminiRecommendationsSection';
import { HistoryPanel } from './HistoryPanel';
import { QualityAndPreprocessingSection } from './QualityAndPreprocessingSection';

type ActiveTab = 'workspace' | 'profile' | 'quality' | 'recommendations' | 'history';

const DEFAULT_PREFS: AdvisorRequestPreferences = {
  businessQuestion: '',
  selectedTargetColumn: '',
  excludedColumns: [],
  preferredObjective: 'auto',
};

export function Dashboard() {
  const { user, signOutUser, getIdToken } = useAuth();

  const [activeTab, setActiveTab] = useState<ActiveTab>('workspace');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [parsedWorkbook, setParsedWorkbook] = useState<ParsedWorkbook | null>(null);
  const [profile, setProfile] = useState<DatasetProfile | null>(null);
  const [parsing, setParsing] = useState(false);
  const [parseError, setParseError] = useState<string | null>(null);
  const [preferences, setPreferences] = useState<AdvisorRequestPreferences>(DEFAULT_PREFS);

  const [report, setReport] = useState<GeminiAdvisorReport | null>(null);
  const [modelUsed, setModelUsed] = useState<string | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [analyzeError, setAnalyzeError] = useState<string | null>(null);
  const [analyzeRetryable, setAnalyzeRetryable] = useState(false);

  const [historyRecords, setHistoryRecords] = useState<SavedAnalysisRecord[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState<string | null>(null);

  const [loadedHistoryRecord, setLoadedHistoryRecord] = useState<SavedAnalysisRecord | null>(
    null
  );

  const loadHistory = useCallback(async () => {
    if (!user?.uid) return;
    setHistoryLoading(true);
    setHistoryError(null);
    try {
      const items = await fetchUserAnalysisHistory(user.uid);
      setHistoryRecords(items);
    } catch {
      setHistoryError('Could not load saved history from Firestore.');
    } finally {
      setHistoryLoading(false);
    }
  }, [user?.uid]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  const handleFileSelected = async (file: File) => {
    setParsing(true);
    setParseError(null);
    setReport(null);
    setAnalyzeError(null);
    setLoadedHistoryRecord(null);

    try {
      const parsed = await parseDatasetFile(file);
      const computedProfile = profileDataset(parsed);
      setParsedWorkbook(parsed);
      setProfile(computedProfile);
      setPreferences(DEFAULT_PREFS);
      setActiveTab('profile');
    } catch (err) {
      setParseError(
        err instanceof Error ? err.message : 'Unable to read and profile this file.'
      );
    } finally {
      setParsing(false);
    }
  };

  const handleSheetChange = (sheetName: string) => {
    if (!parsedWorkbook?.workbookRef) return;
    setParsing(true);
    setParseError(null);
    setReport(null);
    setAnalyzeError(null);
    try {
      const nextParsed = extractExcelSheet(
        parsedWorkbook.workbookRef,
        sheetName,
        parsedWorkbook.fileName,
        parsedWorkbook.fileSizeBytes,
        parsedWorkbook.fileFormat as 'xlsx' | 'xls'
      );
      const computedProfile = profileDataset(nextParsed);
      setParsedWorkbook(nextParsed);
      setProfile(computedProfile);
      setPreferences(DEFAULT_PREFS);
    } catch (err) {
      setParseError(
        err instanceof Error ? err.message : `Could not parse worksheet "${sheetName}".`
      );
    } finally {
      setParsing(false);
    }
  };

  const handleClearDataset = () => {
    setParsedWorkbook(null);
    setProfile(null);
    setParseError(null);
    setReport(null);
    setModelUsed(null);
    setAnalyzeError(null);
    setLoadedHistoryRecord(null);
    setPreferences(DEFAULT_PREFS);
    setActiveTab('workspace');
  };

  const handleRunGeminiAnalysis = async () => {
    if (!profile) return;
    setAnalyzing(true);
    setAnalyzeError(null);
    setAnalyzeRetryable(false);
    setActiveTab('recommendations');

    try {
      const token = await getIdToken();
      const response = await fetch('/api/analyze', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          profile: {
            ...profile,
            samplePreviewRows: [], // Never send raw rows over the network
          },
          preferences,
        }),
      });

      const payload = await response.json();
      if (!response.ok) {
        setAnalyzeError(payload?.error || 'Gemini API request failed.');
        setAnalyzeRetryable(Boolean(payload?.retryable));
        return;
      }

      const generatedReport = payload.report as GeminiAdvisorReport;
      setReport(generatedReport);
      setModelUsed(payload.modelUsed || null);
      setLoadedHistoryRecord(null);

      if (user?.uid) {
        try {
          const saved = await saveAnalysisToHistory(
            user.uid,
            profile,
            preferences,
            generatedReport
          );
          setHistoryRecords((prev) => [saved, ...prev.filter((r) => r.id !== saved.id)]);
        } catch (saveErr) {
          console.warn('Could not save analysis summary to Firestore:', saveErr);
        }
      }
    } catch (err) {
      setAnalyzeError(
        err instanceof Error
          ? err.message
          : 'Network error while requesting Gemini AI recommendations.'
      );
      setAnalyzeRetryable(true);
    } finally {
      setAnalyzing(false);
    }
  };

  const handleLoadHistoryRecord = (rec: SavedAnalysisRecord) => {
    setLoadedHistoryRecord(rec);
    setReport(rec.report);
    setModelUsed('Saved Firestore Snapshot');
    setAnalyzeError(null);
    setActiveTab('recommendations');
  };

  const handleDeleteHistoryRecord = async (id: string) => {
    if (!user?.uid) return;
    try {
      await deleteAnalysisFromHistory(user.uid, id);
      setHistoryRecords((prev) => prev.filter((r) => r.id !== id));
    } catch (err) {
      console.error('Failed to delete history record:', err);
    }
  };

  const navItems: { id: ActiveTab; label: string; icon: React.ReactNode; disabled?: boolean }[] =
    [
      {
        id: 'workspace',
        label: 'Upload & Setup',
        icon: <FileSpreadsheet className="w-4 h-4 shrink-0" />,
      },
      {
        id: 'profile',
        label: 'Dataset Profile',
        icon: <BarChart3 className="w-4 h-4 shrink-0" />,
        disabled: !profile,
      },
      {
        id: 'quality',
        label: 'Quality & Prep',
        icon: <ShieldAlert className="w-4 h-4 shrink-0" />,
        disabled: !profile,
      },
      {
        id: 'recommendations',
        label: 'AI Advisor & Models',
        icon: <Cpu className="w-4 h-4 shrink-0" />,
        disabled: !profile && !loadedHistoryRecord,
      },
      {
        id: 'history',
        label: 'Analysis History',
        icon: <Clock className="w-4 h-4 shrink-0" />,
      },
    ];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 bg-white border-r border-slate-200 shrink-0 no-print">
        <div className="px-6 py-5 border-b border-slate-200">
          <span className="text-base font-bold tracking-tight text-slate-900 font-display block">
            Analytics Advisor
          </span>
        </div>

        <nav className="flex-1 p-4 space-y-1">
          {navItems.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                disabled={item.disabled}
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                  isActive
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* User Profile Footer */}
        <div className="p-4 border-t border-slate-200 space-y-3">
          <div className="flex items-center gap-3 min-w-0">
            {user?.photoURL ? (
              <img
                src={user.photoURL}
                alt={user.displayName || 'Google account avatar'}
                referrerPolicy="no-referrer"
                className="w-9 h-9 rounded-full border border-slate-200 shrink-0 object-cover"
              />
            ) : (
              <div className="w-9 h-9 rounded-full bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-600 shrink-0">
                <UserIcon className="w-4 h-4" />
              </div>
            )}
            <div className="min-w-0">
              <p className="text-xs font-semibold text-slate-900 truncate">
                {user?.displayName || 'Authenticated User'}
              </p>
              <p className="text-[11px] text-slate-500 truncate">{user?.email}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={signOutUser}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Mobile Sidebar Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileNavOpen(false)}
          />
          <aside className="relative w-72 max-w-full bg-white h-full flex flex-col border-r border-slate-200 z-10">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <span className="text-base font-bold text-slate-900 font-display">
                Analytics Advisor
              </span>
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                className="p-1.5 text-slate-500 hover:text-slate-900"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 p-4 space-y-1">
              {navItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  disabled={item.disabled}
                  onClick={() => {
                    setActiveTab(item.id);
                    setMobileNavOpen(false);
                  }}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 text-sm font-medium rounded-lg transition-colors disabled:opacity-40 ${
                    activeTab === item.id
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </button>
              ))}
            </nav>
            <div className="p-4 border-t border-slate-200 space-y-3">
              <div className="text-xs">
                <p className="font-semibold text-slate-900 truncate">{user?.displayName}</p>
                <p className="text-slate-500 truncate">{user?.email}</p>
              </div>
              <button
                type="button"
                onClick={signOutUser}
                className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold text-slate-700 bg-slate-100 rounded-lg"
              >
                <LogOut className="w-3.5 h-3.5" />
                Sign Out
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="bg-white border-b border-slate-200 px-6 py-3.5 flex items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-1.5 text-slate-600 hover:text-slate-900"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h1 className="text-sm sm:text-base font-bold text-slate-900 truncate">
                AI-Powered Data Analytics Advisor
              </h1>
              {profile ? (
                <p className="text-xs text-slate-500 truncate">
                  Active dataset: {profile.fileName}
                  {profile.selectedSheet ? ` (${profile.selectedSheet})` : ''}
                </p>
              ) : loadedHistoryRecord ? (
                <p className="text-xs text-slate-500 truncate">
                  Viewing saved report: {loadedHistoryRecord.datasetName}
                </p>
              ) : null}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {profile && (
              <>
                <button
                  type="button"
                  onClick={() => exportReportToPdf(profile, report)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Export PDF</span>
                </button>
                <button
                  type="button"
                  onClick={() => exportReportToCsv(profile, report)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">CSV</span>
                </button>
                <button
                  type="button"
                  onClick={() => exportReportToHtml(profile, report)}
                  className="hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>HTML Report</span>
                </button>
              </>
            )}

            {profile && !report && !analyzing && (
              <button
                type="button"
                onClick={handleRunGeminiAnalysis}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Analyze with AI</span>
              </button>
            )}
          </div>
        </header>

        <main className="flex-1 p-6 max-w-7xl w-full mx-auto space-y-6">
          {activeTab === 'workspace' && (
            <>
              <DatasetUploadPanel
                profile={profile}
                parsing={parsing}
                parseError={parseError}
                analyzing={analyzing}
                preferences={preferences}
                onFileSelected={handleFileSelected}
                onSheetChange={handleSheetChange}
                onClearDataset={handleClearDataset}
                onPreferencesChange={setPreferences}
                onRunGeminiAnalysis={handleRunGeminiAnalysis}
              />
              {!profile && (
                <HistoryPanel
                  records={historyRecords}
                  loading={historyLoading}
                  error={historyError}
                  onLoadRecord={handleLoadHistoryRecord}
                  onDeleteRecord={handleDeleteHistoryRecord}
                />
              )}
            </>
          )}

          {activeTab === 'profile' && profile && (
            <DatasetProfileSection
              profile={profile}
              objectiveCount={report ? report.analyticalObjectives.length : null}
            />
          )}

          {activeTab === 'quality' && profile && (
            <QualityAndPreprocessingSection
              profile={profile}
              preprocessingPlan={report ? report.preprocessingPlan : null}
            />
          )}

          {activeTab === 'recommendations' && (
            <GeminiRecommendationsSection
              report={report}
              analyzing={analyzing}
              error={analyzeError}
              retryable={analyzeRetryable}
              modelUsed={modelUsed}
              onRetry={handleRunGeminiAnalysis}
              onRunAnalysis={handleRunGeminiAnalysis}
            />
          )}

          {activeTab === 'history' && (
            <HistoryPanel
              records={historyRecords}
              loading={historyLoading}
              error={historyError}
              onLoadRecord={handleLoadHistoryRecord}
              onDeleteRecord={handleDeleteHistoryRecord}
            />
          )}
        </main>
      </div>
    </div>
  );
}
