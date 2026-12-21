import test from 'node:test';
import assert from 'node:assert/strict';
import type { Member } from '../types/member';
import {
  applyConfirmedMember,
  countAvailableMembers,
  filterMembers,
  formatUpdatedTime,
  getAvailabilitySummary,
  getInitials,
  getUniqueRoles,
} from './availability';

const SAMPLE_MEMBERS: Member[] = [
  {
    id: 1,
    name: 'Maya Lin',
    role: 'Staff Frontend Engineer',
    department: 'Product Engineering',
    location: 'San Francisco',
    timezone: 'PST (UTC-8)',
    email: 'maya@example.com',
    avatarUrl: '/avatar1.jpg',
    available: true,
    updatedAt: '2026-12-20T10:00:00.000Z',
  },
  {
    id: 2,
    name: 'David Okafor',
    role: 'Backend Systems Lead',
    department: 'Core Infrastructure',
    location: 'London',
    timezone: 'GMT (UTC+0)',
    email: 'david@example.com',
    avatarUrl: '/avatar2.jpg',
    available: false,
    updatedAt: '2026-12-20T10:05:00.000Z',
  },
  {
    id: 3,
    name: 'Arjun Patel',
    role: 'Backend Systems Lead',
    department: 'Core Infrastructure',
    location: 'Bengaluru',
    timezone: 'IST (UTC+5:30)',
    email: 'arjun@example.com',
    avatarUrl: '/avatar3.jpg',
    available: true,
    updatedAt: '2026-12-20T10:10:00.000Z',
  },
];

test('countAvailableMembers and getAvailabilitySummary compute exact counts', () => {
  assert.equal(countAvailableMembers(SAMPLE_MEMBERS), 2);
  assert.equal(countAvailableMembers([]), 0);

  assert.deepEqual(getAvailabilitySummary(SAMPLE_MEMBERS), {
    available: 2,
    unavailable: 1,
    total: 3,
    ratio: 2 / 3,
    percentage: 67,
  });
});

test('getUniqueRoles returns sorted distinct role labels', () => {
  assert.deepEqual(getUniqueRoles(SAMPLE_MEMBERS), [
    'Backend Systems Lead',
    'Staff Frontend Engineer',
  ]);
});

test('filterMembers combines status, role dropdown, and search query cleanly', () => {
  assert.equal(filterMembers(SAMPLE_MEMBERS, 'all', 'all', '').length, 3);
  assert.deepEqual(
    filterMembers(SAMPLE_MEMBERS, 'available', 'all', '').map((m) => m.id),
    [1, 3]
  );
  assert.deepEqual(
    filterMembers(SAMPLE_MEMBERS, 'unavailable', 'all', '').map((m) => m.id),
    [2]
  );
  assert.deepEqual(
    filterMembers(SAMPLE_MEMBERS, 'all', 'Backend Systems Lead', '').map((m) => m.id),
    [2, 3]
  );
  assert.deepEqual(
    filterMembers(SAMPLE_MEMBERS, 'available', 'Backend Systems Lead', 'arjun').map((m) => m.id),
    [3]
  );
  assert.deepEqual(
    filterMembers(SAMPLE_MEMBERS, 'all', 'all', 'london').map((m) => m.id),
    [2]
  );
  assert.equal(filterMembers(SAMPLE_MEMBERS, 'all', 'all', 'nonexistent').length, 0);
});

test('applyConfirmedMember merges idempotently and ignores older stale events', () => {
  const newer: Member = {
    ...SAMPLE_MEMBERS[1],
    available: true,
    updatedAt: '2026-12-20T10:20:00.000Z',
  };
  const updatedList = applyConfirmedMember(SAMPLE_MEMBERS, newer);
  assert.equal(updatedList.find((m) => m.id === 2)?.available, true);
  assert.equal(countAvailableMembers(updatedList), 3);

  // Older timestamp should be ignored
  const stale: Member = {
    ...SAMPLE_MEMBERS[1],
    available: false,
    updatedAt: '2026-12-20T09:00:00.000Z',
  };
  const afterStale = applyConfirmedMember(updatedList, stale);
  assert.equal(afterStale.find((m) => m.id === 2)?.available, true);

  // Applying same event twice stays idempotent
  const afterDuplicate = applyConfirmedMember(updatedList, newer);
  assert.equal(afterDuplicate.length, 3);
  assert.equal(countAvailableMembers(afterDuplicate), 3);
});

test('getInitials handles normal, single, and empty names', () => {
  assert.equal(getInitials('Maya Lin'), 'ML');
  assert.equal(getInitials('Arjun'), 'AR');
  assert.equal(getInitials(''), '?');
});

test('formatUpdatedTime returns readable relative labels', () => {
  const now = Date.parse('2026-12-20T12:00:00.000Z');
  assert.equal(formatUpdatedTime('2026-12-20T11:59:55.000Z', now), 'Just now');
  assert.equal(formatUpdatedTime('2026-12-20T11:59:30.000Z', now), '30s ago');
  assert.equal(formatUpdatedTime('2026-12-20T11:55:00.000Z', now), '5m ago');
  assert.equal(formatUpdatedTime('invalid-date', now), 'Unknown');
});
