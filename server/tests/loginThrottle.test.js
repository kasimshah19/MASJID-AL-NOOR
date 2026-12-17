import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createLoginThrottle } from '../src/utils/loginThrottle.js';

describe('loginThrottle per-account lockout', () => {
  it('blocks after 5 failed attempts regardless of case and resets on successful login', () => {
    let now = 1_000_000;
    const throttle = createLoginThrottle({
      maxAttempts: 5,
      windowMs: 15 * 60 * 1000,
      nowFn: () => now,
    });

    for (let i = 0; i < 4; i += 1) {
      throttle.recordFailure('User@Example.com');
      assert.equal(throttle.isBlocked('user@example.com'), false);
    }

    throttle.recordFailure('user@example.com');
    assert.equal(throttle.isBlocked('USER@example.com'), true);

    // Separate email remains unblocked
    assert.equal(throttle.isBlocked('other@example.com'), false);

    // Successful login clears counter
    throttle.reset('user@example.com');
    assert.equal(throttle.isBlocked('user@example.com'), false);
  });

  it('unblocks cleanly after window expiration and respects bounded maxEntries cap', () => {
    let now = 2_000_000;
    const windowMs = 60_000;
    const throttle = createLoginThrottle({
      maxAttempts: 2,
      windowMs,
      maxEntries: 3,
      nowFn: () => now,
    });

    throttle.recordFailure('a@test.com');
    throttle.recordFailure('a@test.com');
    assert.equal(throttle.isBlocked('a@test.com'), true);

    // Advance past window -> expired entry clears
    now += windowMs + 1;
    assert.equal(throttle.isBlocked('a@test.com'), false);

    // Insert beyond maxEntries cap -> size never exceeds maxEntries
    throttle.recordFailure('1@test.com');
    throttle.recordFailure('2@test.com');
    throttle.recordFailure('3@test.com');
    throttle.recordFailure('4@test.com');
    assert.equal(throttle.size(), 3);
  });
});
