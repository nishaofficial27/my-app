import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import {
  AdvisorRequestPreferences,
  DatasetProfile,
  GeminiAdvisorReport,
  SavedAnalysisRecord,
} from '../types/analytics';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({
  prompt: 'select_account',
});

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error:', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

let connectionTested = false;
export async function testFirestoreConnection(): Promise<void> {
  if (connectionTested) return;
  connectionTested = true;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Firebase configuration check failed: client is offline.');
    }
  }
}

function truncateStr(value: string, maxLen: number): string {
  const trimmed = value.trim();
  if (trimmed.length <= maxLen) return trimmed;
  return trimmed.slice(0, Math.max(0, maxLen - 3)) + '...';
}

function stripUndefinedDeep<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefinedDeep(item)) as unknown as T;
  }
  if (value !== null && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = stripUndefinedDeep(v);
      }
    }
    return out as T;
  }
  return value;
}

const inFlightProfileSyncs = new Map<string, Promise<void>>();

export async function syncUserProfile(user: User): Promise<void> {
  if (!user.uid || !user.email || !user.emailVerified) return;

  const existingPromise = inFlightProfileSyncs.get(user.uid);
  if (existingPromise) {
    return existingPromise;
  }

  const task = (async () => {
    const userPath = `users/${user.uid}`;
    const userRef = doc(db, 'users', user.uid);

    const displayName = truncateStr(
      user.displayName || user.email!.split('@')[0] || 'Analyst',
      120
    );
    const email = truncateStr(user.email!, 254);
    const photoURL = user.photoURL ? truncateStr(user.photoURL, 512) : undefined;

    try {
      const existingSnap = await getDoc(userRef);

      if (!existingSnap.exists()) {
        const createPayload: Record<string, unknown> = {
          uid: user.uid,
          email,
          displayName,
          createdAt: serverTimestamp(),
          lastLoginAt: serverTimestamp(),
        };
        if (photoURL) {
          createPayload.photoURL = photoURL;
        }
        await setDoc(userRef, createPayload);
      } else {
        const updatePayload: Record<string, unknown> = {
          email,
          displayName,
          lastLoginAt: serverTimestamp(),
        };
        if (photoURL) {
          updatePayload.photoURL = photoURL;
        }
        await updateDoc(userRef, updatePayload);
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, userPath);
    }
  })();

  inFlightProfileSyncs.set(user.uid, task);
  try {
    await task;
  } finally {
    inFlightProfileSyncs.delete(user.uid);
  }
}

export async function saveAnalysisToHistory(
  uid: string,
  profile: DatasetProfile,
  preferences: AdvisorRequestPreferences,
  report: GeminiAdvisorReport
): Promise<SavedAnalysisRecord> {
  if (auth.currentUser && auth.currentUser.uid === uid) {
    await syncUserProfile(auth.currentUser);
  }

  const analysisId = `analysis_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const collectionPath = `users/${uid}/analyses`;
  const docRef = doc(db, collectionPath, analysisId);

  const datasetLabel = profile.selectedSheet
    ? `${profile.fileName} (${profile.selectedSheet})`
    : profile.fileName;

  const primaryObjective = truncateStr(
    report.analyticalObjectives[0]?.objectiveName || 'Exploratory Data Analysis',
    140
  );
  const topAlgorithm = truncateStr(
    report.objectiveRecommendations[0]?.bestSuitedAlgorithm?.algorithmName ||
      report.objectiveRecommendations[0]?.rankedCandidates[0]?.algorithmName ||
      'Descriptive Profiling',
    140
  );
  const objectives = report.analyticalObjectives
    .slice(0, 8)
    .map((obj) => truncateStr(obj.objectiveName, 140))
    .filter((name) => name.length > 0);

  if (objectives.length === 0) {
    objectives.push(primaryObjective);
  }

  const cleanReport = stripUndefinedDeep(report);

  const payload: Record<string, unknown> = {
    id: analysisId,
    ownerId: uid,
    datasetName: truncateStr(datasetLabel, 180),
    rowCount: Math.max(0, Math.floor(profile.rowCount)),
    columnCount: Math.max(0, Math.floor(profile.columnCount)),
    missingCellCount: Math.max(0, Math.floor(profile.missingCellCount)),
    duplicateRowCount: Math.max(0, Math.floor(profile.duplicateRowCount)),
    primaryObjective,
    topAlgorithm,
    executiveSummary: truncateStr(report.executiveSummary || 'Analysis completed.', 2000),
    objectives,
    report: cleanReport,
    createdAt: serverTimestamp(),
  };

  if (preferences.businessQuestion.trim().length > 0) {
    payload.businessQuestion = truncateStr(preferences.businessQuestion, 500);
  }
  if (preferences.selectedTargetColumn.trim().length > 0) {
    payload.targetColumn = truncateStr(preferences.selectedTargetColumn, 120);
  }

  try {
    await setDoc(docRef, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `${collectionPath}/${analysisId}`);
  }

  return {
    id: analysisId,
    ownerId: uid,
    datasetName: payload.datasetName as string,
    rowCount: payload.rowCount as number,
    columnCount: payload.columnCount as number,
    missingCellCount: payload.missingCellCount as number,
    duplicateRowCount: payload.duplicateRowCount as number,
    businessQuestion: payload.businessQuestion as string | undefined,
    targetColumn: payload.targetColumn as string | undefined,
    primaryObjective,
    topAlgorithm,
    executiveSummary: payload.executiveSummary as string,
    objectives,
    report,
    createdAtIso: new Date().toISOString(),
  };
}

export async function fetchUserAnalysisHistory(uid: string): Promise<SavedAnalysisRecord[]> {
  const collectionPath = `users/${uid}/analyses`;
  try {
    const q = query(
      collection(db, collectionPath),
      where('ownerId', '==', uid),
      limit(20)
    );
    const snap = await getDocs(q);
    const records = snap.docs.map((docSnap) => {
      const data = docSnap.data();
      const createdAtTs = data.createdAt instanceof Timestamp ? data.createdAt.toDate() : new Date();
      return {
        id: data.id || docSnap.id,
        ownerId: data.ownerId,
        datasetName: data.datasetName,
        rowCount: data.rowCount,
        columnCount: data.columnCount,
        missingCellCount: data.missingCellCount,
        duplicateRowCount: data.duplicateRowCount,
        businessQuestion: data.businessQuestion,
        targetColumn: data.targetColumn,
        primaryObjective: data.primaryObjective,
        topAlgorithm: data.topAlgorithm,
        executiveSummary: data.executiveSummary,
        objectives: Array.isArray(data.objectives) ? data.objectives : [],
        report: data.report as GeminiAdvisorReport,
        createdAtIso: createdAtTs.toISOString(),
      };
    });
    return records.sort((a, b) => b.createdAtIso.localeCompare(a.createdAtIso));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, collectionPath);
  }
}

export async function deleteAnalysisFromHistory(uid: string, analysisId: string): Promise<void> {
  const docPath = `users/${uid}/analyses/${analysisId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'analyses', analysisId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, docPath);
  }
}
