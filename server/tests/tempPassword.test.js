import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { generateTemporaryPassword } from '../src/utils/tempPassword.js';

const AMBIGUOUS_CHARS = /[0Oo1lI]/;
const ALLOWED_CHARS = /^[ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789@#$%&*!?]{12}$/;

describe('tempPassword.generateTemporaryPassword', () => {
  it('generates 12-char strong passwords meeting complexity rules without ambiguous glyphs', () => {
    for (let i = 0; i < 50; i += 1) {
      const pw = generateTemporaryPassword();
      assert.equal(pw.length, 12);
      assert.match(pw, ALLOWED_CHARS);
      assert.equal(AMBIGUOUS_CHARS.test(pw), false);
      assert.match(pw, /[A-Z]/, 'Expected at least one uppercase letter');
      assert.match(pw, /[a-z]/, 'Expected at least one lowercase letter');
      assert.match(pw, /[0-9]/, 'Expected at least one digit');
      assert.match(pw, /[@#$%&*!?]/, 'Expected at least one symbol');
    }
  });

  it('produces unique passwords across 1000 runs', () => {
    const generated = new Set();
    for (let i = 0; i < 1000; i += 1) {
      generated.add(generateTemporaryPassword());
    }
    assert.equal(generated.size, 1000);
  });
});
