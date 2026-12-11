"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.onComplaintUpdated = exports.onComplaintCreated = exports.upsertDepartment = exports.syncMyClaims = exports.assignUserRole = exports.onAuthUserCreated = void 0;
const admin = __importStar(require("firebase-admin"));
const functionsV1 = __importStar(require("firebase-functions/v1"));
const https_1 = require("firebase-functions/v2/https");
const firestore_1 = require("firebase-functions/v2/firestore");
admin.initializeApp();
const db = admin.firestore();
const ALLOWED_TRANSITIONS = {
    Submitted: ['Under Review', 'Assigned', 'Rejected'],
    'Under Review': ['Assigned', 'In Progress', 'Rejected'],
    Assigned: ['In Progress', 'Under Review', 'Rejected'],
    'In Progress': ['Resolved', 'Assigned', 'Rejected'],
    Resolved: [],
    Rejected: [],
};
const VALID_ROLES = ['citizen', 'officer', 'admin'];
const VALID_ACCOUNT_STATUSES = ['active', 'suspended'];
function extractAreaLabel(address) {
    const parts = address
        .split(',')
        .map((p) => p.trim())
        .filter(Boolean);
    if (parts.length >= 2) {
        return parts.slice(-2).join(', ');
    }
    return parts[0] || 'Municipal Jurisdiction';
}
/**
 * Automatically creates a default citizen profile and assigns custom claims
 * whenever a new Firebase Authentication user is created.
 */
exports.onAuthUserCreated = functionsV1.auth.user().onCreate(async (user) => {
    const userRef = db.collection('users').doc(user.uid);
    const existing = await userRef.get();
    let role = 'citizen';
    let departmentId = null;
    let accountStatus = 'active';
    if (existing.exists) {
        const data = existing.data() || {};
        if (VALID_ROLES.includes(data.role)) {
            role = data.role;
        }
        if (typeof data.departmentId === 'string') {
            departmentId = data.departmentId;
        }
        if (VALID_ACCOUNT_STATUSES.includes(data.accountStatus)) {
            accountStatus = data.accountStatus;
        }
    }
    else {
        await userRef.set({
            name: user.displayName || 'Citizen User',
            email: user.email || '',
            role,
            phone: user.phoneNumber || '',
            departmentId,
            accountStatus,
            createdAt: admin.firestore.FieldValue.serverTimestamp(),
            updatedAt: admin.firestore.FieldValue.serverTimestamp(),
        });
    }
    await admin.auth().setCustomUserClaims(user.uid, {
        role,
        departmentId,
    });
    await db.collection('activityLogs').add({
        actorId: user.uid,
        actorRole: role,
        action: 'USER_REGISTERED',
        resourceId: user.uid,
        details: 'Account initialized via Firebase Auth trigger',
        timestamp: admin.firestore.FieldValue.serverTimestamp(),
    });
});
/**
 * Admin-only callable to assign user role, department, and account status.
 * Updates Firebase Auth custom claims AND authoritative Firestore user record.
 */
exports.assignUserRole = (0, https_1.onCall)(async (request) => {
    if (!request.auth) {
        throw new https_1.HttpsError('unauthenticated', 'Authentication is required.');
    }
    const callerRole = request.auth.token.role;
    if (callerRole !== 'admin') {
        throw new https_1.HttpsError('permission-denied', 'Only administrators can assign roles.');
    }
    const { targetUserId, role, departmentId, accountStatus } = request.data;
    if (!targetUserId || typeof targetUserId !== 'string') {
        throw new https_1.HttpsError('invalid-argument', 'targetUserId is required.');
    }
    if (!role || !VALID_ROLES.includes(role)) {
        throw new https_1.HttpsError('invalid-argument', 'Invalid role specified.');
    }
    if (accountStatus && !VALID_ACCOUNT_STATUSES.includes(accountStatus)) {
        throw new https_1.HttpsError('invalid-argument', 'Invalid accountStatus specified.');
    }
    if (targetUserId === request.auth.uid && (role !== 'admin' || accountStatus === 'suspended')) {
        throw new https_1.HttpsError('failed-precondition', 'Administrators cannot demote or suspend their own active admin account.');
    }
    const normalizedDepartmentId = role === 'officer' ? (typeof departmentId === 'string' && departmentId.trim() ? departmentId.trim() : null) : null;
    if (role === 'officer') {
        if (!normalizedDepartmentId) {
            throw new https_1.HttpsError('invalid-argument', 'Officers must be assigned to a valid department.');
        }
        const deptSnap = await db.collection('departments').doc(normalizedDepartmentId).get();
        if (!deptSnap.exists) {
            throw new https_1.HttpsError('not-found', `Department ${normalizedDepartmentId} does not exist.`);
        }
    }
    const userRef = db.collection('users').doc(targetUserId);
    const userSnap = await userRef.get();
    if (!userSnap.exists) {
        throw new https_1.HttpsError('not-found', 'Target user profile not found.');
    }
    const finalStatus = accountStatus || userSnap.data()?.accountStatus || 'active';
    await admin.auth().setCustomUserClaims(targetUserId, {
        role,
        departmentId: normalizedDepartmentId,
    });
    if (finalStatus === 'suspended') {
        await admin.auth().updateUser(targetUserId, { disabled: true });
    }
    else {
        await admin.auth().updateUser(targetUserId, { disabled: false });
    }
    await userRef.update({
        role,
        departmentId: normalizedDepartmentId,
        accountStatus: finalStatus,
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    });
    await db.collection('activityLogs').add({
        actorId: request.auth.uid,
        actorRole: 'admin',
        action: 'USER_ROLE_UPDATED',
        resourceId: targetUserId,
        details: `Role=${role}, Department=${normalizedDepartmentId ?? 'none'}, Status=${finalStatus}`,
        timestamp: admin.firestore.FieldValue.serverTimestamp(),
    });
    return {
        success: true,
        targetUserId,
        role,
        departmentId: normalizedDepartmentId,
        accountStatus: finalStatus,
    };
});
/**
 * Syncs custom claims from the authoritative users/{uid} document.
 * Never allows the client to supply a role; only reads server-side Firestore state.
 */
exports.syncMyClaims = (0, https_1.onCall)(async (request) => {
    if (!request.auth) {
        throw new https_1.HttpsError('unauthenticated', 'Authentication required.');
    }
    const uid = request.auth.uid;
    const userSnap = await db.collection('users').doc(uid).get();
    if (!userSnap.exists) {
        await admin.auth().setCustomUserClaims(uid, { role: 'citizen', departmentId: null });
        return { role: 'citizen', departmentId: null };
    }
    const data = userSnap.data();
    const role = VALID_ROLES.includes(data.role) ? data.role : 'citizen';
    const departmentId = typeof data.departmentId === 'string' ? data.departmentId : null;
    await admin.auth().setCustomUserClaims(uid, { role, departmentId });
    return { role, departmentId };
});
/**
 * Admin-only callable to create or update a municipal department.
 */
exports.upsertDepartment = (0, https_1.onCall)(async (request) => {
    if (!request.auth) {
        throw new https_1.HttpsError('unauthenticated', 'Authentication required.');
    }
    if (request.auth.token.role !== 'admin') {
        throw new https_1.HttpsError('permission-denied', 'Only administrators can manage departments.');
    }
    const { id, name, serviceArea, contactInformation, categories } = request.data;
    if (!id || !name || !serviceArea || !contactInformation) {
        throw new https_1.HttpsError('invalid-argument', 'All department fields are required.');
    }
    const cleanId = id.trim().toLowerCase().replace(/[^a-z0-9_-]/g, '-');
    await db
        .collection('departments')
        .doc(cleanId)
        .set({
        name: name.trim(),
        serviceArea: serviceArea.trim(),
        contactInformation: contactInformation.trim(),
        categories: Array.isArray(categories) ? categories : [],
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
    }, { merge: true });
    await db.collection('activityLogs').add({
        actorId: request.auth.uid,
        actorRole: 'admin',
        action: 'DEPARTMENT_UPSERTED',
        resourceId: cleanId,
        details: `Department ${name.trim()} updated`,
        timestamp: admin.firestore.FieldValue.serverTimestamp(),
    });
    return { success: true, id: cleanId };
});
/**
 * Firestore trigger when a complaint is created:
 * Ensures publicTracking mirror exists and records audit log.
 */
exports.onComplaintCreated = (0, firestore_1.onDocumentCreated)('complaints/{complaintId}', async (event) => {
    const snap = event.data;
    if (!snap)
        return;
    const complaintId = event.params.complaintId;
    const data = snap.data();
    const trackingCode = data.trackingCode;
    const deptSnap = data.departmentId
        ? await db.collection('departments').doc(String(data.departmentId)).get()
        : null;
    const departmentName = deptSnap?.exists ? String(deptSnap.data()?.name || data.departmentId) : String(data.departmentId || 'Municipal Services');
    if (trackingCode) {
        const publicRef = db.collection('publicTracking').doc(trackingCode);
        const existingPublic = await publicRef.get();
        if (!existingPublic.exists) {
            await publicRef.set({
                trackingCode,
                complaintId,
                title: data.title,
                category: data.category,
                status: data.status,
                departmentId: data.departmentId,
                departmentName,
                areaLabel: extractAreaLabel(String(data.location?.address || '')),
                resolutionImageUrls: [],
                createdAt: data.createdAt || admin.firestore.FieldValue.serverTimestamp(),
                updatedAt: data.updatedAt || admin.firestore.FieldValue.serverTimestamp(),
                resolvedAt: null,
                timeline: [
                    {
                        status: 'Submitted',
                        remarks: 'Complaint registered and queued for municipal review.',
                        timestamp: new Date().toISOString(),
                    },
                ],
            });
        }
    }
    await db.collection('activityLogs').add({
        actorId: data.citizenId,
        actorRole: 'citizen',
        action: 'COMPLAINT_CREATED',
        resourceId: complaintId,
        details: `Category=${data.category}, Tracking=${trackingCode}`,
        timestamp: admin.firestore.FieldValue.serverTimestamp(),
    });
});
/**
 * Firestore trigger when a complaint is updated:
 * Validates status transitions, notifies the citizen, syncs publicTracking, and logs activity.
 */
exports.onComplaintUpdated = (0, firestore_1.onDocumentUpdated)('complaints/{complaintId}', async (event) => {
    const before = event.data?.before.data();
    const after = event.data?.after.data();
    if (!before || !after)
        return;
    const complaintId = event.params.complaintId;
    const statusChanged = before.status !== after.status;
    const assigneeChanged = before.assignedOfficerId !== after.assignedOfficerId;
    if (statusChanged) {
        const prevStatus = before.status;
        const nextStatus = after.status;
        const allowed = ALLOWED_TRANSITIONS[prevStatus] || [];
        if (!allowed.includes(nextStatus)) {
            functionsV1.logger.warn(`Unexpected status transition detected on ${complaintId}: ${prevStatus} -> ${nextStatus}`);
        }
        await db.collection('notifications').add({
            userId: after.citizenId,
            complaintId,
            trackingCode: after.trackingCode,
            title: `Complaint ${after.trackingCode}: ${nextStatus}`,
            message: `Your complaint "${after.title}" transitioned from ${prevStatus} to ${nextStatus}.`,
            read: false,
            createdAt: admin.firestore.FieldValue.serverTimestamp(),
        });
    }
    else if (assigneeChanged && after.assignedOfficerId) {
        await db.collection('notifications').add({
            userId: after.citizenId,
            complaintId,
            trackingCode: after.trackingCode,
            title: `Officer Assigned (${after.trackingCode})`,
            message: `An officer has been assigned to investigate "${after.title}".`,
            read: false,
            createdAt: admin.firestore.FieldValue.serverTimestamp(),
        });
    }
    if (after.trackingCode) {
        const publicRef = db.collection('publicTracking').doc(String(after.trackingCode));
        const publicSnap = await publicRef.get();
        const historySnap = await db
            .collection('complaints')
            .doc(complaintId)
            .collection('statusHistory')
            .orderBy('timestamp', 'asc')
            .get();
        const timeline = historySnap.docs.map((doc) => {
            const item = doc.data();
            return {
                status: item.newStatus,
                remarks: item.remarks || '',
                timestamp: item.timestamp?.toDate ? item.timestamp.toDate().toISOString() : new Date().toISOString(),
            };
        });
        if (publicSnap.exists) {
            await publicRef.update({
                status: after.status,
                departmentId: after.departmentId,
                resolutionImageUrls: Array.isArray(after.resolutionImageUrls) ? after.resolutionImageUrls : [],
                updatedAt: after.updatedAt || admin.firestore.FieldValue.serverTimestamp(),
                resolvedAt: after.resolvedAt || null,
                timeline,
            });
        }
    }
});
//# sourceMappingURL=index.js.map