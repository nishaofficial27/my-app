# Testing Guide — AI-Powered Data Analytics Advisor

## 1. Automated Unit & Profiling Tests

Run the Vitest suite covering all 10 dataset evaluation scenarios:

```bash
npm test
```

The test suite (`src/lib/datasetProfiler.test.ts`) validates:
1. Numerical business regression dataset & correlation computation.
2. Binary classification target detection & class imbalance ratio calculation.
3. Missing value counts, percentages, and verified quality findings.
4. Semantic type inference (`geographic`, `ordered_category`, `numeric_text`, `integer`).
5. Identifier detection (`customer_id`) in target-free clustering datasets.
6. Time-series date range computation & inconsistent date format flagging.
7. Exact duplicate row detection.
8. Constant and high-cardinality column detection.
9. Small sample size (< 30 rows) limitation warnings.
10. Multi-worksheet Excel `.xlsx` parsing and worksheet switching.

## 2. TypeScript & Firestore Security Rules Checks

```bash
npm run lint
npx eslint firestore.rules
npm run build
```

## 3. Manual End-to-End Verification Checklist (Faculty Demo)

1. **Signed-Out Gate**: Open the deployed URL in a private/incognito window. Confirm the **Continue with Google** login screen appears and dashboard/API endpoints cannot be accessed.
2. **Google Sign-In & Sign-Out**: Sign in with a Google account; confirm profile avatar, name, and email appear, and Sign Out returns to the login screen.
3. **Upload & Dynamic Profiling**: Upload a `.csv` and a multi-sheet `.xlsx` file; switch worksheets and verify row counts, column types, missingness charts, and distributions update accurately.
4. **Gemini API Integration**: Enter an optional business question, click **Generate AI Recommendations**, and verify dynamic objectives, best-suited algorithms, ranked candidates, statistical tests, and MBA insights adapt to the uploaded dataset.
5. **Report Export & History**: Download PDF, CSV, and HTML reports, verify they open cleanly, and confirm saved summaries appear under **Analysis History**.
