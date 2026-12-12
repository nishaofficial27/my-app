import React from 'react';
import { Clock, FileText, Loader2, Trash2 } from 'lucide-react';
import type { SavedAnalysisRecord } from '../types/analytics';

interface HistoryPanelProps {
  records: SavedAnalysisRecord[];
  loading: boolean;
  error: string | null;
  onLoadRecord: (record: SavedAnalysisRecord) => void;
  onDeleteRecord: (id: string) => void;
}

export function HistoryPanel({
  records,
  loading,
  error,
  onLoadRecord,
  onDeleteRecord,
}: HistoryPanelProps) {
  return (
    <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
      <div className="flex items-center justify-between border-b border-slate-200 pb-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Saved Analysis History</h2>
          <p className="text-sm text-slate-600 mt-1">
            Private advisory summaries stored per user in Cloud Firestore. Raw uploaded
            datasets are never persisted.
          </p>
        </div>
        <span className="text-xs font-mono tabular-nums text-slate-500">
          {records.length} saved
        </span>
      </div>

      {loading ? (
        <div className="py-8 flex items-center justify-center gap-2 text-sm text-slate-600">
          <Loader2 className="w-4 h-4 animate-spin text-blue-700" />
          <span>Loading your saved analyses...</span>
        </div>
      ) : error ? (
        <div className="p-4 bg-red-50 border border-red-200 rounded-lg text-xs text-red-800">
          {error}
        </div>
      ) : records.length === 0 ? (
        <div className="py-8 text-center text-sm text-slate-500">
          No saved analyses yet. Upload a dataset and run Gemini AI recommendations to save a
          summary here automatically.
        </div>
      ) : (
        <div className="divide-y divide-slate-200 border border-slate-200 rounded-lg">
          {records.map((rec) => (
            <div
              key={rec.id}
              className="p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 hover:bg-slate-50 transition-colors"
            >
              <div className="space-y-1 min-w-0">
                <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                  <FileText className="w-4 h-4 text-blue-700 shrink-0" />
                  <span className="truncate">{rec.datasetName}</span>
                </div>
                <p className="text-xs text-slate-600">
                  <span className="font-mono tabular-nums">{rec.rowCount} rows</span>
                  <span className="mx-1.5 text-slate-300">·</span>
                  <span className="font-mono tabular-nums">{rec.columnCount} cols</span>
                  <span className="mx-1.5 text-slate-300">·</span>
                  <span>Primary: {rec.primaryObjective}</span>
                  <span className="mx-1.5 text-slate-300">·</span>
                  <span>Top Model: {rec.topAlgorithm}</span>
                </p>
                <p className="text-[11px] text-slate-400 flex items-center gap-1">
                  <Clock className="w-3 h-3" />
                  <span>{new Date(rec.createdAtIso).toLocaleString()}</span>
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => onLoadRecord(rec)}
                  className="px-3 py-1.5 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Open Report
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteRecord(rec.id)}
                  aria-label={`Delete ${rec.datasetName}`}
                  className="p-1.5 text-slate-500 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
