# CivicConnect — Smart Civic Complaint Management Platform

CivicConnect is a full-stack municipal complaint management platform enabling residents to report geo-located civic infrastructure issues and allowing municipal officers and administrators to triage, assign, investigate, and resolve them with strict role-based security and auditability.

## Architecture & Tech Stack

- **Frontend**: React 19, TypeScript (strict), Vite, Tailwind CSS v4, Lucide Icons, React Router v7
- **Forms & Validation**: React Hook Form + Zod (`src/schemas/civicSchemas.ts`)
- **Maps & Geocoding**: OpenStreetMap + Leaflet (`src/components/CivicMap.tsx`, `src/services/geocodingService.ts`)
- **Backend & Security**: Firebase Authentication, Cloud Firestore, Firebase Storage, Cloud Functions v2 (`functions/src/index.ts`), Firebase App Check
- **Testing**: Vitest, React Testing Library, Firebase Emulator Rules Unit Testing (`@firebase/rules-unit-testing`), Playwright E2E

## Project Structure

```
civicconnect/
├── functions/                  # Firebase Cloud Functions (Auth triggers, RBAC, workflow transactions)
├── src/
│   ├── components/             # Reusable accessible UI components (Map, Charts, Timeline, Badges)
│   ├── contexts/               # AuthContext, ToastContext
│   ├── firebase/               # Firebase initialization, App Check, Emulator wiring
│   ├── hooks/                  # useDebounce, useOnlineStatus
│   ├── layouts/                # CitizenLayout, AuthorityLayout
│   ├── pages/                  # Citizen & public pages + authority/ subpages
│   ├── schemas/                # Zod validation schemas
│   ├── services/               # Firestore, Storage, Functions, Geocoding, and isolated Demo store
│   ├── types/                  # Strict TypeScript domain models
│   └── utils/                  # Workflow state machine, SLA calculation, file validation
├── tests/
│   ├── unit/                   # Workflow, SLA, validation, schema unit tests
│   ├── integration/            # React Testing Library citizen & RBAC flow tests
│   ├── rules/                  # Firestore security rules test suite (Emulator)
│   └── e2e/                    # Playwright browser tests
├── firestore.rules             # Strict RBAC & field-level Firestore rules
├── firestore.indexes.json      # Composite indexes for paginated queries
├── storage.rules               # Path-isolated image upload validation rules
├── firebase.json               # Hosting, Emulators, Rules, Functions config
└── vercel.json                 # SPA rewrites & security headers for Vercel
```

## Setup Instructions

### 1. Install Dependencies

```bash
npm install
npm --prefix functions install
```

### 2. Configure Environment Variables

Copy `.env.example` to `.env` and populate your Firebase Web App credentials from **Firebase Console -> Project Settings**:

```bash
cp .env.example .env
```

Key environment variables:
- `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_STORAGE_BUCKET`, `VITE_FIREBASE_MESSAGING_SENDER_ID`, `VITE_FIREBASE_APP_ID`
- `VITE_RECAPTCHA_SITE_KEY`: reCAPTCHA v3 site key for Firebase App Check in production
- `VITE_USE_FIREBASE_EMULATORS`: Set to `true` to route Auth/Firestore/Storage/Functions to local Firebase Emulators
- `VITE_ENABLE_DEMO_MODE`: Optional (`true`/`false`); when `true` and Firebase keys are omitted, runs a clearly labeled simulated local preview

### 3. Deploy Rules, Indexes & Cloud Functions

1. Install Firebase CLI (`npm install -g firebase-tools`) and sign in (`firebase login`).
2. Select your project (`firebase use <your-project-id>`).
3. Enable **Email/Password Authentication** in Firebase Console -> Authentication -> Sign-in method.
4. Enable **Cloud Firestore**, **Firebase Storage**, and **App Check** (register reCAPTCHA v3).
5. Deploy security rules, indexes, and Cloud Functions:

```bash
firebase deploy --only firestore:rules,firestore:indexes,storage,functions
```

### 4. Provisioning the First Administrator Account

Roles (`citizen`, `officer`, `admin`) are stored in **Firebase Auth Custom Claims** and mirrored in `users/{uid}`. Client code cannot self-assign `officer` or `admin` roles.

To provision your initial administrator account securely using the Firebase Admin SDK (run once from a trusted admin workstation with `GOOGLE_APPLICATION_CREDENTIALS` pointing to a service account key — never commit service account keys):

```bash
node -e "
const admin = require('firebase-admin');
admin.initializeApp();
const uid = process.argv[1];
Promise.all([
  admin.auth().setCustomUserClaims(uid, { role: 'admin', departmentId: null }),
  admin.firestore().doc('users/' + uid).set({ role: 'admin', departmentId: null }, { merge: true })
]).then(() => console.log('Admin provisioned for', uid));
" <ADMIN_FIREBASE_UID>
```

Once signed in as an admin, use **Authority Portal -> Admin & Officers** (`/authority/admin`) to promote municipal officers, assign departments, and manage account statuses via the `assignUserRole` Cloud Function.

### 5. Seed Initial Departments

In **Authority Portal -> Admin & Officers**, create departments matching the six civic categories (`dept-roads`, `dept-sanitation`, `dept-water`, `dept-electrical`, `dept-drainage`, `dept-infra`), or import them through the Firebase Console.

## Running & Testing

```bash
# Development server
npm run dev

# Linting & strict TypeScript check
npm run lint
npm run typecheck

# Unit & Integration tests
npm test

# Firestore Security Rules tests (requires Firebase Emulator Suite + Java)
npm run emulators:exec

# End-to-End Playwright tests
npm run test:e2e

# Production build
npm run build
```

## Deployment

### Option A: Firebase Hosting

```bash
npm run build
firebase deploy --only hosting
```

### Option B: Vercel

1. Connect the repository in Vercel and configure all `VITE_*` environment variables in Project Settings.
2. `vercel.json` is preconfigured with SPA rewrites and security headers (`X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`).
