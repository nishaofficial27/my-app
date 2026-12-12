import React, { useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Briefcase,
  ChevronDown,
  ChevronUp,
  Cpu,
  LineChart,
  Loader2,
  RotateCcw,
  Sparkles,
  Target,
} from 'lucide-react';
import type { GeminiAdvisorReport } from '../types/analytics';

interface GeminiRecommendationsSectionProps {
  report: GeminiAdvisorReport | null;
  analyzing: boolean;
  error: string | null;
  retryable: boolean;
  modelUsed: string | null;
  onRetry: () => void;
  onRunAnalysis: () => void;
}

export function GeminiRecommendationsSection({
  report,
  analyzing,
  error,
  retryable,
  modelUsed,
  onRetry,
  onRunAnalysis,
}: GeminiRecommendationsSectionProps) {
  const [expandedAlgorithmKeys, setExpandedAlgorithmKeys] = useState<Record<string, boolean>>({});
  const [activeObjectiveIndex, setActiveObjectiveIndex] = useState(0);

  const toggleExpanded = (key: string) => {
    setExpandedAlgorithmKeys((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  if (analyzing) {
    return (
      <section className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-4">
        <Loader2 className="w-8 h-8 text-blue-700 animate-spin mx-auto" />
        <div className="space-y-1 max-w-md mx-auto">
          <h3 className="text-base font-bold text-slate-900">
            Analyzing Dataset Profile with Gemini AI
          </h3>
          <p className="text-sm text-slate-600">
            Evaluating column semantics, target candidates, quality constraints, and ranking
            candidate algorithms for each objective...
          </p>
        </div>
      </section>
    );
  }

  if (error) {
    return (
      <section
        role="alert"
        className="bg-white border border-red-200 rounded-xl p-6 sm:p-8 space-y-4"
      >
        <div className="flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-red-700 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <h3 className="text-base font-bold text-slate-900">
              AI Advisory Unavailable
            </h3>
            <p className="text-sm text-red-800 leading-relaxed">{error}</p>
            <p className="text-xs text-slate-600 pt-1">
              Programmatic dataset profiling above remains fully functional. No placeholder or
              hardcoded AI recommendations are shown.
            </p>
          </div>
        </div>
        {retryable && (
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Retry Gemini Analysis
          </button>
        )}
      </section>
    );
  }

  if (!report) {
    return (
      <section className="bg-white border border-slate-200 rounded-xl p-8 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="space-y-1">
          <h3 className="text-base font-bold text-slate-900">
            Ready for Dynamic Gemini Advisory
          </h3>
          <p className="text-sm text-slate-600">
            Dataset profiling is ready. Run Gemini to identify analytical objectives, rank
            algorithms, and generate statistical and MBA business guidance.
          </p>
        </div>
        <button
          type="button"
          onClick={onRunAnalysis}
          className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Sparkles className="w-4 h-4" />
          Generate AI Recommendations
        </button>
      </section>
    );
  }

  const safeObjIdx =
    activeObjectiveIndex < report.objectiveRecommendations.length ? activeObjectiveIndex : 0;
  const activeObjRec = report.objectiveRecommendations[safeObjIdx];

  return (
    <div className="space-y-8">
      {/* Executive Summary */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-5">
        <div className="flex flex-wrap items-baseline justify-between gap-4 border-b border-slate-200 pb-4">
          <div>
            <h2 className="text-xl font-bold text-slate-900">Executive Advisory Summary</h2>
            <p className="text-xs text-slate-500 mt-1">
              Domain context: {report.datasetContextAssessment.domainGuess}
              {modelUsed && (
                <>
                  <span className="mx-2 text-slate-300">·</span>
                  <span>Generated via {modelUsed}</span>
                </>
              )}
            </p>
          </div>
          <span
            className={`text-xs font-semibold capitalize ${
              report.datasetContextAssessment.dataReadinessLevel === 'ready'
                ? 'text-emerald-700'
                : report.datasetContextAssessment.dataReadinessLevel === 'needs_preprocessing'
                  ? 'text-amber-700'
                  : 'text-red-700'
            }`}
          >
            Readiness: {report.datasetContextAssessment.dataReadinessLevel.replace(/_/g, ' ')}
          </span>
        </div>

        <p className="text-sm text-slate-800 leading-relaxed">{report.executiveSummary}</p>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2 border-t border-slate-100 text-xs">
          <div>
            <span className="font-semibold text-slate-900 block mb-1">
              Sample Size Adequacy
            </span>
            <p className="text-slate-600 leading-relaxed">
              {report.datasetContextAssessment.sampleSizeAdequacy}
            </p>
          </div>
          <div>
            <span className="font-semibold text-slate-900 block mb-1">Key Data Limitations</span>
            <ul className="list-disc pl-4 text-slate-600 space-y-1">
              {report.datasetContextAssessment.keyLimitations.map((lim, i) => (
                <li key={i}>{lim}</li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* Analytical Objectives & Candidate Target Variables */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-200 pb-3">
            <Target className="w-4 h-4 text-blue-700" />
            <h2 className="text-lg font-bold text-slate-900">
              Identified Analytical Objectives ({report.analyticalObjectives.length})
            </h2>
          </div>
          <div className="divide-y divide-slate-200">
            {report.analyticalObjectives.map((obj) => (
              <div key={obj.id} className="py-3.5 first:pt-0 last:pb-0 space-y-1.5">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className="text-sm font-bold text-slate-900">{obj.objectiveName}</span>
                  <span className="text-xs text-slate-500 capitalize">
                    {obj.priority} · {obj.category}
                  </span>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">{obj.whyRelevant}</p>
                <div className="text-xs text-slate-700">
                  <span className="font-semibold">Target setup:</span>{' '}
                  {obj.targetFreeApproach || !obj.targetVariable
                    ? 'Target-free / unsupervised approach'
                    : `Target column "${obj.targetVariable}"`}
                </div>
                <div className="text-xs text-slate-600">
                  <span className="font-semibold text-slate-800">Business problem:</span>{' '}
                  {obj.businessProblemAddressed}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-200 pb-3">
            <LineChart className="w-4 h-4 text-blue-700" />
            <h2 className="text-lg font-bold text-slate-900">
              Candidate Target Variables ({report.candidateTargets.length})
            </h2>
          </div>

          {report.candidateTargets.length === 0 ? (
            <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-700 leading-relaxed">
              No obvious supervised target column was detected in this dataset. Unsupervised
              segmentation, clustering, anomaly detection, or exploratory statistics are
              recommended instead of forcing a synthetic target.
            </div>
          ) : (
            <div className="divide-y divide-slate-200">
              {report.candidateTargets.map((target) => (
                <div key={target.columnName} className="py-3.5 first:pt-0 last:pb-0 space-y-2">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-sm font-bold text-slate-900 font-mono">
                      {target.columnName}
                    </span>
                    <span className="text-xs text-slate-600 capitalize">
                      {target.suitability} suitability · {target.dataType}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">{target.whyTarget}</p>
                  <div className="text-xs text-slate-700 space-y-1">
                    <p>
                      <span className="font-semibold">Supported objectives:</span>{' '}
                      {target.supportedObjectives.join(', ')}
                    </p>
                    <p>
                      <span className="font-semibold">Candidate predictors:</span>{' '}
                      {target.candidatePredictors.join(', ') || 'None identified'}
                    </p>
                    <p>
                      <span className="font-semibold">Exclude:</span>{' '}
                      {target.columnsToExclude.join(', ') || 'None'}
                    </p>
                    <p className="text-slate-600">
                      <span className="font-semibold text-slate-800">Usable observations:</span>{' '}
                      {target.usableObservationCheck}
                    </p>
                    <p className="text-amber-800">
                      <span className="font-semibold">Leakage / bias check:</span>{' '}
                      {target.leakageAndBiasConcerns}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Dynamic Ranked Algorithm Recommendations + Best Choice per Objective */}
      {report.objectiveRecommendations.length > 0 && (
        <section className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-200 pb-4">
            <div className="flex items-start gap-2.5">
              <Cpu className="w-5 h-5 text-blue-700 shrink-0 mt-0.5" />
              <div>
                <h2 className="text-xl font-bold text-slate-900">
                  Dynamic Algorithm Recommendations by Objective
                </h2>
                <p className="text-xs text-slate-600 mt-1">
                  Suitability scores (0–100) are heuristic profile assessments, not
                  experimentally measured model accuracy. Actual training and validation are
                  required to verify empirical performance.
                </p>
              </div>
            </div>
          </div>

          {/* Objective Tabs */}
          <div className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-100 rounded-lg w-fit">
            {report.objectiveRecommendations.map((rec, idx) => (
              <button
                key={rec.objectiveId || rec.objectiveName}
                type="button"
                onClick={() => setActiveObjectiveIndex(idx)}
                className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  safeObjIdx === idx
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {rec.objectiveName} ({rec.rankedCandidates.length})
              </button>
            ))}
          </div>

          {activeObjRec && (
            <div className="space-y-6">
              {/* Best-Suited First-Choice Algorithm */}
              <div className="border border-slate-200 rounded-xl p-6 bg-slate-50/70 space-y-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div>
                    <span className="text-xs font-semibold text-blue-700">
                      Recommended First-Choice Starting Model for {activeObjRec.objectiveName}
                    </span>
                    <h3 className="text-lg font-bold text-slate-900 mt-0.5">
                      {activeObjRec.bestSuitedAlgorithm.algorithmName}
                    </h3>
                  </div>
                  {!activeObjRec.bestSuitedAlgorithm.isFeasible && (
                    <span className="text-xs font-semibold text-red-700 flex items-center gap-1">
                      <AlertTriangle className="w-3.5 h-3.5" />
                      Feasibility Limited
                    </span>
                  )}
                </div>

                {activeObjRec.bestSuitedAlgorithm.infeasibilityReason && (
                  <p className="text-xs text-red-800 bg-red-50 border border-red-200 rounded-lg p-3">
                    {activeObjRec.bestSuitedAlgorithm.infeasibilityReason}
                  </p>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs leading-relaxed">
                  <div>
                    <span className="font-semibold text-slate-900 block mb-1">
                      Why it is a suitable starting point
                    </span>
                    <p className="text-slate-700">
                      {activeObjRec.bestSuitedAlgorithm.whyBestStartingPoint}
                    </p>
                  </div>
                  <div>
                    <span className="font-semibold text-slate-900 block mb-1">
                      Why preferable to alternatives
                    </span>
                    <p className="text-slate-700">
                      {activeObjRec.bestSuitedAlgorithm.whyPreferableToAlternatives}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 pt-3 border-t border-slate-200 text-xs">
                  <div>
                    <span className="font-semibold text-slate-900 block mb-1">
                      Assumptions to Verify
                    </span>
                    <ul className="list-disc pl-4 text-slate-600 space-y-0.5">
                      {activeObjRec.bestSuitedAlgorithm.requiredAssumptions.map((a, i) => (
                        <li key={i}>{a}</li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <span className="font-semibold text-slate-900 block mb-1">
                      Required Preprocessing
                    </span>
                    <ul className="list-disc pl-4 text-slate-600 space-y-0.5">
                      {activeObjRec.bestSuitedAlgorithm.requiredPreprocessing.map((p, i) => (
                        <li key={i}>{p}</li>
                      ))}
                    </ul>
                  </div>
                  <div className="space-y-2">
                    <div>
                      <span className="font-semibold text-slate-900 block">
                        Validation Strategy
                      </span>
                      <p className="text-slate-600">
                        {activeObjRec.bestSuitedAlgorithm.validationStrategy}
                      </p>
                    </div>
                    <div>
                      <span className="font-semibold text-slate-900 block">
                        Evaluation Metrics
                      </span>
                      <p className="text-slate-600">
                        {activeObjRec.bestSuitedAlgorithm.evaluationMetrics.join(', ')}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-slate-200 text-xs text-slate-600">
                  <p>
                    <span className="font-semibold text-slate-900">
                      What could change this recommendation:
                    </span>{' '}
                    {activeObjRec.bestSuitedAlgorithm.whatCouldChangeRecommendation}
                  </p>
                  <p>
                    <span className="font-semibold text-slate-900">
                      Remaining risks & limitations:
                    </span>{' '}
                    {activeObjRec.bestSuitedAlgorithm.remainingRisksAndLimitations}
                  </p>
                </div>
              </div>

              {/* Ranked Candidates List */}
              <div className="space-y-3">
                <h3 className="text-sm font-bold text-slate-900">
                  Ranked Candidate Algorithms for {activeObjRec.objectiveName}
                </h3>
                <div className="divide-y divide-slate-200 border border-slate-200 rounded-xl">
                  {activeObjRec.rankedCandidates
                    .slice()
                    .sort((a, b) => a.rank - b.rank)
                    .map((cand) => {
                      const key = `${activeObjRec.objectiveName}-${cand.rank}-${cand.algorithmName}`;
                      const isExpanded = Boolean(expandedAlgorithmKeys[key]);
                      return (
                        <div key={key} className="p-5">
                          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                            <div className="space-y-1">
                              <div className="flex flex-wrap items-baseline gap-2.5">
                                <span className="font-mono text-xs font-bold text-blue-700 tabular-nums">
                                  Rank #{cand.rank}
                                </span>
                                <span className="text-base font-bold text-slate-900">
                                  {cand.algorithmName}
                                </span>
                                <span className="text-xs text-slate-500">
                                  · {cand.taskAddressed}
                                </span>
                              </div>
                              <p className="text-xs text-slate-600 leading-relaxed">
                                {cand.whySuitsDataset}
                              </p>
                            </div>

                            <div className="flex items-center gap-4 shrink-0">
                              <div className="text-right">
                                <span className="text-sm font-bold font-mono tabular-nums text-slate-900 block">
                                  {cand.heuristicSuitabilityScore}/100
                                </span>
                                <span className="text-[11px] text-slate-500">
                                  Heuristic Suitability
                                </span>
                              </div>
                              <button
                                type="button"
                                onClick={() => toggleExpanded(key)}
                                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                              >
                                {isExpanded ? (
                                  <>
                                    Hide Details <ChevronUp className="w-3.5 h-3.5" />
                                  </>
                                ) : (
                                  <>
                                    Full Specs <ChevronDown className="w-3.5 h-3.5" />
                                  </>
                                )}
                              </button>
                            </div>
                          </div>

                          {isExpanded && (
                            <div className="mt-4 pt-4 border-t border-slate-100 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
                              <div>
                                <span className="font-semibold text-slate-900 block mb-1">
                                  Supporting Data Characteristics
                                </span>
                                <ul className="list-disc pl-4 text-slate-600 space-y-0.5">
                                  {cand.supportingDataCharacteristics.map((s, i) => (
                                    <li key={i}>{s}</li>
                                  ))}
                                </ul>
                              </div>
                              <div>
                                <span className="font-semibold text-slate-900 block mb-1">
                                  Advantages
                                </span>
                                <ul className="list-disc pl-4 text-slate-600 space-y-0.5">
                                  {cand.advantages.map((a, i) => (
                                    <li key={i}>{a}</li>
                                  ))}
                                </ul>
                              </div>
                              <div>
                                <span className="font-semibold text-slate-900 block mb-1">
                                  Limitations & Assumptions
                                </span>
                                <ul className="list-disc pl-4 text-slate-600 space-y-0.5">
                                  {cand.limitationsAndAssumptions.map((l, i) => (
                                    <li key={i}>{l}</li>
                                  ))}
                                </ul>
                              </div>
                              <div>
                                <span className="font-semibold text-slate-900 block mb-1">
                                  Preprocessing Requirements
                                </span>
                                <ul className="list-disc pl-4 text-slate-600 space-y-0.5">
                                  {cand.preprocessingRequirements.map((p, i) => (
                                    <li key={i}>{p}</li>
                                  ))}
                                </ul>
                              </div>
                              <div>
                                <span className="font-semibold text-slate-900 block mb-1">
                                  Key Hyperparameters & Metrics
                                </span>
                                <p className="text-slate-600 mb-1">
                                  <span className="font-medium text-slate-800">Params:</span>{' '}
                                  {cand.keyHyperparameters.join(', ')}
                                </p>
                                <p className="text-slate-600">
                                  <span className="font-medium text-slate-800">Metrics:</span>{' '}
                                  {cand.evaluationMetrics.join(', ')}
                                </p>
                              </div>
                              <div className="space-y-1.5 text-slate-600">
                                <p>
                                  <span className="font-semibold text-slate-900">
                                    Score Rationale:
                                  </span>{' '}
                                  {cand.heuristicScoreExplanation}
                                </p>
                                <p>
                                  <span className="font-semibold text-slate-900">
                                    Compute Cost:
                                  </span>{' '}
                                  {cand.computationalConsiderations}
                                </p>
                                <p>
                                  <span className="font-semibold text-slate-900">
                                    Interpretability:
                                  </span>{' '}
                                  {cand.interpretabilityConsiderations}
                                </p>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                </div>
              </div>
            </div>
          )}
        </section>
      )}

      {/* Statistical & Analytical Techniques */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-4">
        <div className="border-b border-slate-200 pb-4">
          <h2 className="text-xl font-bold text-slate-900">
            Recommended Statistical & Analytical Techniques
          </h2>
          <p className="text-sm text-slate-600 mt-1">
            Hypothesis tests and descriptive methods matched to verified column scales and
            sample size. Correlation does not by itself establish causation.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {report.statisticalTechniques.map((tech, idx) => (
            <div key={idx} className="border border-slate-200 rounded-lg p-5 space-y-2">
              <h3 className="text-sm font-bold text-slate-900">{tech.techniqueName}</h3>
              <p className="text-xs text-slate-700 leading-relaxed">{tech.purpose}</p>
              <p className="text-xs text-slate-600">
                <span className="font-semibold text-slate-800">Dataset fit:</span>{' '}
                {tech.whyItFitsDataset}
              </p>
              <p className="text-xs text-slate-600">
                <span className="font-semibold text-slate-800">Assumptions to check:</span>{' '}
                {tech.assumptionsToCheck.join('; ')}
              </p>
              <p className="text-xs text-amber-800">
                <span className="font-semibold">Causation caveat:</span> {tech.causationCaveat}
              </p>
              <p className="text-xs text-slate-800 pt-1 border-t border-slate-100">
                <span className="font-semibold">Business value:</span> {tech.businessValue}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Business Applications, Expected Outcomes, and Limitations */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6">
        <div className="flex items-center gap-2 border-b border-slate-200 pb-4">
          <Briefcase className="w-5 h-5 text-blue-700" />
          <div>
            <h2 className="text-xl font-bold text-slate-900">
              MBA Business Applications, Expected Outcomes & Risk Assessment
            </h2>
            <p className="text-sm text-slate-600 mt-0.5">
              Expected analytical insights distinguished from verified financial outcomes;
              domain validation and model testing are required prior to deployment.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {report.businessApplications.map((app, idx) => (
            <div key={idx} className="border border-slate-200 rounded-lg p-5 space-y-2.5 text-xs">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="text-sm font-bold text-slate-900">{app.analysisTitle}</h3>
                <span className="text-slate-500">{app.targetDepartments.join(' · ')}</span>
              </div>
              <p className="text-slate-700">
                <span className="font-semibold text-slate-900">Business problem:</span>{' '}
                {app.businessProblem}
              </p>
              <p className="text-slate-700">
                <span className="font-semibold text-slate-900">Decision supported:</span>{' '}
                {app.managementDecisionSupported}
              </p>
              <p className="text-slate-600">
                <span className="font-semibold text-slate-800">Expected insight:</span>{' '}
                {app.expectedInsightType}
              </p>
              <p className="text-slate-600">
                <span className="font-semibold text-slate-800">Potential benefit:</span>{' '}
                {app.potentialBenefit}
              </p>
              <p className="text-amber-800">
                <span className="font-semibold">Limitations & risks:</span>{' '}
                {app.limitationsAndRisks}
              </p>
              <p className="text-slate-600">
                <span className="font-semibold text-slate-800">Additional data needed:</span>{' '}
                {app.additionalDataNeeded}
              </p>
            </div>
          ))}
        </div>

        <div className="pt-4 border-t border-slate-200 grid grid-cols-1 md:grid-cols-3 gap-6 text-xs">
          <div>
            <h4 className="font-bold text-slate-900 mb-2">Key Analytical Risks</h4>
            <ul className="list-disc pl-4 text-slate-600 space-y-1">
              {report.overallLimitationsAndNextSteps.keyRisks.map((r, i) => (
                <li key={i}>{r}</li>
              ))}
            </ul>
          </div>
          <div>
            <h4 className="font-bold text-slate-900 mb-2">Experimental Validation Required</h4>
            <ul className="list-disc pl-4 text-slate-600 space-y-1">
              {report.overallLimitationsAndNextSteps.experimentalValidationRequired.map(
                (v, i) => (
                  <li key={i}>{v}</li>
                )
              )}
            </ul>
          </div>
          <div>
            <h4 className="font-bold text-slate-900 mb-2">Recommended Immediate Next Steps</h4>
            <ul className="list-disc pl-4 text-slate-600 space-y-1">
              {report.overallLimitationsAndNextSteps.recommendedImmediateNextSteps.map(
                (s, i) => (
                  <li key={i}>{s}</li>
                )
              )}
            </ul>
          </div>
        </div>
      </section>
    </div>
  );
}
