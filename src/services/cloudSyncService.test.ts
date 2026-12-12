import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildActiveSessionPayload,
  buildSessionDocPayload,
  mergeLocalAndCloudData,
  toFirestoreDocId,
  type CloudDataSnapshot,
  type LocalDataSnapshot,
} from './cloudSyncService';
import type { DDayProject, StudySession, Subject } from '../types/kronos';
import { DEFAULT_USER_PREFERENCES, KRONOS_SCHEMA_VERSION } from '../utils/backupAndReset';

function makeSubject(id: string, name: string, updatedAt: string): Subject {
  return {
    id,
    name,
    shortCode: name.slice(0, 3).toUpperCase(),
    color: '#FF3B4E',
    priority: 'Alta' as never,
    defaultPriority: 'high',
    weeklyGoalMinutes: 240,
    isArchived: false,
    weeklyMinutes: 0,
    targetSharePercent: 25,
    consistencyPercent: 100,
    sessionsCount: 0,
    updatedAt,
    schemaVersion: KRONOS_SCHEMA_VERSION,
  };
}

function makeProject(id: string, title: string, updatedAt: string): DDayProject {
  return {
    id,
    title,
    examDateTime: '2027-11-15T09:00:00.000Z',
    createdAt: '2026-01-01T00:00:00.000Z',
    dailySleepHours: 8,
    subjects: [],
    status: 'active',
    updatedAt,
    schemaVersion: KRONOS_SCHEMA_VERSION,
  };
}

function makeSession(
  id: string,
  subjectId: string,
  totalSeconds: number,
  updatedAt: string,
): StudySession {
  return {
    id,
    subjectId,
    mode: 'countdown',
    startedAt: '2026-12-01T10:00:00.000Z',
    endedAt: updatedAt,
    hourOfDay: 10,
    dayOfWeek: 2,
    plannedSeconds: 3000,
    baseSeconds: Math.min(totalSeconds, 3000),
    overtimeSeconds: Math.max(0, totalSeconds - 3000),
    totalSeconds,
    pauseCount: 0,
    quickLookups: 0,
    shieldBreaks: 0,
    subjectiveFocus: 3,
    realQuality: 0.95,
    effectiveSeconds: Math.round(totalSeconds * 0.95),
    updatedAt,
    schemaVersion: KRONOS_SCHEMA_VERSION,
  };
}

test('mergeLocalAndCloudData uploads all local records when cloud account is empty', () => {
  const local: LocalDataSnapshot = {
    preferences: {
      ...DEFAULT_USER_PREFERENCES,
      atmosphere: 'midnight-cobalt',
      updatedAt: '2026-12-10T12:00:00.000Z',
    },
    subjects: [makeSubject('sub-local-1', 'Cardiologia', '2026-12-10T12:00:00.000Z')],
    ddayProjects: [makeProject('dday-local-1', 'ENARE', '2026-12-10T12:00:00.000Z')],
    sessions: [makeSession('sess-local-1', 'sub-local-1', 3000, '2026-12-10T12:50:00.000Z')],
    disableSeed: false,
  };

  const emptyCloud: CloudDataSnapshot = {
    preferences: null,
    subjects: [],
    ddayProjects: [],
    sessions: [],
    hasCloudData: false,
  };

  const merged = mergeLocalAndCloudData(local, emptyCloud);

  assert.equal(merged.shouldPushProfile, true);
  assert.equal(merged.shouldPushCatalog, true);
  assert.equal(merged.mergedPreferences.atmosphere, 'midnight-cobalt');
  assert.equal(merged.mergedSubjects.length, 1);
  assert.equal(merged.mergedDDayProjects.length, 1);
  assert.equal(merged.mergedSessions.length, 1);
  assert.equal(merged.sessionsToPush.length, 1);
});

test('mergeLocalAndCloudData resolves conflicts using Last-Write-Wins without losing unique records or duplicating IDs', () => {
  const local: LocalDataSnapshot = {
    preferences: {
      ...DEFAULT_USER_PREFERENCES,
      dailyGoalMinutes: 300,
      updatedAt: '2026-12-12T10:00:00.000Z',
    },
    subjects: [
      makeSubject('sub-shared', 'Neuro Local Newer', '2026-12-12T10:00:00.000Z'),
      makeSubject('sub-local-only', 'Pediatria', '2026-12-11T09:00:00.000Z'),
    ],
    ddayProjects: [
      makeProject('dday-shared', 'USP Old', '2026-12-09T09:00:00.000Z'),
    ],
    sessions: [
      makeSession('sess-shared', 'sub-shared', 1800, '2026-12-10T10:00:00.000Z'),
      makeSession('sess-local-new', 'sub-local-only', 2400, '2026-12-12T08:00:00.000Z'),
    ],
    disableSeed: true,
  };

  const cloud: CloudDataSnapshot = {
    preferences: {
      ...DEFAULT_USER_PREFERENCES,
      dailyGoalMinutes: 180,
      updatedAt: '2026-12-11T10:00:00.000Z',
    },
    subjects: [
      makeSubject('sub-shared', 'Neuro Cloud Older', '2026-12-10T10:00:00.000Z'),
      makeSubject('sub-cloud-only', 'Cirurgia', '2026-12-11T14:00:00.000Z'),
    ],
    ddayProjects: [
      makeProject('dday-shared', 'USP Cloud Newer', '2026-12-12T09:00:00.000Z'),
    ],
    sessions: [
      makeSession('sess-shared', 'sub-shared', 3600, '2026-12-12T11:00:00.000Z'),
      makeSession('sess-cloud-only', 'sub-cloud-only', 3000, '2026-12-11T15:00:00.000Z'),
    ],
    disableSeed: false,
    hasCloudData: true,
  };

  const merged = mergeLocalAndCloudData(local, cloud);

  assert.equal(merged.mergedPreferences.dailyGoalMinutes, 300);
  assert.equal(merged.shouldPushProfile, true);
  assert.equal(merged.shouldPushCatalog, true);
  assert.equal(merged.mergedDisableSeed, true);

  // Deduplicated 3 subjects total, local wins on sub-shared
  assert.equal(merged.mergedSubjects.length, 3);
  assert.equal(
    merged.mergedSubjects.find((s) => s.id === 'sub-shared')?.name,
    'Neuro Local Newer',
  );

  // Cloud wins on dday-shared
  assert.equal(
    merged.mergedDDayProjects.find((p) => p.id === 'dday-shared')?.title,
    'USP Cloud Newer',
  );

  // 3 unique sessions total, cloud wins on sess-shared, only sess-local-new pushed
  assert.equal(merged.mergedSessions.length, 3);
  assert.equal(
    merged.mergedSessions.find((s) => s.id === 'sess-shared')?.totalSeconds,
    3600,
  );
  assert.deepEqual(
    merged.sessionsToPush.map((s) => s.id),
    ['sess-local-new'],
  );
});

test('mergeLocalAndCloudData suppresses untouched local seed demos when cloud.disableSeed is true', () => {
  const local: LocalDataSnapshot = {
    preferences: {
      ...DEFAULT_USER_PREFERENCES,
      updatedAt: '2026-12-01T00:00:00.000Z',
    },
    subjects: [
      makeSubject('farma', 'Farmacologia Seed', '2026-12-01T00:00:00.000Z'),
      makeSubject('sub-real', 'Reumatologia Real', '2026-12-12T08:00:00.000Z'),
    ],
    ddayProjects: [
      makeProject('dday-residencia', 'Seed Residency', '2026-12-01T00:00:00.000Z'),
    ],
    sessions: [
      makeSession('seed-1', 'farma', 1800, '2026-12-01T01:00:00.000Z'),
      makeSession('sess-real', 'sub-real', 2400, '2026-12-12T09:00:00.000Z'),
    ],
    disableSeed: false,
  };

  const cloud: CloudDataSnapshot = {
    preferences: {
      ...DEFAULT_USER_PREFERENCES,
      updatedAt: '2026-12-12T10:00:00.000Z',
    },
    disableSeed: true,
    subjects: [],
    ddayProjects: [],
    sessions: [],
    hasCloudData: true,
  };

  const merged = mergeLocalAndCloudData(local, cloud);

  assert.equal(merged.mergedDisableSeed, true);
  assert.deepEqual(
    merged.mergedSubjects.map((s) => s.id),
    ['sub-real'],
  );
  assert.equal(merged.mergedDDayProjects.length, 0);
  assert.deepEqual(
    merged.mergedSessions.map((s) => s.id),
    ['sess-real'],
  );
});

test('payload builders strip undefined fields and clamp values within Firestore rules bounds', () => {
  const session = makeSession('sess-edge', 'sub-1', 120000, '2026-12-12T10:00:00.000Z');
  session.realQuality = 1.4;
  session.pauseCount = 9999;

  const sessionDoc = buildSessionDocPayload('user-123', session);
  assert.equal(sessionDoc.ownerId, 'user-123');
  assert.equal(sessionDoc.totalSeconds, 86400);
  assert.equal(sessionDoc.realQuality, 1);
  assert.equal(sessionDoc.pauseCount, 1000);

  const handoffDoc = buildActiveSessionPayload('user-123', null);
  assert.equal(handoffDoc.ownerId, 'user-123');
  assert.equal(handoffDoc.activeTimer, null);
  assert.ok(handoffDoc.originDeviceId.length > 0);
});

test('toFirestoreDocId preserves standard IDs and sanitizes characters rejected by Firestore rules', () => {
  assert.equal(toFirestoreDocId('ses-abc_123'), 'ses-abc_123');
  assert.equal(toFirestoreDocId('legacy.session:2026/01'), 'legacy-session-2026-01');
});

