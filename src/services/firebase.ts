import { initializeApp, getApps, FirebaseApp } from 'firebase/app';
import { getAnalytics, isSupported as isAnalyticsSupported, Analytics } from 'firebase/analytics';
import {
  Auth,
  getAuth,
  GoogleAuthProvider,
  browserLocalPersistence,
  inMemoryPersistence,
  setPersistence,
  signInAnonymously,
} from 'firebase/auth';
import {
  getFirestore,
  initializeFirestore,
  doc,
  getDocFromServer,
  setLogLevel,
  Firestore,
} from 'firebase/firestore';
import { getStorage } from 'firebase/storage';
import appletFirebaseConfig from '../firebase-applet-config.json';

// Silence internal @firebase/firestore WebChannel transport retry logs in iframe/VPN environments
try {
  setLogLevel('silent');
} catch {
  // Ignore if unsupported in test environment
}

// Your web app's official Firebase configuration (juthori-com)
export const JUTHORI_FIREBASE_CONFIG = {
  apiKey: 'AIzaSyA4wA6VqHiNwvqIOU7KsJ_4jyCTFm0Js-w',
  authDomain: 'juthori-com.firebaseapp.com',
  projectId: 'juthori-com',
  storageBucket: 'juthori-com.firebasestorage.app',
  messagingSenderId: '130610534436',
  appId: '1:130610534436:web:d9427af4c0a5e7292ce0b1',
  measurementId: 'G-70VMJDTT5T',
};

// Initialize primary Juthori Firebase App (juthori-com)
const app: FirebaseApp =
  getApps().find((a) => a.name === '[DEFAULT]') || initializeApp(JUTHORI_FIREBASE_CONFIG);

// Initialize Secondary Mirror App (AI Studio Managed Firestore) for seamless fallback if juthori-com rules are still locked
const mirrorApp: FirebaseApp =
  getApps().find((a) => a.name === 'aistudio-mirror') ||
  initializeApp(appletFirebaseConfig, 'aistudio-mirror');

// Dedicated isolated /Team Staff Portal App pointing to primary juthori-com
// Keeps staff Firebase Auth sessions 100% isolated from customer `auth` while reading/writing live juthori-com Firestore!
const staffApp: FirebaseApp =
  getApps().find((a) => a.name === 'juthori-staff-portal') ||
  initializeApp(JUTHORI_FIREBASE_CONFIG, 'juthori-staff-portal');

// Dedicated secondary apps for provisioning new users in Firebase Authentication without signing out the active admin
const provisionerApp: FirebaseApp =
  getApps().find((a) => a.name === 'juthori-user-provisioner') ||
  initializeApp(JUTHORI_FIREBASE_CONFIG, 'juthori-user-provisioner');

const mirrorProvisionerApp: FirebaseApp =
  getApps().find((a) => a.name === 'mirror-user-provisioner') ||
  initializeApp(appletFirebaseConfig, 'mirror-user-provisioner');

// Initialize Firebase Analytics safely in browser environments
export let analytics: Analytics | null = null;
if (typeof window !== 'undefined') {
  isAnalyticsSupported()
    .then((supported) => {
      if (supported) {
        analytics = getAnalytics(app);
      }
    })
    .catch(() => {});
}

export const auth = getAuth(app);
export const staffAuth = getAuth(staffApp);
export const mirrorAuth = getAuth(mirrorApp);
export const provisionerAuth = getAuth(provisionerApp);
export const mirrorProvisionerAuth = getAuth(mirrorProvisionerApp);

// Enforce local persistence for main auth, staffAuth, and mirrorAuth, and in-memory persistence for provisioner auth
try {
  setPersistence(auth, browserLocalPersistence).catch(() => {});
  setPersistence(staffAuth, browserLocalPersistence).catch(() => {});
  setPersistence(mirrorAuth, browserLocalPersistence).catch(() => {});
  setPersistence(provisionerAuth, inMemoryPersistence).catch(() => {});
  setPersistence(mirrorProvisionerAuth, inMemoryPersistence).catch(() => {});
} catch {
  // Ignore in SSR / build environments
}

export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

// ============================================================================
// Silent IdentityToolkit Guards (Prevent Repeated HTTP 400 Console Noise)
// ============================================================================
let anonAuthAttempted = false;
let anonAuthBlocked = false;
let primaryProvisionerAuthBlocked = false;
let staffSilentAuthGloballyRestricted = false;
const staffSilentAuthAttemptedEmails = new Set<string>();

// AI Studio managed mirror projects only configure Google OAuth by default;
// calling Email/Password or Anonymous endpoints on them triggers HTTP 400 OPERATION_NOT_ALLOWED.
let mirrorEmailPasswordAuthBlocked = Boolean(
  appletFirebaseConfig?.projectId &&
    appletFirebaseConfig.projectId !== JUTHORI_FIREBASE_CONFIG.projectId
);

export function isIdentityToolkitRestrictedError(err: unknown): boolean {
  if (!err) return false;
  const code =
    typeof err === 'object' && 'code' in err
      ? String((err as { code?: unknown }).code || '')
      : '';
  const message =
    err instanceof Error
      ? err.message
      : typeof err === 'object' && 'message' in err
      ? String((err as { message?: unknown }).message || '')
      : String(err);
  const status =
    typeof err === 'object' && 'status' in err
      ? Number((err as { status?: unknown }).status)
      : NaN;
  const combined = `${code} ${message}`.toLowerCase();

  return (
    status === 400 ||
    combined.includes('auth/admin-restricted-operation') ||
    combined.includes('auth/operation-not-allowed') ||
    combined.includes('admin_only_operation') ||
    combined.includes('operation_not_allowed')
  );
}

/**
 * Guarded anonymous sign-in helper.
 * Attempts at most once per page load; if Firebase returns HTTP 400
 * (auth/admin-restricted-operation or auth/operation-not-allowed), stops quietly
 * and never retries across re-renders so the browser console stays 100% clean.
 */
export async function safeSignInAnonymously(
  targetAuth: Auth = auth
): Promise<boolean> {
  if (targetAuth.currentUser) return true;
  if (anonAuthAttempted || anonAuthBlocked) return false;
  anonAuthAttempted = true;

  try {
    await signInAnonymously(targetAuth);
    return true;
  } catch (err: unknown) {
    if (isIdentityToolkitRestrictedError(err)) {
      anonAuthBlocked = true;
    }
    return false;
  }
}

export function canUseMirrorEmailPasswordAuth(): boolean {
  return !mirrorEmailPasswordAuthBlocked;
}

export function markMirrorEmailPasswordAuthRestricted(): void {
  mirrorEmailPasswordAuthBlocked = true;
}

export function canUsePrimaryProvisionerAuth(): boolean {
  return !primaryProvisionerAuthBlocked;
}

export function markPrimaryProvisionerAuthRestricted(): void {
  primaryProvisionerAuthBlocked = true;
}

export function isStaffSilentAuthBlocked(email: string): boolean {
  if (staffSilentAuthGloballyRestricted) return true;
  const clean = (email || '').trim().toLowerCase();
  if (!clean) return true;
  return staffSilentAuthAttemptedEmails.has(clean);
}

export function markStaffSilentAuthAttempted(
  email: string,
  globallyRestricted = false
): void {
  if (globallyRestricted) {
    staffSilentAuthGloballyRestricted = true;
  }
  const clean = (email || '').trim().toLowerCase();
  if (clean) {
    staffSilentAuthAttemptedEmails.add(clean);
  }
}

export function resetStaffSilentAuthGuard(email?: string): void {
  if (email) {
    staffSilentAuthAttemptedEmails.delete(email.trim().toLowerCase());
  } else {
    staffSilentAuthAttemptedEmails.clear();
  }
}

// Helper to initialize Firestore with ignoreUndefinedProperties: true and experimentalAutoDetectLongPolling: true
// so WebChannel never hangs for 10 seconds behind VPNs, proxies, or preview iframes.
function initResilientFirestore(targetApp: FirebaseApp, databaseId?: string): Firestore {
  const settings = {
    ignoreUndefinedProperties: true,
    experimentalAutoDetectLongPolling: true,
  };
  try {
    if (databaseId) {
      return initializeFirestore(targetApp, settings, databaseId);
    }
    return initializeFirestore(targetApp, settings);
  } catch {
    return databaseId ? getFirestore(targetApp, databaseId) : getFirestore(targetApp);
  }
}

// Primary Firestore database on juthori-com ((default) database) for customer portal
export const db: Firestore = initResilientFirestore(app);

// Isolated Staff Firestore handle on the exact same juthori-com ((default) database) using staffAuth token
export const staffDb: Firestore = initResilientFirestore(staffApp);

// Mirror Firestore database provisioned in AI Studio environment
export const mirrorDb: Firestore = initResilientFirestore(
  mirrorApp,
  appletFirebaseConfig.firestoreDatabaseId
);

export const storage = getStorage(app);

// Operational Error Handling as defined in Firebase integration guidelines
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
      userId: auth.currentUser?.uid || null,
      email: auth.currentUser?.email || null,
      emailVerified: auth.currentUser?.emailVerified || null,
      isAnonymous: auth.currentUser?.isAnonymous || null,
      tenantId: auth.currentUser?.tenantId || null,
      providerInfo:
        auth.currentUser?.providerData?.map((p) => ({
          providerId: p.providerId,
          email: p.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.warn('[Juthori Firestore Notice]', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// Runtime connection verification using getDocFromServer as required (without auto-login)
export async function verifyFirestoreConnection(): Promise<{
  juthoriComConnected: boolean;
  juthoriComRulesOpen: boolean;
  mirrorConnected: boolean;
  errorMessage?: string;
}> {
  let juthoriComConnected = true;
  let juthoriComRulesOpen = true;
  let errorMessage: string | undefined;

  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes('the client is offline')) {
      juthoriComConnected = false;
      errorMessage = msg;
    } else if (
      msg.includes('Missing or insufficient permissions') ||
      msg.includes('PERMISSION_DENIED')
    ) {
      juthoriComConnected = true;
      juthoriComRulesOpen = false;
      errorMessage = 'PERMISSION_DENIED';
    }
  }

  let mirrorConnected = true;
  try {
    await getDocFromServer(doc(mirrorDb, 'test', 'connection'));
  } catch {
    mirrorConnected = false;
  }

  return {
    juthoriComConnected,
    juthoriComRulesOpen,
    mirrorConnected,
    errorMessage,
  };
}

export default app;



