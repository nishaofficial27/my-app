import { describe, expect, it } from 'vitest';
import * as XLSX from 'xlsx';
import { extractExcelSheet } from './datasetParser';
import { profileDataset } from './datasetProfiler';

describe('Dataset Parser & Automatic Profiler (10 Evaluation Scenarios)', () => {
  it('1. Profiles numerical regression dataset with correlations and target detection', () => {
    const rows = Array.from({ length: 40 }, (_, i) => ({
      ad_spend: 1000 + i * 250,
      store_visits: 200 + i * 45,
      revenue: 5000 + i * 1100,
    }));
    const profile = profileDataset({
      fileName: 'marketing_revenue.csv',
      fileSizeBytes: 2048,
      fileFormat: 'csv',
      sheetNames: [],
      selectedSheet: null,
      headers: ['ad_spend', 'store_visits', 'revenue'],
      rows,
    });

    expect(profile.rowCount).toBe(40);
    expect(profile.columnCount).toBe(3);
    expect(profile.columns[2].isPotentialTarget).toBe(true);
    expect(profile.columns[2].numericStats?.mean).toBeGreaterThan(5000);
    expect(profile.correlations.length).toBeGreaterThan(0);
    expect(profile.correlations[0].strength).toBe('strong');
  });

  it('2. Detects binary classification target and class imbalance', () => {
    const rows = Array.from({ length: 50 }, (_, i) => ({
      tenure_months: i + 1,
      monthly_fee: 49 + (i % 5) * 10,
      churned: i < 5 ? 'Yes' : 'No',
    }));
    const profile = profileDataset({
      fileName: 'churn.csv',
      fileSizeBytes: 1500,
      fileFormat: 'csv',
      sheetNames: [],
      selectedSheet: null,
      headers: ['tenure_months', 'monthly_fee', 'churned'],
      rows,
    });

    const churnCol = profile.columns.find((c) => c.name === 'churned')!;
    expect(churnCol.semanticType).toBe('boolean');
    expect(churnCol.isPotentialTarget).toBe(true);
    expect(churnCol.categoricalStats?.isClassImbalanced).toBe(true);
    expect(churnCol.categoricalStats?.imbalanceRatio).toBe(9);
  });

  it('3. Quantifies missing values accurately and creates verified findings', () => {
    const rows = [
      { sku: 'A1', price: 10, discount: 0.1 },
      { sku: 'A2', price: null, discount: null },
      { sku: 'A3', price: 20, discount: 'NA' },
      { sku: 'A4', price: '', discount: 0.2 },
    ];
    const profile = profileDataset({
      fileName: 'missing_test.csv',
      fileSizeBytes: 400,
      fileFormat: 'csv',
      sheetNames: [],
      selectedSheet: null,
      headers: ['sku', 'price', 'discount'],
      rows,
    });

    expect(profile.missingCellCount).toBe(4);
    const priceCol = profile.columns.find((c) => c.name === 'price')!;
    expect(priceCol.missingCount).toBe(2);
    expect(priceCol.missingPercentage).toBe(50);
    expect(profile.qualityFindings.some((f) => f.id === 'missing_price')).toBe(true);
  });

  it('4. Distinguishes categorical, ordered categorical, geographic, and numeric_text columns', () => {
    const rows = Array.from({ length: 20 }, (_, i) => ({
      region: ['North', 'South', 'East', 'West'][i % 4],
      tier: ['Low', 'Medium', 'High'][i % 3],
      amount_usd: `$${(100 + i * 15).toLocaleString()}.50`,
      units: i + 1,
    }));
    const profile = profileDataset({
      fileName: 'mixed_semantics.csv',
      fileSizeBytes: 1024,
      fileFormat: 'csv',
      sheetNames: [],
      selectedSheet: null,
      headers: ['region', 'tier', 'amount_usd', 'units'],
      rows,
    });

    expect(profile.columns[0].semanticType).toBe('geographic');
    expect(profile.columns[1].semanticType).toBe('ordered_category');
    expect(profile.columns[2].semanticType).toBe('numeric_text');
    expect(profile.columns[3].semanticType).toBe('integer');
  });

  it('5. Identifies customer IDs as identifiers in target-free clustering dataset', () => {
    const rows = Array.from({ length: 35 }, (_, i) => ({
      customer_id: 10000 + i,
      annual_spend: 1200 + (i % 7) * 450,
      order_frequency: 2 + (i % 6),
    }));
    const profile = profileDataset({
      fileName: 'segmentation.csv',
      fileSizeBytes: 1200,
      fileFormat: 'csv',
      sheetNames: [],
      selectedSheet: null,
      headers: ['customer_id', 'annual_spend', 'order_frequency'],
      rows,
    });

    const idCol = profile.columns.find((c) => c.name === 'customer_id')!;
    expect(idCol.isPotentialIdentifier).toBe(true);
    expect(idCol.semanticType).toBe('identifier');
    expect(idCol.isPotentialTarget).toBe(false);
  });

  it('6. Profiles time-series date ranges and inconsistent date formats', () => {
    const rows = Array.from({ length: 30 }, (_, i) => ({
      order_date:
        i === 0
          ? '01/15/2025'
          : `2025-01-${String((i % 28) + 1).padStart(2, '0')}`,
      daily_sales: 500 + i * 20,
    }));
    const profile = profileDataset({
      fileName: 'timeseries.csv',
      fileSizeBytes: 900,
      fileFormat: 'csv',
      sheetNames: [],
      selectedSheet: null,
      headers: ['order_date', 'daily_sales'],
      rows,
    });

    const dateCol = profile.columns.find((c) => c.name === 'order_date')!;
    expect(dateCol.semanticType).toBe('date');
    expect(dateCol.dateStats?.inconsistentFormatCount).toBeGreaterThan(0);
    expect(dateCol.isPotentialTarget).toBe(false);
  });

  it('7. Counts exact duplicate rows', () => {
    const rows = [
      { product: 'Widget', price: 10 },
      { product: 'Widget', price: 10 },
      { product: 'Gadget', price: 25 },
    ];
    const profile = profileDataset({
      fileName: 'duplicates.csv',
      fileSizeBytes: 300,
      fileFormat: 'csv',
      sheetNames: [],
      selectedSheet: null,
      headers: ['product', 'price'],
      rows,
    });

    expect(profile.duplicateRowCount).toBe(1);
    expect(profile.qualityFindings.some((f) => f.id === 'dup_rows')).toBe(true);
  });

  it('8. Flags constant and high-cardinality columns', () => {
    const rows = Array.from({ length: 40 }, (_, i) => ({
      currency: 'USD',
      note_tag: `tag_${i}`,
      score: i * 2,
    }));
    const profile = profileDataset({
      fileName: 'constant_high_card.csv',
      fileSizeBytes: 900,
      fileFormat: 'csv',
      sheetNames: [],
      selectedSheet: null,
      headers: ['currency', 'note_tag', 'score'],
      rows,
    });

    expect(profile.columns[0].isConstantOrNearConstant).toBe(true);
    expect(profile.columns[1].isHighCardinality).toBe(true);
  });

  it('9. Warns on small datasets (< 30 rows)', () => {
    const rows = Array.from({ length: 10 }, (_, i) => ({
      x: i + 1,
      y: (i + 1) * 3,
    }));
    const profile = profileDataset({
      fileName: 'tiny.csv',
      fileSizeBytes: 150,
      fileFormat: 'csv',
      sheetNames: [],
      selectedSheet: null,
      headers: ['x', 'y'],
      rows,
    });

    expect(profile.limitationsNote).toBeTruthy();
    expect(profile.qualityFindings.some((f) => f.id === 'small_sample_size')).toBe(true);
  });

  it('10. Parses multi-worksheet Excel workbooks and switches worksheets accurately', () => {
    const wb = XLSX.utils.book_new();
    const sheet1 = XLSX.utils.json_to_sheet([
      { month: 'Jan', revenue: 1000 },
      { month: 'Feb', revenue: 1200 },
    ]);
    const sheet2 = XLSX.utils.json_to_sheet([
      { customer: 'Acme', segment: 'Enterprise', spend: 9500 },
      { customer: 'Beta', segment: 'SMB', spend: 1200 },
    ]);
    XLSX.utils.book_append_sheet(wb, sheet1, 'Sales_Q1');
    XLSX.utils.book_append_sheet(wb, sheet2, 'Accounts');

    const parsedSheet2 = extractExcelSheet(wb, 'Accounts', 'multi.xlsx', 4096, 'xlsx');
    const profile = profileDataset(parsedSheet2);

    expect(profile.sheetNames).toEqual(['Sales_Q1', 'Accounts']);
    expect(profile.selectedSheet).toBe('Accounts');
    expect(profile.columnCount).toBe(3);
    expect(profile.columns.map((c) => c.name)).toEqual(['customer', 'segment', 'spend']);
  });
});
