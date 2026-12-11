import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  updateProfile as updateAuthProfile,
  type User,
} from 'firebase/auth';
import {
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
} from 'firebase/firestore';
import {
  getFirebaseServices,
  isDemoModeEnabled,
  isFirebaseConfigured,
} from '../firebase/config';
import { loadDemoState, saveDemoState } from '../services/demoStore';
import type { AccountStatus, UserProfile, UserRole } from '../types/civic';

interface AuthContextValue {
  user: UserProfile | null;
  firebaseUser: User | null;
  emailVerified: boolean;
  loading: boolean;
  isDemoSession: boolean;
  firebaseReady: boolean;
  login: (email: string, password: string) => Promise<UserProfile>;
  loginAsDemoRole: (role: UserRole) => Promise<UserProfile>;
  register: (params: {
    name: string;
    email: string;
    phone: string;
    password: string;
  }) => Promise<UserProfile>;
  logout: () => Promise<void>;
  sendVerificationEmail: () => Promise<void>;
  requestPasswordReset: (email: string) => Promise<void>;
  updateOwnProfile: (params: { name: string; phone: string }) => Promise<UserProfile>;
  refreshSession: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

function toIso(value: unknown): string {
  if (value instanceof Timestamp) return value.toDate().toISOString();
  if (typeof value === 'string') return value;
  return new Date().toISOString();
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [emailVerified, setEmailVerified] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(true);

  const isDemoSession = !isFirebaseConfigured && isDemoModeEnabled;

  const hydrateFirebaseUser = useCallback(async (fbUser: User): Promise<UserProfile> => {
    const services = getFirebaseServices();
    if (!services) {
      throw new Error('Firebase is not configured.');
    }

    const tokenResult = await fbUser.getIdTokenResult();
    const claimRole = (tokenResult.claims.role as UserRole | undefined) ?? 'citizen';
    const claimDept = (tokenResult.claims.departmentId as string | null | undefined) ?? null;

    const userRef = doc(services.db, 'users', fbUser.uid);
    const snap = await getDoc(userRef);

    if (snap.exists()) {
      const data = snap.data();
      const profile: UserProfile = {
        uid: fbUser.uid,
        name: String(data.name ?? fbUser.displayName ?? 'Citizen'),
        email: String(data.email ?? fbUser.email ?? ''),
        role: claimRole,
        phone: String(data.phone ?? ''),
        createdAt: toIso(data.createdAt),
        departmentId: claimDept ?? (data.departmentId ? String(data.departmentId) : null),
        accountStatus: (data.accountStatus as AccountStatus) ?? 'active',
      };
      return profile;
    }

    const fallbackProfile: UserProfile = {
      uid: fbUser.uid,
      name: fbUser.displayName || fbUser.email?.split('@')[0] || 'Citizen User',
      email: fbUser.email || '',
      role: 'citizen',
      phone: '',
      createdAt: new Date().toISOString(),
      departmentId: null,
      accountStatus: 'active',
    };

    await setDoc(userRef, {
      name: fallbackProfile.name,
      email: fallbackProfile.email,
      role: 'citizen',
      phone: '',
      createdAt: serverTimestamp(),
      departmentId: null,
      accountStatus: 'active',
    });

    return fallbackProfile;
  }, []);

  useEffect(() => {
    const services = getFirebaseServices();
    if (!services) {
      if (isDemoSession) {
        const state = loadDemoState();
        const found = state.currentUserId
          ? state.users.find((u) => u.uid === state.currentUserId) ?? null
          : null;
        setUser(found);
        setEmailVerified(Boolean(found));
      } else {
        setUser(null);
      }
      setLoading(false);
      return;
    }

    const unsubscribe = onAuthStateChanged(services.auth, async (fbUser) => {
      if (!fbUser) {
        setFirebaseUser(null);
        setUser(null);
        setEmailVerified(false);
        setLoading(false);
        return;
      }
      try {
        const profile = await hydrateFirebaseUser(fbUser);
        if (profile.accountStatus === 'suspended') {
          await signOut(services.auth);
          setFirebaseUser(null);
          setUser(null);
          setEmailVerified(false);
        } else {
          setFirebaseUser(fbUser);
          setUser(profile);
          setEmailVerified(fbUser.emailVerified);
        }
      } catch {
        setFirebaseUser(fbUser);
        setUser(null);
      } finally {
        setLoading(false);
      }
    });

    return () => unsubscribe();
  }, [hydrateFirebaseUser, isDemoSession]);

  const login = useCallback(
    async (email: string, password: string): Promise<UserProfile> => {
      const services = getFirebaseServices();
      if (!services) {
        if (!isDemoSession) {
          throw new Error(
            'Firebase is not configured. Add your VITE_FIREBASE_* keys to .env or enable demo mode.'
          );
        }
        const state = loadDemoState();
        const match = state.users.find(
          (u) => u.email.toLowerCase() === email.trim().toLowerCase()
        );
        if (!match) {
          throw new Error(
            'No demo account matches that email. Use the Demo Role buttons or register a demo citizen.'
          );
        }
        if (match.accountStatus === 'suspended') {
          throw new Error('This account has been suspended by an administrator.');
        }
        state.currentUserId = match.uid;
        saveDemoState(state);
        setUser(match);
        setEmailVerified(true);
        return match;
      }

      const credential = await signInWithEmailAndPassword(services.auth, email.trim(), password);
      const profile = await hydrateFirebaseUser(credential.user);
      if (profile.accountStatus === 'suspended') {
        await signOut(services.auth);
        throw new Error('Your account has been suspended. Contact municipal administration.');
      }
      setFirebaseUser(credential.user);
      setUser(profile);
      setEmailVerified(credential.user.emailVerified);
      return profile;
    },
    [hydrateFirebaseUser, isDemoSession]
  );

  const loginAsDemoRole = useCallback(
    async (role: UserRole): Promise<UserProfile> => {
      if (!isDemoSession) {
        throw new Error('Demo role switching is disabled when Firebase mode is active.');
      }
      const state = loadDemoState();
      const target = state.users.find((u) => u.role === role && u.accountStatus === 'active');
      if (!target) {
        throw new Error(`No active demo ${role} profile found.`);
      }
      state.currentUserId = target.uid;
      saveDemoState(state);
      setUser(target);
      setEmailVerified(true);
      return target;
    },
    [isDemoSession]
  );

  const register = useCallback(
    async (params: {
      name: string;
      email: string;
      phone: string;
      password: string;
    }): Promise<UserProfile> => {
      const services = getFirebaseServices();
      if (!services) {
        if (!isDemoSession) {
          throw new Error('Firebase is not configured. Configure .env before registering users.');
        }
        const state = loadDemoState();
        const exists = state.users.some(
          (u) => u.email.toLowerCase() === params.email.trim().toLowerCase()
        );
        if (exists) {
          throw new Error('An account with this email already exists in demo storage.');
        }
        const profile: UserProfile = {
          uid: `demo-citizen-${Date.now()}`,
          name: params.name.trim(),
          email: params.email.trim().toLowerCase(),
          role: 'citizen',
          phone: params.phone.trim(),
          createdAt: new Date().toISOString(),
          departmentId: null,
          accountStatus: 'active',
        };
        state.users.push(profile);
        state.currentUserId = profile.uid;
        saveDemoState(state);
        setUser(profile);
        setEmailVerified(true);
        return profile;
      }

      const credential = await createUserWithEmailAndPassword(
        services.auth,
        params.email.trim(),
        params.password
      );
      await updateAuthProfile(credential.user, { displayName: params.name.trim() });

      const userRef = doc(services.db, 'users', credential.user.uid);
      await setDoc(userRef, {
        name: params.name.trim(),
        email: params.email.trim().toLowerCase(),
        role: 'citizen',
        phone: params.phone.trim(),
        createdAt: serverTimestamp(),
        departmentId: null,
        accountStatus: 'active',
      });

      await sendEmailVerification(credential.user).catch(() => {
        // Non-blocking if email delivery fails in local emulator without SMTP.
      });

      const profile: UserProfile = {
        uid: credential.user.uid,
        name: params.name.trim(),
        email: params.email.trim().toLowerCase(),
        role: 'citizen',
        phone: params.phone.trim(),
        createdAt: new Date().toISOString(),
        departmentId: null,
        accountStatus: 'active',
      };
      setFirebaseUser(credential.user);
      setUser(profile);
      setEmailVerified(credential.user.emailVerified);
      return profile;
    },
    [isDemoSession]
  );

  const logout = useCallback(async () => {
    const services = getFirebaseServices();
    if (!services) {
      if (isDemoSession) {
        const state = loadDemoState();
        state.currentUserId = null;
        saveDemoState(state);
      }
      setUser(null);
      setFirebaseUser(null);
      setEmailVerified(false);
      return;
    }

    await signOut(services.auth);
    setUser(null);
    setFirebaseUser(null);
    setEmailVerified(false);
  }, [isDemoSession]);

  const sendVerificationEmail = useCallback(async () => {
    const services = getFirebaseServices();
    if (!services || !services.auth.currentUser) {
      return;
    }
    await sendEmailVerification(services.auth.currentUser);
  }, []);

  const requestPasswordReset = useCallback(
    async (email: string) => {
      const services = getFirebaseServices();
      if (!services) {
        if (isDemoSession) return;
        throw new Error('Firebase is not configured.');
      }
      await sendPasswordResetEmail(services.auth, email.trim());
    },
    [isDemoSession]
  );

  const updateOwnProfile = useCallback(
    async (params: { name: string; phone: string }): Promise<UserProfile> => {
      if (!user) {
        throw new Error('You must be signed in to update your profile.');
      }
      const trimmedName = params.name.trim();
      const trimmedPhone = params.phone.trim();

      const services = getFirebaseServices();
      if (!services) {
        const state = loadDemoState();
        const idx = state.users.findIndex((u) => u.uid === user.uid);
        const updated: UserProfile = { ...user, name: trimmedName, phone: trimmedPhone };
        if (idx >= 0) {
          state.users[idx] = updated;
          saveDemoState(state);
        }
        setUser(updated);
        return updated;
      }

      if (services.auth.currentUser) {
        await updateAuthProfile(services.auth.currentUser, { displayName: trimmedName });
      }
      await updateDoc(doc(services.db, 'users', user.uid), {
        name: trimmedName,
        phone: trimmedPhone,
      });

      const updated: UserProfile = { ...user, name: trimmedName, phone: trimmedPhone };
      setUser(updated);
      return updated;
    },
    [user]
  );

  const refreshSession = useCallback(async () => {
    const services = getFirebaseServices();
    if (!services || !services.auth.currentUser) return;
    await services.auth.currentUser.reload();
    await services.auth.currentUser.getIdToken(true);
    const refreshed = await hydrateFirebaseUser(services.auth.currentUser);
    setFirebaseUser(services.auth.currentUser);
    setUser(refreshed);
    setEmailVerified(services.auth.currentUser.emailVerified);
  }, [hydrateFirebaseUser]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      firebaseUser,
      emailVerified,
      loading,
      isDemoSession,
      firebaseReady: isFirebaseConfigured,
      login,
      loginAsDemoRole,
      register,
      logout,
      sendVerificationEmail,
      requestPasswordReset,
      updateOwnProfile,
      refreshSession,
    }),
    [
      user,
      firebaseUser,
      emailVerified,
      loading,
      isDemoSession,
      login,
      loginAsDemoRole,
      register,
      logout,
      sendVerificationEmail,
      requestPasswordReset,
      updateOwnProfile,
      refreshSession,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider.');
  }
  return ctx;
}
