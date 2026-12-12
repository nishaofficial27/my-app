export type TechnicalType = 'number' | 'string' | 'boolean' | 'date' | 'mixed' | 'empty';

export type SemanticType =
  | 'integer'
  | 'float'
  | 'categorical'
  | 'boolean'
  | 'date'
  | 'text'
  | 'identifier'
  | 'geographic'
  | 'ordered_category'
  | 'numeric_text'
  | 'empty';

export interface HistogramBin {
  label: string;
  min: number;
  max: number;
  count: number;
}

export interface NumericStats {
  mean: number;
  median: number;
  min: number;
  max: number;
  stdDev: number;
  q1: number;
  q3: number;
  iqr: number;
  outlierCount: number;
  outlierLowFence: number;
  outlierHighFence: number;
  skewnessNote: string;
  histogram: HistogramBin[];
}

export interface CategoryFrequency {
  value: string;
  count: number;
  percentage: number;
}

export interface CategoricalStats {
  topCategories: CategoryFrequency[];
  otherCount: number;
  isClassImbalanced: boolean;
  imbalanceRatio: number | null;
}

export interface DateStats {
  minDate: string;
  maxDate: string;
  spanDays: number;
  inconsistentFormatCount: number;
}

export interface ColumnProfile {
  name: string;
  technicalType: TechnicalType;
  semanticType: SemanticType;
  nonNullCount: number;
  missingCount: number;
  missingPercentage: number;
  distinctCount: number;
  uniqueRatio: number;
  exampleValues: string[];
  isPotentialIdentifier: boolean;
  identifierReason: string | null;
  isPotentialTarget: boolean;
  targetSuitabilityNotes: string;
  isConstantOrNearConstant: boolean;
  isHighCardinality: boolean;
  qualityWarnings: string[];
  numericStats: NumericStats | null;
  categoricalStats: CategoricalStats | null;
  dateStats: DateStats | null;
}

export interface DataQualityFinding {
  id: string;
  severity: 'high' | 'medium' | 'low';
  category: 'verified' | 'investigation';
  title: string;
  column: string | null;
  description: string;
  affectedCount: number;
  suggestedAction: string;
}

export interface CorrelationPair {
  colA: string;
  colB: string;
  pearsonR: number;
  strength: 'strong' | 'moderate' | 'weak';
}

export interface DatasetProfile {
  fileName: string;
  fileSizeBytes: number;
  fileFormat: 'csv' | 'xlsx' | 'xls';
  sheetNames: string[];
  selectedSheet: string | null;
  rowCount: number;
  columnCount: number;
  totalCells: number;
  missingCellCount: number;
  missingCellPercentage: number;
  duplicateRowCount: number;
  columns: ColumnProfile[];
  qualityFindings: DataQualityFinding[];
  correlations: CorrelationPair[];
  samplePreviewRows: Record<string, string | number | boolean | null>[];
  limitationsNote: string | null;
}

export interface AdvisorRequestPreferences {
  businessQuestion: string;
  selectedTargetColumn: string;
  excludedColumns: string[];
  preferredObjective: string;
}

export interface CandidateTarget {
  columnName: string;
  suitability: 'strong' | 'moderate' | 'weak';
  dataType: string;
  whyTarget: string;
  supportedObjectives: string[];
  candidatePredictors: string[];
  columnsToExclude: string[];
  usableObservationCheck: string;
  leakageAndBiasConcerns: string;
}

export interface AnalyticalObjective {
  id: string;
  objectiveName: string;
  category: string;
  priority: 'primary' | 'secondary' | 'exploratory';
  whyRelevant: string;
  targetVariable: string | null;
  targetFreeApproach: boolean;
  businessProblemAddressed: string;
}

export interface PreprocessingStep {
  stepOrder: number;
  targetScope: string;
  issueDetected: string;
  recommendedTreatment: string;
  rationale: string;
  leakagePreventionNote: string;
  priority: 'required' | 'recommended' | 'optional';
}

export interface RankedAlgorithmCandidate {
  rank: number;
  algorithmName: string;
  taskAddressed: string;
  whySuitsDataset: string;
  supportingDataCharacteristics: string[];
  advantages: string[];
  limitationsAndAssumptions: string[];
  preprocessingRequirements: string[];
  keyHyperparameters: string[];
  evaluationMetrics: string[];
  computationalConsiderations: string;
  interpretabilityConsiderations: string;
  heuristicSuitabilityScore: number;
  heuristicScoreExplanation: string;
}

export interface BestAlgorithmSelection {
  algorithmName: string;
  isFeasible: boolean;
  infeasibilityReason: string | null;
  whyBestStartingPoint: string;
  whyPreferableToAlternatives: string;
  requiredAssumptions: string[];
  requiredPreprocessing: string[];
  validationStrategy: string;
  evaluationMetrics: string[];
  whatCouldChangeRecommendation: string;
  remainingRisksAndLimitations: string;
}

export interface ObjectiveRecommendation {
  objectiveId: string;
  objectiveName: string;
  bestSuitedAlgorithm: BestAlgorithmSelection;
  rankedCandidates: RankedAlgorithmCandidate[];
}

export interface StatisticalTechnique {
  techniqueName: string;
  purpose: string;
  whyItFitsDataset: string;
  assumptionsToCheck: string[];
  causationCaveat: string;
  businessValue: string;
}

export interface BusinessApplication {
  analysisTitle: string;
  businessProblem: string;
  managementDecisionSupported: string;
  expectedInsightType: string;
  potentialBenefit: string;
  targetDepartments: string[];
  limitationsAndRisks: string;
  additionalDataNeeded: string;
}

export interface GeminiAdvisorReport {
  executiveSummary: string;
  datasetContextAssessment: {
    domainGuess: string;
    sampleSizeAdequacy: string;
    dataReadinessLevel: 'ready' | 'needs_preprocessing' | 'severely_limited';
    keyLimitations: string[];
  };
  candidateTargets: CandidateTarget[];
  analyticalObjectives: AnalyticalObjective[];
  preprocessingPlan: PreprocessingStep[];
  objectiveRecommendations: ObjectiveRecommendation[];
  statisticalTechniques: StatisticalTechnique[];
  businessApplications: BusinessApplication[];
  overallLimitationsAndNextSteps: {
    keyRisks: string[];
    experimentalValidationRequired: string[];
    recommendedImmediateNextSteps: string[];
  };
}

export interface SavedAnalysisRecord {
  id: string;
  ownerId: string;
  datasetName: string;
  rowCount: number;
  columnCount: number;
  missingCellCount: number;
  duplicateRowCount: number;
  businessQuestion?: string;
  targetColumn?: string;
  primaryObjective: string;
  topAlgorithm: string;
  executiveSummary: string;
  objectives: string[];
  report: GeminiAdvisorReport;
  createdAtIso: string;
}
