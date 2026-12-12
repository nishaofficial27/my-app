import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import express, { type Request, type Response } from 'express';
import { getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth as getAdminAuth } from 'firebase-admin/auth';
import {
  GeminiAdvisorError,
  generateGeminiRecommendations,
} from './src/server/geminiAdvisor.ts';
import type { AdvisorRequestPreferences, DatasetProfile } from './src/types/analytics.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function loadFirebaseProjectId(): string | undefined {
  if (process.env.FIREBASE_PROJECT_ID) {
    return process.env.FIREBASE_PROJECT_ID;
  }
  const configPath = path.resolve(__dirname, 'firebase-applet-config.json');
  if (fs.existsSync(configPath)) {
    try {
      const raw = JSON.parse(fs.readFileSync(configPath, 'utf-8'));
      if (raw && typeof raw.projectId === 'string' && raw.projectId !== 'remixed-project-id') {
        return raw.projectId;
      }
    } catch {
      return undefined;
    }
  }
  return undefined;
}

function getFirebaseAdminAuth() {
  const projectId = loadFirebaseProjectId();
  if (!projectId) {
    throw new Error('Firebase projectId is not configured.');
  }
  const adminApp = getApps().length ? getApp() : initializeApp({ projectId });
  return getAdminAuth(adminApp);
}

async function verifyBearerToken(req: Request): Promise<{ uid: string; email?: string }> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    throw new Error('MISSING_TOKEN');
  }
  const idToken = authHeader.slice('Bearer '.length).trim();
  if (!idToken) {
    throw new Error('MISSING_TOKEN');
  }
  const adminAuth = getFirebaseAdminAuth();
  const decoded = await adminAuth.verifyIdToken(idToken);
  return { uid: decoded.uid, email: decoded.email };
}

function validateAnalyzeBody(body: unknown): {
  profile: DatasetProfile;
  preferences: AdvisorRequestPreferences;
} {
  if (!body || typeof body !== 'object') {
    throw new Error('Request body must be a JSON object.');
  }
  const b = body as { profile?: unknown; preferences?: unknown };
  if (!b.profile || typeof b.profile !== 'object') {
    throw new Error('Missing dataset profile.');
  }
  const profile = b.profile as DatasetProfile;
  if (
    typeof profile.fileName !== 'string' ||
    typeof profile.rowCount !== 'number' ||
    typeof profile.columnCount !== 'number' ||
    !Array.isArray(profile.columns) ||
    profile.columns.length === 0
  ) {
    throw new Error('Invalid dataset profile structure.');
  }

  const prefsObj = (b.preferences && typeof b.preferences === 'object' ? b.preferences : {}) as Partial<AdvisorRequestPreferences>;
  const preferences: AdvisorRequestPreferences = {
    businessQuestion:
      typeof prefsObj.businessQuestion === 'string' ? prefsObj.businessQuestion.slice(0, 500) : '',
    selectedTargetColumn:
      typeof prefsObj.selectedTargetColumn === 'string'
        ? prefsObj.selectedTargetColumn.slice(0, 120)
        : '',
    excludedColumns: Array.isArray(prefsObj.excludedColumns)
      ? prefsObj.excludedColumns.filter((c): c is string => typeof c === 'string').slice(0, 100)
      : [],
    preferredObjective:
      typeof prefsObj.preferredObjective === 'string'
        ? prefsObj.preferredObjective.slice(0, 100)
        : 'auto',
  };

  return { profile, preferences };
}

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  app.set('trust proxy', 1);
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    const geminiConfigured = Boolean(
      process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY'
    );
    res.json({
      status: 'ok',
      geminiConfigured,
      firebaseConfigured: Boolean(loadFirebaseProjectId()),
    });
  });

  app.post('/api/analyze', async (req: Request, res: Response) => {
    try {
      await verifyBearerToken(req);
    } catch {
      res.status(401).json({
        error: 'Authentication required. Please sign in with Google to run AI analysis.',
        code: 'UNAUTHORIZED',
        retryable: false,
      });
      return;
    }

    let validated: { profile: DatasetProfile; preferences: AdvisorRequestPreferences };
    try {
      validated = validateAnalyzeBody(req.body);
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Invalid request payload.',
        code: 'BAD_REQUEST',
        retryable: false,
      });
      return;
    }

    try {
      const { report, modelUsed } = await generateGeminiRecommendations(
        validated.profile,
        validated.preferences
      );
      res.json({
        report,
        modelUsed,
        generatedAt: new Date().toISOString(),
      });
    } catch (err) {
      if (err instanceof GeminiAdvisorError) {
        res.status(err.status).json({
          error: err.message,
          code: err.code,
          retryable: err.retryable,
        });
        return;
      }
      res.status(500).json({
        error: 'An unexpected error occurred while generating recommendations.',
        code: 'INTERNAL_ERROR',
        retryable: true,
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
