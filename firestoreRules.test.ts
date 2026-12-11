import { readFileSync } from 'node:fs';
import path from 'node:path';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import { doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';

const PROJECT_ID = 'civicconnect-rules-test';

let testEnv: RulesTestEnvironment;

beforeAll(async () => {
  const firestoreRules = readFileSync(path.resolve(process.cwd(), 'firestore.rules'), 'utf8');
  testEnv = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: {
      rules: firestoreRules,
      host: '127.0.0.1',
      port: 8080,
    },
  });
});

afterAll(async () => {
  await testEnv?.cleanup();
});

beforeEach(async () => {
  await testEnv.clearFirestore();
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(doc(db, 'departments/dept-roads'), {
      name: 'Roads & Highways',
      serviceArea: 'Citywide',
      contactInformation: 'roads@civicconnect.gov',
    });
    await setDoc(doc(db, 'users/citizen-1'), {
      name: 'Alice Citizen',
      email: 'alice@example.com',
      role: 'citizen',
      phone: '+91 90000 00001',
      createdAt: serverTimestamp(),
      departmentId: null,
      accountStatus: 'active',
    });
    await setDoc(doc(db, 'complaints/cmp-1'), {
      citizenId: 'citizen-1',
      trackingCode: 'CC-ABCD-1234-EF56',
      title: 'Deep pothole near metro station',
      description: 'Dangerous road depression blocking left lane traffic.',
      category: 'potholes',
      status: 'Submitted',
      priority: 'medium',
      imageUrls: [],
      resolutionImageUrls: [],
      location: {
        latitude: 28.6139,
        longitude: 77.209,
        address: 'Metro Gate 2',
      },
      assignedOfficerId: null,
      departmentId: 'dept-roads',
      submissionId: 'sub-seed-1',
      slaDueAt: new Date(Date.now() + 5 * 86400000).toISOString(),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      resolvedAt: null,
    });
    await setDoc(doc(db, 'complaints/cmp-1/internalNotes/note-1'), {
      officerId: 'officer-roads',
      officerName: 'Officer Roads',
      note: 'Internal inspection scheduled for Friday morning.',
      createdAt: serverTimestamp(),
    });
    await setDoc(doc(db, 'publicTracking/CC-ABCD-1234-EF56'), {
      trackingCode: 'CC-ABCD-1234-EF56',
      complaintId: 'cmp-1',
      title: 'Deep pothole near metro station',
      category: 'potholes',
      status: 'Submitted',
      departmentId: 'dept-roads',
      departmentName: 'Roads & Highways',
      areaLabel: 'Metro Gate 2',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      timeline: [{ status: 'Submitted', timestamp: new Date().toISOString(), remarks: 'Logged' }],
    });
  });
});

describe('Firestore Security Rules Enforcement', () => {
  it('blocks unauthenticated access to complaints and internal notes, allows single-doc publicTracking get', async () => {
    const unauthDb = testEnv.unauthenticatedContext().firestore();
    await assertFails(getDoc(doc(unauthDb, 'complaints/cmp-1')));
    await assertFails(getDoc(doc(unauthDb, 'complaints/cmp-1/internalNotes/note-1')));
    await assertSucceeds(getDoc(doc(unauthDb, 'publicTracking/CC-ABCD-1234-EF56')));
  });

  it('prevents citizen privilege escalation on users collection', async () => {
    const citizenDb = testEnv.authenticatedContext('citizen-2', { role: 'citizen' }).firestore();
    await assertFails(
      setDoc(doc(citizenDb, 'users/citizen-2'), {
        name: 'Mallory',
        email: 'mallory@example.com',
        role: 'admin',
        phone: '9999999999',
        createdAt: serverTimestamp(),
        departmentId: null,
        accountStatus: 'active',
      })
    );

    const ownCitizenDb = testEnv.authenticatedContext('citizen-1', { role: 'citizen' }).firestore();
    await assertFails(
      updateDoc(doc(ownCitizenDb, 'users/citizen-1'), {
        role: 'admin',
      })
    );
    await assertSucceeds(
      updateDoc(doc(ownCitizenDb, 'users/citizen-1'), {
        name: 'Alice Updated',
        phone: '+91 90000 00002',
      })
    );
  });

  it('allows citizen to create valid complaint, blocks citizen status tampering and internal notes read', async () => {
    const citizenDb = testEnv.authenticatedContext('citizen-1', { role: 'citizen' }).firestore();

    await assertSucceeds(
      setDoc(doc(citizenDb, 'complaints/cmp-new'), {
        citizenId: 'citizen-1',
        trackingCode: 'CC-9999-8888-7777',
        title: 'Broken streetlight on Pine Rd',
        description: 'Three streetlights near school gate are dark after sunset.',
        category: 'broken_streetlights',
        status: 'Submitted',
        priority: 'medium',
        imageUrls: [],
        resolutionImageUrls: [],
        location: { latitude: 28.62, longitude: 77.21, address: 'Pine Road' },
        assignedOfficerId: null,
        departmentId: 'dept-electrical',
        submissionId: 'sub-new-1',
        slaDueAt: new Date(Date.now() + 4 * 86400000).toISOString(),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        resolvedAt: null,
      })
    );

    // Citizen cannot change complaint status or priority
    await assertFails(
      updateDoc(doc(citizenDb, 'complaints/cmp-1'), {
        status: 'Resolved',
      })
    );

    // Citizen cannot read internal notes
    await assertFails(getDoc(doc(citizenDb, 'complaints/cmp-1/internalNotes/note-1')));
  });

  it('scopes officer access to their assigned department and enforces valid status transitions', async () => {
    const roadsOfficerDb = testEnv
      .authenticatedContext('officer-roads', {
        role: 'officer',
        departmentId: 'dept-roads',
      })
      .firestore();

    const waterOfficerDb = testEnv
      .authenticatedContext('officer-water', {
        role: 'officer',
        departmentId: 'dept-water',
      })
      .firestore();

    // Water officer denied from Roads complaint
    await assertFails(getDoc(doc(waterOfficerDb, 'complaints/cmp-1')));
    await assertFails(
      updateDoc(doc(waterOfficerDb, 'complaints/cmp-1'), { status: 'Under Review' })
    );

    // Roads officer cannot skip directly from Submitted -> Resolved
    await assertFails(
      updateDoc(doc(roadsOfficerDb, 'complaints/cmp-1'), { status: 'Resolved' })
    );

    // Roads officer can transition Submitted -> Under Review
    await assertSucceeds(
      updateDoc(doc(roadsOfficerDb, 'complaints/cmp-1'), { status: 'Under Review' })
    );
    await assertSucceeds(getDoc(doc(roadsOfficerDb, 'complaints/cmp-1/internalNotes/note-1')));
  });
});
