import { initializeApp, getApps, getApp, type FirebaseApp } from 'firebase/app';
import { getAuth, connectAuthEmulator, type Auth } from 'firebase/auth';
import { getFirestore, connectFirestoreEmulator, type Firestore } from 'firebase/firestore';
import { getStorage, connectStorageEmulator, type FirebaseStorage } from 'firebase/storage';
import { getFunctions, connectFunctionsEmulator, type Functions } from 'firebase/functions';
import { initializeAppCheck, ReCaptchaV3Provider, type AppCheck } from 'firebase/app-check';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || '',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || '',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || '',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || '',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '',
};

export const useEmulators = import.meta.env.VITE_USE_FIREBASE_EMULATORS === 'true';

export const isFirebaseConfigured = Boolean(
  (firebaseConfig.apiKey && firebaseConfig.projectId) || useEmulators,
);

export const isDemoModeAvailable = import.meta.env.VITE_ENABLE_DEMO_MODE === 'true';
export const isDemoModeEnabled = isDemoModeAvailable;

let appInstance: FirebaseApp | null = null;
let authInstance: Auth | null = null;
let dbInstance: Firestore | null = null;
let storageInstance: FirebaseStorage | null = null;
let functionsInstance: Functions | null = null;
let appCheckInstance: AppCheck | null = null;
let emulatorsConnected = false;

export function getFirebaseServices(): {
  app: FirebaseApp;
  auth: Auth;
  db: Firestore;
  storage: FirebaseStorage;
  functions: Functions;
  appCheck: AppCheck | null;
} | null {
  if (!isFirebaseConfigured) {
    return null;
  }

  if (!appInstance) {
    const resolvedConfig = useEmulators
      ? {
          apiKey: firebaseConfig.apiKey || 'demo-emulator-api-key',
          authDomain: firebaseConfig.authDomain || 'demo-civicconnect.firebaseapp.com',
          projectId: firebaseConfig.projectId || 'demo-civicconnect',
          storageBucket: firebaseConfig.storageBucket || 'demo-civicconnect.appspot.com',
          messagingSenderId: firebaseConfig.messagingSenderId || '000000000000',
          appId: firebaseConfig.appId || '1:000000000000:web:demo',
        }
      : firebaseConfig;

    appInstance = getApps().length > 0 ? getApp() : initializeApp(resolvedConfig);
    authInstance = getAuth(appInstance);
    dbInstance = getFirestore(appInstance);
    storageInstance = getStorage(appInstance);
    functionsInstance = getFunctions(appInstance);

    if (useEmulators && !emulatorsConnected) {
      const fsHost = import.meta.env.VITE_FIRESTORE_EMULATOR_HOST || '127.0.0.1';
      const fsPort = Number(import.meta.env.VITE_FIRESTORE_EMULATOR_PORT || 8080);
      const authUrl = import.meta.env.VITE_AUTH_EMULATOR_URL || 'http://127.0.0.1:9099';
      const stHost = import.meta.env.VITE_STORAGE_EMULATOR_HOST || '127.0.0.1';
      const stPort = Number(import.meta.env.VITE_STORAGE_EMULATOR_PORT || 9199);
      const fnHost = import.meta.env.VITE_FUNCTIONS_EMULATOR_HOST || '127.0.0.1';
      const fnPort = Number(import.meta.env.VITE_FUNCTIONS_EMULATOR_PORT || 5001);

      connectAuthEmulator(authInstance, authUrl, { disableWarnings: true });
      connectFirestoreEmulator(dbInstance, fsHost, fsPort);
      connectStorageEmulator(storageInstance, stHost, stPort);
      connectFunctionsEmulator(functionsInstance, fnHost, fnPort);
      emulatorsConnected = true;
    }

    const recaptchaKey = import.meta.env.VITE_RECAPTCHA_SITE_KEY;
    const debugToken = import.meta.env.VITE_APPCHECK_DEBUG_TOKEN;

    if (typeof window !== 'undefined' && recaptchaKey && !useEmulators) {
      if (debugToken) {
        (window as unknown as Record<string, unknown>).FIREBASE_APPCHECK_DEBUG_TOKEN = debugToken;
      }
      appCheckInstance = initializeAppCheck(appInstance, {
        provider: new ReCaptchaV3Provider(recaptchaKey),
        isTokenAutoRefreshEnabled: true,
      });
    }
  }

  return {
    app: appInstance,
    auth: authInstance!,
    db: dbInstance!,
    storage: storageInstance!,
    functions: functionsInstance!,
    appCheck: appCheckInstance,
  };
}
