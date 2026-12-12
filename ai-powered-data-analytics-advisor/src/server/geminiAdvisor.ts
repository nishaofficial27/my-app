import { GoogleGenAI, ThinkingLevel, Type, type Schema } from '@google/genai';
import type {
  AdvisorRequestPreferences,
  DatasetProfile,
  GeminiAdvisorReport,
} from '../types/analytics';

const GEMINI_MODEL = 'gemini-4-hydrogen';

const advisorReportSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    executiveSummary: {
      type: Type.STRING,
      description: 'Executive summary tailored to the uploaded dataset and business context.',
    },
    datasetContextAssessment: {
      type: Type.OBJECT,
      properties: {
        domainGuess: { type: Type.STRING },
        sampleSizeAdequacy: { type: Type.STRING },
        dataReadinessLevel: {
          type: Type.STRING,
          enum: ['ready', 'needs_preprocessing', 'severely_limited'],
        },
        keyLimitations: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
        },
      },
      required: ['domainGuess', 'sampleSizeAdequacy', 'dataReadinessLevel', 'keyLimitations'],
    },
    candidateTargets: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          columnName: { type: Type.STRING },
          suitability: { type: Type.STRING, enum: ['strong', 'moderate', 'weak'] },
          dataType: { type: Type.STRING },
          whyTarget: { type: Type.STRING },
          supportedObjectives: { type: Type.ARRAY, items: { type: Type.STRING } },
          candidatePredictors: { type: Type.ARRAY, items: { type: Type.STRING } },
          columnsToExclude: { type: Type.ARRAY, items: { type: Type.STRING } },
          usableObservationCheck: { type: Type.STRING },
          leakageAndBiasConcerns: { type: Type.STRING },
        },
        required: [
          'columnName',
          'suitability',
          'dataType',
          'whyTarget',
          'supportedObjectives',
          'candidatePredictors',
          'columnsToExclude',
          'usableObservationCheck',
          'leakageAndBiasConcerns',
        ],
      },
    },
    analyticalObjectives: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          objectiveName: { type: Type.STRING },
          category: { type: Type.STRING },
          priority: { type: Type.STRING, enum: ['primary', 'secondary', 'exploratory'] },
          whyRelevant: { type: Type.STRING },
          targetVariable: { type: Type.STRING, nullable: true },
          targetFreeApproach: { type: Type.BOOLEAN },
          businessProblemAddressed: { type: Type.STRING },
        },
        required: [
          'id',
          'objectiveName',
          'category',
          'priority',
          'whyRelevant',
          'targetFreeApproach',
          'businessProblemAddressed',
        ],
      },
    },
    preprocessingPlan: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          stepOrder: { type: Type.INTEGER },
          targetScope: { type: Type.STRING },
          issueDetected: { type: Type.STRING },
          recommendedTreatment: { type: Type.STRING },
          rationale: { type: Type.STRING },
          leakagePreventionNote: { type: Type.STRING },
          priority: { type: Type.STRING, enum: ['required', 'recommended', 'optional'] },
        },
        required: [
          'stepOrder',
          'targetScope',
          'issueDetected',
          'recommendedTreatment',
          'rationale',
          'leakagePreventionNote',
          'priority',
        ],
      },
    },
    objectiveRecommendations: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          objectiveId: { type: Type.STRING },
          objectiveName: { type: Type.STRING },
          bestSuitedAlgorithm: {
            type: Type.OBJECT,
            properties: {
              algorithmName: { type: Type.STRING },
              isFeasible: { type: Type.BOOLEAN },
              infeasibilityReason: { type: Type.STRING, nullable: true },
              whyBestStartingPoint: { type: Type.STRING },
              whyPreferableToAlternatives: { type: Type.STRING },
              requiredAssumptions: { type: Type.ARRAY, items: { type: Type.STRING } },
              requiredPreprocessing: { type: Type.ARRAY, items: { type: Type.STRING } },
              validationStrategy: { type: Type.STRING },
              evaluationMetrics: { type: Type.ARRAY, items: { type: Type.STRING } },
              whatCouldChangeRecommendation: { type: Type.STRING },
              remainingRisksAndLimitations: { type: Type.STRING },
            },
            required: [
              'algorithmName',
              'isFeasible',
              'whyBestStartingPoint',
              'whyPreferableToAlternatives',
              'requiredAssumptions',
              'requiredPreprocessing',
              'validationStrategy',
              'evaluationMetrics',
              'whatCouldChangeRecommendation',
              'remainingRisksAndLimitations',
            ],
          },
          rankedCandidates: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                rank: { type: Type.INTEGER },
                algorithmName: { type: Type.STRING },
                taskAddressed: { type: Type.STRING },
                whySuitsDataset: { type: Type.STRING },
                supportingDataCharacteristics: { type: Type.ARRAY, items: { type: Type.STRING } },
                advantages: { type: Type.ARRAY, items: { type: Type.STRING } },
                limitationsAndAssumptions: { type: Type.ARRAY, items: { type: Type.STRING } },
                preprocessingRequirements: { type: Type.ARRAY, items: { type: Type.STRING } },
                keyHyperparameters: { type: Type.ARRAY, items: { type: Type.STRING } },
                evaluationMetrics: { type: Type.ARRAY, items: { type: Type.STRING } },
                computationalConsiderations: { type: Type.STRING },
                interpretabilityConsiderations: { type: Type.STRING },
                heuristicSuitabilityScore: { type: Type.NUMBER },
                heuristicScoreExplanation: { type: Type.STRING },
              },
              required: [
                'rank',
                'algorithmName',
                'taskAddressed',
                'whySuitsDataset',
                'supportingDataCharacteristics',
                'advantages',
                'limitationsAndAssumptions',
                'preprocessingRequirements',
                'keyHyperparameters',
                'evaluationMetrics',
                'computationalConsiderations',
                'interpretabilityConsiderations',
                'heuristicSuitabilityScore',
                'heuristicScoreExplanation',
              ],
            },
          },
        },
        required: ['objectiveId', 'objectiveName', 'bestSuitedAlgorithm', 'rankedCandidates'],
      },
    },
    statisticalTechniques: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          techniqueName: { type: Type.STRING },
          purpose: { type: Type.STRING },
          whyItFitsDataset: { type: Type.STRING },
          assumptionsToCheck: { type: Type.ARRAY, items: { type: Type.STRING } },
          causationCaveat: { type: Type.STRING },
          businessValue: { type: Type.STRING },
        },
        required: [
          'techniqueName',
          'purpose',
          'whyItFitsDataset',
          'assumptionsToCheck',
          'causationCaveat',
          'businessValue',
        ],
      },
    },
    businessApplications: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          analysisTitle: { type: Type.STRING },
          businessProblem: { type: Type.STRING },
          managementDecisionSupported: { type: Type.STRING },
          expectedInsightType: { type: Type.STRING },
          potentialBenefit: { type: Type.STRING },
          targetDepartments: { type: Type.ARRAY, items: { type: Type.STRING } },
          limitationsAndRisks: { type: Type.STRING },
          additionalDataNeeded: { type: Type.STRING },
        },
        required: [
          'analysisTitle',
          'businessProblem',
          'managementDecisionSupported',
          'expectedInsightType',
          'potentialBenefit',
          'targetDepartments',
          'limitationsAndRisks',
          'additionalDataNeeded',
        ],
      },
    },
    overallLimitationsAndNextSteps: {
      type: Type.OBJECT,
      properties: {
        keyRisks: { type: Type.ARRAY, items: { type: Type.STRING } },
        experimentalValidationRequired: { type: Type.ARRAY, items: { type: Type.STRING } },
        recommendedImmediateNextSteps: { type: Type.ARRAY, items: { type: Type.STRING } },
      },
      required: [
        'keyRisks',
        'experimentalValidationRequired',
        'recommendedImmediateNextSteps',
      ],
    },
  },
  required: [
    'executiveSummary',
    'datasetContextAssessment',
    'candidateTargets',
    'analyticalObjectives',
    'preprocessingPlan',
    'objectiveRecommendations',
    'statisticalTechniques',
    'businessApplications',
    'overallLimitationsAndNextSteps',
  ],
};

function buildPrivacyConsciousSummary(
  profile: DatasetProfile,
  preferences: AdvisorRequestPreferences
) {
  const excludedSet = new Set(preferences.excludedColumns || []);
  return {
    datasetMetadata: {
      fileName: profile.fileName,
      fileFormat: profile.fileFormat,
      selectedSheet: profile.selectedSheet,
      rowCount: profile.rowCount,
      columnCount: profile.columnCount,
      missingCellCount: profile.missingCellCount,
      missingCellPercentage: profile.missingCellPercentage,
      duplicateRowCount: profile.duplicateRowCount,
      limitationsNote: profile.limitationsNote,
    },
    userPreferences: {
      businessQuestion: preferences.businessQuestion || null,
      selectedTargetColumn: preferences.selectedTargetColumn || null,
      excludedColumns: preferences.excludedColumns || [],
      preferredObjective: preferences.preferredObjective || 'auto',
    },
    columns: profile.columns.map((col) => ({
      name: col.name,
      isExcludedByUser: excludedSet.has(col.name),
      technicalType: col.technicalType,
      semanticType: col.semanticType,
      nonNullCount: col.nonNullCount,
      missingCount: col.missingCount,
      missingPercentage: col.missingPercentage,
      distinctCount: col.distinctCount,
      uniqueRatio: col.uniqueRatio,
      exampleValues: col.exampleValues.slice(0, 3),
      isPotentialIdentifier: col.isPotentialIdentifier,
      identifierReason: col.identifierReason,
      isPotentialTarget: col.isPotentialTarget,
      targetSuitabilityNotes: col.targetSuitabilityNotes,
      isConstantOrNearConstant: col.isConstantOrNearConstant,
      isHighCardinality: col.isHighCardinality,
      qualityWarnings: col.qualityWarnings,
      numericStats: col.numericStats
        ? {
            mean: col.numericStats.mean,
            median: col.numericStats.median,
            min: col.numericStats.min,
            max: col.numericStats.max,
            stdDev: col.numericStats.stdDev,
            q1: col.numericStats.q1,
            q3: col.numericStats.q3,
            iqr: col.numericStats.iqr,
            outlierCount: col.numericStats.outlierCount,
            skewnessNote: col.numericStats.skewnessNote,
          }
        : null,
      categoricalStats: col.categoricalStats
        ? {
            topCategories: col.categoricalStats.topCategories.slice(0, 8),
            otherCount: col.categoricalStats.otherCount,
            isClassImbalanced: col.categoricalStats.isClassImbalanced,
            imbalanceRatio: col.categoricalStats.imbalanceRatio,
          }
        : null,
      dateStats: col.dateStats,
    })),
    qualityFindings: profile.qualityFindings,
    topCorrelations: profile.correlations.slice(0, 15),
  };
}

function validateGeminiReport(data: unknown): GeminiAdvisorReport {
  if (!data || typeof data !== 'object') {
    throw new Error('AI response was not a valid JSON object.');
  }
  const obj = data as Partial<GeminiAdvisorReport>;
  if (
    typeof obj.executiveSummary !== 'string' ||
    !obj.datasetContextAssessment ||
    !Array.isArray(obj.analyticalObjectives) ||
    !Array.isArray(obj.objectiveRecommendations) ||
    !Array.isArray(obj.preprocessingPlan) ||
    !Array.isArray(obj.statisticalTechniques) ||
    !Array.isArray(obj.businessApplications) ||
    !obj.overallLimitationsAndNextSteps
  ) {
    throw new Error('AI response was missing required analytical sections.');
  }
  if (!Array.isArray(obj.candidateTargets)) {
    obj.candidateTargets = [];
  }
  return obj as GeminiAdvisorReport;
}

export class GeminiAdvisorError extends Error {
  status: number;
  code: string;
  retryable: boolean;

  constructor(message: string, status = 500, code = 'GEMINI_ERROR', retryable = false) {
    super(message);
    this.status = status;
    this.code = code;
    this.retryable = retryable;
  }
}

export async function generateGeminiRecommendations(
  profile: DatasetProfile,
  preferences: AdvisorRequestPreferences
): Promise<{ report: GeminiAdvisorReport; modelUsed: string }> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new GeminiAdvisorError(
      'GEMINI_API_KEY is not configured on the server. Configure it in Settings > Secrets (or environment variables) to enable AI recommendations.',
      503,
      'API_KEY_MISSING',
      false
    );
  }

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });

  const summaryPayload = buildPrivacyConsciousSummary(profile, preferences);

  const systemInstruction = `You are a principal data scientist and MBA business analytics advisor.
Analyze the provided structured dataset profile (computed programmatically from the user's real dataset — raw rows are intentionally withheld for privacy) and produce genuinely dataset-specific recommendations.

CRITICAL RULES:
1. Do NOT use a fixed, closed list of algorithms. Dynamically reason from the actual columns, semantic types, row count, missingness, class balance, temporal features, outliers, correlations, and user business question. Propose the exact number of objectives and ranked candidate algorithms that this specific dataset merits.
2. Distinguish technical types from semantic meanings (e.g., numeric customer IDs are identifiers to exclude, NOT continuous predictors).
3. Never claim an untested algorithm is empirically proven to be best. Use phrasing such as "recommended initial candidate based on the dataset profile." Clearly state that heuristicSuitabilityScore (0-100) is a heuristic suitability estimate, NOT an experimentally measured model accuracy.
4. If the dataset is too small (e.g., < 30 rows), lacks a usable target, or has severe quality issues, explicitly explain those limitations rather than forcing unreliable predictive modeling. If no obvious target exists, propose unsupervised, statistical, or exploratory objectives and keep candidateTargets empty or honest.
5. For preprocessing, never recommend deleting columns/rows solely due to any missingness; weigh missingness %, business importance, and temporal ordering (warn against random train/test splits on time-series data).
6. For statistical techniques, verify assumptions first and explicitly note in causationCaveat that correlation alone does not establish causation.
7. For business applications, translate insights into MBA decision-making language without inventing quantified savings, ROI percentages, or model accuracy numbers.`;

  const prompt = `Analyze this business dataset profile and generate the complete structured advisory report:\n\n${JSON.stringify(summaryPayload, null, 2)}`;

  let lastError: unknown = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const response = await ai.models.generateContent({
        model: GEMINI_MODEL,
        contents: prompt,
        config: {
          systemInstruction,
          responseMimeType: 'application/json',
          responseSchema: advisorReportSchema,
          thinkingConfig: {
            thinkingLevel: ThinkingLevel.MEDIUM,
          },
        },
      });

      const rawText = (response.text ?? '').trim();
      if (!rawText) {
        throw new GeminiAdvisorError(
          'Gemini returned an empty response. Please retry.',
          502,
          'EMPTY_RESPONSE',
          true
        );
      }

      let parsed: unknown;
      try {
        parsed = JSON.parse(rawText);
      } catch {
        throw new GeminiAdvisorError(
          'Gemini returned malformed JSON. Please retry the analysis.',
          502,
          'INVALID_JSON',
          true
        );
      }

      const validated = validateGeminiReport(parsed);
      return { report: validated, modelUsed: GEMINI_MODEL };
    } catch (err) {
      lastError = err;
      if (err instanceof GeminiAdvisorError && !err.retryable) {
        throw err;
      }
      const msg = err instanceof Error ? err.message : String(err);
      const isAuthOrQuota =
        msg.includes('403') ||
        msg.includes('PERMISSION_DENIED') ||
        msg.includes('API_KEY_INVALID') ||
        msg.includes('400') ||
        msg.includes('429') ||
        msg.includes('RESOURCE_EXHAUSTED') ||
        msg.includes('404');

      if (isAuthOrQuota) {
        break;
      }
      if (attempt === 0) {
        await new Promise((r) => setTimeout(r, 900));
      }
    }
  }

  if (lastError instanceof GeminiAdvisorError) {
    throw lastError;
  }

  const errMsg = lastError instanceof Error ? lastError.message : String(lastError);
  if (errMsg.includes('API_KEY_INVALID') || errMsg.includes('PERMISSION_DENIED') || errMsg.includes('403')) {
    throw new GeminiAdvisorError(
      'Gemini API key was rejected or lacks permission. Please verify GEMINI_API_KEY in Settings > Secrets.',
      403,
      'API_KEY_INVALID',
      false
    );
  }
  if (errMsg.includes('RESOURCE_EXHAUSTED') || errMsg.includes('429')) {
    throw new GeminiAdvisorError(
      'Gemini API rate limit or quota was exceeded. Wait a moment and retry, or check your API quota.',
      429,
      'RATE_LIMITED',
      true
    );
  }
  if (errMsg.includes('404') || errMsg.includes('NOT_FOUND')) {
    throw new GeminiAdvisorError(
      `Configured Gemini model (${GEMINI_MODEL}) was unavailable. Please retry or check model access.`,
      502,
      'MODEL_UNAVAILABLE',
      true
    );
  }

  throw new GeminiAdvisorError(
    `Failed to generate AI recommendations: ${errMsg}`,
    502,
    'GEMINI_UPSTREAM_ERROR',
    true
  );
}
