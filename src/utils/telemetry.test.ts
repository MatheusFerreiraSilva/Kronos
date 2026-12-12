import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ATMOSPHERES,
  addDaysToIso,
  calculateFocusProgress,
  computeDonutSegments,
  deriveShortCode,
  formatCountdownTag,
  formatDynamicTitle,
  formatMinutesToClock,
  getAtmosphereBaseTheme,
  getDaysRemaining,
  getGreetingByHour,
  getMomentumLabel,
  getThemeMetaColor,
  isValidAtmosphereId,
  resolveBrandAsset,
  sortAllocationsByPriority,
  validateNewExamInput,
  validateNewSubjectInput,
} from './telemetry';
import type { ExamSubjectAllocation, Subject } from '../types/kronos';

const SAMPLE_SUBJECTS: Subject[] = [
  {
    id: 'farma',
    name: 'Farmacologia',
    shortCode: 'FAR',
    color: '#FF4D4D',
    priority: 'Crítica',
    weeklyMinutes: 340,
    targetSharePercent: 35,
    consistencyPercent: 92,
    sessionsCount: 7,
  },
  {
    id: 'anat',
    name: 'Anatomia Patológica',
    shortCode: 'ANP',
    color: '#5E6AD2',
    priority: 'Média',
    weeklyMinutes: 250,
    targetSharePercent: 30,
    consistencyPercent: 85,
    sessionsCount: 5,
  },
  {
    id: 'semi',
    name: 'Semiologia',
    shortCode: 'SEM',
    color: '#8B5CF6',
    priority: 'Baixa',
    weeklyMinutes: 160,
    targetSharePercent: 20,
    consistencyPercent: 78,
    sessionsCount: 4,
  },
];

test('formatMinutesToClock renders zero-padded HH:MM', () => {
  assert.equal(formatMinutesToClock(135), '02:15');
  assert.equal(formatMinutesToClock(240), '04:00');
  assert.equal(formatMinutesToClock(0), '00:00');
});

test('calculateFocusProgress computes ratio, percentage, and remaining minutes', () => {
  const half = calculateFocusProgress(135, 240);
  assert.equal(half.percentage, 56);
  assert.equal(half.remainingMinutes, 105);
  assert.equal(half.isGoalReached, false);

  const done = calculateFocusProgress(260, 240);
  assert.equal(done.clampedRatio, 1);
  assert.equal(done.remainingMinutes, 0);
  assert.equal(done.isGoalReached, true);
});

test('countdown math computes D-6 accurately across dates', () => {
  const ref = '2026-12-11';
  const target = addDaysToIso(ref, 6);
  assert.equal(target, '2026-12-17');
  const days = getDaysRemaining(target, ref);
  assert.equal(days, 6);
  assert.equal(formatCountdownTag(days), 'D-6');
  assert.equal(formatCountdownTag(0), 'Dia D');
});

test('computeDonutSegments normalizes weights across circumference', () => {
  const allocations: ExamSubjectAllocation[] = [
    { subjectId: 'farma', weightPercent: 50, completedHours: 10, targetHours: 20 },
    { subjectId: 'anat', weightPercent: 30, completedHours: 6, targetHours: 12 },
    { subjectId: 'semi', weightPercent: 20, completedHours: 4, targetHours: 8 },
  ];
  const segments = computeDonutSegments(allocations, SAMPLE_SUBJECTS, 400, 4);
  assert.equal(segments.length, 3);
  assert.equal(segments[0].name, 'Farmacologia');
  assert.ok(Math.abs(segments[0].normalizedRatio - 0.5) < 1e-6);
  assert.equal(segments[0].dashOffset, 0);
  assert.ok(segments[1].dashOffset < 0);
});

test('sortAllocationsByPriority places Crítica ahead of Média and Baixa', () => {
  const allocations: ExamSubjectAllocation[] = [
    { subjectId: 'semi', weightPercent: 40, completedHours: 4, targetHours: 8 },
    { subjectId: 'anat', weightPercent: 30, completedHours: 6, targetHours: 12 },
    { subjectId: 'farma', weightPercent: 30, completedHours: 10, targetHours: 20 },
  ];
  const sorted = sortAllocationsByPriority(allocations, SAMPLE_SUBJECTS);
  assert.deepEqual(
    sorted.map((s) => s.subjectId),
    ['farma', 'anat', 'semi'],
  );
});

test('getMomentumLabel reflects progress threshold', () => {
  assert.equal(getMomentumLabel(135, 240, 5).tone, 'blue');
  assert.equal(getMomentumLabel(240, 240, 6).tone, 'lime');
  assert.equal(getMomentumLabel(30, 240, 1).tone, 'coral');
});

test('subject and exam validators reject invalid or duplicate inputs', () => {
  assert.equal(validateNewSubjectInput('A', SAMPLE_SUBJECTS).valid, false);
  assert.equal(validateNewSubjectInput('Farmacologia', SAMPLE_SUBJECTS).valid, false);
  assert.equal(validateNewSubjectInput('Neurologia', SAMPLE_SUBJECTS).valid, true);
  assert.equal(deriveShortCode('Patologia Clínica'), 'PAC');

  assert.equal(validateNewExamInput('AB', '2026-12-20', '2026-12-11').valid, false);
  assert.equal(validateNewExamInput('Simulado ENARE', '2026-12-01', '2026-12-11').valid, false);
  assert.equal(validateNewExamInput('Simulado ENARE', '2026-12-20', '2026-12-11').valid, true);
});

test('resolveBrandAsset selects dark, light, lime, split, and pwa assets accurately', () => {
  assert.equal(
    resolveBrandAsset('auto', 'dark', false).src,
    '/brand/kronos-logo-dark.png',
  );
  assert.equal(
    resolveBrandAsset('auto', 'light', false).src,
    '/brand/kronos-logo-light.png',
  );
  assert.equal(
    resolveBrandAsset('auto', 'dark', true).src,
    '/brand/kronos-logo-lime.png',
  );
  assert.equal(
    resolveBrandAsset('auto', 'light', true).src,
    '/brand/kronos-logo-lime.png',
  );
  assert.equal(
    resolveBrandAsset('split', 'dark', false).src,
    '/brand/kronos-logo-split.png',
  );
  assert.equal(
    resolveBrandAsset('pwa', 'dark', false).src,
    '/brand/kronos-icon-pwa.png',
  );
});

test('getThemeMetaColor and formatDynamicTitle sync browser chrome cleanly', () => {
  assert.equal(getThemeMetaColor('dark'), '#08080A');
  assert.equal(getThemeMetaColor('light'), '#F2F4F8');
  assert.equal(getThemeMetaColor('obsidian-coral'), '#08080A');
  assert.equal(getThemeMetaColor('midnight-cobalt'), '#070A12');
  assert.equal(getThemeMetaColor('graphite-lime'), '#0A0C0B');
  assert.equal(getThemeMetaColor('alabaster-studio'), '#F2F4F8');
  assert.equal(formatDynamicTitle(null, 'Farmacologia'), 'KRONOS • Cockpit');
  assert.equal(
    formatDynamicTitle({ durationMinutes: 30, modeLabel: 'Timer 30 min' }, 'Farmacologia'),
    '⏱ 30:00 • Farmacologia — KRONOS',
  );
  assert.equal(
    formatDynamicTitle({ durationMinutes: null, modeLabel: 'Cronômetro Livre' }, 'Semiologia'),
    '⏱ Livre • Semiologia — KRONOS',
  );
});

test('atmosphere catalog maps base themes and validates ids', () => {
  assert.equal(ATMOSPHERES.length, 4);
  assert.equal(getAtmosphereBaseTheme('obsidian-coral'), 'dark');
  assert.equal(getAtmosphereBaseTheme('midnight-cobalt'), 'dark');
  assert.equal(getAtmosphereBaseTheme('graphite-lime'), 'dark');
  assert.equal(getAtmosphereBaseTheme('alabaster-studio'), 'light');
  assert.equal(isValidAtmosphereId('midnight-cobalt'), true);
  assert.equal(isValidAtmosphereId('unknown-theme'), false);
});

test('greetings keep exact spacing for morning, afternoon, and night', () => {
  assert.equal(getGreetingByHour(8), 'Bom dia');
  assert.equal(getGreetingByHour(14), 'Boa tarde');
  assert.equal(getGreetingByHour(21), 'Boa noite');
});

