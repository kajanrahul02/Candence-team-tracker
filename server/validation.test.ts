import test from 'node:test';
import assert from 'node:assert/strict';
import { parseAvailabilityPayload, parseMemberId } from './validation';
import { createMembersRepository } from './db';

test('parseMemberId accepts positive integers only', () => {
  assert.deepEqual(parseMemberId('1'), { ok: true, value: 1 });
  assert.deepEqual(parseMemberId(' 42 '), { ok: true, value: 42 });

  assert.equal(parseMemberId('0').ok, false);
  assert.equal(parseMemberId('-3').ok, false);
  assert.equal(parseMemberId('1.5').ok, false);
  assert.equal(parseMemberId('abc').ok, false);
  assert.equal(parseMemberId('1 OR 1=1').ok, false);
  assert.equal(parseMemberId('').ok, false);
});

test('parseAvailabilityPayload requires strict boolean available field', () => {
  assert.deepEqual(parseAvailabilityPayload({ available: true }), {
    ok: true,
    value: { available: true },
  });
  assert.deepEqual(parseAvailabilityPayload({ available: false }), {
    ok: true,
    value: { available: false },
  });

  assert.equal(parseAvailabilityPayload(null).ok, false);
  assert.equal(parseAvailabilityPayload([]).ok, false);
  assert.equal(parseAvailabilityPayload({}).ok, false);
  assert.equal(parseAvailabilityPayload({ available: 'true' }).ok, false);
  assert.equal(parseAvailabilityPayload({ available: 1 }).ok, false);
});

test('SQLite members repository seeds 6 members and persists updates', () => {
  const repo = createMembersRepository(':memory:');
  try {
    const initial = repo.listMembers();
    assert.equal(initial.length, 6);
    assert.equal(typeof initial[0].available, 'boolean');

    const beforeSummary = repo.countSummary();
    assert.equal(beforeSummary.totalCount, 6);
    assert.equal(beforeSummary.availableCount, initial.filter((m) => m.available).length);

    const target = initial[0];
    const nextValue = !target.available;
    const updated = repo.updateAvailability(target.id, nextValue);
    assert.ok(updated);
    assert.equal(updated.available, nextValue);

    const reloaded = repo.getMemberById(target.id);
    assert.ok(reloaded);
    assert.equal(reloaded.available, nextValue);

    const afterSummary = repo.countSummary();
    assert.equal(
      afterSummary.availableCount,
      beforeSummary.availableCount + (nextValue ? 1 : -1)
    );

    assert.equal(repo.updateAvailability(9999, true), null);
  } finally {
    repo.close();
  }
});
