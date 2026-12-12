import type {
  CategoricalStats,
  ColumnProfile,
  CorrelationPair,
  DataQualityFinding,
  DatasetProfile,
  DateStats,
  HistogramBin,
  NumericStats,
  SemanticType,
  TechnicalType,
} from '../types/analytics';
import type { ParsedWorkbook } from './datasetParser';

const MISSING_TOKENS = new Set(['', 'na', 'n/a', 'null', 'nan', 'none', 'undefined', '-', '?']);
const BOOLEAN_TRUE = new Set(['true', 'yes', 'y', '1', 't']);
const BOOLEAN_FALSE = new Set(['false', 'no', 'n', '0', 'f']);

const ORDERED_CATEGORY_SETS = [
  ['low', 'medium', 'high'],
  ['low', 'mid', 'high'],
  ['small', 'medium', 'large'],
  ['xs', 's', 'm', 'l', 'xl', 'xxl'],
  ['poor', 'fair', 'good', 'very good', 'excellent'],
  ['bronze', 'silver', 'gold', 'platinum'],
  ['tier 1', 'tier 2', 'tier 3'],
  ['junior', 'mid', 'senior', 'lead'],
  ['never', 'rarely', 'sometimes', 'often', 'always'],
];

function isMissingValue(val: unknown): boolean {
  if (val === null || val === undefined) return true;
  if (typeof val === 'number') return Number.isNaN(val);
  const str = String(val).trim().toLowerCase();
  return MISSING_TOKENS.has(str);
}

function parseStrictNumber(val: unknown): number | null {
  if (typeof val === 'number') {
    return Number.isFinite(val) ? val : null;
  }
  if (typeof val === 'boolean') return null;
  const raw = String(val).trim();
  if (!raw || MISSING_TOKENS.has(raw.toLowerCase())) return null;
  if (/^[+-]?\d+(\.\d+)?([eE][+-]?\d+)?$/.test(raw)) {
    const n = Number(raw);
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

function parseFormattedNumericText(val: unknown): number | null {
  if (typeof val !== 'string') return null;
  const trimmed = val.trim();
  if (!trimmed) return null;
  // Matches currency/comma/percentage numbers like "$1,250.50", "45.2%", "(1,200)"
  const cleaned = trimmed
    .replace(/^[$€£¥₹]\s*/, '')
    .replace(/%$/, '')
    .replace(/,/g, '')
    .replace(/^\((.+)\)$/, '-$1');
  if (/^[+-]?\d+(\.\d+)?$/.test(cleaned)) {
    const n = Number(cleaned);
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

function parseStrictDate(val: unknown): { date: Date; formatSignature: string } | null {
  if (val instanceof Date && !Number.isNaN(val.getTime())) {
    return { date: val, formatSignature: 'date-object' };
  }
  if (typeof val !== 'string') return null;
  const s = val.trim();
  if (s.length < 6 || s.length > 32) return null;
  // Avoid matching plain integers as dates
  if (/^\d+$/.test(s)) return null;

  let formatSignature = 'other';
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) formatSignature = 'YYYY-MM-DD';
  else if (/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}/.test(s)) formatSignature = 'ISO-datetime';
  else if (/^\d{1,2}\/\d{1,2}\/\d{2,4}$/.test(s)) formatSignature = 'M/D/Y';
  else if (/^\d{1,2}-\d{1,2}-\d{2,4}$/.test(s)) formatSignature = 'D-M-Y';
  else if (/^[A-Za-z]{3,9}\s+\d{1,2},?\s+\d{4}$/.test(s)) formatSignature = 'Month-D-Y';
  else return null;

  const parsed = Date.parse(s);
  if (Number.isNaN(parsed)) return null;
  const d = new Date(parsed);
  const year = d.getUTCFullYear();
  if (year < 1900 || year > 2100) return null;
  return { date: d, formatSignature };
}

function quantile(sorted: number[], q: number): number {
  if (sorted.length === 0) return 0;
  const pos = (sorted.length - 1) * q;
  const base = Math.floor(pos);
  const rest = pos - base;
  if (sorted[base + 1] !== undefined) {
    return sorted[base] + rest * (sorted[base + 1] - sorted[base]);
  }
  return sorted[base];
}

function roundNum(n: number, decimals = 4): number {
  const factor = 10 ** decimals;
  return Math.round(n * factor) / factor;
}

function computeNumericStats(values: number[]): NumericStats {
  const sorted = [...values].sort((a, b) => a - b);
  const n = sorted.length;
  const min = sorted[0];
  const max = sorted[n - 1];
  const sum = sorted.reduce((acc, v) => acc + v, 0);
  const mean = sum / n;
  const median = quantile(sorted, 0.5);
  const q1 = quantile(sorted, 0.25);
  const q3 = quantile(sorted, 0.75);
  const iqr = q3 - q1;

  const variance =
    n > 1 ? sorted.reduce((acc, v) => acc + (v - mean) ** 2, 0) / (n - 1) : 0;
  const stdDev = Math.sqrt(variance);

  const outlierLowFence = q1 - 1.5 * iqr;
  const outlierHighFence = q3 + 1.5 * iqr;
  const outlierCount =
    iqr > 0
      ? sorted.filter((v) => v < outlierLowFence || v > outlierHighFence).length
      : 0;

  let skewnessNote = 'Approximately symmetric';
  if (stdDev > 0) {
    const ratio = (mean - median) / stdDev;
    if (ratio > 0.25) skewnessNote = 'Right-skewed (mean > median)';
    else if (ratio < -0.25) skewnessNote = 'Left-skewed (mean < median)';
  }

  // Build up to 8 histogram bins
  const binCount = min === max ? 1 : Math.min(8, Math.max(4, Math.ceil(Math.sqrt(n))));
  const histogram: HistogramBin[] = [];
  if (min === max) {
    histogram.push({
      label: String(roundNum(min, 2)),
      min,
      max,
      count: n,
    });
  } else {
    const width = (max - min) / binCount;
    for (let i = 0; i < binCount; i++) {
      const binMin = min + i * width;
      const binMax = i === binCount - 1 ? max : min + (i + 1) * width;
      histogram.push({
        label: `${roundNum(binMin, 1)}–${roundNum(binMax, 1)}`,
        min: roundNum(binMin, 3),
        max: roundNum(binMax, 3),
        count: 0,
      });
    }
    for (const v of sorted) {
      let idx = Math.floor((v - min) / width);
      if (idx >= binCount) idx = binCount - 1;
      if (idx < 0) idx = 0;
      histogram[idx].count += 1;
    }
  }

  return {
    mean: roundNum(mean),
    median: roundNum(median),
    min: roundNum(min),
    max: roundNum(max),
    stdDev: roundNum(stdDev),
    q1: roundNum(q1),
    q3: roundNum(q3),
    iqr: roundNum(iqr),
    outlierCount,
    outlierLowFence: roundNum(outlierLowFence),
    outlierHighFence: roundNum(outlierHighFence),
    skewnessNote,
    histogram,
  };
}

function detectIdentifier(
  colName: string,
  semanticHint: string,
  distinctCount: number,
  nonNullCount: number,
  uniqueRatio: number,
  stringValues: string[]
): { isId: boolean; reason: string | null } {
  const lower = colName.toLowerCase().trim();
  const nameMatchesId =
    /(^id$|_id$|^id_|id$|uuid|guid|account_no|customer_no|order_no|invoice_no|^sku$|_sku$|^code$|_code$|_key$|^key$|serial|record_no|emp_no|ref_no)/.test(
      lower
    );

  if (nonNullCount === 0) return { isId: false, reason: null };

  if (nameMatchesId && uniqueRatio >= 0.7) {
    return {
      isId: true,
      reason: `Column name "${colName}" matches identifier naming and has ${(uniqueRatio * 100).toFixed(1)}% unique values.`,
    };
  }

  // Generic index columns like "index", "row_num", "sr_no", "unnamed_0"
  const genericIndexName = /^(index|row|row_num|rownum|sl_no|sr_no|unnamed.*|#)$/.test(lower);
  if (genericIndexName && semanticHint === 'integer' && uniqueRatio >= 0.98 && nonNullCount >= 10) {
    return {
      isId: true,
      reason: `Column "${colName}" appears to be a unique sequential row index.`,
    };
  }

  // String tokens with >=98% uniqueness that look like opaque codes (no spaces, mixed digits/letters or UUIDs)
  if (
    nonNullCount >= 20 &&
    uniqueRatio >= 0.98 &&
    (semanticHint === 'text' || semanticHint === 'categorical')
  ) {
    const sample = stringValues.slice(0, 25);
    const looksLikeOpaqueToken = sample.every(
      (s) => !/\s/.test(s) && s.length >= 6 && /\d/.test(s) && /^[A-Za-z0-9_-]+$/.test(s)
    );
    const nameLooksDescriptive = /(name|title|desc|comment|note|tag|review|feedback|address|email)/.test(
      lower
    );
    if (looksLikeOpaqueToken && !nameLooksDescriptive) {
      return {
        isId: true,
        reason: `${distinctCount} of ${nonNullCount} values (${(uniqueRatio * 100).toFixed(1)}%) are unique alphanumeric tokens, suggesting an identifier.`,
      };
    }
  }

  return { isId: false, reason: null };
}

function isGeographicName(colName: string): boolean {
  const lower = colName.toLowerCase();
  return /(country|state|province|city|region|territory|zip|postal|postcode|latitude|longitude|\blat\b|\blon\b|\blng\b|location|address|county|continent)/.test(
    lower
  );
}

function isOrderedCategorySet(distinctValues: string[]): boolean {
  if (distinctValues.length < 2 || distinctValues.length > 10) return false;
  const lowerSet = new Set(distinctValues.map((v) => v.trim().toLowerCase()));
  return ORDERED_CATEGORY_SETS.some((ordered) => {
    const matches = [...lowerSet].filter((v) => ordered.includes(v));
    return matches.length >= 2 && matches.length === lowerSet.size;
  });
}

function computePearsonCorrelation(xs: number[], ys: number[]): number | null {
  if (xs.length < 5 || xs.length !== ys.length) return null;
  const n = xs.length;
  const meanX = xs.reduce((a, b) => a + b, 0) / n;
  const meanY = ys.reduce((a, b) => a + b, 0) / n;

  let num = 0;
  let denX = 0;
  let denY = 0;
  for (let i = 0; i < n; i++) {
    const dx = xs[i] - meanX;
    const dy = ys[i] - meanY;
    num += dx * dy;
    denX += dx * dx;
    denY += dy * dy;
  }
  const den = Math.sqrt(denX * denY);
  if (den === 0) return null;
  return roundNum(num / den, 4);
}

export function profileDataset(parsed: ParsedWorkbook): DatasetProfile {
  const { fileName, fileSizeBytes, fileFormat, sheetNames, selectedSheet, headers, rows } = parsed;
  const rowCount = rows.length;
  const columnCount = headers.length;
  const totalCells = rowCount * columnCount;

  // Duplicate row count
  const seenRowSignatures = new Set<string>();
  let duplicateRowCount = 0;
  for (const row of rows) {
    const sig = headers
      .map((h) => (isMissingValue(row[h]) ? '__NULL__' : String(row[h]).trim()))
      .join('\u0001');
    if (seenRowSignatures.has(sig)) {
      duplicateRowCount += 1;
    } else {
      seenRowSignatures.add(sig);
    }
  }

  let missingCellCount = 0;
  const columns: ColumnProfile[] = [];
  const qualityFindings: DataQualityFinding[] = [];
  const numericValuesByColumn = new Map<string, (number | null)[]>();

  if (duplicateRowCount > 0) {
    qualityFindings.push({
      id: 'dup_rows',
      severity: duplicateRowCount / rowCount > 0.05 ? 'high' : 'medium',
      category: 'verified',
      title: 'Duplicate rows detected',
      column: null,
      description: `${duplicateRowCount} exact duplicate row${duplicateRowCount === 1 ? '' : 's'} found across ${rowCount} total rows (${((duplicateRowCount / rowCount) * 100).toFixed(1)}%).`,
      affectedCount: duplicateRowCount,
      suggestedAction:
        'Verify whether duplicates represent valid repeated events/transactions or data ingestion errors before deduplicating.',
    });
  }

  if (rowCount < 30) {
    qualityFindings.push({
      id: 'small_sample_size',
      severity: 'high',
      category: 'verified',
      title: 'Small sample size limits predictive modeling',
      column: null,
      description: `The dataset has only ${rowCount} rows. Most supervised machine learning models and parametric statistical tests have low statistical power and high overfitting risk on fewer than 30–50 observations.`,
      affectedCount: rowCount,
      suggestedAction:
        'Prioritize exploratory data analysis, descriptive statistics, simple baseline models with cross-validation, or gather additional observations.',
    });
  }

  for (const colName of headers) {
    const rawValues = rows.map((r) => r[colName]);
    const nonNullRaw = rawValues.filter((v) => !isMissingValue(v));
    const nonNullCount = nonNullRaw.length;
    const missingCount = rowCount - nonNullCount;
    missingCellCount += missingCount;
    const missingPercentage = rowCount > 0 ? roundNum((missingCount / rowCount) * 100, 2) : 0;

    const stringValues = nonNullRaw.map((v) => String(v).trim());
    const distinctMap = new Map<string, number>();
    for (const s of stringValues) {
      distinctMap.set(s, (distinctMap.get(s) || 0) + 1);
    }
    const distinctCount = distinctMap.size;
    const uniqueRatio = nonNullCount > 0 ? roundNum(distinctCount / nonNullCount, 4) : 0;
    const exampleValues = [...distinctMap.keys()].slice(0, 5).map((v) => (v.length > 60 ? v.slice(0, 57) + '...' : v));

    // Type probing
    const strictNums: (number | null)[] = rawValues.map((v) =>
      isMissingValue(v) ? null : parseStrictNumber(v)
    );
    const validStrictNums = strictNums.filter((v): v is number => v !== null);
    const formattedNums = nonNullRaw
      .map((v) => parseFormattedNumericText(v))
      .filter((v): v is number => v !== null);
    const boolMatches = nonNullRaw.filter((v) => {
      if (typeof v === 'boolean') return true;
      const lower = String(v).trim().toLowerCase();
      return BOOLEAN_TRUE.has(lower) || BOOLEAN_FALSE.has(lower);
    });
    const dateMatches = nonNullRaw
      .map((v) => parseStrictDate(v))
      .filter((d): d is { date: Date; formatSignature: string } => d !== null);

    let technicalType: TechnicalType = 'empty';
    let semanticType: SemanticType = 'empty';
    let numericStats: NumericStats | null = null;
    let categoricalStats: CategoricalStats | null = null;
    let dateStats: DateStats | null = null;
    const qualityWarnings: string[] = [];

    if (nonNullCount === 0) {
      technicalType = 'empty';
      semanticType = 'empty';
      qualityWarnings.push('Column contains 100% missing values.');
    } else {
      const numRatio = validStrictNums.length / nonNullCount;
      const formattedNumRatio = formattedNums.length / nonNullCount;
      const boolRatio = boolMatches.length / nonNullCount;
      const dateRatio = dateMatches.length / nonNullCount;

      if (boolRatio === 1 && distinctCount <= 2) {
        technicalType = 'boolean';
        semanticType = 'boolean';
      } else if (numRatio >= 0.9) {
        technicalType = numRatio === 1 ? 'number' : 'mixed';
        const allIntegers = validStrictNums.every((n) => Number.isInteger(n));
        semanticType = allIntegers ? 'integer' : 'float';
        if (numRatio < 1) {
          const nonNumericCount = nonNullCount - validStrictNums.length;
          qualityWarnings.push(
            `${nonNumericCount} non-numeric string value(s) mixed into a numeric column.`
          );
          qualityFindings.push({
            id: `mixed_type_${colName}`,
            severity: 'medium',
            category: 'verified',
            title: `Mixed data types in "${colName}"`,
            column: colName,
            description: `${nonNumericCount} non-numeric value(s) detected alongside ${validStrictNums.length} numeric entries.`,
            affectedCount: nonNumericCount,
            suggestedAction: `Inspect and clean or coerce non-numeric entries in "${colName}" before modeling.`,
          });
        }
        numericStats = computeNumericStats(validStrictNums);
        numericValuesByColumn.set(colName, strictNums);
      } else if (formattedNumRatio >= 0.9) {
        technicalType = 'string';
        semanticType = 'numeric_text';
        numericStats = computeNumericStats(formattedNums);
        qualityWarnings.push('Numeric values stored as formatted text (e.g., currency symbols, commas, or %).');
        qualityFindings.push({
          id: `numeric_text_${colName}`,
          severity: 'medium',
          category: 'verified',
          title: `Numeric values stored as text in "${colName}"`,
          column: colName,
          description: `"${colName}" contains formatted numbers (currency, commas, or percentages) stored as text.`,
          affectedCount: formattedNums.length,
          suggestedAction: `Strip formatting symbols and parse "${colName}" as a numeric type during preprocessing.`,
        });
      } else if (dateRatio >= 0.85) {
        technicalType = dateRatio === 1 ? 'date' : 'mixed';
        semanticType = 'date';
        const sortedDates = [...dateMatches].sort((a, b) => a.date.getTime() - b.date.getTime());
        const minDate = sortedDates[0].date.toISOString().split('T')[0];
        const maxDate = sortedDates[sortedDates.length - 1].date.toISOString().split('T')[0];
        const spanDays = Math.round(
          (sortedDates[sortedDates.length - 1].date.getTime() - sortedDates[0].date.getTime()) /
            (1000 * 60 * 60 * 24)
        );
        const sigCounts = new Map<string, number>();
        for (const d of dateMatches) {
          sigCounts.set(d.formatSignature, (sigCounts.get(d.formatSignature) || 0) + 1);
        }
        const dominantCount = Math.max(...sigCounts.values());
        const inconsistentFormatCount = dateMatches.length - dominantCount + (nonNullCount - dateMatches.length);
        dateStats = { minDate, maxDate, spanDays, inconsistentFormatCount };
        if (inconsistentFormatCount > 0) {
          qualityWarnings.push(`${inconsistentFormatCount} value(s) have inconsistent or unparseable date formats.`);
          qualityFindings.push({
            id: `date_inconsistent_${colName}`,
            severity: 'medium',
            category: 'verified',
            title: `Inconsistent date formats in "${colName}"`,
            column: colName,
            description: `${inconsistentFormatCount} entry/entries deviate from the dominant date format.`,
            affectedCount: inconsistentFormatCount,
            suggestedAction: `Standardize "${colName}" to ISO-8601 (YYYY-MM-DD) before extracting time features or ordering.`,
          });
        }
      } else {
        technicalType = 'string';
        const avgLen =
          stringValues.reduce((acc, s) => acc + s.length, 0) / Math.max(1, stringValues.length);
        if (isGeographicName(colName) && distinctCount <= 200) {
          semanticType = 'geographic';
        } else if (isOrderedCategorySet([...distinctMap.keys()])) {
          semanticType = 'ordered_category';
        } else if (avgLen > 35 || (uniqueRatio > 0.6 && distinctCount > 25)) {
          semanticType = 'text';
        } else {
          semanticType = 'categorical';
        }
      }
    }

    // Identifier detection
    const idCheck = detectIdentifier(
      colName,
      semanticType,
      distinctCount,
      nonNullCount,
      uniqueRatio,
      stringValues
    );
    if (idCheck.isId) {
      semanticType = 'identifier';
      qualityWarnings.push('Potential identifier column (exclude as a direct predictive feature).');
      // Check for duplicate identifiers when name clearly looks like an ID
      if (nonNullCount > distinctCount && /(^id$|_id$|id$)/i.test(colName)) {
        const dupIdCount = nonNullCount - distinctCount;
        qualityWarnings.push(`${dupIdCount} repeated identifier value(s) detected.`);
        qualityFindings.push({
          id: `dup_id_${colName}`,
          severity: 'low',
          category: 'investigation',
          title: `Repeated values in identifier-like column "${colName}"`,
          column: colName,
          description: `"${colName}" has ${dupIdCount} repeated value(s). Verify whether this is a transactional foreign key (e.g., customer ID across multiple orders) or duplicate records.`,
          affectedCount: dupIdCount,
          suggestedAction: `Confirm entity granularity (row per transaction vs. row per entity) before grouping or deduplicating.`,
        });
      }
    }

    // Categorical frequencies & class imbalance
    if (
      semanticType === 'categorical' ||
      semanticType === 'boolean' ||
      semanticType === 'geographic' ||
      semanticType === 'ordered_category'
    ) {
      const sortedCats = [...distinctMap.entries()].sort((a, b) => b[1] - a[1]);
      const topCategories = sortedCats.slice(0, 10).map(([value, count]) => ({
        value,
        count,
        percentage: roundNum((count / nonNullCount) * 100, 2),
      }));
      const topShownCount = topCategories.reduce((acc, c) => acc + c.count, 0);
      const otherCount = Math.max(0, nonNullCount - topShownCount);

      let isClassImbalanced = false;
      let imbalanceRatio: number | null = null;
      if (sortedCats.length >= 2 && sortedCats.length <= 10) {
        const majority = sortedCats[0][1];
        const minority = sortedCats[sortedCats.length - 1][1];
        imbalanceRatio = minority > 0 ? roundNum(majority / minority, 2) : null;
        if (imbalanceRatio !== null && imbalanceRatio >= 3) {
          isClassImbalanced = true;
          qualityWarnings.push(
            `Class imbalance (${imbalanceRatio}:1 majority-to-minority ratio) if used as a classification target.`
          );
        }
      }

      categoricalStats = {
        topCategories,
        otherCount,
        isClassImbalanced,
        imbalanceRatio,
      };
    }

    // Constant or near-constant check
    const maxFreq = distinctMap.size > 0 ? Math.max(...distinctMap.values()) : 0;
    const isConstantOrNearConstant =
      nonNullCount > 0 && (distinctCount <= 1 || (nonNullCount >= 10 && maxFreq / nonNullCount >= 0.98));

    if (isConstantOrNearConstant && nonNullCount > 0) {
      qualityWarnings.push(
        distinctCount === 1
          ? 'Constant column (only 1 distinct value); provides zero predictive variance.'
          : 'Near-constant column (>=98% identical values).'
      );
      qualityFindings.push({
        id: `constant_${colName}`,
        severity: 'medium',
        category: 'verified',
        title: `Constant or near-constant column "${colName}"`,
        column: colName,
        description:
          distinctCount === 1
            ? `"${colName}" has only 1 distinct value across ${nonNullCount} non-null rows.`
            : `"${colName}" is dominated (>=98%) by a single value.`,
        affectedCount: nonNullCount,
        suggestedAction: `Consider excluding "${colName}" from predictive models unless rare cases hold special business significance.`,
      });
    }

    // High cardinality check
    const isHighCardinality =
      !idCheck.isId &&
      (semanticType === 'categorical' || semanticType === 'geographic' || semanticType === 'text') &&
      distinctCount > 30 &&
      uniqueRatio > 0.4;

    if (isHighCardinality) {
      qualityWarnings.push(
        `High cardinality (${distinctCount} distinct values); avoid naive one-hot encoding.`
      );
      qualityFindings.push({
        id: `high_card_${colName}`,
        severity: 'low',
        category: 'investigation',
        title: `High cardinality in "${colName}"`,
        column: colName,
        description: `"${colName}" has ${distinctCount} distinct values (${(uniqueRatio * 100).toFixed(1)}% unique). One-hot encoding would create excessive sparse dimensions.`,
        affectedCount: distinctCount,
        suggestedAction: `Use target encoding, frequency encoding, category consolidation (top-N + "Other"), or text embeddings if relevant.`,
      });
    }

    // Missing value findings
    if (missingCount > 0) {
      qualityWarnings.push(
        `${missingCount} missing value(s) (${missingPercentage}%).`
      );
      qualityFindings.push({
        id: `missing_${colName}`,
        severity: missingPercentage >= 30 ? 'high' : missingPercentage >= 5 ? 'medium' : 'low',
        category: 'verified',
        title: `Missing values in "${colName}"`,
        column: colName,
        description: `${missingCount} of ${rowCount} rows (${missingPercentage}%) are missing in "${colName}".`,
        affectedCount: missingCount,
        suggestedAction:
          missingPercentage > 60
            ? `Evaluate business criticality before deciding between dropping "${colName}", creating a missingness indicator, or domain-informed imputation.`
            : semanticType === 'integer' || semanticType === 'float' || semanticType === 'numeric_text'
              ? `Consider median/mean imputation (prefer median if skewed) plus a missingness indicator flag.`
              : `Consider mode imputation or an explicit "Missing" category depending on whether missingness is informative.`,
      });
    }

    // Outlier investigation (never assume outliers are errors!)
    if (numericStats && numericStats.outlierCount > 0 && !idCheck.isId) {
      qualityWarnings.push(
        `${numericStats.outlierCount} statistical outlier(s) outside Tukey IQR fences (may be legitimate extreme observations).`
      );
      qualityFindings.push({
        id: `outliers_${colName}`,
        severity: 'low',
        category: 'investigation',
        title: `Potential outliers in "${colName}" (requires domain check)`,
        column: colName,
        description: `${numericStats.outlierCount} observation(s) fall outside [${numericStats.outlierLowFence}, ${numericStats.outlierHighFence}]. Note: Outliers may represent legitimate high-value transactions or VIP customers rather than data errors.`,
        affectedCount: numericStats.outlierCount,
        suggestedAction: `Inspect extreme rows before capping/removing. Consider robust scaling, log transforms, or tree-based models if legitimate extremes carry business signal.`,
      });
    }

    // Target suitability assessment
    let isPotentialTarget = false;
    let targetSuitabilityNotes = '';
    if (idCheck.isId) {
      targetSuitabilityNotes = 'Not suitable as target (behaves as an identifier).';
    } else if (isConstantOrNearConstant || semanticType === 'empty') {
      targetSuitabilityNotes = 'Not suitable as target (no meaningful variation).';
    } else if (semanticType === 'date') {
      targetSuitabilityNotes = 'Temporal index column for forecasting/trend ordering rather than a target.';
    } else if (semanticType === 'text') {
      targetSuitabilityNotes = 'Unstructured text; unsuitable as a standard tabular target without NLP labeling.';
    } else if (
      (semanticType === 'integer' || semanticType === 'float' || semanticType === 'numeric_text') &&
      distinctCount >= 5
    ) {
      isPotentialTarget = true;
      targetSuitabilityNotes = 'Strong candidate continuous target for regression or forecasting.';
    } else if (
      (semanticType === 'categorical' ||
        semanticType === 'boolean' ||
        semanticType === 'ordered_category' ||
        semanticType === 'integer') &&
      distinctCount >= 2 &&
      distinctCount <= 12
    ) {
      isPotentialTarget = true;
      targetSuitabilityNotes =
        distinctCount === 2
          ? 'Strong candidate binary classification target.'
          : `Candidate multiclass classification target (${distinctCount} classes).`;
    } else {
      targetSuitabilityNotes = 'Better suited as a predictor or grouping attribute.';
    }

    columns.push({
      name: colName,
      technicalType,
      semanticType,
      nonNullCount,
      missingCount,
      missingPercentage,
      distinctCount,
      uniqueRatio,
      exampleValues,
      isPotentialIdentifier: idCheck.isId,
      identifierReason: idCheck.reason,
      isPotentialTarget,
      targetSuitabilityNotes,
      isConstantOrNearConstant,
      isHighCardinality,
      qualityWarnings,
      numericStats,
      categoricalStats,
      dateStats,
    });
  }

  // Pairwise Pearson correlations for non-identifier numeric columns
  const correlations: CorrelationPair[] = [];
  const numericCols = columns.filter(
    (c) =>
      !c.isPotentialIdentifier &&
      !c.isConstantOrNearConstant &&
      (c.semanticType === 'integer' || c.semanticType === 'float') &&
      numericValuesByColumn.has(c.name)
  );

  for (let i = 0; i < numericCols.length; i++) {
    for (let j = i + 1; j < numericCols.length; j++) {
      const colA = numericCols[i].name;
      const colB = numericCols[j].name;
      const arrA = numericValuesByColumn.get(colA)!;
      const arrB = numericValuesByColumn.get(colB)!;
      const pairedX: number[] = [];
      const pairedY: number[] = [];
      for (let r = 0; r < rowCount; r++) {
        if (arrA[r] !== null && arrB[r] !== null) {
          pairedX.push(arrA[r]!);
          pairedY.push(arrB[r]!);
        }
      }
      const pearsonR = computePearsonCorrelation(pairedX, pairedY);
      if (pearsonR !== null) {
        const absR = Math.abs(pearsonR);
        const strength = absR >= 0.7 ? 'strong' : absR >= 0.4 ? 'moderate' : 'weak';
        correlations.push({ colA, colB, pearsonR, strength });

        if (absR >= 0.98 && pairedX.length >= 10) {
          qualityFindings.push({
            id: `leakage_corr_${colA}_${colB}`,
            severity: 'high',
            category: 'investigation',
            title: `Very high correlation (${pearsonR}) between "${colA}" and "${colB}"`,
            column: `${colA} / ${colB}`,
            description: `Pearson correlation r = ${pearsonR} indicates near-collinearity or potential target leakage if one is derived from the other.`,
            affectedCount: pairedX.length,
            suggestedAction: `Check whether one column is mathematically derived from the other or recorded post-outcome; exclude redundant/leaky features from modeling.`,
          });
        }
      }
    }
  }

  correlations.sort((a, b) => Math.abs(b.pearsonR) - Math.abs(a.pearsonR));

  const missingCellPercentage =
    totalCells > 0 ? roundNum((missingCellCount / totalCells) * 100, 2) : 0;

  const samplePreviewRows = rows.slice(0, 25).map((row) => {
    const cleanRow: Record<string, string | number | boolean | null> = {};
    for (const h of headers) {
      const val = row[h];
      if (val === null || val === undefined) {
        cleanRow[h] = null;
      } else if (typeof val === 'number' || typeof val === 'boolean' || typeof val === 'string') {
        cleanRow[h] = val;
      } else {
        cleanRow[h] = String(val);
      }
    }
    return cleanRow;
  });

  const limitationsNote =
    rowCount < 30
      ? `Dataset contains only ${rowCount} rows; statistical inferences and predictive modeling recommendations carry heightened uncertainty.`
      : null;

  return {
    fileName,
    fileSizeBytes,
    fileFormat,
    sheetNames,
    selectedSheet,
    rowCount,
    columnCount,
    totalCells,
    missingCellCount,
    missingCellPercentage,
    duplicateRowCount,
    columns,
    qualityFindings,
    correlations,
    samplePreviewRows,
    limitationsNote,
  };
}
