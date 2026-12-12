import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Search } from 'lucide-react';
import type { ColumnProfile, DatasetProfile } from '../types/analytics';

interface DatasetProfileSectionProps {
  profile: DatasetProfile;
  objectiveCount: number | null;
}

export function DatasetProfileSection({
  profile,
  objectiveCount,
}: DatasetProfileSectionProps) {
  const [columnSearch, setColumnSearch] = useState('');
  const [selectedColumnName, setSelectedColumnName] = useState<string>(
    profile.columns[0]?.name || ''
  );
  const [viewMode, setViewMode] = useState<'profile' | 'preview'>('profile');

  const filteredColumns = useMemo(() => {
    const q = columnSearch.trim().toLowerCase();
    if (!q) return profile.columns;
    return profile.columns.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.semanticType.toLowerCase().includes(q) ||
        c.technicalType.toLowerCase().includes(q)
    );
  }, [profile.columns, columnSearch]);

  const selectedColumn: ColumnProfile | undefined = useMemo(() => {
    return (
      profile.columns.find((c) => c.name === selectedColumnName) || profile.columns[0]
    );
  }, [profile.columns, selectedColumnName]);

  const missingSummaryData = useMemo(() => {
    return profile.columns
      .filter((c) => c.missingCount > 0)
      .sort((a, b) => b.missingPercentage - a.missingPercentage)
      .slice(0, 12)
      .map((c) => ({
        column: c.name.length > 16 ? c.name.slice(0, 15) + '…' : c.name,
        missingPct: c.missingPercentage,
      }));
  }, [profile.columns]);

  return (
    <section className="space-y-6">
      {/* 4-column KPI strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Total Rows</p>
          <p className="text-2xl font-bold text-slate-900 mt-1 tabular-nums font-mono">
            {profile.rowCount.toLocaleString()}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            {profile.rowCount < 30 ? 'Small sample size' : 'Observed records'}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Total Columns</p>
          <p className="text-2xl font-bold text-slate-900 mt-1 tabular-nums font-mono">
            {profile.columnCount.toLocaleString()}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            {profile.columns.filter((c) => c.isPotentialTarget).length} target candidates
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Missing Cells</p>
          <p className="text-2xl font-bold text-slate-900 mt-1 tabular-nums font-mono">
            {profile.missingCellCount.toLocaleString()}
          </p>
          <p className="text-xs text-slate-500 mt-1 tabular-nums">
            {profile.missingCellPercentage}% of {profile.totalCells.toLocaleString()} cells
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">
            {objectiveCount !== null ? 'Detected Objectives' : 'Duplicate Rows'}
          </p>
          <p className="text-2xl font-bold text-slate-900 mt-1 tabular-nums font-mono">
            {objectiveCount !== null
              ? objectiveCount
              : profile.duplicateRowCount.toLocaleString()}
          </p>
          <p className="text-xs text-slate-500 mt-1 tabular-nums">
            {objectiveCount !== null
              ? `${profile.duplicateRowCount.toLocaleString()} duplicate rows`
              : `${profile.correlations.length} numeric correlations`}
          </p>
        </div>
      </div>

      {/* Mode Switch + Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit">
            <button
              type="button"
              onClick={() => setViewMode('profile')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                viewMode === 'profile'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Column Profile ({profile.columns.length})
            </button>
            <button
              type="button"
              onClick={() => setViewMode('preview')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                viewMode === 'preview'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Data Preview (First {profile.samplePreviewRows.length} Rows)
            </button>
          </div>

          {viewMode === 'profile' && (
            <div className="relative w-full sm:w-64">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={columnSearch}
                onChange={(e) => setColumnSearch(e.target.value)}
                placeholder="Filter columns or types..."
                className="w-full pl-9 pr-3 py-1.5 text-xs border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-700"
              />
            </div>
          )}
        </div>

        {viewMode === 'profile' ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="py-2.5 px-4">Column</th>
                  <th className="py-2.5 px-4">Semantic Type</th>
                  <th className="py-2.5 px-4 text-right">Non-Null</th>
                  <th className="py-2.5 px-4 text-right">Missing</th>
                  <th className="py-2.5 px-4 text-right">Distinct</th>
                  <th className="py-2.5 px-4">Role & Suitability</th>
                  <th className="py-2.5 px-4">Examples</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredColumns.map((col) => {
                  const isSelected = selectedColumn?.name === col.name;
                  return (
                    <tr
                      key={col.name}
                      onClick={() => setSelectedColumnName(col.name)}
                      className={`cursor-pointer transition-colors ${
                        isSelected ? 'bg-blue-50/60' : 'hover:bg-slate-50'
                      }`}
                    >
                      <td className="py-2.5 px-4 font-semibold text-slate-900 whitespace-nowrap">
                        {col.name}
                      </td>
                      <td className="py-2.5 px-4 text-slate-700 whitespace-nowrap">
                        <span className="font-mono">{col.semanticType}</span>
                        <span className="text-slate-400 mx-1.5">/</span>
                        <span className="text-slate-500">{col.technicalType}</span>
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-700">
                        {col.nonNullCount.toLocaleString()}
                      </td>
                      <td
                        className={`py-2.5 px-4 text-right font-mono tabular-nums ${
                          col.missingPercentage >= 20
                            ? 'text-red-700 font-semibold'
                            : col.missingCount > 0
                              ? 'text-amber-700'
                              : 'text-slate-600'
                        }`}
                      >
                        {col.missingCount.toLocaleString()} ({col.missingPercentage}%)
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-700">
                        {col.distinctCount.toLocaleString()} (
                        {(col.uniqueRatio * 100).toFixed(0)}%)
                      </td>
                      <td className="py-2.5 px-4 text-slate-600 max-w-xs">
                        {col.isPotentialIdentifier ? (
                          <span className="text-amber-800 font-medium">Identifier (Exclude)</span>
                        ) : col.isPotentialTarget ? (
                          <span className="text-blue-800 font-medium">
                            Target Candidate · {col.targetSuitabilityNotes}
                          </span>
                        ) : (
                          <span>{col.targetSuitabilityNotes}</span>
                        )}
                      </td>
                      <td className="py-2.5 px-4 text-slate-500 font-mono truncate max-w-[200px]">
                        {col.exampleValues.slice(0, 3).join(', ') || '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="py-2.5 px-3 text-right">#</th>
                  {profile.columns.map((c) => (
                    <th key={c.name} className="py-2.5 px-4 whitespace-nowrap">
                      {c.name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs font-mono tabular-nums">
                {profile.samplePreviewRows.map((row, idx) => (
                  <tr key={idx} className="hover:bg-slate-50">
                    <td className="py-2 px-3 text-right text-slate-400">{idx + 1}</td>
                    {profile.columns.map((c) => {
                      const v = row[c.name];
                      return (
                        <td
                          key={c.name}
                          className="py-2 px-4 text-slate-700 whitespace-nowrap max-w-[220px] truncate"
                        >
                          {v === null || v === undefined || v === '' ? (
                            <span className="text-slate-400 italic">null</span>
                          ) : (
                            String(v)
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Selected Column Deep Dive & Visuals */}
      {selectedColumn && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Column Distribution: {selectedColumn.name}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {selectedColumn.semanticType} · {selectedColumn.nonNullCount.toLocaleString()}{' '}
                  non-null · {selectedColumn.distinctCount.toLocaleString()} distinct
                </p>
              </div>
              {selectedColumn.qualityWarnings.length > 0 && (
                <span className="text-xs font-semibold text-amber-700">
                  {selectedColumn.qualityWarnings.length} quality note(s)
                </span>
              )}
            </div>

            {selectedColumn.numericStats && selectedColumn.numericStats.histogram.length > 0 ? (
              <div className="space-y-4">
                <div className="h-56 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={selectedColumn.numericStats.histogram}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                      <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#475569' }} />
                      <YAxis tick={{ fontSize: 11, fill: '#475569' }} allowDecimals={false} />
                      <Tooltip />
                      <Bar dataKey="count" fill="#1d4ed8" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-slate-100 text-xs">
                  <div>
                    <span className="text-slate-500 block">Mean / Median</span>
                    <span className="font-mono tabular-nums font-semibold text-slate-900">
                      {selectedColumn.numericStats.mean} / {selectedColumn.numericStats.median}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Std. Dev / IQR</span>
                    <span className="font-mono tabular-nums font-semibold text-slate-900">
                      {selectedColumn.numericStats.stdDev} / {selectedColumn.numericStats.iqr}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Min – Max</span>
                    <span className="font-mono tabular-nums font-semibold text-slate-900">
                      {selectedColumn.numericStats.min} – {selectedColumn.numericStats.max}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Tukey Outliers</span>
                    <span className="font-mono tabular-nums font-semibold text-slate-900">
                      {selectedColumn.numericStats.outlierCount}
                    </span>
                  </div>
                </div>
                <p className="text-xs text-slate-500">
                  Distribution note: {selectedColumn.numericStats.skewnessNote}. Quartiles Q1 ={' '}
                  <span className="font-mono">{selectedColumn.numericStats.q1}</span>, Q3 ={' '}
                  <span className="font-mono">{selectedColumn.numericStats.q3}</span>.
                </p>
              </div>
            ) : selectedColumn.categoricalStats &&
              selectedColumn.categoricalStats.topCategories.length > 0 ? (
              <div className="space-y-4">
                <div className="h-56 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={selectedColumn.categoricalStats.topCategories.slice(0, 8)}
                      layout="vertical"
                      margin={{ left: 16, right: 16 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                      <XAxis type="number" tick={{ fontSize: 11, fill: '#475569' }} />
                      <YAxis
                        type="category"
                        dataKey="value"
                        width={110}
                        tick={{ fontSize: 11, fill: '#334155' }}
                      />
                      <Tooltip />
                      <Bar dataKey="count" fill="#0f172a" radius={[0, 4, 4, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                {selectedColumn.categoricalStats.isClassImbalanced && (
                  <p className="text-xs text-amber-800">
                    Class imbalance detected (ratio{' '}
                    {selectedColumn.categoricalStats.imbalanceRatio}:1). Use stratified splits
                    and F1 / PR-AUC metrics if modeling this column as a target.
                  </p>
                )}
              </div>
            ) : selectedColumn.dateStats ? (
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-2 text-xs">
                <p className="font-semibold text-slate-900">Temporal Range Summary</p>
                <p className="text-slate-700 font-mono tabular-nums">
                  {selectedColumn.dateStats.minDate} to {selectedColumn.dateStats.maxDate} (
                  {selectedColumn.dateStats.spanDays.toLocaleString()} days)
                </p>
                <p className="text-slate-600">
                  Inconsistent format entries:{' '}
                  <span className="font-mono">
                    {selectedColumn.dateStats.inconsistentFormatCount}
                  </span>
                </p>
              </div>
            ) : (
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-600">
                Histogram or frequency bar chart is omitted because "{selectedColumn.name}" is
                typed as <span className="font-mono">{selectedColumn.semanticType}</span> (e.g.,
                identifier, free text, or empty column).
              </div>
            )}

            {selectedColumn.qualityWarnings.length > 0 && (
              <ul className="pt-2 border-t border-slate-100 space-y-1 text-xs text-slate-700 list-disc pl-4">
                {selectedColumn.qualityWarnings.map((w, i) => (
                  <li key={i}>{w}</li>
                ))}
              </ul>
            )}
          </div>

          {/* Right column: Missingness chart & Correlations */}
          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-6">
            <div>
              <h3 className="text-base font-bold text-slate-900">Missing Values Summary</h3>
              {missingSummaryData.length > 0 ? (
                <div className="h-44 w-full mt-3">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={missingSummaryData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                      <XAxis dataKey="column" tick={{ fontSize: 10, fill: '#475569' }} />
                      <YAxis
                        tick={{ fontSize: 10, fill: '#475569' }}
                        unit="%"
                        domain={[0, 100]}
                      />
                      <Tooltip />
                      <Bar dataKey="missingPct" fill="#d97706" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <p className="text-xs text-emerald-800 mt-2">
                  Zero missing values detected across all {profile.columnCount} columns.
                </p>
              )}
            </div>

            <div className="pt-4 border-t border-slate-200">
              <h3 className="text-base font-bold text-slate-900">
                Numeric Pearson Correlations
              </h3>
              {profile.correlations.length > 0 ? (
                <div className="mt-3 space-y-2 max-h-48 overflow-y-auto">
                  {profile.correlations.slice(0, 8).map((pair) => (
                    <div
                      key={`${pair.colA}-${pair.colB}`}
                      className="flex items-center justify-between text-xs py-1.5 border-b border-slate-100 last:border-0"
                    >
                      <span className="text-slate-700 truncate pr-3">
                        {pair.colA} × {pair.colB}
                      </span>
                      <span
                        className={`font-mono tabular-nums font-semibold shrink-0 ${
                          Math.abs(pair.pearsonR) >= 0.7
                            ? 'text-blue-700'
                            : 'text-slate-600'
                        }`}
                      >
                        r = {pair.pearsonR.toFixed(3)} ({pair.strength})
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-500 mt-2">
                  Requires at least two non-identifier numeric columns with sufficient paired
                  rows to compute Pearson correlations.
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
