import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createInitialDDayProjects,
  createInitialSessions,
  INITIAL_SUBJECTS,
} from '../data/seedData';
import type { DDayProject, StudySession, Subject } from '../types/kronos';
import {
  DEFAULT_USER_PREFERENCES,
  filterOutDemoData,
  normalizePreferences,
  serializeBackupPayload,
  validateAndParseBackupJSON,
} from './backupAndReset';

test('normalizePreferences applies defaults and clamps out-of-range inputs', () => {
  const prefs = normalizePreferences({
    atmosphere: 'midnight-cobalt',
    dailyGoalMinutes: 9999,
    defaultFocusMinutes: 2,
    overtimeHeartbeatMinutes: -5,
    defaultSleepHours: 20,
    autoOvertimeEnabled: false,
    orbShieldEnabled: false,
    soundEnabled: false,
  });

  assert.equal(prefs.atmosphere, 'midnight-cobalt');
  assert.equal(prefs.dailyGoalMinutes, 720);
  assert.equal(prefs.defaultFocusMinutes, 5);
  assert.equal(prefs.overtimeHeartbeatMinutes, 0);
  assert.equal(prefs.defaultSleepHours, 12);
  assert.equal(prefs.autoOvertimeEnabled, false);
  assert.equal(prefs.orbShieldEnabled, false);
  assert.equal(prefs.soundEnabled, false);
});

test('normalizePreferences migrates legacy settings and atmosphere cleanly', () => {
  const migrated = normalizePreferences(
    null,
    {
      dailyGoalMinutes: 180,
      defaultTimerMinutes: 25,
      soundEnabled: false,
      hapticEnabled: true,
    },
    'graphite-lime',
  );

  assert.equal(migrated.atmosphere, 'graphite-lime');
  assert.equal(migrated.dailyGoalMinutes, 180);
  assert.equal(migrated.defaultFocusMinutes, 25);
  assert.equal(migrated.soundEnabled, false);
  assert.equal(migrated.autoOvertimeEnabled, true);
  assert.equal(migrated.defaultSleepHours, 8);
});

test('serializeBackupPayload and validateAndParseBackupJSON round-trip accurately', () => {
  const now = new Date('2026-06-15T10:00:00.000Z');
  const sessions = createInitialSessions(now);
  const ddayProjects = createInitialDDayProjects(now);
  const json = serializeBackupPayload({
    preferences: {
      ...DEFAULT_USER_PREFERENCES,
      atmosphere: 'alabaster-studio',
      dailyGoalMinutes: 300,
    },
    subjects: INITIAL_SUBJECTS,
    ddayProjects,
    sessions,
    now,
  });

  const result = validateAndParseBackupJSON(json);
  assert.equal(result.success, true);
  assert.ok(result.data);
  assert.equal(result.data.version, '1.0');
  assert.equal(result.data.preferences.atmosphere, 'alabaster-studio');
  assert.equal(result.data.preferences.dailyGoalMinutes, 300);
  assert.equal(result.data.subjects.length, INITIAL_SUBJECTS.length);
  assert.equal(result.data.ddayProjects.length, ddayProjects.length);
  assert.equal(result.data.sessions.length, sessions.length);
});

test('validateAndParseBackupJSON rejects corrupt JSON and malformed schemas safely', () => {
  assert.equal(validateAndParseBackupJSON('').success, false);
  assert.equal(validateAndParseBackupJSON('{corrupt').success, false);
  assert.equal(
    validateAndParseBackupJSON(JSON.stringify({ version: '9.9' })).success,
    false,
  );
  assert.equal(
    validateAndParseBackupJSON(
      JSON.stringify({
        version: '1.0',
        subjects: [{ id: 'bad-subject' }],
        ddayProjects: [],
        sessions: [],
      }),
    ).success,
    false,
  );
});

test('filterOutDemoData removes seeded demos while keeping real user records intact', () => {
  const now = new Date();
  const seedSessions = createInitialSessions(now);
  const seedProjects = createInitialDDayProjects(now);

  const userSubject: Subject = {
    id: 'sub-cardio',
    name: 'Cardiologia',
    shortCode: 'CAR',
    color: '#FF4D4D',
    priority: 'Crítica',
    defaultPriority: 'high',
    weeklyGoalMinutes: 300,
    isArchived: false,
    weeklyMinutes: 0,
    targetSharePercent: 20,
    consistencyPercent: 100,
    sessionsCount: 0,
  };

  const userSession: StudySession = {
    id: 'sess-real-1',
    subjectId: 'sub-cardio',
    mode: 'countdown',
    startedAt: now.toISOString(),
    endedAt: new Date(now.getTime() + 3000 * 1000).toISOString(),
    hourOfDay: 14,
    dayOfWeek: now.getDay(),
    plannedSeconds: 3000,
    baseSeconds: 3000,
    overtimeSeconds: 0,
    totalSeconds: 3000,
    pauseCount: 0,
    quickLookups: 0,
    shieldBreaks: 0,
    subjectiveFocus: 3,
    realQuality: 1,
    effectiveSeconds: 3000,
  };

  const userProject: DDayProject = {
    id: 'dday-custom-1',
    title: 'Prova Real SUS',
    examDateTime: new Date(now.getTime() + 86400 * 1000 * 10).toISOString(),
    createdAt: now.toISOString(),
    dailySleepHours: 7,
    subjects: [{ subjectId: 'sub-cardio', priority: 'high', targetHours: 20 }],
    status: 'active',
  };

  const filtered = filterOutDemoData({
    subjects: [...INITIAL_SUBJECTS, userSubject],
    ddayProjects: [...seedProjects, userProject],
    sessions: [...seedSessions, userSession],
    activeTimer: null,
  });

  assert.equal(filtered.sessions.length, 1);
  assert.equal(filtered.sessions[0].id, 'sess-real-1');
  assert.equal(filtered.ddayProjects.length, 1);
  assert.equal(filtered.ddayProjects[0].id, 'dday-custom-1');
  assert.equal(filtered.subjects.length, 1);
  assert.equal(filtered.subjects[0].id, 'sub-cardio');
});

test('filterOutDemoData keeps a seed subject if a real user session references it', () => {
  const now = new Date();
  const userSessionOnSeedSubject: StudySession = {
    id: 'sess-user-farma',
    subjectId: 'farma',
    mode: 'stopwatch',
    startedAt: now.toISOString(),
    endedAt: new Date(now.getTime() + 1800 * 1000).toISOString(),
    hourOfDay: 10,
    dayOfWeek: now.getDay(),
    plannedSeconds: 0,
    baseSeconds: 1800,
    overtimeSeconds: 0,
    totalSeconds: 1800,
    pauseCount: 0,
    quickLookups: 0,
    shieldBreaks: 0,
    subjectiveFocus: 3,
    realQuality: 1,
    effectiveSeconds: 1800,
  };

  const filtered = filterOutDemoData({
    subjects: INITIAL_SUBJECTS,
    ddayProjects: createInitialDDayProjects(now),
    sessions: [...createInitialSessions(now), userSessionOnSeedSubject],
    activeTimer: null,
  });

  assert.equal(filtered.sessions.length, 1);
  assert.equal(filtered.ddayProjects.length, 0);
  assert.equal(filtered.subjects.length, 1);
  assert.equal(filtered.subjects[0].id, 'farma');
});
