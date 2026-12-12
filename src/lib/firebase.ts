import { getApp, getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  type Auth,
} from 'firebase/auth';
import {
  doc,
  getDocFromServer,
  getFirestore,
  type Firestore,
} from 'firebase/firestore';
import appletConfig from '../../firebase-applet-config.json';

export const FORCE_LOCAL_STORAGE_KEY = 'kronos_force_local_v1';

interface FirebaseWebConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket?: string;
  messagingSenderId?: string;
  appId?: string;
  firestoreDatabaseId?: string;
}

function readEnvString(key: string): string {
  try {
    const meta = import.meta as unknown as {
      env?: Record<string, string | undefined>;
    };
    const val = meta?.env?.[key];
    return typeof val === 'string' ? val.trim() : '';
  } catch {
    return '';
  }
}

function isRealConfigValue(value: string | undefined): value is string {
  if (!value || !value.trim()) return false;
  const trimmed = value.trim();
  const lower = trimmed.toLowerCase();
  if (
    lower.startsWith('my_') ||
    lower.startsWith('your_') ||
    lower.includes('placeholder') ||
    lower === 'undefined' ||
    lower === 'null'
  ) {
    return false;
  }
  return true;
}

export function isForcedLocalMode(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(FORCE_LOCAL_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

export function clearForcedLocalMode(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(FORCE_LOCAL_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

function readRawFirebaseConfig(): FirebaseWebConfig | null {
  // Primary source: auto-provisioned firebase-applet-config.json
  const fileCfg = appletConfig as Partial<FirebaseWebConfig> | undefined;
  if (
    fileCfg &&
    isRealConfigValue(fileCfg.apiKey) &&
    isRealConfigValue(fileCfg.authDomain) &&
    isRealConfigValue(fileCfg.projectId)
  ) {
    const rawDbId = fileCfg.firestoreDatabaseId?.trim();
    return {
      apiKey: fileCfg.apiKey.trim(),
      authDomain: fileCfg.authDomain.trim(),
      projectId: fileCfg.projectId.trim(),
      storageBucket: fileCfg.storageBucket?.trim() || undefined,
      messagingSenderId: fileCfg.messagingSenderId?.trim() || undefined,
      appId: fileCfg.appId?.trim() || undefined,
      firestoreDatabaseId:
        rawDbId && rawDbId !== '(default)' && isRealConfigValue(rawDbId)
          ? rawDbId
          : undefined,
    };
  }

  // Secondary fallback: VITE_FIREBASE_* environment variables
  const envApiKey = readEnvString('VITE_FIREBASE_API_KEY');
  const envAuthDomain = readEnvString('VITE_FIREBASE_AUTH_DOMAIN');
  const envProjectId = readEnvString('VITE_FIREBASE_PROJECT_ID');

  if (
    isRealConfigValue(envApiKey) &&
    isRealConfigValue(envAuthDomain) &&
    isRealConfigValue(envProjectId)
  ) {
    const dbId = readEnvString('VITE_FIREBASE_DATABASE_ID');
    return {
      apiKey: envApiKey,
      authDomain: envAuthDomain,
      projectId: envProjectId,
      storageBucket: readEnvString('VITE_FIREBASE_STORAGE_BUCKET') || undefined,
      messagingSenderId:
        readEnvString('VITE_FIREBASE_MESSAGING_SENDER_ID') || undefined,
      appId: readEnvString('VITE_FIREBASE_APP_ID') || undefined,
      firestoreDatabaseId:
        dbId && dbId !== '(default)' && isRealConfigValue(dbId)
          ? dbId
          : undefined,
    };
  }

  return null;
}

const rawFirebaseConfig = readRawFirebaseConfig();
const forcedLocal = isForcedLocalMode();
const resolvedConfig = forcedLocal ? null : rawFirebaseConfig;

export const hasProvisionedFirebaseConfig: boolean = rawFirebaseConfig !== null;
export const firebaseProjectId: string | null =
  resolvedConfig?.projectId ?? rawFirebaseConfig?.projectId ?? null;
export const firebaseDatabaseId: string | null =
  resolvedConfig?.firestoreDatabaseId ??
  rawFirebaseConfig?.firestoreDatabaseId ??
  null;

let app: FirebaseApp | null = null;
let auth: Auth | null = null;
let db: Firestore | null = null;
let googleProvider: GoogleAuthProvider | null = null;

if (typeof window !== 'undefined' && resolvedConfig) {
  try {
    app = getApps().length > 0 ? getApp() : initializeApp(resolvedConfig);
    auth = getAuth(app);

    googleProvider = new GoogleAuthProvider();
    googleProvider.setCustomParameters({ prompt: 'select_account' });

    const databaseId = resolvedConfig.firestoreDatabaseId;
    db =
      databaseId && databaseId !== '(default)'
        ? getFirestore(app, databaseId)
        : getFirestore(app);
  } catch (err) {
    console.warn('[KRONOS] Firebase initialization bypassed (Modo Local):', err);
    app = null;
    auth = null;
    db = null;
    googleProvider = null;
  }
}

export const isFirebaseConfigured: boolean =
  typeof window === 'undefined'
    ? resolvedConfig !== null
    : Boolean(resolvedConfig && app && auth && db);

export { app, auth, db, googleProvider };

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

export function buildFirestoreErrorInfo(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): FirestoreErrorInfo {
  const user = auth?.currentUser;
  return {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: user?.uid ?? null,
      email: user?.email ?? null,
      emailVerified: user?.emailVerified ?? null,
      isAnonymous: user?.isAnonymous ?? null,
      tenantId: user?.tenantId ?? null,
      providerInfo:
        user?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) ?? [],
    },
    operationType,
    path,
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo = buildFirestoreErrorInfo(error, operationType, path);
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testFirestoreConnection(): Promise<boolean> {
  if (!db || !isFirebaseConfigured) return false;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    if (
      error instanceof Error &&
      error.message.includes('the client is offline')
    ) {
      console.warn(
        '[KRONOS] Firestore offline during startup check; cache local ativo.',
      );
      return false;
    }
    // Permission error on test/connection proves server connectivity is live
    return true;
  }
}
