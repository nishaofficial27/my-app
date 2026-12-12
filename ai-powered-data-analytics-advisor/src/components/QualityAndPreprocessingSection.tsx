import React from 'react';
import { AlertCircle, AlertTriangle, CheckCircle2, Info, ShieldCheck } from 'lucide-react';
import type { DataQualityFinding, DatasetProfile, PreprocessingStep } from '../types/analytics';

interface QualityAndPreprocessingSectionProps {
  profile: DatasetProfile;
  preprocessingPlan: PreprocessingStep[] | null;
}

function SeverityLabel({ severity }: { severity: DataQualityFinding['severity'] }) {
  if (severity === 'high') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-700">
        <AlertCircle className="w-3.5 h-3.5 shrink-0" />
        High Priority
      </span>
    );
  }
  if (severity === 'medium') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700">
        <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
        Medium Priority
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600">
      <Info className="w-3.5 h-3.5 shrink-0" />
      Low Priority
    </span>
  );
}

export function QualityAndPreprocessingSection({
  profile,
  preprocessingPlan,
}: QualityAndPreprocessingSectionProps) {
  const verifiedFindings = profile.qualityFindings.filter((f) => f.category === 'verified');
  const investigationFindings = profile.qualityFindings.filter(
    (f) => f.category === 'investigation'
  );

  return (
    <section className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-6">
        <div className="flex flex-wrap items-baseline justify-between gap-4 border-b border-slate-200 pb-4">
          <div>
            <h2 className="text-xl font-bold text-slate-900">Data Quality Diagnostic Report</h2>
            <p className="text-sm text-slate-600 mt-1">
              Separates verified structural issues from potential anomalies requiring domain
              verification.
            </p>
          </div>
          <div className="text-xs text-slate-500 font-mono tabular-nums">
            {verifiedFindings.length} verified · {investigationFindings.length} for investigation
          </div>
        </div>

        {profile.qualityFindings.length === 0 ? (
          <div className="p-5 bg-emerald-50/70 border border-emerald-200 rounded-lg flex items-start gap-3">
            <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
            <div className="text-sm text-emerald-900">
              <p className="font-semibold">No structural quality issues detected</p>
              <p className="text-emerald-800 mt-1">
                No missing cells, exact duplicate rows, constant columns, or statistical
                outliers were flagged in the automated scan.
              </p>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Verified Findings */}
            <div className="space-y-3">
              <h3 className="text-sm font-bold text-slate-900">
                01. Verified Structural Findings ({verifiedFindings.length})
              </h3>
              {verifiedFindings.length === 0 ? (
                <p className="text-xs text-slate-500">No verified defects detected.</p>
              ) : (
                <div className="divide-y divide-slate-200 border border-slate-200 rounded-lg">
                  {verifiedFindings.map((finding) => (
                    <div key={finding.id} className="p-4 space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-slate-900">
                          {finding.title}
                        </span>
                        <SeverityLabel severity={finding.severity} />
                      </div>
                      <p className="text-xs text-slate-600 leading-relaxed">
                        {finding.description}
                      </p>
                      <p className="text-xs text-slate-800 pt-1">
                        <span className="font-semibold">Suggested action:</span>{' '}
                        {finding.suggestedAction}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Investigation Findings */}
            <div className="space-y-3">
              <h3 className="text-sm font-bold text-slate-900">
                02. Items Requiring Domain Investigation ({investigationFindings.length})
              </h3>
              {investigationFindings.length === 0 ? (
                <p className="text-xs text-slate-500">
                  No outliers, high-cardinality, or leakage warning flags require manual
                  review.
                </p>
              ) : (
                <div className="divide-y divide-slate-200 border border-slate-200 rounded-lg">
                  {investigationFindings.map((finding) => (
                    <div key={finding.id} className="p-4 space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-slate-900">
                          {finding.title}
                        </span>
                        <SeverityLabel severity={finding.severity} />
                      </div>
                      <p className="text-xs text-slate-600 leading-relaxed">
                        {finding.description}
                      </p>
                      <p className="text-xs text-slate-800 pt-1">
                        <span className="font-semibold">Investigation step:</span>{' '}
                        {finding.suggestedAction}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Preprocessing Plan */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex items-center justify-between gap-4 border-b border-slate-200 pb-4">
          <div>
            <h2 className="text-xl font-bold text-slate-900">
              Preprocessing & Feature Engineering Plan
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              {preprocessingPlan
                ? 'Tailored sequence generated by Gemini for your dataset structure and leakage prevention.'
                : 'Generate AI recommendations above to produce a complete ordered preprocessing pipeline.'}
            </p>
          </div>
          {preprocessingPlan && (
            <div className="flex items-center gap-1.5 text-xs font-semibold text-blue-700 shrink-0">
              <ShieldCheck className="w-4 h-4" />
              <span>{preprocessingPlan.length} steps</span>
            </div>
          )}
        </div>

        {preprocessingPlan && preprocessingPlan.length > 0 ? (
          <div className="divide-y divide-slate-200">
            {preprocessingPlan
              .slice()
              .sort((a, b) => a.stepOrder - b.stepOrder)
              .map((step) => (
                <div key={step.stepOrder} className="py-4 first:pt-0 last:pb-0 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-sm font-bold text-slate-900">
                      {String(step.stepOrder).padStart(2, '0')}. {step.recommendedTreatment}
                    </div>
                    <div className="text-xs text-slate-500">
                      Scope: <span className="font-semibold text-slate-700">{step.targetScope}</span>
                      <span className="mx-2 text-slate-300">·</span>
                      <span
                        className={`font-semibold capitalize ${
                          step.priority === 'required'
                            ? 'text-red-700'
                            : step.priority === 'recommended'
                              ? 'text-blue-700'
                              : 'text-slate-600'
                        }`}
                      >
                        {step.priority}
                      </span>
                    </div>
                  </div>
                  <p className="text-xs text-slate-600">
                    <span className="font-semibold text-slate-800">Issue:</span>{' '}
                    {step.issueDetected}
                  </p>
                  <p className="text-xs text-slate-700 leading-relaxed">{step.rationale}</p>
                  <p className="text-xs text-slate-500">
                    <span className="font-semibold text-slate-700">Leakage & split note:</span>{' '}
                    {step.leakagePreventionNote}
                  </p>
                </div>
              ))}
          </div>
        ) : (
          <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-600">
            Programmatic checks already identified{' '}
            {profile.qualityFindings.length} finding(s) above. Click{' '}
            <span className="font-semibold text-slate-900">Generate AI Recommendations</span>{' '}
            to synthesize an ordered preprocessing pipeline with train/validation split rules.
          </div>
        )}
      </div>
    </section>
  );
}
