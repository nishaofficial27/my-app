import fs from 'fs';
import path from 'path';
import { getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth as getAdminAuth } from 'firebase-admin/auth';
import {
  GeminiAdvisorError,
  generateGeminiRecommendations,
} from '../src/server/geminiAdvisor.js';
import type { AdvisorRequestPreferences, DatasetProfile } from '../src/types/analytics.js';

function loadFirebaseProjectId(): string | undefined {
  if (process.env.FIREBASE_PROJECT_ID) {
    return process.env.FIREBASE_PROJECT_ID;
  }
  const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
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

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed', code: 'METHOD_NOT_ALLOWED', retryable: false });
    return;
  }

  try {
    const authHeader = req.headers?.authorization;
    if (!authHeader || typeof authHeader !== 'string' || !authHeader.startsWith('Bearer ')) {
      res.status(401).json({
        error: 'Authentication required. Please sign in with Google.',
        code: 'UNAUTHORIZED',
        retryable: false,
      });
      return;
    }
    const idToken = authHeader.slice('Bearer '.length).trim();
    const projectId = loadFirebaseProjectId();
    if (!projectId) {
      res.status(500).json({ error: 'Firebase projectId not configured.', code: 'CONFIG_ERROR', retryable: false });
      return;
    }
    const adminApp = getApps().length ? getApp() : initializeApp({ projectId });
    await getAdminAuth(adminApp).verifyIdToken(idToken);
  } catch {
    res.status(401).json({
      error: 'Invalid or expired authentication token. Please sign in again.',
      code: 'UNAUTHORIZED',
      retryable: false,
    });
    return;
  }

  try {
    const body = req.body as { profile?: DatasetProfile; preferences?: AdvisorRequestPreferences };
    if (!body?.profile || !Array.isArray(body.profile.columns)) {
      res.status(400).json({ error: 'Invalid dataset profile.', code: 'BAD_REQUEST', retryable: false });
      return;
    }
    const preferences: AdvisorRequestPreferences = {
      businessQuestion: body.preferences?.businessQuestion || '',
      selectedTargetColumn: body.preferences?.selectedTargetColumn || '',
      excludedColumns: body.preferences?.excludedColumns || [],
      preferredObjective: body.preferences?.preferredObjective || 'auto',
    };
    const { report, modelUsed } = await generateGeminiRecommendations(body.profile, preferences);
    res.status(200).json({ report, modelUsed, generatedAt: new Date().toISOString() });
  } catch (err) {
    if (err instanceof GeminiAdvisorError) {
      res.status(err.status).json({ error: err.message, code: err.code, retryable: err.retryable });
      return;
    }
    res.status(500).json({
      error: 'Unexpected error generating AI recommendations.',
      code: 'INTERNAL_ERROR',
      retryable: true,
    });
  }
}
