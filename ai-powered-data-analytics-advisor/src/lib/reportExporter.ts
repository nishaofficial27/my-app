import { jsPDF } from 'jspdf';
import type { DatasetProfile, GeminiAdvisorReport } from '../types/analytics';

function triggerDownload(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function sanitizeBaseName(fileName: string): string {
  return fileName.replace(/\.[^.]+$/, '').replace(/[^a-zA-Z0-9_-]+/g, '_') || 'dataset';
}

function escapeCsvCell(val: unknown): string {
  const str = String(val ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportReportToCsv(
  profile: DatasetProfile,
  report: GeminiAdvisorReport | null
) {
  const lines: string[] = [];

  lines.push('SECTION: DATASET OVERVIEW');
  lines.push('Metric,Value');
  lines.push(`File Name,${escapeCsvCell(profile.fileName)}`);
  lines.push(`Worksheet,${escapeCsvCell(profile.selectedSheet || 'N/A')}`);
  lines.push(`Rows,${profile.rowCount}`);
  lines.push(`Columns,${profile.columnCount}`);
  lines.push(`Missing Cells,${profile.missingCellCount} (${profile.missingCellPercentage}%)`);
  lines.push(`Duplicate Rows,${profile.duplicateRowCount}`);
  lines.push('');

  lines.push('SECTION: COLUMN PROFILE');
  lines.push(
    'Column Name,Semantic Type,Technical Type,Non-Null Count,Missing Count,Missing %,Distinct Count,Unique Ratio,Potential Identifier,Potential Target,Warnings'
  );
  for (const col of profile.columns) {
    lines.push(
      [
        col.name,
        col.semanticType,
        col.technicalType,
        col.nonNullCount,
        col.missingCount,
        col.missingPercentage,
        col.distinctCount,
        col.uniqueRatio,
        col.isPotentialIdentifier ? 'Yes' : 'No',
        col.isPotentialTarget ? 'Yes' : 'No',
        col.qualityWarnings.join(' | '),
      ]
        .map(escapeCsvCell)
        .join(',')
    );
  }
  lines.push('');

  if (report) {
    lines.push('SECTION: RANKED ALGORITHM RECOMMENDATIONS');
    lines.push(
      'Objective,Rank,Algorithm,Heuristic Suitability (0-100),Task Addressed,Why It Suits Dataset,Evaluation Metrics,Limitations'
    );
    for (const objRec of report.objectiveRecommendations) {
      for (const cand of objRec.rankedCandidates) {
        lines.push(
          [
            objRec.objectiveName,
            cand.rank,
            cand.algorithmName,
            cand.heuristicSuitabilityScore,
            cand.taskAddressed,
            cand.whySuitsDataset,
            cand.evaluationMetrics.join('; '),
            cand.limitationsAndAssumptions.join('; '),
          ]
            .map(escapeCsvCell)
            .join(',')
        );
      }
    }
    lines.push('');

    lines.push('SECTION: PREPROCESSING PLAN');
    lines.push('Step,Priority,Target Scope,Issue Detected,Recommended Treatment,Rationale');
    for (const step of report.preprocessingPlan) {
      lines.push(
        [
          step.stepOrder,
          step.priority,
          step.targetScope,
          step.issueDetected,
          step.recommendedTreatment,
          step.rationale,
        ]
          .map(escapeCsvCell)
          .join(',')
      );
    }
  }

  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  triggerDownload(blob, `${sanitizeBaseName(profile.fileName)}_advisory_report.csv`);
}

export function exportReportToPdf(
  profile: DatasetProfile,
  report: GeminiAdvisorReport | null
) {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 44;
  const maxWidth = pageWidth - margin * 2;
  let y = 52;

  const ensureSpace = (needed = 40) => {
    if (y + needed > pageHeight - 48) {
      doc.addPage();
      y = 52;
    }
  };

  const addHeading = (text: string, size = 14) => {
    ensureSpace(32);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(size);
    doc.setTextColor(15, 23, 42);
    doc.text(text, margin, y);
    y += size + 8;
  };

  const addParagraph = (text: string, size = 10, bold = false) => {
    doc.setFont('helvetica', bold ? 'bold' : 'normal');
    doc.setFontSize(size);
    doc.setTextColor(51, 65, 85);
    const wrapped = doc.splitTextToSize(text, maxWidth) as string[];
    for (const line of wrapped) {
      ensureSpace(16);
      doc.text(line, margin, y);
      y += size + 4;
    }
    y += 4;
  };

  addHeading('AI-Powered Data Analytics Advisor — Executive Report', 16);
  addParagraph(
    `Dataset: ${profile.fileName}${profile.selectedSheet ? ` (Sheet: ${profile.selectedSheet})` : ''} | Rows: ${profile.rowCount} | Columns: ${profile.columnCount} | Missing Cells: ${profile.missingCellCount} (${profile.missingCellPercentage}%) | Duplicate Rows: ${profile.duplicateRowCount}`,
    10
  );

  addHeading('1. Column-by-Column Profile', 13);
  for (const col of profile.columns) {
    addParagraph(
      `• ${col.name} [${col.semanticType} / ${col.technicalType}]: ${col.nonNullCount} non-null, ${col.missingPercentage}% missing, ${col.distinctCount} distinct. ${col.isPotentialIdentifier ? 'Identifier candidate.' : col.targetSuitabilityNotes}`,
      9
    );
  }

  addHeading('2. Data Quality Findings', 13);
  if (profile.qualityFindings.length === 0) {
    addParagraph('No missing values, duplicates, or structural quality warnings detected.', 10);
  } else {
    for (const f of profile.qualityFindings) {
      addParagraph(
        `• [${f.severity.toUpperCase()} · ${f.category}] ${f.title}: ${f.description} Action: ${f.suggestedAction}`,
        9
      );
    }
  }

  if (report) {
    addHeading('3. Executive Summary & Readiness', 13);
    addParagraph(report.executiveSummary, 10);
    addParagraph(
      `Domain: ${report.datasetContextAssessment.domainGuess} | Readiness: ${report.datasetContextAssessment.dataReadinessLevel}`,
      9,
      true
    );

    addHeading('4. Preprocessing Plan', 13);
    for (const step of report.preprocessingPlan) {
      addParagraph(
        `${step.stepOrder}. [${step.priority.toUpperCase()}] ${step.recommendedTreatment} (${step.targetScope}): ${step.rationale} Leakage note: ${step.leakagePreventionNote}`,
        9
      );
    }

    addHeading('5. Analytical Objectives & Candidate Targets', 13);
    for (const obj of report.analyticalObjectives) {
      addParagraph(
        `• ${obj.objectiveName} (${obj.priority}): ${obj.whyRelevant} Target: ${obj.targetVariable || 'Target-free'}.`,
        9
      );
    }

    addHeading('6. Best-Suited & Ranked Algorithms by Objective', 13);
    for (const objRec of report.objectiveRecommendations) {
      addParagraph(
        `Objective: ${objRec.objectiveName} — First Choice: ${objRec.bestSuitedAlgorithm.algorithmName}`,
        10,
        true
      );
      addParagraph(
        `Rationale: ${objRec.bestSuitedAlgorithm.whyBestStartingPoint} Validation: ${objRec.bestSuitedAlgorithm.validationStrategy}`,
        9
      );
      for (const cand of objRec.rankedCandidates) {
        addParagraph(
          `   Rank #${cand.rank}: ${cand.algorithmName} (Heuristic Score: ${cand.heuristicSuitabilityScore}/100) — ${cand.whySuitsDataset}`,
          9
        );
      }
    }

    addHeading('7. Statistical & Analytical Techniques', 13);
    for (const tech of report.statisticalTechniques) {
      addParagraph(
        `• ${tech.techniqueName}: ${tech.purpose} Fit: ${tech.whyItFitsDataset} Caveat: ${tech.causationCaveat}`,
        9
      );
    }

    addHeading('8. Business Applications, Outcomes & Limitations', 13);
    for (const app of report.businessApplications) {
      addParagraph(
        `• ${app.analysisTitle} (${app.targetDepartments.join(', ')}): ${app.businessProblem} Decision: ${app.managementDecisionSupported} Risks: ${app.limitationsAndRisks}`,
        9
      );
    }

    addHeading('9. Key Risks & Next Steps', 13);
    for (const step of report.overallLimitationsAndNextSteps.recommendedImmediateNextSteps) {
      addParagraph(`• ${step}`, 9);
    }
  }

  doc.save(`${sanitizeBaseName(profile.fileName)}_advisory_report.pdf`);
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function exportReportToHtml(
  profile: DatasetProfile,
  report: GeminiAdvisorReport | null
) {
  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>Analytics Advisory Report — ${escapeHtml(profile.fileName)}</title>
<style>
  body { font-family: system-ui, -apple-system, sans-serif; color: #0f172a; max-width: 960px; margin: 40px auto; padding: 0 24px; line-height: 1.55; }
  h1, h2, h3 { color: #0f172a; }
  h2 { border-bottom: 1px solid #cbd5e1; padding-bottom: 6px; margin-top: 32px; }
  table { width: 100%; border-collapse: collapse; margin: 16px 0; font-size: 13px; }
  th, td { border: 1px solid #cbd5e1; padding: 8px 10px; text-align: left; }
  th { background: #f1f5f9; }
  .meta { color: #475569; font-size: 14px; }
  .card { border: 1px solid #cbd5e1; border-radius: 8px; padding: 14px 16px; margin: 12px 0; }
</style>
</head>
<body>
  <h1>AI-Powered Data Analytics Advisor — Report</h1>
  <p class="meta">Dataset: <strong>${escapeHtml(profile.fileName)}</strong> · Rows: ${profile.rowCount} · Columns: ${profile.columnCount} · Missing Cells: ${profile.missingCellCount} (${profile.missingCellPercentage}%) · Duplicate Rows: ${profile.duplicateRowCount}</p>

  <h2>Column Profile</h2>
  <table>
    <thead><tr><th>Column</th><th>Semantic Type</th><th>Missing %</th><th>Distinct</th><th>Role / Suitability</th></tr></thead>
    <tbody>
      ${profile.columns
        .map(
          (c) =>
            `<tr><td>${escapeHtml(c.name)}</td><td>${escapeHtml(c.semanticType)}</td><td>${c.missingPercentage}%</td><td>${c.distinctCount}</td><td>${escapeHtml(c.isPotentialIdentifier ? 'Identifier' : c.targetSuitabilityNotes)}</td></tr>`
        )
        .join('')}
    </tbody>
  </table>

  ${
    report
      ? `
  <h2>Executive Summary</h2>
  <p>${escapeHtml(report.executiveSummary)}</p>

  <h2>Best-Suited & Ranked Algorithms</h2>
  ${report.objectiveRecommendations
    .map(
      (obj) => `
    <div class="card">
      <h3>${escapeHtml(obj.objectiveName)}</h3>
      <p><strong>First Choice:</strong> ${escapeHtml(obj.bestSuitedAlgorithm.algorithmName)} — ${escapeHtml(obj.bestSuitedAlgorithm.whyBestStartingPoint)}</p>
      <ul>
        ${obj.rankedCandidates
          .map(
            (cand) =>
              `<li><strong>#${cand.rank} ${escapeHtml(cand.algorithmName)}</strong> (Heuristic Score: ${cand.heuristicSuitabilityScore}/100): ${escapeHtml(cand.whySuitsDataset)}</li>`
          )
          .join('')}
      </ul>
    </div>`
    )
    .join('')}

  <h2>Business Applications & Limitations</h2>
  ${report.businessApplications
    .map(
      (app) => `
    <div class="card">
      <h3>${escapeHtml(app.analysisTitle)}</h3>
      <p><strong>Problem:</strong> ${escapeHtml(app.businessProblem)}</p>
      <p><strong>Decision Supported:</strong> ${escapeHtml(app.managementDecisionSupported)}</p>
      <p><strong>Limitations:</strong> ${escapeHtml(app.limitationsAndRisks)}</p>
    </div>`
    )
    .join('')}
  `
      : '<p><em>AI advisory section was not generated before exporting.</em></p>'
  }
</body>
</html>`;

  const blob = new Blob([html], { type: 'text/html;charset=utf-8;' });
  triggerDownload(blob, `${sanitizeBaseName(profile.fileName)}_advisory_report.html`);
}
