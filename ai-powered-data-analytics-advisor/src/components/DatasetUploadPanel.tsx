import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  FileSpreadsheet,
  Info,
  Loader2,
  Sparkles,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import type { AdvisorRequestPreferences, DatasetProfile } from '../types/analytics';
import { MAX_FILE_SIZE_BYTES } from '../lib/datasetParser';

interface DatasetUploadPanelProps {
  profile: DatasetProfile | null;
  parsing: boolean;
  parseError: string | null;
  analyzing: boolean;
  preferences: AdvisorRequestPreferences;
  onFileSelected: (file: File) => void;
  onSheetChange: (sheetName: string) => void;
  onClearDataset: () => void;
  onPreferencesChange: (prefs: AdvisorRequestPreferences) => void;
  onRunGeminiAnalysis: () => void;
}

export function DatasetUploadPanel({
  profile,
  parsing,
  parseError,
  analyzing,
  preferences,
  onFileSelected,
  onSheetChange,
  onClearDataset,
  onPreferencesChange,
  onRunGeminiAnalysis,
}: DatasetUploadPanelProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [dragActive, setDragActive] = useState(false);

  const handleFiles = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    onFileSelected(files[0]);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    handleFiles(e.dataTransfer.files);
  };

  const toggleExcludedColumn = (colName: string) => {
    const exists = preferences.excludedColumns.includes(colName);
    const updated = exists
      ? preferences.excludedColumns.filter((c) => c !== colName)
      : [...preferences.excludedColumns, colName];
    onPreferencesChange({ ...preferences, excludedColumns: updated });
  };

  return (
    <section className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
          <div>
            <h2 className="text-xl font-bold text-slate-900">Dataset Upload & Configuration</h2>
            <p className="text-sm text-slate-600 mt-1">
              Upload a CSV (.csv) or Excel (.xlsx, .xls) file up to{' '}
              {(MAX_FILE_SIZE_BYTES / (1024 * 1024)).toFixed(0)} MB for automatic profiling.
            </p>
          </div>
          {profile && (
            <button
              type="button"
              onClick={onClearDataset}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Remove Dataset
            </button>
          )}
        </div>

        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragActive(true);
          }}
          onDragLeave={() => setDragActive(false)}
          onDrop={handleDrop}
          className={`border-2 border-dashed rounded-xl p-8 text-center transition-colors ${
            dragActive
              ? 'border-blue-600 bg-blue-50/50'
              : 'border-slate-300 bg-slate-50/60 hover:border-slate-400'
          }`}
        >
          <input
            ref={inputRef}
            type="file"
            accept=".csv,.xlsx,.xls"
            className="hidden"
            onChange={(e) => {
              handleFiles(e.target.files);
              e.target.value = '';
            }}
          />

          {parsing ? (
            <div className="flex flex-col items-center gap-3 py-4">
              <Loader2 className="w-8 h-8 text-blue-700 animate-spin" />
              <p className="text-sm font-medium text-slate-800">
                Parsing workbook and computing dataset statistics...
              </p>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-3">
              <div className="w-11 h-11 rounded-lg bg-white border border-slate-200 flex items-center justify-center text-blue-700">
                <UploadCloud className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <p className="text-sm font-semibold text-slate-900">
                  Drag and drop your business dataset here
                </p>
                <p className="text-xs text-slate-500">
                  Supports UTF-8 CSV, multi-sheet XLSX, and legacy XLS workbooks
                </p>
              </div>
              <button
                type="button"
                onClick={() => inputRef.current?.click()}
                className="mt-2 inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
              >
                <FileSpreadsheet className="w-4 h-4" />
                Select Dataset File
              </button>
            </div>
          )}
        </div>

        {parseError && (
          <div
            role="alert"
            className="mt-4 bg-red-50 border border-red-200 rounded-lg p-4 flex items-start gap-3"
          >
            <AlertCircle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
            <div className="text-sm text-red-800">{parseError}</div>
          </div>
        )}

        {profile && (
          <div className="mt-6 pt-6 border-t border-slate-200 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="text-sm text-slate-700">
                <span className="font-semibold text-slate-900">{profile.fileName}</span>
                <span className="mx-2 text-slate-300">·</span>
                <span className="tabular-nums">
                  {(profile.fileSizeBytes / 1024).toFixed(1)} KB
                </span>
                <span className="mx-2 text-slate-300">·</span>
                <span className="uppercase font-mono text-xs">{profile.fileFormat}</span>
              </div>

              {profile.sheetNames.length > 1 && (
                <div className="flex items-center gap-2">
                  <label
                    htmlFor="worksheet-select"
                    className="text-xs font-semibold text-slate-700 whitespace-nowrap"
                  >
                    Active Worksheet ({profile.sheetNames.length}):
                  </label>
                  <select
                    id="worksheet-select"
                    value={profile.selectedSheet || ''}
                    onChange={(e) => onSheetChange(e.target.value)}
                    className="text-sm bg-white border border-slate-300 rounded-lg px-3 py-1.5 text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-700"
                  >
                    {profile.sheetNames.map((sheet) => (
                      <option key={sheet} value={sheet}>
                        {sheet}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="space-y-4">
                <div>
                  <label
                    htmlFor="business-question"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Business Question or Decision Goal (Optional)
                  </label>
                  <textarea
                    id="business-question"
                    rows={3}
                    maxLength={500}
                    value={preferences.businessQuestion}
                    onChange={(e) =>
                      onPreferencesChange({ ...preferences, businessQuestion: e.target.value })
                    }
                    placeholder="e.g., Which factors drive customer churn, and how should we segment accounts for retention campaigns?"
                    className="w-full text-sm bg-white border border-slate-300 rounded-lg px-3.5 py-2.5 text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-700"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="target-select"
                      className="block text-xs font-semibold text-slate-700 mb-1.5"
                    >
                      Target Variable (Optional)
                    </label>
                    <select
                      id="target-select"
                      value={preferences.selectedTargetColumn}
                      onChange={(e) =>
                        onPreferencesChange({
                          ...preferences,
                          selectedTargetColumn: e.target.value,
                        })
                      }
                      className="w-full text-sm bg-white border border-slate-300 rounded-lg px-3 py-2 text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-700"
                    >
                      <option value="">Auto-detect targets</option>
                      {profile.columns.map((c) => (
                        <option key={c.name} value={c.name}>
                          {c.name} ({c.semanticType})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="objective-select"
                      className="block text-xs font-semibold text-slate-700 mb-1.5"
                    >
                      Preferred Objective (Optional)
                    </label>
                    <select
                      id="objective-select"
                      value={preferences.preferredObjective}
                      onChange={(e) =>
                        onPreferencesChange({
                          ...preferences,
                          preferredObjective: e.target.value,
                        })
                      }
                      className="w-full text-sm bg-white border border-slate-300 rounded-lg px-3 py-2 text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-700"
                    >
                      <option value="auto">Auto-identify all suitable objectives</option>
                      <option value="Classification">Classification</option>
                      <option value="Regression">Regression</option>
                      <option value="Clustering & Segmentation">Clustering & Segmentation</option>
                      <option value="Forecasting & Time-Series">Forecasting & Time-Series</option>
                      <option value="Anomaly Detection">Anomaly Detection</option>
                      <option value="Exploratory & Statistical Testing">
                        Exploratory & Statistical Testing
                      </option>
                    </select>
                  </div>
                </div>
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-700">
                    Exclude Columns from Modeling (Optional)
                  </span>
                  {preferences.excludedColumns.length > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        onPreferencesChange({ ...preferences, excludedColumns: [] })
                      }
                      className="text-xs text-blue-700 hover:underline cursor-pointer"
                    >
                      Clear ({preferences.excludedColumns.length})
                    </button>
                  )}
                </div>
                <div className="max-h-40 overflow-y-auto border border-slate-200 rounded-lg p-3 bg-slate-50 grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {profile.columns.map((col) => {
                    const checked = preferences.excludedColumns.includes(col.name);
                    return (
                      <label
                        key={col.name}
                        className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer select-none"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleExcludedColumn(col.name)}
                          className="rounded border-slate-300 text-blue-700 focus:ring-blue-700"
                        />
                        <span className="truncate" title={col.name}>
                          {col.name}
                        </span>
                      </label>
                    );
                  })}
                </div>
                <p className="text-xs text-slate-500 flex items-start gap-1.5">
                  <Info className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                  <span>
                    Privacy notice: Raw dataset rows stay in your browser. Only aggregated
                    statistical profiles and up to 3 representative example values per column
                    are sent to the Gemini API.
                  </span>
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
              <div className="text-xs text-slate-500">
                Automatic statistical profiling is complete. Generate dynamic Gemini advisory
                tailored to this schema.
              </div>
              <button
                type="button"
                onClick={onRunGeminiAnalysis}
                disabled={analyzing}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors disabled:opacity-60 disabled:cursor-not-allowed whitespace-nowrap shrink-0 cursor-pointer"
              >
                {analyzing ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Generating Gemini Recommendations...
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    Generate AI Recommendations
                  </>
                )}
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
