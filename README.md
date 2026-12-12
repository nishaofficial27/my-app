# AI-Powered Data Analytics Advisor

An executive business analytics web application built for **MBA Entrepreneurship and Innovation — Marks Improvement Exercise II**. Users authenticate with Google via Firebase Authentication, upload any CSV or multi-sheet Excel dataset, receive instant programmatic statistical & data-quality profiling, and invoke the **Gemini API** (server-side) to dynamically recommend ranked machine learning algorithms, optimal first-choice models per objective, statistical techniques, and MBA-ready business insights.

---

## Key Features

- **Mandatory Firebase Google Sign-In**: Protected dashboard and API routes require verified Firebase Google Authentication (`signInWithPopup` + server-side `firebase-admin` `verifyIdToken`).
- **CSV & Excel Multi-Worksheet Upload**: Supports `.csv`, `.xlsx`, and `.xls` up to 15 MB with drag-and-drop, worksheet switcher, empty/corrupt file validation, and live row preview.
- **Automatic Statistical & Semantic Profiling**:
  - Infers semantic types (`integer`, `float`, `categorical`, `boolean`, `date`, `text`, `identifier`, `geographic`, `ordered_category`, `numeric_text`) and distinguishes technical storage types from semantic roles.
  - Computes mean, median, min, max, standard deviation, quartiles, IQR, Tukey outlier fences, category frequencies, class imbalance ratios, date spans, duplicate rows, constant/high-cardinality flags, and pairwise Pearson correlations.
  - Separates **verified structural findings** from **items requiring domain investigation** (never assuming outliers are errors).
- **Dynamic Gemini API Recommendations**:
  - Privacy-conscious summary sent to a protected server endpoint (`/api/analyze`) — raw dataset rows stay in the browser.
  - Structured JSON output (`@google/genai` with `responseSchema`) generating dataset-specific analytical objectives, candidate target variables, ordered preprocessing steps, objective-by-objective best-suited algorithm selections, unbounded ranked candidate algorithms (with heuristic suitability scores clearly distinguished from empirical metrics), statistical tests (with correlation ≠ causation caveats), and MBA business applications.
- **Exportable Reports & Private History**:
  - Downloadable **PDF**, **CSV**, and printable **HTML** reports generated from actual dataset results.
  - Private per-user analysis summaries saved in **Cloud Firestore** (`/users/{userId}/analyses/{analysisId}`) secured with hardened `firestore.rules`.

---

## Architecture & Tech Stack

- **Frontend**: React 19 + TypeScript + Tailwind CSS v4 + Recharts + Lucide Icons
- **Dataset Parsing**: `papaparse` (CSV) + `xlsx` / SheetJS (XLSX/XLS multi-sheet)
- **Authentication & Persistence**: Firebase Authentication (Google Provider) + Cloud Firestore
- **Backend & AI**: Express (`server.ts`) & Vercel Serverless (`api/analyze.ts`), `firebase-admin` ID token verification, `@google/genai` (`gemini-4-hydrogen`)
- **Testing & Quality**: Vitest (`src/lib/datasetProfiler.test.ts`), TypeScript (`tsc --noEmit`), ESLint Firestore security rules (`@firebase/eslint-plugin-security-rules`)

---

## Environment Variables

Configure these variables in your environment (see `.env.example`):

| Variable | Required | Description |
| --- | --- | --- |
| `GEMINI_API_KEY` | Yes | Server-side Google Gemini API key (never exposed to browser) |
| `APP_URL` | Optional | Hosted application URL |
| `FIREBASE_PROJECT_ID` | Optional | Defaults to `projectId` in `firebase-applet-config.json` |

---

## Local Setup

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

### Verify Tests, Types, and Build

```bash
npm test
npm run lint
npm run build
```

---

## Firebase & Vercel Deployment Guide

1. **Firebase Authorized Domains**:
   - In Firebase Console -> **Authentication -> Settings -> Authorized domains**, ensure both your local/preview domain and your production Vercel domain (`<project>.vercel.app`) are listed.
   - Ensure the **Google** sign-in provider is enabled under **Authentication -> Sign-in method**.
   - Deploy `firestore.rules` using Firebase CLI (`firebase deploy --only firestore:rules`) or AI Studio Firebase integration.
2. **GitHub & Vercel**:
   - Push this repository to GitHub under `ai-powered-data-analytics-advisor`.
   - Import the repository in Vercel (`ai-powered-data-analytics-advisor`).
   - Vercel automatically detects `vercel.json` (Vite build output `dist`, SPA rewrites, and `/api/analyze` serverless endpoint).
   - Add `GEMINI_API_KEY` (and optionally `FIREBASE_PROJECT_ID`) in **Vercel Project Settings -> Environment Variables**, then deploy.
